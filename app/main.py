"""Basira Family Quiz: web pages, small JSON API and the live game connection."""
import asyncio
import base64
import contextlib
import hashlib
import hmac
import io
import json
import os
import secrets
import time
from pathlib import Path
from urllib.parse import urlsplit

import qrcode
import qrcode.image.svg
from PIL import Image, ImageOps
from starlette.applications import Starlette
from starlette.middleware import Middleware
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import FileResponse, JSONResponse, RedirectResponse, Response
from starlette.routing import Mount, Route, WebSocketRoute
from starlette.staticfiles import StaticFiles
from starlette.websockets import WebSocketDisconnect

from . import questions as Q
from .rooms import Conn, Hub
from .solo import Solo
from .store import Store, clean_name, name_key

HERE = Path(__file__).parent
DATA = Path(os.environ.get("DATA_DIR", HERE.parent / "data"))
PHOTOS = DATA / "photos"
PRODUCTION = os.environ.get("QUIZ_ENV") == "production"
APP_URL = os.environ.get("APP_URL", "").rstrip("/")
SECRET = (os.environ.get("SECRET_KEY") or secrets.token_hex(32)).encode()
SSO_SECRET = os.environ.get("PLATFORM_SSO_SECRET", "")
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "")      # empty = password login is closed
ADMIN_HOURS = 8
AVATARS = {"lion", "cat", "camel", "fox", "rabbit", "panda", "bear", "koala",
           "owl", "penguin", "chick", "frog", "monkey", "elephant", "octopus", "dino"}
RESERVED = {"admin", "superadmin"}

for folder in (DATA, PHOTOS):
    folder.mkdir(parents=True, exist_ok=True)
store = Store(DATA / "family-quiz.db")
hub = Hub(store)
solo = Solo(store)


# ---------- helpers ----------
class Problem(Exception):
    def __init__(self, code, status=400, **extra):
        self.code, self.status, self.extra = code, status, extra


def sign(text):
    mac = hmac.new(SECRET, text.encode(), hashlib.sha256).digest()
    return f"{text}.{base64.urlsafe_b64encode(mac).rstrip(b'=').decode()}"


def unsign(token):
    text, _, _ = str(token or "").rpartition(".")
    return text if text and hmac.compare_digest(sign(text).encode(), str(token).encode()) else None


class Limiter:
    """At most `count` tries in `seconds` for each key."""

    def __init__(self, count, seconds):
        self.count, self.seconds, self.tries = count, seconds, {}

    def left(self, key):
        now = time.time()
        if len(self.tries) > 5000:
            self.tries = {k: v for k, v in self.tries.items() if v[-1] > now - self.seconds}
        self.tries[key] = [t for t in self.tries.get(key, []) if t > now - self.seconds] or [0.0]
        return self.count - sum(1 for t in self.tries[key] if t)

    def use(self, key):
        if self.left(key) <= 0:
            raise Problem("too_many", 429)
        self.tries[key].append(time.time())


new_names = Limiter(80, 3600)
new_rooms = Limiter(40, 3600)
wrong_codes = Limiter(40, 600)
wrong_passwords = Limiter(8, 900)
wrong_passwords_all = Limiter(60, 900)
solo_starts = Limiter(200, 3600)


def ip(conn):
    return conn.client.host if conn.client else "?"


async def body(request, limit=20_000):
    if "application/json" not in request.headers.get("content-type", ""):
        raise Problem("bad_request")
    raw = b""
    async for part in request.stream():
        raw += part
        if len(raw) > limit:
            raise Problem("too_big", 413)
    try:
        data = json.loads(raw)
    except ValueError:
        raise Problem("bad_request")
    if not isinstance(data, dict):
        raise Problem("bad_request")
    return data


def player_from(token):
    text = unsign(token)
    return store.player(int(text[1:])) if text and text.startswith("p") else None


def need_player(request):
    p = player_from(request.headers.get("x-player"))
    if not p:
        raise Problem("no_player", 401)
    return p


def lang_of(value, fallback="en"):
    return value if value in Q.LANGS else fallback


def profile(p):
    return {"id": p["id"], "name": p["name"], "avatar": p["avatar"], "kid": bool(p["kid"]), "lang": p["lang"],
            "token": sign(f"p{p['id']}"), "stats": store.stats(p["id"]), "daily": store.daily_result(p["id"])}


def base_url(request):
    return APP_URL or f"{request.url.scheme}://{request.url.netloc}"


