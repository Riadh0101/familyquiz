"""Rules of the game, checked without a browser. Run: see notes.md"""
import base64
import hashlib
import hmac
import io
import json
import os
import random
import tempfile
import time

os.environ.update(DATA_DIR=tempfile.mkdtemp(), QUIZ_PACE="0.05", ADMIN_PASSWORD="right-password", SECRET_KEY="k", PLATFORM_SSO_SECRET="sso")

import pytest
from PIL import Image
from starlette.testclient import TestClient

from app import main, questions as Q, scoring

J = {"content-type": "application/json"}


@pytest.fixture(scope="module")
def web():
    with TestClient(main.app) as c:
        yield c


@pytest.fixture(autouse=True)
def fresh_limits():
    for x in (main.new_names, main.new_rooms, main.wrong_codes, main.wrong_passwords, main.wrong_passwords_all, main.solo_starts):
        x.tries.clear()


def person(web, name, kid=False, lang="en", avatar="cat"):
    r = web.post("/api/players", json={"name": name, "avatar": avatar, "kid": kid, "lang": lang, "mine": True})
    assert r.status_code == 200, r.text
    return r.json()


def login(web):
    assert web.post("/api/admin/login", json={"password": "right-password"}).status_code == 200


# ---------- the question bank ----------
def test_bank_is_complete():
    assert len(Q.CHOICE) >= 200
    for q in Q.CHOICE.values():
        assert len(q["options"]) == 4, q["text"]["en"]
        for l in Q.LANGS:
            assert q["text"][l]
            assert len({o[l] for o in q["options"]}) == 4, (l, q["text"]["en"])
    for q in Q.NUMBER.values():
        n = q["num"]
        assert n["min"] < n["answer"] < n["max"] and n["step"] > 0


def test_arabic_texts_are_arabic():
    for q in (*Q.CHOICE.values(), *Q.NUMBER.values(), *Q.VOTE.values()):
        assert any("\u0600" <= ch <= "\u06ff" for ch in q["text"]["ar"]), q["text"]


@pytest.mark.parametrize("level", ["easy", "mixed", "hard"])
@pytest.mark.parametrize("count", [5, 10, 15, 20])
def test_pick(level, count):
    for seed in range(40):
        r = Q.pick([*Q.TOPICS, "family"], level, count, numbers=True, votes=True, rng=random.Random(seed))
        assert len(r) == count and len({q["key"] for q in r}) == count
        assert r[0]["kind"] == r[-1]["kind"] == "choice"      # special rounds are never first or last
        for q in r:
            if q["kind"] == "choice":
                assert 0 <= q["right"] < len(q["options"])


def test_right_answer_moves_with_the_shuffle():
    for seed in range(60):
        for q in Q.pick(["animals", "flags"], "mixed", 10, rng=random.Random(seed)):
            if q["key"] in Q.CHOICE:
                assert q["options"][q["right"]] == Q.CHOICE[q["key"]]["options"][0]
            elif q["key"].startswith("flag:"):
                assert q["options"][q["right"]] == Q.COUNTRIES[q["key"][5:]]["name"]


def test_new_questions_come_before_old_ones():
    first = Q.pick(["food"], "mixed", 10, rng=random.Random(1))
    seen = {q["key"]: time.time() for q in first}
    second = Q.pick(["food"], "mixed", 10, seen=seen, rng=random.Random(2))
    assert not {q["key"] for q in first} & {q["key"] for q in second}


# ---------- points ----------
def test_points():
    assert scoring.choice_points(True, 0, 20, True) == 150
    assert scoring.choice_points(True, 20, 20, True) == 100
    assert scoring.choice_points(True, 19, 20, False) == 100
    assert scoring.choice_points(False, 0, 20, True) == 0
    num = {"min": 0, "max": 100, "answer": 50, "step": 1}
    assert scoring.number_points(50, num) == 100 and scoring.number_points(80, num) == 0 and scoring.number_points(65, num) == 50


