"""The live game: rooms, players, and the clock. All of it lives in memory.

One room = one running task that walks through the phases:
  lobby -> ready -> (ask -> answer -> reveal -> scores) for every question -> final
Every screen gets a full picture of the room after each change, so a phone that was
asleep or lost the network is right again as soon as it is back.
"""
import asyncio
import json
import os
import random
import secrets
import time

from . import questions as Q
from . import scoring

MAX_ROOMS = 60
MAX_PLAYERS = 24
SPEED = {"relaxed": 40, "normal": 20, "fast": 10}
EMPTY_FOR = 15 * 60       # close a room nobody is connected to
OLD_AFTER = 6 * 3600
PACE = float(os.environ.get("QUIZ_PACE", 1))    # tests make the clock slower or faster


class Player:
    def __init__(self, row, device):
        self.id, self.name, self.avatar, self.kid = row["id"], row["name"], row["avatar"], bool(row["kid"])
        self.device = device
        self.conns = set()
        self.joined = time.time()
        self.jumps = 0
        self.reset()

    def reset(self):
        self.score = self.streak = self.best_streak = self.correct = self.total = 0
        self.closest = self.votes_got = self.votes_hit = 0
        self.pace = []
        self.rank = self.last_rank = 0
        self.clear()

    def clear(self):
        """Before each question."""
        self.answer = None
        self.answered_at = None
        self.gain = 0
        self.ok = None
        self.shown = None     # the answers a kid can choose from
        self.range = None     # the shorter number scale of a kid


class Conn:
    """One open page. A writer task sends, so one slow phone never holds up the others."""

    def __init__(self, ws, room, player=None, host=False, lang="en"):
        self.ws, self.room, self.player, self.host, self.lang = ws, room, player, host, lang
        self.dirty, self.notes = True, []
        self.wake = asyncio.Event()
        self.wake.set()
        self.closed = False

    def note(self, msg):
        if len(self.notes) < 40:
            self.notes.append(msg)
            self.wake.set()

    def refresh(self):
        self.dirty = True
        self.wake.set()

    async def writer(self):
        while not self.closed:
            await self.wake.wait()
            self.wake.clear()
            notes, self.notes = self.notes, []
            for msg in notes:
                await self._send(msg)
            if self.dirty and not self.closed:
                self.dirty = False
                await self._send(self.room.view(self))

    async def _send(self, msg):
        await asyncio.wait_for(self.ws.send_text(json.dumps(msg, ensure_ascii=False)), 15)