def api(fn):
    async def run(request):
        try:
            out = await fn(request)
        except Problem as e:
            return JSONResponse({"error": e.code, **e.extra}, e.status)
        return out if isinstance(out, Response) else JSONResponse(out, headers={"Cache-Control": "no-store"})
    return run


# ---------- players ----------
@api
async def add_player(request):
    d = await body(request)
    name, avatar = clean_name(d.get("name")), d.get("avatar")
    if not name or name_key(name) in RESERVED:
        raise Problem("bad_name")
    known = store.player_named(name)
    if known:
        if not d.get("mine"):
            raise Problem("name_known", 409, name=known["name"], avatar=known["avatar"])
        values = {"lang": lang_of(d.get("lang"), known["lang"])}
        if d.get("kid") is True:
            values["kid"] = 1
        return profile(store.change_player(known["id"], **values))
    if avatar not in AVATARS:
        raise Problem("bad_avatar")
    new_names.use(ip(request))
    return profile(store.add_player(name, avatar, bool(d.get("kid")), lang_of(d.get("lang"))))


@api
async def me(request):
    p = need_player(request)
    if request.method == "PATCH":
        d, values = await body(request), {}
        if "name" in d:
            name = clean_name(d["name"])
            other = store.player_named(name) if name else None
            if not name or name_key(name) in RESERVED:
                raise Problem("bad_name")
            if other and other["id"] != p["id"]:
                raise Problem("name_known", 409, name=other["name"], avatar=other["avatar"])
            values["name"] = name
        if d.get("avatar") in AVATARS:
            values["avatar"] = d["avatar"]
        if "kid" in d:
            values["kid"] = int(bool(d["kid"]))
        if d.get("lang") in Q.LANGS:
            values["lang"] = d["lang"]
        p = store.change_player(p["id"], **values)
    return profile(p)


@api
async def ranking(request):
    need_player(request)
    return {"week": store.ranking("week"), "all": store.ranking("all"), "daily": store.daily_board()}


@api
async def topics(request):
    cat = Q.catalogue(store.own(), store.off())
    return {"topics": {t: len(k) for t, k in cat.items()}}


# ---------- playing alone ----------
@api
async def solo_start(request):
    p, d = need_player(request), await body(request)
    solo_starts.use(ip(request))
    if d.get("daily"):
        sid, r = solo.start_daily(p)
        if not sid:
            raise Problem("daily_done", 409)
    else:
        sid, r = solo.start(p, d.get("topic"), d.get("level"))
        if not sid:
            raise Problem("no_questions", 409)
    return {"sid": sid, "points": r["points"], "marks": r["marks"], "correct": r["correct"],
            "total": len(r["questions"]), "next": solo.view(r, lang_of(d.get("lang"), p["lang"]))}


@api
async def solo_answer(request):
    p, d = need_player(request), await body(request)
    r = solo.rounds.get(request.path_params["sid"])
    if not r or r["player"] != p["id"]:
        raise Problem("round_gone", 404)
    lang = lang_of(d.get("lang"), p["lang"])
    if d.get("look"):      # the page changed its language: the same question again
        return {"next": solo.view(r, lang)}
    out = solo.answer(r, d.get("i"), d.get("v"), lang)
    if not out:
        raise Problem("bad_request")
    return out


# ---------- live rooms ----------
@api
async def add_room(request):
    d = await body(request)
    new_rooms.use(ip(request))
    room = hub.create(d.get("settings") if isinstance(d.get("settings"), dict) else {}, lang_of(d.get("lang")))
    if not room:
        raise Problem("too_many", 429)
    return {"code": room.code, "host": room.host}


@api
async def get_room(request):
    code = request.path_params["code"]
    if code not in hub.rooms:
        wrong_codes.use(ip(request))
        raise Problem("no_room", 404)
    return {"code": code, "phase": hub.rooms[code].phase}


def qr_svg(text):
    qr = qrcode.QRCode(border=1, error_correction=qrcode.constants.ERROR_CORRECT_M)
    qr.add_data(text)
    out = io.BytesIO()
    qr.make_image(image_factory=qrcode.image.svg.SvgPathFillImage).save(out)
    return Response(out.getvalue(), media_type="image/svg+xml", headers={"Cache-Control": "max-age=3600"})


async def qr_app(request):
    return qr_svg(base_url(request))


async def qr_room(request):
    return qr_svg(f"{base_url(request)}/j/{request.path_params['code']}")