def test_kids_help():
    rng = random.Random(5)
    for q in Q.CHOICE.values():
        shown = scoring.kid_options(q, rng)
        assert len(shown) == 2 and q["right"] in shown
    for q in Q.NUMBER.values():
        for _ in range(50):
            low, high = scoring.kid_range(q["num"], rng)
            assert q["num"]["min"] <= low < q["num"]["answer"] <= high <= q["num"]["max"], q["text"]["en"]


def test_everybody_gets_an_award():
    people = [{"id": i, "score": 100 * i, "correct": i, "best_streak": i, "closest": 0, "votes_got": 0, "votes_hit": 0, "jumps": 0, "pace": None} for i in range(9)]
    got = scoring.awards(people)
    assert set(got) == set(range(9)) and got[8] == "winner"


# ---------- players ----------
def test_names(web):
    a = person(web, "  Nour  ")
    assert a["name"] == "Nour"
    r = web.post("/api/players", json={"name": "NOUR", "avatar": "cat"})
    assert r.status_code == 409 and r.json()["error"] == "name_known"
    assert person(web, "nour")["id"] == a["id"] and not person(web, "nour")["kid"]
    assert person(web, "nour", kid=True)["kid"] and person(web, "nour")["kid"]      # a child stays a child
    for bad in ("", "   ", "admin", "SuperAdmin", "\u200b"):
        assert web.post("/api/players", json={"name": bad, "avatar": "cat"}).status_code == 400
    assert web.post("/api/players", json={"name": "Zed", "avatar": "<svg>"}).status_code == 400


def test_a_wrong_token_is_nobody(web):
    a = person(web, "Token")
    assert web.get("/api/me", headers={"x-player": a["token"]}).status_code == 200
    for bad in ("", "p1", a["token"][:-1] + "x", "p999." + a["token"].split(".")[1], "é.é"):
        assert web.get("/api/me", headers={"x-player": bad.encode()}).status_code == 401


# ---------- live ----------
def say(ws, **msg):
    ws.send_text(json.dumps(msg))


def until(ws, test, tries=400):
    for _ in range(tries):
        m = ws.receive_json()
        if test(m):
            return m
    raise AssertionError("did not happen")


def phase(name):
    return lambda m: m.get("t") == "state" and m["phase"] == name


def room(web, **settings):
    return web.post("/api/rooms", json={"settings": {"count": 5, **settings}}).json()


def test_a_whole_game(web):
    r = room(web, topics=["animals", "food"], numbers=True, votes=False)
    a, b = person(web, "Amal"), person(web, "Badr", kid=True, lang="ar")
    with web.websocket_connect("/live") as tv, web.websocket_connect("/live") as wa, web.websocket_connect("/live") as wb:
        say(tv, code=r["code"], screen=True, host=r["host"])
        say(wa, code=r["code"], token=a["token"], device="A", lang="en")
        say(wb, code=r["code"], token=b["token"], device="B", lang="ar")
        until(tv, lambda m: phase("lobby")(m) and len(m["players"]) == 2)
        say(wb, t="start")                      # the second player may not start
        say(wa, t="start")                      # the first player may
        for i in range(5):
            mb = until(wb, lambda m: phase("answer")(m) and m["q"]["i"] == i)
            ma = until(wa, lambda m: phase("answer")(m) and m["q"]["i"] == i)
            right = main.hub.rooms[r["code"]].questions[i]
            assert "result" not in ma and '"right"' not in json.dumps(ma) and '"answer": ' + str(right.get("num", {}).get("answer", "none")) not in json.dumps(ma)
            if ma["q"]["kind"] == "choice":
                assert mb["q"]["options"] != ma["q"]["options"] or ma["q"]["options"][0].isdigit()
                assert len(mb["me"]["shown"]) == 2 and ma["me"]["shown"] is None
                hidden = next(x for x in range(4) if x not in mb["me"]["shown"])
                say(wb, t="answer", i=i, v=hidden)                 # a hidden answer does not count
                say(wa, t="answer", i=i, v=99)
                say(wa, t="answer", i=i, v="1")
                say(wa, t="answer", i=i, v=right["right"])
                say(wa, t="answer", i=i, v=(right["right"] + 1) % 4)     # only the first answer counts
                say(wb, t="answer", i=i, v=next(x for x in mb["me"]["shown"] if x != right["right"]))
            else:
                say(wa, t="answer", i=i, v=right["num"]["answer"])
                say(wb, t="answer", i=i, v=mb["me"]["range"][0])
            m = until(wa, lambda m: phase("reveal")(m) and m["q"]["i"] == i)
            me = next(p for p in m["players"] if p["id"] == a["id"])
            assert me["ok"] and me["gain"] >= (200 if i == 4 else 100)
        m = until(tv, phase("final"))
        assert m["players"][0]["name"] == "Amal" and m["players"][0]["rank"] == 1 and set(m["awards"]) == {str(a["id"]), str(b["id"])}
    board = web.get("/api/ranking", headers={"x-player": a["token"]}).json()["all"]
    amal = next(p for p in board if p["name"] == "Amal")
    assert amal["trophies"] == 1 and amal["points"] >= 600


