"""The question bank: loads the text files and builds single questions.

A built question is a plain dict:
  key, topic, level, kind ("choice" | "number" | "vote"), text, fact, image
  choice: options [ {en,ar,fr} ... ], right (index)
  number: num {min, max, step, answer, unit}
Every text is a dict with one entry per language.
"""
import hashlib
import random
from pathlib import Path

LANGS = ("en", "ar", "fr")
TOPICS = ("animals", "flags", "world", "science", "history", "food", "sports", "riddles", "stories", "numbers")
BANK = Path(__file__).parent / "bank"

FLAG_TEXT = {"en": "Which country has this flag?", "ar": "لأي بلد هذا العلم؟", "fr": "À quel pays appartient ce drapeau ?"}
CAPITAL_TEXT = {"en": "{}: what is the capital city?", "ar": "{}: ما هي العاصمة؟", "fr": "{} : quelle est la capitale ?"}
COUNT_TEXT = {"en": "How many do you count?", "ar": "كم عددها؟", "fr": "Combien y en a-t-il ?"}
MATH_TEXT = {"en": "How much is {}?", "ar": "كم يساوي {}؟", "fr": "Combien font {} ?"}


def tri(text):
    """'a / b / c' -> {en, ar, fr}; a single text is used for every language."""
    parts = [p.strip() for p in text.split(" / ")]
    if len(parts) == 1:
        parts *= 3
    if len(parts) != 3 or not all(parts):
        raise ValueError(f"needs 1 or 3 languages: {text!r}")
    return dict(zip(LANGS, parts))


def _key(topic, english):
    return f"{topic}:{hashlib.sha1(english.encode()).hexdigest()[:8]}"


def _lines(name):
    for line in (BANK / name).read_text(encoding="utf-8").splitlines():
        if line.strip() and not line.startswith("#"):
            yield line.strip()


def _load_choice():
    out = {}
    for path in sorted(BANK.glob("*.txt")):
        topic, q = None, None
        if not path.read_text(encoding="utf-8").startswith("@"):
            continue
        for line in _lines(path.name):
            mark, rest = line[0], line[1:].strip()
            if mark == "@":
                topic = rest
            elif mark in "123":
                text = tri(rest)
                q = {"key": _key(topic, text["en"]), "topic": topic, "level": int(mark), "kind": "choice",
                     "text": text, "options": [], "right": 0, "fact": None, "image": None}
                if q["key"] in out:
                    raise ValueError(f"question written twice: {text['en']}")
                out[q["key"]] = q
            elif mark == "=":
                q["options"].insert(0, tri(rest))
            elif mark == "-":
                q["options"].append(tri(rest))
            elif mark == "!":
                q["fact"] = tri(rest)
            else:
                raise ValueError(f"{path.name}: cannot read {line!r}")
    return out


def _load_numbers():
    out = {}
    for line in _lines("guess.txt"):
        level, answer, low, high, step, unit, text = line.split("|")
        text = tri(text)
        out[_key("guess", text["en"])] = {
            "key": _key("guess", text["en"]), "topic": "guess", "level": int(level), "kind": "number", "text": text,
            "num": {"min": int(low), "max": int(high), "step": int(step), "answer": int(answer),
                    "unit": tri(unit) if unit else None},
            "fact": None, "image": None}
    return out


def _load_votes():
    out = {}
    for line in _lines("votes.txt"):
        text = tri(line)
        out[_key("vote", text["en"])] = {"key": _key("vote", text["en"]), "topic": "vote", "level": 1, "kind": "vote",
                                         "text": text, "fact": None, "image": None}
    return out


def _load_countries():
    out = {}
    for line in _lines("countries.txt"):
        code, flag_level, region, name, cap_level, capital = line.split("|")
        out[code] = {"code": code, "level": int(flag_level), "region": region, "name": tri(name),
                     "cap_level": int(cap_level), "capital": None if capital == "-" else tri(capital)}
    return out


CHOICE = _load_choice()
NUMBER = _load_numbers()
VOTE = _load_votes()
COUNTRIES = _load_countries()


# ---------- questions that are made by the program ----------

def _others(country, field, rng):
    """Three other countries, first from the same part of the world."""
    rest = [c for c in COUNTRIES.values() if c["code"] != country["code"] and c[field]]
    rng.shuffle(rest)
    rest.sort(key=lambda c: c["region"] != country["region"])
    near, far = rest[:6], rest[6:]
    return rng.sample(near, 2) + rng.sample(far, 1) if country["level"] < 3 else rng.sample(near, 3)


def _flag(code, rng):
    c = COUNTRIES[code]
    return {"key": f"flag:{code}", "topic": "flags", "level": c["level"], "kind": "choice", "text": FLAG_TEXT,
            "options": [c["name"]] + [o["name"] for o in _others(c, "name", rng)], "right": 0,
            "fact": None, "image": {"flag": code}}


def _capital(code, rng):
    c = COUNTRIES[code]
    return {"key": f"capital:{code}", "topic": "flags", "level": c["cap_level"], "kind": "choice",
            "text": {l: CAPITAL_TEXT[l].format(c["name"][l]) for l in LANGS},
            "options": [c["capital"]] + [o["capital"] for o in _others(c, "capital", rng)], "right": 0,
            "fact": None, "image": {"flag": code}}


def _numbers_near(right, rng, spread):
    """Three wrong numbers near the right one."""
    pool = [n for n in range(max(0, right - spread), right + spread + 1) if n != right]
    return rng.sample(pool, 3)


def _same(value):
    return {l: str(value) for l in LANGS}