async def live(ws):
    """One phone or one big screen. First message says who it is, then it plays."""
    origin = urlsplit(ws.headers.get("origin", "")).netloc
    if origin and origin != ws.headers.get("host"):
        await ws.close(4403)
        return
    await ws.accept()
    room = conn = writer = None
    try:
        hello = json.loads(await asyncio.wait_for(ws.receive_text(), 10))
        room = hub.rooms.get(str(hello.get("code")))
        if not room:
            await ws.send_text('{"t":"error","error":"no_room"}')
            return
        host = bool(hello.get("host")) and hmac.compare_digest(str(hello["host"]).encode(), room.host.encode())
        player = None
        if hello.get("screen"):
            if not host:
                await ws.send_text('{"t":"error","error":"not_host"}')
                return
        else:
            row = player_from(hello.get("token"))
            if not row:
                await ws.send_text('{"t":"error","error":"no_player"}')
                return
            player, problem = hub.join(room, row, str(hello.get("device"))[:64])
            if problem:
                await ws.send_text(json.dumps({"t": "error", "error": problem}))
                return
        conn = Conn(ws, room, player, host, lang_of(hello.get("lang")))
        room.attach(conn)
        writer = asyncio.create_task(conn.writer())
        reader = asyncio.create_task(listen(ws, room, conn))
        done, _ = await asyncio.wait({writer, reader}, return_when=asyncio.FIRST_COMPLETED)
        reader.cancel()
        for task in done:
            task.exception()      # a broken line is normal: the phone comes back by itself
    except (WebSocketDisconnect, asyncio.TimeoutError, ValueError, AttributeError, RuntimeError):
        pass
    finally:
        if conn:
            conn.closed = True
            room.detach(conn)
        if writer:
            writer.cancel()
        with contextlib.suppress(Exception):
            await ws.close()


async def listen(ws, room, conn):
    count, since = 0, time.time()
    while True:
        text = await asyncio.wait_for(ws.receive_text(), 60)     # the page sends a ping every 20 seconds
        if time.time() - since > 10:
            count, since = 0, time.time()
        count += 1
        if len(text) > 2000 or count > 120:
            return
        msg = json.loads(text)
        if isinstance(msg, dict):
            await room.handle(conn, msg)


# ---------- admin ----------
used_tickets = {}


def ticket_ok(token):
    """The signed one-minute ticket from the central SuperAdmin Portal."""
    if not SSO_SECRET or not token or token.count(".") != 1:
        return False
    data, sig = token.split(".")
    good = base64.urlsafe_b64encode(hmac.new(SSO_SECRET.encode(), data.encode(), hashlib.sha256).digest()).rstrip(b"=")
    if not hmac.compare_digest(sig.encode(), good):
        return False
    try:
        info = json.loads(base64.urlsafe_b64decode(data + "=" * (-len(data) % 4)))
        now, exp, jti = time.time(), float(info.get("exp", 0)), info.get("jti")
    except (ValueError, TypeError, AttributeError):
        return False
    if exp < now or info.get("target") not in ("familyquiz", "quiz") or not jti or jti in used_tickets:
        return False
    for old in [k for k, v in used_tickets.items() if v < now]:
        del used_tickets[old]
    used_tickets[jti] = exp
    return True


def let_in(response):
    until = int(time.time() + ADMIN_HOURS * 3600)
    response.set_cookie("fq_admin", sign(f"admin:{until}"), max_age=ADMIN_HOURS * 3600, httponly=True,
                        samesite="lax", secure=PRODUCTION, path="/")
    return response


def is_admin(request):
    text = unsign(request.cookies.get("fq_admin"))
    return bool(text and text.startswith("admin:") and int(text[6:]) > time.time())


def admin(fn):
    @api
    async def run(request):
        if not is_admin(request):
            raise Problem("no_admin", 401)
        return await fn(request)
    return run


async def superadmin(request):
    response = RedirectResponse("/admin", 303)
    return let_in(response) if ticket_ok(request.query_params.get("sso", "")) else response


@api
async def admin_login(request):
    d = await body(request)
    who = ip(request)
    if wrong_passwords.left(who) <= 0 or wrong_passwords_all.left("all") <= 0:
        raise Problem("too_many", 429)
    given = str(d.get("password") or "")
    if not ADMIN_PASSWORD or not hmac.compare_digest(given.encode(), ADMIN_PASSWORD.encode()):
        wrong_passwords.use(who)
        wrong_passwords_all.use("all")
        raise Problem("wrong_password", 403)
    return let_in(JSONResponse({"ok": True}))


@api
async def admin_logout(request):
    await body(request)
    response = JSONResponse({"ok": True})
    response.delete_cookie("fq_admin", path="/")
    return response