def test_family_vote(web):
    r = room(web, topics=["food"], numbers=False, votes=True)
    people = [person(web, f"V{i}") for i in range(3)]
    socks = [web.websocket_connect("/live") for _ in people]
    for s in socks:
        s.__enter__()
    try:
        for s, p in zip(socks, people):
            say(s, code=r["code"], token=p["token"], device=p["name"])
        until(socks[0], lambda m: m.get("t") == "state" and len(m["players"]) == 3)
        say(socks[0], t="start")
        m = until(socks[0], lambda m: phase("answer")(m) and m["q"]["kind"] == "vote", 900)
        star, other, i = people[2]["id"], people[0]["id"], m["q"]["i"]
        for s, v in zip(socks, (star, star, other)):
            say(s, t="answer", i=i, v=12345678)      # not a person of this game
            say(s, t="answer", i=i, v=v)
        m = until(socks[1], lambda m: phase("reveal")(m) and m["q"]["kind"] == "vote", 900)
        assert m["result"]["top"] == [star]
        assert {p["name"]: p["gain"] for p in m["players"]} == {"V0": 100, "V1": 100, "V2": 0}
    finally:
        for s in socks:
            s.__exit__(None, None, None)


def test_who_may_come_in(web):
    r = room(web)
    a = person(web, "Lea")
    for hello, error in [({"code": "0000", "token": a["token"]}, "no_room"), ({"code": r["code"], "token": "p1.x"}, "no_player"),
                         ({"code": r["code"], "screen": True, "host": "guess"}, "not_host"), ({"code": r["code"], "screen": True}, "not_host")]:
        with web.websocket_connect("/live") as ws:
            say(ws, **hello)
            assert ws.receive_json()["error"] == error
    with web.websocket_connect("/live") as one, web.websocket_connect("/live") as two:
        say(one, code=r["code"], token=a["token"], device="phone 1")
        until(one, phase("lobby"))
        say(two, code=r["code"], token=a["token"], device="phone 2")
        assert two.receive_json()["error"] == "name_live"
    with pytest.raises(Exception):
        with web.websocket_connect("/live", headers={"origin": "https://bad.example"}) as ws:
            ws.receive_json()


def test_only_the_boss_controls(web):
    r = room(web)
    a, b = person(web, "Boss"), person(web, "Guest")
    with web.websocket_connect("/live") as wa, web.websocket_connect("/live") as wb:
        say(wa, code=r["code"], token=a["token"], device="1", host=r["host"])
        assert until(wa, phase("lobby"))["boss"]
        say(wb, code=r["code"], token=b["token"], device="2")
        assert not until(wb, lambda m: m.get("t") == "state" and len(m["players"]) == 2)["boss"]
        for t in ("start", "close", "next", "end"):
            say(wb, t=t)
        say(wb, t="kick", id=a["id"])
        say(wb, t="settings", v={"count": 20})
        say(wb, t="ping")
        until(wb, lambda m: m["t"] == "pong")
        live = main.hub.rooms[r["code"]]
        assert live.phase == "lobby" and len(live.players) == 2 and live.settings["count"] == 5
        say(wa, t="kick", id=b["id"])
        until(wb, lambda m: m["t"] == "kicked")


