// The first pages: who are you, home, new game, ranking.
import { h, fill, show, button, iconButton, face, toast, dialog, topbar, langSwitch, soundSwitch, segment, toggle, sofa, room } from "./ui.js";
import { icon } from "./icons.js";
import { t, num, getLang } from "./i18n.js";
import { api, current, known, remember, forget, problem } from "./api.js";
import { CHARACTERS } from "./characters.js";
import { openHosted } from "./live.js";
import { go } from "./main.js";

const bar = (left, again) => topbar(left, [langSwitch((l) => { if (current()) api("PATCH", "me", { lang: l }).catch(() => {}); again(); }), soundSwitch()]);
const backTo = (where = "/") => button(t("back"), () => go(where), { ico: "back", cls: "ghost" });
export const TOPICS = ["animals", "flags", "world", "science", "history", "food", "sports", "riddles", "stories", "numbers", "family"];

// ---------- who are you ----------
/** then = where to go after; edit = change my own card */
export function whoPage({ then = "/", edit = null, stale = false } = {}) {
  if (stale && current()) forget(current().id);
  const others = known();
  let avatar = edit?.avatar || CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)], kid = !!edit?.kid;
  const name = h("input", { id: "name", type: "text", maxLength: 16, autocomplete: "off", autocapitalize: "words", spellcheck: false, value: edit?.name || "", placeholder: t("yourName"), enterKeyHint: "done", "aria-label": t("yourName") });
  const big = h("div.bigface", face(avatar));
  const grid = h("div.chars", { role: "radiogroup", "aria-label": t("pickChar") }, CHARACTERS.map((c) =>
    h("label", h("input", { type: "radio", name: "char", value: c, checked: c === avatar, onchange: () => { avatar = c; fill(big, face(c, "pop")); } }), face(c))));
  const done = (p) => { remember(p); go(then); };

  async function save(mine = false) {
    const value = name.value.trim();
    if (!value) { toast(t("badName"), true); name.focus(); return; }
    try {
      done(edit ? await api("PATCH", "me", { name: value, avatar, kid }) : await api("POST", "players", { name: value, avatar, kid, lang: getLang(), mine }));
    } catch (e) {
      if (e.code !== "name_known") return toast(problem(e), true);
      if (edit) return toast(t("nameLive"), true);
      const d = dialog(t("isItYou", e.info.name), h("div.stackbtn.center", h("div.bigface", face(e.info.avatar)),
        button(t("yesMe"), () => { d.close(); save(true); }, { cls: "main big" }), button(t("otherName"), () => { d.close(); name.select(); name.focus(); })), { cls: "small" });
    }
  }
  const again = () => whoPage({ then, edit: edit && { ...edit, name: name.value, avatar, kid } });
  const form = h("form.card.whoform", { onsubmit: (e) => { e.preventDefault(); save(); } },
    h("div.whotop", big, h("div.grow", h("label.lab", { htmlFor: "name" }, t("yourName")), name)),
    h("p.lab", t("pickChar")), grid,
    toggle(t("imKid"), t("imKidSub"), kid, (v) => { kid = v; }, "kid"),
    h("button.btn.main.big.wide", { type: "submit" }, icon("check"), h("span", edit ? t("save") : t("letsPlay"))));
  show(h("div.page", bar((then !== "/" || edit || others.length) && backTo("/"), again),
    h("main.narrow", h("h1", edit ? t("myCard") : t("who")),
      !edit && others.length > 0 && h("section.card", h("p.lab", t("onThisPhone")), h("div.people", others.map((p) =>
        h("button.personbtn", { type: "button", onclick: () => { remember(p); go(then); } }, face(p.avatar), h("b", p.name))))),
      !edit && others.length > 0 && h("h2.mid", t("newPlayer")), form)), null, "plain");
  if (!others.length && !edit && matchMedia("(pointer: fine)").matches) name.focus();
}

