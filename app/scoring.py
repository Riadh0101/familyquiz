"""The points. The same rules are explained to the players in the app."""

RIGHT = 100       # a right answer
FAST = 50         # up to this much more for a quick answer
VOTE = 100        # you voted like most of the family
CLOSE = 100       # guess the number: up to this much, less when far away
CLOSEST = 50      # guess the number: extra for the closest


def choice_points(right, used, limit, speed_counts):
    if not right:
        return 0
    if not speed_counts:
        return RIGHT
    left = max(0.0, min(1.0, 1 - used / limit))
    return RIGHT + round(FAST * left)


def number_points(value, num):
    """100 when exact, going down to 0 when wrong by 30% of the whole scale."""
    reach = 0.3 * (num["max"] - num["min"])
    return round(CLOSE * max(0.0, 1 - abs(value - num["answer"]) / reach))


def is_close(value, num):
    return abs(value - num["answer"]) <= 0.05 * (num["max"] - num["min"])


def kid_range(num, rng):
    """Kids get a shorter scale: half as long, with the answer inside it."""
    step, half = num["step"], (num["max"] - num["min"]) / 2
    low_min = max(num["min"], num["answer"] - 0.85 * half)
    low_max = min(num["max"] - half, num["answer"] - 0.15 * half)
    low = rng.uniform(min(low_min, low_max), max(low_min, low_max))
    low = max(num["min"], num["min"] + round((low - num["min"]) / step) * step)
    high = min(num["max"], low + round(half / step) * step)
    return low, max(high, num["answer"])


def kid_options(q, rng):
    """Kids choose between two answers: the right one and one wrong one."""
    if len(q["options"]) <= 2:
        return list(range(len(q["options"])))
    wrong = rng.choice([i for i in range(len(q["options"])) if i != q["right"]])
    return sorted([q["right"], wrong])


def awards(players):
    """One friendly award for everybody. players: list of dicts with the numbers of the game."""
    left = list(players)
    out = {}

    def give(name, best, ok):
        good = [p for p in left if ok(p)]
        if good:
            p = max(good, key=best)
            out[p["id"]] = name
            left.remove(p)

    give("winner", lambda p: p["score"], lambda p: p["score"] > 0)
    give("fast", lambda p: -p["pace"], lambda p: p["pace"] is not None and p["correct"] >= 2)
    give("streak", lambda p: p["best_streak"], lambda p: p["best_streak"] >= 3)
    give("guesser", lambda p: p["closest"], lambda p: p["closest"] >= 1)
    give("star", lambda p: p["votes_got"], lambda p: p["votes_got"] >= 2)
    give("mind", lambda p: p["votes_hit"], lambda p: p["votes_hit"] >= 1)
    give("jumper", lambda p: p["jumps"], lambda p: p["jumps"] >= 5)
    give("smart", lambda p: p["correct"], lambda p: p["correct"] >= 2)
    for p, name in zip(list(left), ["heart", "brave", "team"] * len(left)):
        out[p["id"]] = name
    return out