class Room:
    def __init__(self, hub, code, settings, lang):
        self.hub, self.code, self.settings, self.lang = hub, code, settings, lang
        self.host = secrets.token_urlsafe(18)
        self.players = {}
        self.conns = set()
        self.phase = "lobby"
        self.questions, self.i = [], -1
        self.start = self.deadline = 0.0
        self.paused_left = None
        self.skip = self.auto_paused = False
        self.wake = asyncio.Event()
        self.task = None
        self.created = self.busy = time.time()
        self.result = None
        self.awards = {}

    # ---------- who is here ----------
    def online(self):
        return [p for p in self.players.values() if p.conns]

    def captain(self):
        """Who may start and stop: the host device; if it only shows the game, also the first player."""
        if any(c.host and c.player for c in self.conns):
            return None
        here = self.online()
        return min(here, key=lambda p: p.joined) if here else None

    def may_control(self, conn):
        return conn.host or (conn.player is not None and conn.player is self.captain())

    def attach(self, conn):
        self.conns.add(conn)
        if conn.player:
            conn.player.conns.add(conn)
        self.busy = time.time()
        if self.auto_paused:
            self.pause(False)
        self.changed()

    def detach(self, conn):
        self.conns.discard(conn)
        if conn.player:
            conn.player.conns.discard(conn)
        self.busy = time.time()
        self.wake.set()
        self.changed()

    def changed(self):
        for c in self.conns:
            c.refresh()

    def note(self, msg):
        for c in self.conns:
            c.note(msg)

    # ---------- what one screen may know ----------
    def view(self, conn):
        me, lang = conn.player, conn.lang
        ranked = sorted(self.players.values(), key=lambda p: (-p.score, p.joined))
        show_ok = self.phase in ("reveal", "scores", "final")
        out = {
            "t": "state", "now": time.time(), "code": self.code, "phase": self.phase, "lang": self.lang,
            "settings": self.settings, "start": self.start, "deadline": self.deadline,
            "paused": self.paused_left is not None, "boss": self.may_control(conn),
            "screens": sum(1 for c in self.conns if not c.player),
            "players": [{"id": p.id, "name": p.name, "avatar": p.avatar, "kid": p.kid, "on": bool(p.conns),
                         "score": p.score, "rank": p.rank, "was": p.last_rank, "streak": p.streak,
                         "answered": p.answer is not None, "best": p.best_streak, "gain": p.gain if show_ok else 0,
                         "ok": p.ok if show_ok else None} for p in ranked],
            "me": None, "q": None,
        }
        if me:
            out["me"] = {"id": me.id, "answer": me.answer, "shown": me.shown, "range": me.range}
        if 0 <= self.i < len(self.questions) and self.phase in ("ask", "answer", "reveal", "scores"):
            out["q"] = self._question(lang)
        if self.phase in ("reveal", "scores") and self.result:
            out["result"] = {**self.result, "fact": Q.in_lang(self.questions[self.i].get("fact"), lang)}
        if self.phase == "final":
            out["awards"] = self.awards
        return out

    def _question(self, lang):
        q = self.questions[self.i]
        out = {"i": self.i, "n": len(self.questions), "kind": q["kind"], "topic": q["topic"], "level": q["level"],
               "text": Q.in_lang(q["text"], lang), "image": q["image"], "double": self.is_last()}
        if self.phase == "ask":
            return out
        if q["kind"] == "choice":
            out["options"] = [Q.in_lang(o, lang) for o in q["options"]]
        elif q["kind"] == "number":
            n = q["num"]
            out["num"] = {"min": n["min"], "max": n["max"], "step": n["step"], "unit": Q.in_lang(n["unit"], lang)}
        else:
            out["options"] = q["who"]
        return out

    def is_last(self):
        return self.i == len(self.questions) - 1

    # ---------- the clock ----------
    async def wait(self, seconds, until=None):
        """Wait until the time is over, `until()` is true, or somebody pressed Next."""
        self.start = time.time()
        self.deadline = self.start + seconds * PACE
        self.skip = False
        self.changed()
        while not self.skip and not (until and until()):
            if self.paused_left is None:
                left = self.deadline - time.time()
                if left <= 0:
                    return
            else:
                left = None
            self.wake.clear()
            try:
                await asyncio.wait_for(self.wake.wait(), left)
            except asyncio.TimeoutError:
                return
            if not self.conns and self.paused_left is None:
                self.pause(True)      # everybody is gone: hold the game until somebody is back
                self.auto_paused = True

    def pause(self, on):
        if on and self.paused_left is None and self.phase in ("ready", "ask", "answer", "reveal", "scores"):
            self.paused_left = max(0.5, self.deadline - time.time())
        elif not on and self.paused_left is not None:
            shift = time.time() + self.paused_left - self.deadline
            self.start, self.deadline = self.start + shift, self.deadline + shift
            self.paused_left = None
        self.auto_paused = False
        self.wake.set()
        self.changed()

    # ---------- the game ----------
    def begin(self):
        if self.task and not self.task.done():
            return
        s, store = self.settings, self.hub.store
        votes = s["votes"] and len(self.online()) >= 3
        self.questions = Q.pick(s["topics"], s["level"], s["count"], store.own(), store.off(), store.seen(0),
                                numbers=s["numbers"], votes=votes)
        if not self.questions or not self.online():
            return
        self.i = -1
        self.awards = {}
        for p in [p for p in self.players.values() if not p.conns]:
            del self.players[p.id]
        for p in self.players.values():
            p.reset()
        self.task = asyncio.create_task(self.play())
        self.task.add_done_callback(self._finished)

    def _finished(self, task):
        if not task.cancelled() and task.exception():
            print("room", self.code, "stopped:", repr(task.exception()), flush=True)
            self.phase = "lobby"
            self.changed()

    async def play(self):
        self.phase = "ready"
        await self.wait(4)
        for self.i, q in enumerate(self.questions):
            for p in self.players.values():
                p.clear()
            self.result = None
            if q["kind"] == "vote":
                q["who"] = [{"id": p.id, "name": p.name, "avatar": p.avatar} for p in self.online()][:12]
                if len(q["who"]) < 2:
                    continue
            self.phase = "ask"
            longest = max(len(t) for t in q["text"].values())
            await self.wait(min(5.0, 2.2 + longest / 40) + (0.8 if self.is_last() else 0))
            self.prepare_kids(q)
            self.phase = "answer"
            seconds = SPEED[self.settings["speed"]] + (8 if q["kind"] == "number" else 0)
            await self.wait(seconds, lambda: self.online() and all(p.answer is not None for p in self.online()))
            self.score(q, seconds * PACE)
            self.phase = "reveal"
            await self.wait(9 if q.get("fact") or q["kind"] != "choice" else 6)
            if not self.is_last() and len(self.players) > 1:
                self.phase = "scores"
                await self.wait(5)
        self.finish()

    def prepare_kids(self, q):
        for p in self.players.values():
            self._prepare_kid(p, q)

    def _prepare_kid(self, p, q):
        if not p.kid:
            return
        if q["kind"] == "choice":
            p.shown = scoring.kid_options(q, random)
        elif q["kind"] == "number":
            p.range = scoring.kid_range(q["num"], random)

    def take_answer(self, conn, msg):
        p = conn.player
        if not p or self.phase != "answer" or p.answer is not None or msg.get("i") != self.i or self.paused_left is not None:
            return
        q, value = self.questions[self.i], msg.get("v")
        if isinstance(value, bool) or not isinstance(value, (int, float)) or value != value:
            return
        if q["kind"] == "choice":
            if value not in (p.shown if p.shown is not None else range(len(q["options"]))):
                return
            value = int(value)
        elif q["kind"] == "number":
            low, high = p.range or (q["num"]["min"], q["num"]["max"])
            if not low <= value <= high:
                return
            value = round(value)
        elif value not in [w["id"] for w in q["who"]]:
            return
        p.answer, p.answered_at = value, time.time()
        self.wake.set()
        self.changed()

    def score(self, q, seconds):
        times = 2 if self.is_last() else 1
        played = [p for p in self.players.values() if p.answer is not None or p.conns]
        gave = [p for p in played if p.answer is not None]
        result = {"kind": q["kind"]}
        if q["kind"] == "choice":
            result["right"] = q["right"]
            result["who"] = [[p.id for p in gave if p.answer == i] for i in range(len(q["options"]))]
            for p in gave:
                used = p.answered_at - self.start
                p.ok = p.answer == q["right"]
                p.gain = scoring.choice_points(p.ok, used, seconds, self.settings["speed"] != "relaxed")
                if p.ok:
                    p.pace.append(used)
        elif q["kind"] == "number":
            num = q["num"]
            best = min((abs(p.answer - num["answer"]) for p in gave), default=None)
            result.update(answer=num["answer"], guesses=[[p.id, p.answer] for p in gave], closest=[])
            for p in gave:
                p.gain = scoring.number_points(p.answer, num)
                p.ok = scoring.is_close(p.answer, num)
                if abs(p.answer - num["answer"]) == best:
                    p.gain += scoring.CLOSEST
                    p.ok = True
                    p.closest += 1
                    result["closest"].append(p.id)
        else:
            count = {w["id"]: 0 for w in q["who"]}
            for p in gave:
                count[p.answer] += 1
            top = max(count.values()) if gave else 0
            result["votes"] = [[pid, n] for pid, n in sorted(count.items(), key=lambda x: -x[1])]
            result["top"] = [pid for pid, n in count.items() if n == top and top]
            for p in gave:
                p.ok = p.answer in result["top"]
                p.gain = scoring.VOTE if p.ok else 0
                p.votes_hit += p.ok
            for pid, n in count.items():
                if pid in self.players:
                    self.players[pid].votes_got += n
        for p in played:
            p.gain *= times
            p.score += p.gain
            if q["kind"] != "vote":
                p.total += 1
                p.correct += bool(p.ok)
                p.streak = p.streak + 1 if p.ok else 0
                p.best_streak = max(p.best_streak, p.streak)
        self.rank()
        self.result = result

    def rank(self):
        place, last = 0, None
        for n, p in enumerate(sorted(self.players.values(), key=lambda p: -p.score), 1):
            if p.score != last:
                place, last = n, p.score
            p.last_rank, p.rank = p.rank, place

    def finish(self):
        self.rank()
        crowd = list(self.players.values())
        self.awards = scoring.awards([{
            "id": p.id, "score": p.score, "correct": p.correct, "best_streak": p.best_streak, "closest": p.closest,
            "votes_got": p.votes_got, "votes_hit": p.votes_hit, "jumps": p.jumps,
            "pace": sum(p.pace) / len(p.pace) if p.pace else None} for p in crowd])
        self.phase = "final"
        self.busy = time.time()
        store = self.hub.store
        store.mark_seen(0, [q["key"] for q in self.questions[:self.i + 1]])
        store.save_game("live", [(p.id, p.score, p.correct, p.total,
                                  int(p.rank == 1 and len(crowd) > 1 and p.score > 0)) for p in crowd if p.total])
        self.changed()

    async def stop(self):
        if self.task and not self.task.done():
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        self.paused_left = None

    # ---------- messages from the phones ----------
    async def handle(self, conn, msg):
        kind, p = msg.get("t"), conn.player
        self.busy = time.time()
        if kind == "answer":
            self.take_answer(conn, msg)
        elif kind == "jump" and p and self.phase in ("lobby", "final"):
            now = time.time()
            if now - getattr(p, "jumped", 0) > 0.25:
                p.jumped, p.jumps = now, p.jumps + 1
                self.note({"t": "jump", "id": p.id})
        elif kind == "lang" and msg.get("v") in Q.LANGS:
            conn.lang = msg["v"]
            if conn.host and not conn.player:
                self.lang = conn.lang
            conn.refresh()
        elif kind == "ping":
            conn.note({"t": "pong", "now": time.time()})
        elif kind == "leave" and p:
            if self.phase in ("lobby", "final"):
                self.players.pop(p.id, None)
            for c in list(p.conns):
                c.note({"t": "bye"})
        elif self.may_control(conn):
            if kind == "start" and self.phase in ("lobby", "final"):
                self.begin()
            elif kind == "next":
                if self.paused_left is not None:
                    self.pause(False)
                self.skip = True
                self.wake.set()
            elif kind == "pause":
                self.pause(self.paused_left is None)
            elif kind == "end" and self.phase not in ("lobby", "final"):
                await self.stop()
                if any(p.total for p in self.players.values()):
                    self.finish()
                else:
                    self.phase = "lobby"
                    self.changed()
            elif kind == "settings" and self.phase in ("lobby", "final"):
                self.settings = clean_settings(msg.get("v") or {})
                self.changed()
            elif kind == "kick" and self.phase in ("lobby", "final") and msg.get("id") in self.players:
                gone = self.players[msg["id"]]
                if gone is not p:
                    del self.players[gone.id]
                    for c in list(gone.conns):
                        c.note({"t": "kicked"})
                    self.changed()
            elif kind == "close":
                await self.hub.close(self)