// ---------- home ----------
export async function homePage() {
  const p = current();
  const FRIENDS = [["owl"], ["cat"], ["elephant"], ["chick"], ["fox"]].map(([avatar], i) => ({ id: `f${i}`, avatar, name: "" }));
  if (p) FRIENDS[2] = { id: "f2", avatar: p.avatar, name: "" };
  const code = h("input.codein", { id: "code", type: "text", inputMode: "numeric", pattern: "[0-9]*", maxLength: 4, autocomplete: "off", placeholder: "0000", "aria-label": t("code"), dir: "ltr" });
  const join = async () => {
    // Arabic digits are fine too
    const v = code.value.replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g, "");
    if (v.length !== 4) return code.focus();
    try { await api("GET", `rooms/${v}`); go(`/j/${v}`); } catch (e) { toast(problem(e), true); code.select(); }
  };
  code.oninput = () => { if (code.value.length === 4) join(); };
  const need = (page) => () => (current() ? go(page) : go("who", { then: page }));
  const dailyText = h("small", t("dailySub"));
  const tile = (ico, title, sub, fn, cls) => h("button.tile", { type: "button", class: cls, onclick: fn }, h("span.tico", icon(ico)), h("span.two", h("b", title), sub instanceof Node ? sub : h("small", sub)));
  const tiles = h("div.tiles",
    tile("sun", t("daily"), dailyText, need("daily"), "t-gold"),
    tile("one", t("alone"), t("aloneSub"), need("solo"), "t-blue"),
    tile("trophy", t("ranking"), t("rankingSub"), need("ranking"), "t-green"));
  show(h("div.home", h("div.wall", room(),
    bar(p ? h("button.meBtn", { type: "button", onclick: () => cardDialog(), "aria-label": t("myCard") }, face(p.avatar), h("b", p.name)) : h("strong.brand", icon("star"), t("app")), homePage),
    h("div.herotext", h("h1", p ? t("hello", p.name) : t("hero")), h("p", p ? t("hero") : t("heroSub"))),
    h("div.herosofa", sofa(FRIENDS, { names: false, perRow: 5 }))),
    h("main.floor", h("div.narrow",
      button(t("playTogether"), () => go("new"), { cls: "main huge wide", ico: "play", sub: t("playTogetherSub") }),
      h("form.joinbox", { onsubmit: (e) => { e.preventDefault(); join(); } }, h("label", { htmlFor: "code" }, t("haveCode")), h("div.row", code, h("button.btn.dark", { type: "submit" }, h("span", t("join"))))),
      tiles, h("p.foot", h("a", { href: "/admin", onclick: (e) => { e.preventDefault(); go("/admin"); } }, icon("lock"), t("adminArea")))))), null, "homebody");
  if (p) {
    try {
      const fresh = await api("GET", "me");
      remember(fresh);
      if (fresh.daily) dailyText.textContent = t("dailyDone", num(fresh.daily.points));
    } catch (e) { if (e.code === "no_player") { forget(p.id); homePage(); } }
  }
}

async function cardDialog() {
  let p;
  try { p = await api("GET", "me"); } catch (e) { return toast(problem(e), true); }
  const s = p.stats, stat = (v, label) => h("div.stat", h("b", v), h("span", label));
  const d = dialog(t("myCard"), h("div.stackbtn", h("div.cardtop", face(p.avatar), h("h3", p.name)),
    h("div.stats", stat(num(s.trophies), t("stTrophies")), stat(num(s.points), t("stPoints")), stat(s.total ? `${Math.round((s.correct / s.total) * 100)}%` : "0%", t("stRight")), stat(num(s.days), t("stDays"))),
    button(t("editCard"), () => { d.close(); go("who", { edit: p }); }, { ico: "edit" }),
    button(t("switchPlayer"), () => { d.close(); go("who", {}); }, { ico: "phones" })), { cls: "small" });
}

// ---------- new game ----------
const DEFAULTS = { topics: [...TOPICS], level: "mixed", speed: "normal", count: 10, numbers: true, votes: true };
const saved = () => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("fq.setup")) }; } catch { return { ...DEFAULTS }; } };
const MINUTES = { relaxed: 0.75, normal: 0.5, fast: 0.4 };