def test_bad_messages_do_not_break_the_room(web):
    r = room(web)
    a = person(web, "Oops")
    for junk in ("[]", "{", "5", '{"t":null}', '{"t":"settings","v":"x"}', '{"t":"answer","i":{},"v":[]}', '{"t":"settings","v":{"topics":5}}', '{"t":"kick","id":[]}', '{"t":"lang","v":[]}', '{"t":"settings","v":{"level":[],"count":{},"speed":{}}}', "x" * 3000):
        with web.websocket_connect("/live") as ws:
            say(ws, code=r["code"], token=a["token"], device="1", host=r["host"])
            until(ws, phase("lobby"))
            ws.send_text(junk)
    with web.websocket_connect("/live") as ws:
        say(ws, code=r["code"], token=a["token"], device="1", host=r["host"])
        assert until(ws, phase("lobby"))["boss"]


# ---------- alone ----------
def test_solo_and_daily(web):
    a = person(web, "Solo")
    h = {"x-player": a["token"]}
    r = web.post("/api/solo", json={"topic": "animals", "level": "easy"}, headers=h).json()
    assert '"right"' not in json.dumps(r)
    state = main.solo.rounds[r["sid"]]
    for i in range(10):
        out = web.post(f"/api/solo/{r['sid']}", json={"i": i, "v": state["questions"][i]["right"]}, headers=h).json()
        assert out["ok"]
    assert out["done"] and out["correct"] == 10 and out["points"] == 1000
    assert web.post(f"/api/solo/{r['sid']}", json={"i": 10, "v": 0}, headers=h).status_code == 400
    other = person(web, "Other")
    assert web.post(f"/api/solo/{r['sid']}", json={"i": 0, "v": 0}, headers={"x-player": other["token"]}).status_code == 404
    d = web.post("/api/solo", json={"daily": True}, headers=h).json()
    again = web.post("/api/solo", json={"daily": True}, headers=h).json()
    assert again["sid"] == d["sid"]                           # closing the page is no second try
    d2 = web.post("/api/solo", json={"daily": True}, headers={"x-player": other["token"]}).json()
    assert d2["next"]["text"] == d["next"]["text"]            # the same for everybody
    for i in range(d["total"]):
        q = main.solo.rounds[d["sid"]]["questions"][i]
        out = web.post(f"/api/solo/{d['sid']}", json={"i": i, "v": q["right"] if q["kind"] == "choice" else q["num"]["answer"]}, headers=h).json()
    assert out["done"]
    assert web.post("/api/solo", json={"daily": True}, headers=h).status_code == 409
    assert web.get("/api/me", headers=h).json()["stats"]["days"] == 1


# ---------- admin ----------
def test_admin_is_closed(web):
    web.cookies.clear()
    for method, path in [("get", "overview"), ("post", "questions"), ("put", "questions/1"), ("delete", "questions/1"), ("post", "switch"), ("post", "photo"), ("patch", "players/1"), ("delete", "players/1")]:
        assert getattr(web, method)(f"/api/admin/{path}").status_code == 401, path
    web.cookies.set("fq_admin", "admin:99999999999.bad")
    assert web.get("/api/admin/overview").status_code == 401
    web.cookies.clear()
    codes = [web.post("/api/admin/login", json={"password": "x"}).status_code for _ in range(10)]
    assert codes == [403] * 8 + [429] * 2
    assert web.post("/api/admin/login", json={"password": "right-password"}).status_code == 429     # locked for a while