def _count(rng):
    n = rng.randint(4, 12)
    return {"key": f"count:{n}", "topic": "numbers", "level": 1, "kind": "choice", "text": COUNT_TEXT,
            "options": [_same(n)] + [_same(x) for x in _numbers_near(n, rng, 3)], "right": 0, "fact": None,
            "image": {"count": n, "shape": rng.choice(["star", "moon", "heart", "leaf"]), "seed": rng.randint(1, 9999)}}


def _math(level, rng):
    if level == 1:
        a, b = rng.randint(2, 10), rng.randint(2, 10)
        text, right, spread = f"{a} + {b}", a + b, 4
    elif level == 2:
        if rng.random() < 0.6:
            a, b = rng.randint(3, 10), rng.randint(3, 10)
            text, right, spread = f"{a} × {b}", a * b, 9
        else:
            a, b = rng.randint(30, 99), rng.randint(11, 29)
            text, right, spread = f"{a} − {b}", a - b, 8
    else:
        a, b = rng.randint(12, 19), rng.randint(6, 14)
        text, right, spread = f"{a} × {b}", a * b, 14
    # the marks keep "7 × 8" in the right order inside Arabic text
    shown = f"\u2066{text}\u2069"
    return {"key": f"math:{text}", "topic": "numbers", "level": level, "kind": "choice",
            "text": {l: MATH_TEXT[l].format(shown) for l in LANGS},
            "options": [_same(right)] + [_same(x) for x in _numbers_near(right, rng, spread)], "right": 0,
            "fact": None, "image": None}


# ---------- choosing ----------

def _build(key, rng, custom):
    kind, _, rest = key.partition(":")
    if kind == "flag":
        return _flag(rest, rng)
    if kind == "capital":
        return _capital(rest, rng)
    if kind == "math+":
        return _math(int(rest), rng)
    if kind == "count+":
        return _count(rng)
    return dict(CHOICE.get(key) or NUMBER.get(key) or VOTE.get(key) or custom[key])


def _shuffled(q, rng):
    if q["kind"] != "choice":
        return q
    order = list(range(len(q["options"])))
    rng.shuffle(order)
    return {**q, "options": [q["options"][i] for i in order], "right": order.index(q["right"])}


def catalogue(custom=(), off=()):
    """All keys by topic: {topic: [(key, level), ...]}"""
    out = {t: [] for t in TOPICS}
    for q in CHOICE.values():
        out[q["topic"]].append((q["key"], q["level"]))
    for c in COUNTRIES.values():
        out["flags"].append((f"flag:{c['code']}", c["level"]))
        if c["capital"]:
            out["flags"].append((f"capital:{c['code']}", c["cap_level"]))
    out["numbers"] += [("math+:1", 1), ("count+:1", 1), ("math+:2", 2), ("math+:2", 2), ("math+:3", 3)] * 2
    out["family"] = []
    for q in custom:
        out.setdefault(q["topic"], []).append((q["key"], q["level"]))
    off = set(off)
    return {t: [k for k in keys if k[0] not in off] for t, keys in out.items()}


LEVEL_WEIGHT = {"easy": {1: 0, 2: 2, 3: 9}, "mixed": {1: 0, 2: 0, 3: 0}, "hard": {1: 9, 2: 1, 3: 0}}


def pick(topics, level, count, custom=(), off=(), seen=None, numbers=False, votes=False, rng=None):
    """Choose `count` questions: topics take turns, questions not seen lately come first."""
    rng = rng or random.Random()
    seen = seen or {}
    custom_by_key = {q["key"]: q for q in custom}
    cat = catalogue(custom, off)
    weight = LEVEL_WEIGHT[level]
    piles = []
    for topic in topics:
        keys = list(cat.get(topic, []))
        rng.shuffle(keys)
        # easy = level 1 first; hard = level 3 first; then the ones seen the longest time ago
        if level == "easy" and sum(1 for k in keys if k[1] == 1) >= 3:
            keys = [k for k in keys if k[1] <= 2]
        if level == "hard" and sum(1 for k in keys if k[1] >= 2) >= 3:
            keys = [k for k in keys if k[1] >= 2]
        keys.sort(key=lambda k: (seen.get(k[0], 0), weight[k[1]]))
        if keys:
            piles.append(keys)
    if not piles:
        return []
    rng.shuffle(piles)
    # the family's own questions are the most fun: always start with that pile
    piles.sort(key=lambda p: not p[0][0].startswith("own:"))
    extras = []
    n_num = max(1, round(count * 0.2)) if numbers and count >= 4 else 0
    n_vote = max(1, round(count * 0.15)) if votes and count >= 4 else 0
    for n, bank in ((n_num, NUMBER), (n_vote, VOTE)):
        keys = [k for k in bank if k not in set(off)]
        rng.shuffle(keys)
        keys.sort(key=lambda k: seen.get(k, 0))
        extras += keys[:n]
    chosen, used = [], set()
    want = count - len(extras)
    while len(chosen) < want and piles:
        for pile in list(piles):
            while pile:
                key, _ = pile.pop(0)
                if "+:" in key or key not in used:
                    break
            else:
                piles.remove(pile)
                continue
            q = _build(key, rng, custom_by_key)
            if q["key"] in used:
                continue
            used.update((key, q["key"]))
            chosen.append(_shuffled(q, rng))
            if len(chosen) == want:
                break
    chosen.sort(key=lambda q: q["level"] + rng.random() * 1.5)
    # number and vote rounds go between the others, never first and never last
    rng.shuffle(extras)
    for i, key in enumerate(extras):
        at = round((i + 1) * len(chosen) / (len(extras) + 1)) + i
        chosen.insert(max(1, min(at, len(chosen) - 1)), _build(key, rng, custom_by_key))
    return chosen


def in_lang(text, lang):
    """The text in `lang`; own questions may have only one language."""
    if not text:
        return None
    return text.get(lang) or next((text[l] for l in LANGS if text.get(l)), "")