export function setupForm(start, onsave, label) {
  const v = { ...DEFAULTS, ...start, topics: [...(start.topics || TOPICS)] };
  const time = h("span.soft"), hint = h("p.soft");
  const paint = () => { time.textContent = t("minutes", Math.max(2, Math.round(v.count * MINUTES[v.speed]))); hint.textContent = t(`${v.speed}Sub`); };
  const boxes = TOPICS.map((x) => h("label.pill", h("input", { type: "checkbox", value: x, checked: v.topics.includes(x), onchange: (e) => { v.topics = e.target.checked ? [...v.topics, x] : v.topics.filter((y) => y !== x); all.checked = v.topics.length === TOPICS.length; } }), h("span", t(x))));
  const all = h("input", { type: "checkbox", checked: v.topics.length === TOPICS.length, onchange: () => { v.topics = all.checked ? [...TOPICS] : []; boxes.forEach((b) => { b.firstChild.checked = all.checked; }); } });
  paint();
  return h("div.setup",
    h("fieldset", h("legend", t("topics")), h("div.pills", h("label.pill.all", all, h("span", t("allTopics"))), boxes)),
    h("fieldset", h("legend", t("level")), segment("level", ["easy", "mixed", "hard"].map((x) => [x, t(x)]), v.level, (x) => { v.level = x; })),
    h("fieldset", h("legend", t("howMany"), " ", time), segment("count", [5, 10, 15, 20].map((x) => [x, String(x)]), v.count, (x) => { v.count = x; paint(); })),
    h("fieldset", h("legend", t("speed")), segment("speed", ["relaxed", "normal", "fast"].map((x) => [x, t(x)]), v.speed, (x) => { v.speed = x; paint(); }), hint),
    h("fieldset", h("legend", t("special")), toggle(t("guessRound"), t("guessSub"), v.numbers, (x) => { v.numbers = x; }), toggle(t("voteRound"), t("voteSub"), v.votes, (x) => { v.votes = x; })),
    h("div.sticky", button(label, () => { const out = { ...v, topics: v.topics.length ? v.topics : [...TOPICS] }; localStorage.setItem("fq.setup", JSON.stringify(out)); onsave(out); }, { cls: "main big wide", ico: "check" })));
}

export function newPage() {
  let busy = false;
  const open = async (asScreen) => {
    if (busy) return;
    if (!asScreen && !current()) return go("who", { then: "new" });
    busy = true;
    try { const r = await api("POST", "rooms", { settings: saved(), lang: getLang() }); openHosted(r.code, r.host, asScreen); } catch (e) { busy = false; toast(problem(e), true); }
  };
  const wide = matchMedia("(min-width: 900px)").matches;
  const card = (ico, title, sub, asScreen) => h("button.where", { type: "button", class: asScreen === wide ? "first" : "", onclick: () => open(asScreen) }, h("span.tico", icon(ico)), h("b", title), h("small", sub));
  const cards = [card("tv", t("onTv"), t("onTvSub"), true), card("phones", t("onPhones"), t("onPhonesSub"), false)];
  if (!wide) cards.reverse();
  const sum = h("p.soft.center");
  const paint = () => { const s = saved(); sum.textContent = [`${t("howMany")}: ${s.count}`, t(s.level), t(s.speed), s.topics.length === TOPICS.length ? `${t("topics")}: ${t("allTopics")}` : s.topics.map((x) => t(x)).join(", ")].join(" · "); };
  paint();
  show(h("div.page", bar(backTo(), newPage), h("main.narrow", h("h1", t("newGame")), h("p.lead", t("where")), h("div.wheres", cards), sum,
    h("div.row.center", button(t("options"), () => { const d = dialog(t("settings"), setupForm(saved(), () => { d.close(); paint(); }, t("save"))); }, { ico: "gear" })))), null, "plain");
}

// ---------- ranking ----------
export async function rankingPage() {
  const box = h("div.flow");
  show(h("div.page", bar(backTo(), rankingPage), h("main.narrow", h("h1", t("ranking")), box)), null, "plain");
  let data;
  try { data = await api("GET", "ranking"); } catch (e) { return toast(problem(e), true); }
  const paint = (tab) => {
    const rows = data[tab], mine = current()?.id;
    fill(box, segment("tab", [["week", t("week")], ["all", t("allTime")], ["daily", t("todayTab")]], tab, paint),
      rows.length ? h("ol.board", rows.map((p, i) => h("li", { class: p.id === mine ? "mine" : "" }, h("span.rank", i + 1), face(p.avatar), h("span.name", { dir: "auto" }, p.name, tab === "daily" && h("small", t("soloDone", p.correct, p.total))),
        tab !== "daily" && p.trophies > 0 && h("span.cups", icon("trophy"), p.trophies), h("b", num(p.points)))))
        : h("div.empty", icon("trophy"), h("p", t("rankEmpty"))), h("p.soft", t("rankHow")));
  };
  paint(data.week.length || !data.all.length ? "week" : "all");
}