def ticket(**change):
    data = {"user": "SuperAdmin", "target": "familyquiz", "exp": time.time() + 60, "jti": str(random.random()), **change}
    p = base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=")
    return (p + b"." + base64.urlsafe_b64encode(hmac.new(b"sso", p, hashlib.sha256).digest()).rstrip(b"=")).decode()


def test_portal_ticket(web):
    def inside(t):
        web.cookies.clear()
        web.get("/superadmin", params={"sso": t}, follow_redirects=False)
        return web.get("/api/admin/overview").status_code == 200
    good = ticket()
    assert inside(good) and not inside(good)                  # works one time only
    assert not inside(ticket(exp=time.time() - 1)) and not inside(ticket(target="rentflow")) and not inside(good[:-2] + "xx") and not inside("a.b") and not inside("")
    web.cookies.clear()


def test_own_questions(web):
    login(web)
    ok = {"text": {"ar": "من هذا؟"}, "options": [{"ar": "جدي"}, {"ar": "عمي"}, {}, {}], "topic": "family", "level": 1}
    img = Image.new("RGB", (3000, 2000), "red")
    exif = img.getexif()
    exif[0x010F] = "SecretPhone"
    raw = io.BytesIO()
    img.save(raw, "JPEG", exif=exif)
    photo = web.post("/api/admin/photo", content=raw.getvalue(), headers={"content-type": "image/jpeg"}).json()["photo"]
    stored = (main.PHOTOS / photo).read_bytes()
    assert b"SecretPhone" not in stored and max(Image.open(io.BytesIO(stored)).size) <= 1280
    assert web.get(f"/photos/{photo}").status_code == 200
    for bad in (b"<svg onload=alert(1)>", b"", b"GIF89a"):
        assert web.post("/api/admin/photo", content=bad, headers={"content-type": "image/png"}).status_code == 400
    qid = web.post("/api/admin/questions", json={**ok, "photo": photo}).json()["id"]
    assert web.post("/api/admin/questions", json={**ok, "photo": "../family-quiz.db"}).json()["error"] == "bad_photo"
    assert web.post("/api/admin/questions", json={**ok, "text": {}}).json()["error"] == "missing_text"
    assert web.post("/api/admin/questions", json={**ok, "options": [{}, {"ar": "x"}, {"ar": "y"}]}).json()["error"] == "missing_options"
    assert web.post("/api/admin/questions", json={**ok, "options": [{"ar": "x"}, {"ar": " X "}]}).json()["error"] == "same_options"
    q = next(q for q in Q.pick(["family"], "mixed", 5, main.store.own()) if q["key"] == f"own:{qid}")
    assert Q.in_lang(q["text"], "fr") == "من هذا؟" and Q.in_lang(q["options"][q["right"]], "en") == "جدي"
    assert web.delete(f"/api/admin/questions/{qid}").status_code == 200 and not (main.PHOTOS / photo).exists()


def test_switch_off(web):
    login(web)
    key = next(k for k, q in Q.CHOICE.items() if q["topic"] == "food")
    web.post("/api/admin/switch", json={"key": key, "on": False})
    assert key not in {k for k, _ in Q.catalogue((), main.store.off())["food"]}
    web.post("/api/admin/switch", json={"key": key, "on": True})
    assert key in {k for k, _ in Q.catalogue((), main.store.off())["food"]}


def test_pages_and_headers(web):
    for path in ("/", "/admin", "/j/1234", "/tv/1234", "/qr", "/qr/1234", "/api/health", "/static/js/main.js", "/robots.txt"):
        r = web.get(path)
        assert r.status_code == 200 and "default-src 'self'" in r.headers["content-security-policy"], path
    assert web.get("/static/../main.py").status_code == 404 and web.get("/photos/..%2ffamily-quiz.db").status_code == 404
    for old in ("/login", "/quiz", "/admin/dashboard"):
        assert web.get(old, follow_redirects=False).status_code == 301
