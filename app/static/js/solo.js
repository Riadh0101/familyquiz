// Playing alone, and the quiz of the day.
import { h, fill, show, button, face, toast, topbar, langSwitch, soundSwitch, confetti, ask } from "./ui.js";
import { icon } from "./icons.js";
import { t, num, getLang } from "./i18n.js";
import { api, current, problem } from "./api.js";
import { play, buzz, hush } from "./sound.js";
import { heading, options, markRight, guesser, numberLine, amount, factCard } from "./question.js";
import { TOPICS } from "./home.js";
import { go } from "./main.js";

const HERO = { animals: "chick", flags: "penguin", world: "camel", science: "octopus", history: "owl", food: "bear", sports: "lion", riddles: "fox", stories: "rabbit", numbers: "elephant", family: "cat" };

export async function soloPage() {
  const grid = h("div.topicgrid");
  show(h("div.page", topbar(button(t("back"), () => go("/"), { ico: "back", cls: "ghost" }), [langSwitch(soloPage), soundSwitch()]),
    h("main.narrow", h("h1", t("chooseTopic")), button(t("surprise"), () => round({ level: "mixed" }), { cls: "main big wide", ico: "star" }), grid)), null, "plain");
  let have = {};
  try { have = (await api("GET", "topics")).topics; } catch (e) { return toast(problem(e), true); }
  fill(grid, TOPICS.filter((x) => have[x] > 0).map((x) => h("button.topic", { type: "button", onclick: () => round({ topic: x, level: current()?.kid ? "easy" : "mixed" }) }, face(HERO[x]), h("b", t(x)))));
}

export async function dailyPage() {
  const me = await api("GET", "me").catch((e) => { toast(problem(e), true); return null; });
  if (!me) return go(current() ? "/" : "who");
  if (!me.daily) return round({ daily: true });
  const { daily } = await api("GET", "ranking").catch(() => ({ daily: [] }));
  show(h("div.page", topbar(button(t("home"), () => go("/"), { ico: "back", cls: "ghost" }), [langSwitch(dailyPage), soundSwitch()]),
    h("main.narrow", h("h1", t("daily")), h("p.lead", t("dailyDone", num(me.daily.points)), ". ", t("dailyBack")), board(daily, me.id))), null, "plain");
}
const board = (rows, mine) => h("section.flow", h("h2.mid", t("dailyBoard")), h("ol.board", rows.map((p, i) => h("li", { class: p.id === mine ? "mine" : "" }, h("span.rank", i + 1), face(p.avatar), h("span.name", { dir: "auto" }, p.name, h("small", t("soloDone", p.correct, p.total))), h("b", num(p.points))))));

async function round(what) {
  let r;
  try { r = await api("POST", "solo", { ...what, lang: getLang() }); } catch (e) {
    if (e.code === "daily_done") return dailyPage();
    toast(problem(e), true);
    return go(e.code === "no_player" ? "who" : "/");
  }
  const stage = h("main.stage.hand");
  let done = false;
  show(stage, () => hush(), "game ishand solo");
  const leave = async () => { if (done || (await ask(t("leaveQ"), t("yes"), t("no")))) go("/"); };
  const dots = (marks, i) => h("div.marks", Array.from({ length: r.total }, (_, n) => h("i", { class: n < marks.length ? (marks[n] ? "ok" : "no") : n === i ? "now" : "" })));
  let marks = r.marks, points = r.points;
  const bar = (q) => h("header.bar.gamebar", h("div.row", h("button.round", { type: "button", "aria-label": t("leave"), onclick: leave }, icon("cross")), dots(marks, q?.i)), h("div.row", h("span.mypoints", face(current().avatar), h("b", num(points)))));

  function question(q) {
    let sent = false;
    play("question");
    const floor = h("div.floor"), wall = h("div.wall.qwall", heading(q));
    const top = bar(q);
    const answer = async (v, el) => {
      if (sent) return;
      sent = true;
      let a;
      try { a = await api("POST", `solo/${r.sid}`, { i: q.i, v, lang: getLang() }); } catch (e) {
        sent = false;
        toast(problem(e), true);
        if (e.code === "round_gone" || e.code === "bad_request") go("/");
        return;
      }
      marks = a.marks;
      points = a.points;
      play(a.gain > 0 ? "right" : "wrong");
      buzz(a.gain > 0 ? [40, 40, 90] : 60);
      hush();
      top.replaceWith(bar({ i: -1 }));
      const good = a.ok || a.gain > 0;
      const text = q.kind === "choice" ? t(a.ok ? ["yes1", "yes2", "yes3"][q.i % 3] : ["no1", "no2"][q.i % 2]) : t(a.gain > 0 ? "goodGuess" : "farGuess");
      if (q.kind === "choice") markRight(el, a.right, v);
      else fill(floor, h("p.bigright", h("small", t("rightIs")), h("b", amount(a.answer, q))), numberLine(q, a.answer, [{ value: v, person: current(), best: true }]));
      const next = button(t("next"), () => (a.done ? finish(a) : question(a.next)), { cls: "main big wide", ico: "next" });
      wall.classList.add("said");
      fill(wall, h("div.verdict", { class: good ? "good" : "calm" }, face(current().avatar, good ? "happy" : ""), h("div", h("b", text), h("span", { dir: "ltr" }, a.gain ? `+${num(a.gain)}` : ""))), h("p.again", q.text));
      const fact = factCard(a.fact);
      if (fact) floor.append(fact);
      floor.append(h("div.sticky", next));
      next.focus({ preventScroll: true });
      scrollTo(0, 0);
    };
    const body = q.kind === "choice" ? options(q, { shown: q.shown, onpick: (i, list) => answer(i, list) }) : guesser(q, (v) => answer(v));
    floor.append(body);
    fill(stage, h("div.play", { class: `k-${q.kind}` }, top, wall, h("div.skirting"), floor));
    scrollTo(0, 0);
  }

  async function finish(a) {
    done = true;
    const share = a.correct / a.total, stars = share >= 0.9 ? 3 : share >= 0.6 ? 2 : share >= 0.3 ? 1 : 0;
    play("win");
    const box = h("div.flow");
    fill(stage, h("div.final", stars === 3 && confetti(), bar(null),
      h("div.wall", h("div.stars", [1, 2, 3].map((n) => icon("star", n <= stars ? "on" : ""))), h("h1", t(`solo${stars}`)), h("div.bigface", face(current().avatar, "happy")), h("p.myplace", t("soloDone", a.correct, a.total), " · ", t("points", num(a.points)))),
      h("div.floor", box, h("div.row.center", !what.daily && button(t("another"), () => round(what), { cls: "main big", ico: "play" }), !what.daily && button(t("chooseTopic"), () => go("solo"), { ico: "star" }), button(t("home"), () => go("/"), { ico: "exit" })))));
    scrollTo(0, 0);
    if (what.daily) { const { daily } = await api("GET", "ranking").catch(() => ({ daily: [] })); fill(box, board(daily, current().id), h("p.soft.center", t("dailyBack"))); }
  }
  question(r.next);
}