@admin
async def admin_overview(request):
    off = set(store.off())
    bank = [{"key": q["key"], "topic": q["topic"], "level": q["level"], "kind": q["kind"], "text": q["text"],
             "right": (q["options"][0] if q["kind"] == "choice" else
                       {l: f"{q['num']['answer']} {Q.in_lang(q['num']['unit'], l) or ''}".strip() for l in Q.LANGS}
                       if q["kind"] == "number" else None), "on": q["key"] not in off}
            for q in (*Q.CHOICE.values(), *Q.NUMBER.values(), *Q.VOTE.values())]
    people = store.all("""SELECT p.id, p.name, p.avatar, p.kid, p.last, COUNT(r.game_id) games,
        COALESCE(SUM(r.points),0) points FROM players p LEFT JOIN results r ON r.player_id=p.id GROUP BY p.id ORDER BY p.name""")
    return {"own": store.own(active_only=False), "bank": bank, "players": people,
            "rooms": [{"code": r.code, "phase": r.phase, "players": len(r.players)} for r in hub.rooms.values()]}


def texts(value, limit, needed=True):
    """{en, ar, fr} with at least one language filled in."""
    value = value if isinstance(value, dict) else {}
    out = {l: str(value.get(l) or "").strip()[:limit] for l in Q.LANGS}
    out = {l: t for l, t in out.items() if t}
    if needed and not out:
        raise Problem("missing_text")
    return out


def photo_ok(name):
    return bool(name) and name == Path(name).name and (PHOTOS / name).is_file()


@admin
async def save_question(request):
    d = await body(request)
    text = texts(d.get("text"), 240)
    raw = d.get("options") if isinstance(d.get("options"), list) else []
    options = [o for o in (texts(o, 80, needed=False) for o in raw[:4]) if o]
    if len(options) < 2 or not raw or not texts(raw[0], 80, needed=False):
        raise Problem("missing_options")
    for l in text:      # inside one language two answers must not look the same
        shown = [name_key(Q.in_lang(o, l)) for o in options]
        if len(set(shown)) != len(shown):
            raise Problem("same_options")
    fact = texts(d.get("fact"), 240, needed=False)
    photo = d.get("photo") or None
    if photo and not photo_ok(photo):
        raise Problem("bad_photo")
    level = d.get("level") if d.get("level") in (1, 2, 3) else 1
    topic = d.get("topic") if d.get("topic") in (*Q.TOPICS, "family") else "family"
    values = (topic, level, json.dumps(text, ensure_ascii=False), json.dumps(options, ensure_ascii=False),
              json.dumps(fact, ensure_ascii=False) if fact else None, photo, int(d.get("active", True) is not False))
    qid = request.path_params.get("qid")
    if qid is None:
        cur = store.run("INSERT INTO own_questions(topic,level,text,options,fact,photo,active,created) VALUES(?,?,?,?,?,?,?,?)",
                        *values, time.time())
        return {"id": cur.lastrowid}
    old = store.one("SELECT photo FROM own_questions WHERE id=?", qid)
    if not old:
        raise Problem("not_found", 404)
    store.run("UPDATE own_questions SET topic=?,level=?,text=?,options=?,fact=?,photo=?,active=? WHERE id=?", *values, qid)
    drop_photo(old["photo"])
    return {"id": qid}


def drop_photo(name):
    if name and not store.one("SELECT 1 FROM own_questions WHERE photo=?", name):
        (PHOTOS / name).unlink(missing_ok=True)


@admin
async def delete_question(request):
    qid = request.path_params["qid"]
    old = store.one("SELECT photo FROM own_questions WHERE id=?", qid)
    if not old:
        raise Problem("not_found", 404)
    store.run("DELETE FROM own_questions WHERE id=?", qid)
    drop_photo(old["photo"])
    return {"ok": True}


@admin
async def switch_question(request):
    d = await body(request)
    key = d.get("key")
    if key not in Q.CHOICE and key not in Q.NUMBER and key not in Q.VOTE:
        raise Problem("not_found", 404)
    store.run("DELETE FROM switched_off WHERE key=?", key)
    if not d.get("on"):
        store.run("INSERT INTO switched_off(key) VALUES(?)", key)
    return {"ok": True}


def make_photo(raw):
    """Make a new, small JPEG. This also removes the place and phone data that cameras add."""
    Image.MAX_IMAGE_PIXELS = 50_000_000
    with Image.open(io.BytesIO(raw), formats=("JPEG", "PNG", "WEBP")) as img:
        if img.width * img.height > 50_000_000:
            raise ValueError("too large")
        img.draft("RGB", (1600, 1600))
        img = ImageOps.exif_transpose(img).convert("RGB")
        img.thumbnail((1280, 1280))
        name = secrets.token_urlsafe(16) + ".jpg"
        img.save(PHOTOS / name, "JPEG", quality=82)
    return name


