"""Everything that is kept: players, results, own questions. One SQLite file."""
import json
import re
import sqlite3
import time
import unicodedata
from datetime import datetime, timedelta, timezone

SCHEMA = """
CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, avatar TEXT NOT NULL,
  kid INTEGER NOT NULL DEFAULT 0, lang TEXT NOT NULL DEFAULT 'en', created REAL NOT NULL, last REAL NOT NULL);
CREATE TABLE IF NOT EXISTS games (
  id INTEGER PRIMARY KEY, kind TEXT NOT NULL, day TEXT NOT NULL, created REAL NOT NULL, players INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS results (
  game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
  player_id INTEGER NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  points INTEGER NOT NULL, correct INTEGER NOT NULL, total INTEGER NOT NULL, trophy INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (game_id, player_id));
CREATE INDEX IF NOT EXISTS results_player ON results(player_id);
CREATE TABLE IF NOT EXISTS own_questions (
  id INTEGER PRIMARY KEY, topic TEXT NOT NULL, level INTEGER NOT NULL, text TEXT NOT NULL, options TEXT NOT NULL,
  fact TEXT, photo TEXT, active INTEGER NOT NULL DEFAULT 1, created REAL NOT NULL);
CREATE TABLE IF NOT EXISTS switched_off (key TEXT PRIMARY KEY);
CREATE TABLE IF NOT EXISTS daily (day TEXT PRIMARY KEY, questions TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS seen (who INTEGER NOT NULL, key TEXT NOT NULL, at REAL NOT NULL, PRIMARY KEY (who, key));
"""


def name_key(name):
    """'  Sara ' and 'SARA' are the same person."""
    return re.sub(r"\s+", " ", unicodedata.normalize("NFKC", name)).strip().casefold()


def clean_name(name):
    name = "".join(ch for ch in str(name or "") if unicodedata.category(ch)[0] != "C")
    return re.sub(r"\s+", " ", name).strip()[:16].strip()


def today():
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


class Store:
    def __init__(self, path):
        self.db = sqlite3.connect(path, check_same_thread=False, isolation_level=None)
        self.db.row_factory = sqlite3.Row
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA foreign_keys=ON")
        self.db.executescript(SCHEMA)

    def all(self, sql, *args):
        return [dict(r) for r in self.db.execute(sql, args)]

    def one(self, sql, *args):
        row = self.db.execute(sql, args).fetchone()
        return dict(row) if row else None

    def run(self, sql, *args):
        return self.db.execute(sql, args)

    # ----- players -----
    def player(self, pid):
        return self.one("SELECT * FROM players WHERE id=?", pid)

    def player_named(self, name):
        return self.one("SELECT * FROM players WHERE name_key=?", name_key(name))

    def add_player(self, name, avatar, kid, lang):
        now = time.time()
        cur = self.run("INSERT INTO players(name,name_key,avatar,kid,lang,created,last) VALUES(?,?,?,?,?,?,?)",
                       name, name_key(name), avatar, int(kid), lang, now, now)
        return self.player(cur.lastrowid)

    def change_player(self, pid, **values):
        if "name" in values:
            values["name_key"] = name_key(values["name"])
        values["last"] = time.time()
        fields = ",".join(f"{k}=?" for k in values)  # keys come from our own code only
        self.run(f"UPDATE players SET {fields} WHERE id=?", *values.values(), pid)
        return self.player(pid)

    def delete_player(self, pid):
        self.run("DELETE FROM seen WHERE who=?", pid)
        self.run("DELETE FROM players WHERE id=?", pid)

    # ----- results -----
    def save_game(self, kind, results):
        """results: [(player_id, points, correct, total, trophy)]"""
        known = [r for r in results if self.player(r[0])]
        if not known:
            return
        self.run("BEGIN")
        try:
            gid = self.run("INSERT INTO games(kind,day,created,players) VALUES(?,?,?,?)",
                           kind, today(), time.time(), len(known)).lastrowid
            for r in known:
                self.run("INSERT INTO results(game_id,player_id,points,correct,total,trophy) VALUES(?,?,?,?,?,?)", gid, *r)
            self.run("COMMIT")
        except Exception:
            self.run("ROLLBACK")
            raise

    def ranking(self, period):
        since = time.time() - 7 * 86400 if period == "week" else 0
        return self.all("""SELECT p.id, p.name, p.avatar, SUM(r.points) points, SUM(r.trophy) trophies, COUNT(*) games
            FROM results r JOIN games g ON g.id=r.game_id JOIN players p ON p.id=r.player_id
            WHERE g.kind IN ('live','daily') AND g.created>=? GROUP BY p.id
            HAVING SUM(r.points)>0 OR SUM(r.trophy)>0
            ORDER BY trophies DESC, points DESC, p.name LIMIT 50""", since)

    def stats(self, pid):
        s = self.one("""SELECT COUNT(*) games, COALESCE(SUM(r.points),0) points, COALESCE(SUM(r.trophy),0) trophies,
            COALESCE(SUM(r.correct),0) correct, COALESCE(SUM(r.total),0) total
            FROM results r WHERE r.player_id=?""", pid)
        days = {r["day"] for r in self.all("""SELECT DISTINCT g.day FROM results r JOIN games g ON g.id=r.game_id
            WHERE r.player_id=? AND g.kind='daily'""", pid)}
        day = datetime.now(timezone.utc).date()
        if day.isoformat() not in days:
            day -= timedelta(days=1)
        streak = 0
        while day.isoformat() in days:
            streak += 1
            day -= timedelta(days=1)
        return {**s, "days": streak}

    def daily_result(self, pid):
        return self.one("""SELECT r.points, r.correct, r.total FROM results r JOIN games g ON g.id=r.game_id
            WHERE g.kind='daily' AND g.day=? AND r.player_id=?""", today(), pid)

    def daily_board(self):
        return self.all("""SELECT p.id, p.name, p.avatar, r.points, r.correct, r.total FROM results r
            JOIN games g ON g.id=r.game_id JOIN players p ON p.id=r.player_id
            WHERE g.kind='daily' AND g.day=? ORDER BY r.points DESC, g.created LIMIT 50""", today())

    # ----- questions -----
    def own(self, active_only=True):
        out = []
        for r in self.all("SELECT * FROM own_questions" + (" WHERE active=1" if active_only else "") + " ORDER BY id DESC"):
            out.append({"key": f"own:{r['id']}", "id": r["id"], "topic": r["topic"], "level": r["level"], "kind": "choice",
                        "text": json.loads(r["text"]), "options": json.loads(r["options"]), "right": 0,
                        "fact": json.loads(r["fact"]) if r["fact"] else None,
                        "image": {"photo": r["photo"]} if r["photo"] else None, "active": bool(r["active"])})
        return out

    def off(self):
        return [r["key"] for r in self.all("SELECT key FROM switched_off")]

    def seen(self, who):
        return {r["key"]: r["at"] for r in self.all("SELECT key, at FROM seen WHERE who=?", who)}

    def mark_seen(self, who, keys):
        now = time.time()
        self.db.executemany("INSERT INTO seen(who,key,at) VALUES(?,?,?) ON CONFLICT(who,key) DO UPDATE SET at=excluded.at",
                            [(who, k, now) for k in keys])