def clean_settings(raw):
    topics = [t for t in raw.get("topics") or [] if t in (*Q.TOPICS, "family")]
    count = raw.get("count")
    return {
        "topics": topics or [*Q.TOPICS, "family"],
        "level": raw.get("level") if raw.get("level") in Q.LEVEL_WEIGHT else "mixed",
        "speed": raw.get("speed") if raw.get("speed") in SPEED else "normal",
        "count": count if count in (5, 10, 15, 20) else 10,
        "numbers": bool(raw.get("numbers", True)),
        "votes": bool(raw.get("votes", True)),
    }


class Hub:
    def __init__(self, store):
        self.store = store
        self.rooms = {}

    def create(self, settings, lang):
        if len(self.rooms) >= MAX_ROOMS:
            return None
        while True:
            code = str(secrets.randbelow(9000) + 1000)
            if code not in self.rooms:
                break
        room = self.rooms[code] = Room(self, code, clean_settings(settings), lang)
        return room

    def join(self, room, row, device):
        """Returns (player, problem)."""
        p = room.players.get(row["id"])
        if p:
            if p.conns and p.device != device:
                return None, "name_live"      # somebody is playing with this name right now
            p.device = device
            p.name, p.avatar, p.kid = row["name"], row["avatar"], bool(row["kid"])
            return p, None
        if len(room.players) >= MAX_PLAYERS:
            return None, "full"
        p = room.players[row["id"]] = Player(row, device)
        if room.phase == "answer":
            room._prepare_kid(p, room.questions[room.i])
        return p, None

    async def close(self, room):
        await room.stop()
        self.rooms.pop(room.code, None)
        room.note({"t": "closed"})

    async def sweep(self):
        """Forget rooms that nobody uses."""
        while True:
            await asyncio.sleep(60)
            now = time.time()
            for room in list(self.rooms.values()):
                if (not room.conns and now - room.busy > EMPTY_FOR) or now - room.created > OLD_AFTER:
                    await self.close(room)
