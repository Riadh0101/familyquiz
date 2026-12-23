"""Playing alone: a round on one topic, and the quiz of the day."""
import json
import random
import secrets
import time

from . import questions as Q
from . import scoring
from .store import today

ROUND = 10
DAILY = 7
KEEP = 6 * 3600


class Solo:
    def __init__(self, store):
        self.store = store
        self.rounds = {}

    def _tidy(self):
        now = time.time()
        for sid in [s for s, r in self.rounds.items() if now - r["at"] > KEEP]:
            del self.rounds[sid]
        while len(self.rounds) > 500:
            del self.rounds[min(self.rounds, key=lambda s: self.rounds[s]["at"])]

    def _open(self, player, kind, questions):
        self._tidy()
        sid = secrets.token_urlsafe(12)
        r = self.rounds[sid] = {"player": player["id"], "kid": bool(player["kid"]), "kind": kind, "questions": questions,
                                "i": 0, "points": 0, "correct": 0, "at": time.time(), "marks": []}
        self._prepare(r)
        return sid, r

    def _prepare(self, r):
        r["shown"] = r["range"] = None
        if r["i"] < len(r["questions"]) and r["kid"]:
            q = r["questions"][r["i"]]
            if q["kind"] == "choice":
                r["shown"] = scoring.kid_options(q, random)
            else:
                r["range"] = scoring.kid_range(q["num"], random)

    def start(self, player, topic, level):
        topics = [topic] if topic in (*Q.TOPICS, "family") else list(Q.TOPICS)
        questions = Q.pick(topics, level if level in Q.LEVEL_WEIGHT else "mixed", ROUND, self.store.own(), self.store.off(),
                           self.store.seen(player["id"]), numbers=len(topics) > 1)
        return self._open(player, "solo", questions) if questions else (None, None)

    def daily_questions(self):
        day = today()
        row = self.store.one("SELECT questions FROM daily WHERE day=?", day)
        if not row:
            old = {k: 1.0 for r in self.store.all("SELECT questions FROM daily ORDER BY day DESC LIMIT 25")
                   for k in [q["key"] for q in json.loads(r["questions"])]}
            chosen = Q.pick(random.sample(Q.TOPICS, len(Q.TOPICS)), "mixed", DAILY, (), self.store.off(), old, numbers=True)
            self.store.run("INSERT OR IGNORE INTO daily(day,questions) VALUES(?,?)", day, json.dumps(chosen, ensure_ascii=False))
            row = self.store.one("SELECT questions FROM daily WHERE day=?", day)
        return json.loads(row["questions"])

    def start_daily(self, player):
        if self.store.daily_result(player["id"]):
            return None, None
        # the same day, started before and not finished: go on where it stopped
        for sid, r in self.rounds.items():
            if r["player"] == player["id"] and r["kind"] == "daily" and r["day"] == today() and r["i"] < len(r["questions"]):
                return sid, r
        sid, r = self._open(player, "daily", self.daily_questions())
        r["day"] = today()
        return sid, r

    def view(self, r, lang):
        if r["i"] >= len(r["questions"]):
            return None
        q = r["questions"][r["i"]]
        out = {"i": r["i"], "n": len(r["questions"]), "kind": q["kind"], "topic": q["topic"], "level": q["level"],
               "text": Q.in_lang(q["text"], lang), "image": q["image"], "double": False}
        if q["kind"] == "choice":
            out["options"] = [Q.in_lang(o, lang) for o in q["options"]]
            out["shown"] = r["shown"]
        else:
            n = q["num"]
            low, high = r["range"] or (n["min"], n["max"])
            out["num"] = {"min": low, "max": high, "step": n["step"], "unit": Q.in_lang(n["unit"], lang)}
        return out

    def answer(self, r, i, value, lang):
        """Returns the result of this answer, with the next question inside."""
        if i != r["i"] or r["i"] >= len(r["questions"]) or isinstance(value, bool) or not isinstance(value, (int, float)):
            return None
        q = r["questions"][r["i"]]
        if q["kind"] == "choice":
            ok = value == q["right"]
            gain, out = scoring.choice_points(ok, 0, 1, False), {"right": q["right"]}
        else:
            ok, gain = scoring.is_close(value, q["num"]), scoring.number_points(value, q["num"])
            out = {"answer": q["num"]["answer"]}
        r["points"] += gain
        r["correct"] += ok
        r["marks"].append(bool(ok))
        r["i"] += 1
        r["at"] = time.time()
        self._prepare(r)
        done = r["i"] >= len(r["questions"])
        if done:
            self._save(r)
        return {**out, "ok": bool(ok), "gain": gain, "points": r["points"], "correct": r["correct"], "marks": r["marks"],
                "fact": Q.in_lang(q.get("fact"), lang), "done": done, "total": len(r["questions"]),
                "next": self.view(r, lang)}

    def _save(self, r):
        self.store.mark_seen(r["player"], [q["key"] for q in r["questions"]])
        if r["kind"] == "daily" and self.store.daily_result(r["player"]):
            return
        self.store.save_game(r["kind"], [(r["player"], r["points"], r["correct"], len(r["questions"]), 0)])