@admin
async def add_photo(request):
    if not request.headers.get("content-type", "").startswith("image/"):
        raise Problem("bad_photo")
    raw = b""
    async for part in request.stream():
        raw += part
        if len(raw) > 12_000_000:
            raise Problem("too_big", 413)
    try:
        return {"photo": await asyncio.to_thread(make_photo, raw)}
    except Exception:
        raise Problem("bad_photo")


@admin
async def change_player(request):
    pid = request.path_params["pid"]
    if not store.player(pid):
        raise Problem("not_found", 404)
    if request.method == "DELETE":
        store.delete_player(pid)
        return {"ok": True}
    d = await body(request)
    name = clean_name(d.get("name"))
    other = store.player_named(name) if name else None
    if not name or name_key(name) in RESERVED or (other and other["id"] != pid):
        raise Problem("bad_name")
    store.change_player(pid, name=name)
    return {"ok": True}


# ---------- pages ----------
async def page(request):
    return FileResponse(HERE / "static" / "index.html", headers={"Cache-Control": "no-cache"})


async def health(request):
    store.one("SELECT 1")
    return JSONResponse({"status": "ok"})


async def robots(request):
    return Response("User-agent: *\nDisallow: /\n", media_type="text/plain")


class Files(StaticFiles):
    async def get_response(self, path, scope):
        response = await super().get_response(path, scope)
        slow = path.startswith(("fonts", "flags")) or self.directory == PHOTOS
        response.headers["Cache-Control"] = "public, max-age=2592000" if slow else "no-cache"
        return response


class Guard:
    """Safety headers on every answer."""
    HEADERS = [(b"content-security-policy",
                b"default-src 'self'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; "
                b"base-uri 'none'; form-action 'self'; frame-ancestors 'none'"),
               (b"x-content-type-options", b"nosniff"), (b"referrer-policy", b"no-referrer"),
               (b"x-robots-tag", b"noindex, nofollow")]

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        async def with_headers(message):
            if message["type"] == "http.response.start":
                message["headers"] = [*message.get("headers", []), *self.HEADERS]
            await send(message)
        await self.app(scope, receive, with_headers if scope["type"] == "http" else send)


@contextlib.asynccontextmanager
async def lifespan(app):
    sweeper = asyncio.create_task(hub.sweep())
    yield
    sweeper.cancel()


routes = [
    Route("/api/health", health),
    Route("/api/players", add_player, methods=["POST"]),
    Route("/api/me", me, methods=["GET", "PATCH"]),
    Route("/api/ranking", ranking),
    Route("/api/topics", topics),
    Route("/api/solo", solo_start, methods=["POST"]),
    Route("/api/solo/{sid}", solo_answer, methods=["POST"]),
    Route("/api/rooms", add_room, methods=["POST"]),
    Route("/api/rooms/{code}", get_room),
    Route("/api/admin/login", admin_login, methods=["POST"]),
    Route("/api/admin/logout", admin_logout, methods=["POST"]),
    Route("/api/admin/overview", admin_overview),
    Route("/api/admin/questions", save_question, methods=["POST"]),
    Route("/api/admin/questions/{qid:int}", save_question, methods=["PUT"]),
    Route("/api/admin/questions/{qid:int}", delete_question, methods=["DELETE"]),
    Route("/api/admin/switch", switch_question, methods=["POST"]),
    Route("/api/admin/photo", add_photo, methods=["POST"]),
    Route("/api/admin/players/{pid:int}", change_player, methods=["PATCH", "DELETE"]),
    Route("/qr", qr_app),
    Route("/qr/{code:int}", qr_room),
    Route("/superadmin", superadmin),
    Route("/robots.txt", robots),
    WebSocketRoute("/live", live),
    Mount("/static", Files(directory=HERE / "static")),
    Mount("/photos", Files(directory=PHOTOS)),
    Route("/", page), Route("/j/{code}", page), Route("/tv/{code}", page), Route("/admin", page),
    Route("/login", lambda r: RedirectResponse("/", 301)),
    Route("/quiz", lambda r: RedirectResponse("/", 301)),
    Route("/admin/dashboard", lambda r: RedirectResponse("/admin", 301)),
]
app = Starlette(routes=routes, middleware=[Middleware(Guard), Middleware(GZipMiddleware, minimum_size=800)], lifespan=lifespan)
