// The game together: the lobby, the questions, the ranking and the winners.
// The same page is used on the big screen (screen = true) and on every phone.
import { h, fill, show, button, iconButton, face, toast, dialog, ask, langSwitch, soundSwitch, toggle, sofa, hop, room, confetti } from "./ui.js";
import { icon } from "./icons.js";
import { t, num, getLang } from "./i18n.js";
import { Live, current, keepHostKey } from "./api.js";
import { play, buzz, read, hush, canRead } from "./sound.js";
import { heading, options, lock, markRight, guesser, numberLine, amount, factCard, speech, stack } from "./question.js";
import { setupForm } from "./home.js";
import { go } from "./main.js";

const readOn = () => localStorage.getItem("fq.read") === "on";
const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

export function livePage(code, screen) {
  const stage = h("main.stage", { class: screen ? "tv" : "hand" });
  let state = null, view = null, key = "", ticking = null, lastTick = -1;

  const live = new Live(code, screen, (msg) => {
    if (msg.t === "state") return draw(msg);
    if (msg.t === "jump") { hop(msg.id); if (loud()) play("jump"); return; }
    if (msg.t === "pong") return void document.body.classList.remove("lost");
    if (msg.t === "lost") return void document.body.classList.add("lost");
    const text = { no_room: "gameOver", closed: "gameOver", kicked: "kicked", name_live: "nameLive", full: "roomFull", not_host: "gameOver" }[msg.error || msg.t];
    if (text) toast(t(text), true);
    if (msg.error === "name_live") return go("who", { then: `/j/${code}` });
    if (msg.error === "no_player") return go("who", { then: `/j/${code}`, stale: true });
    go("/");
  });
  const send = (msg) => live.send(msg);
  // Sounds for the whole room come from the big screen. Without one, every phone plays them.
  const loud = () => screen || !state?.screens;

  const banner = h("div.lostbar", { role: "status" }, t("lost"));
  // On a laptop: arrow = next, P = pause, F = full screen.
  const keys = (e) => {
    if (!state?.boss || document.querySelector("dialog") || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (["ArrowRight", "PageDown"].includes(e.key) && !["lobby", "final"].includes(state.phase)) send({ t: "next" });
    else if (e.key === "p" || e.key === "P") send({ t: "pause" });
    else if (e.key === "f" || e.key === "F") full();
  };
  document.addEventListener("keydown", keys);
  show([banner, stage], () => { live.stop(); clearInterval(ticking); hush(); document.removeEventListener("keydown", keys); }, `game ${screen ? "istv" : "ishand"}`);

  function draw(s) {
    document.body.classList.remove("lost");
    const was = state;
    state = s;
    const next = [s.phase, s.q?.i, getLang(), s.phase === "lobby" || s.phase === "final" ? s.boss : ""].join();
    if (next !== key) {
      key = next;
      lastTick = -1;
      view = SCREENS[s.phase](s, was);
      document.body.dataset.phase = s.phase;
      fill(stage, view.el);
      scrollTo(0, 0);
    } else view.update?.(s, was);
    document.body.classList.toggle("ispaused", s.paused);
    stage.querySelector(".pausebox")?.remove();
    if (s.paused) stage.append(h("div.pausebox", h("h2", t("paused")), h("p", t("pausedSub")), s.boss && button(t("goOn"), () => send({ t: "pause" }), { cls: "main big", ico: "play" })));
  }

  // ---------- the clock ----------
  ticking = setInterval(() => {
    if (!state || state.paused || !state.deadline) return;
    const left = Math.max(0, state.deadline - live.now()), all = state.deadline - state.start || 1;
    const sec = Math.ceil(left);
    for (const el of stage.querySelectorAll(".timer i")) el.style.setProperty("transform", `scaleX(${Math.min(1, left / all)})`);
    for (const el of stage.querySelectorAll(".clock")) { if (el.textContent !== String(sec)) el.textContent = sec; el.classList.toggle("hurry", sec <= 5); }
    if (sec !== lastTick) {
      lastTick = sec;
      if (state.phase === "ready" && loud()) play(sec > 0 && sec < 4 ? "count" : "");
      if (state.phase === "answer" && sec <= 5 && sec > 0 && loud()) play("tick");
    }
  }, 100);

  // ---------- pieces ----------
  const me = (s) => s.players.find((p) => p.id === s.me?.id);
  const person = (s, id) => s.players.find((p) => p.id === id) || s.q?.options?.find?.((o) => o.id === id) || { name: "?", avatar: "cat" };

  function menu() {
    const s = state;
    const playing = !["lobby", "final"].includes(s.phase);
    const act = (fn) => () => { d.close(); fn(); };
    const d = dialog(t("menu"), h("div.stackbtn",
      h("div.row.between", langSwitch(() => { d.close(); send({ t: "lang", v: getLang() }); key = ""; }), soundSwitch()),
      canRead(getLang()) && toggle(t("readAloud"), null, readOn(), (v) => localStorage.setItem("fq.read", v ? "on" : "off")),
      s.boss && playing && button(s.paused ? t("goOn") : t("pause"), act(() => send({ t: "pause" })), { ico: s.paused ? "play" : "pause" }),
      s.boss && playing && button(t("next"), act(() => send({ t: "next" })), { ico: "next" }),
      s.boss && playing && button(t("endGame"), act(async () => { if (await ask(t("endQ"), t("yes"), t("no"))) send({ t: "end" }); }), { ico: "end" }),
      document.fullscreenEnabled && button(t("fullscreen"), act(full), { ico: "full" }),
      button(t("leave"), act(leave), { ico: "exit" })), { cls: "small" });
  }
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
  async function leave() {
    if (screen) { if (await ask(t("closeRoomQ"), t("yes"), t("no"))) { send({ t: "close" }); go("/"); } return; }
    if (await ask(t("leaveQ"), t("yes"), t("no"))) { send({ t: "leave" }); go("/"); }
  }
  const bar = (middle) => h("header.bar.gamebar", h("div.row", middle), h("div.row", iconButton("gear", t("menu"), menu)));

  function strip(s) { // who has answered: small faces at the bottom of the big screen
    return h("div.strip", s.players.filter((p) => p.on || p.answered).sort((a, b) => a.id - b.id).map((p) => h("span.mini", { class: p.answered ? "in" : "", title: p.name }, face(p.avatar), p.answered && icon("check"))));
  }

  // ---------- lobby ----------
  function lobby(s) {
    const sofaBox = h("div.sofabox"), startBox = h("div.startbox"), sum = h("p.sum");
    const link = `${location.origin}/j/${code}`;
    const tap = (p) => {
      if (p.id === state.me?.id) { send({ t: "jump" }); return; }
      if (state.boss) ask(t("removeQ", p.name), t("remove")).then((ok) => ok && send({ t: "kick", id: p.id }));
    };
    const paint = (s) => {
      const list = [...s.players].sort((a, b) => a.id - b.id);
      fill(sofaBox, sofa(list, { tap, perRow: screen ? (innerWidth > 1500 ? 7 : 5) : 3, mine: s.me?.id }));
      const on = list.filter((p) => p.on).length;
      fill(startBox, s.boss
        ? button(t("start"), () => (on ? send({ t: "start" }) : toast(t("needPlayer"), true)), { cls: "main huge", ico: "play", disabled: !on })
        : h("p.waitboss", t("waitBoss")));
      sum.textContent = on ? t("onSofa", on) : t("waitingFirst");
    };
    paint(s);
    const share = async () => {
      const text = t("inviteText", code);
      try { if (navigator.share) await navigator.share({ text, url: link }); else { await navigator.clipboard.writeText(`${text} ${link}`); toast(t("copied")); } } catch { /* closed by the person */ }
    };
    const card = h("div.joincard", h("img.qr", { src: `/qr/${code}`, alt: "QR" }),
      h("div", h("b", t("scan")), h("small", t("orOpen", location.host)), h("output.code", { "aria-label": t("code") }, code)),
      !screen && button(t("invite"), share, { ico: "share", cls: "wide" }));
    const showCard = screen || s.boss;
    return {
      el: h("div.lobby", { class: showCard ? "" : "guest" }, bar(h("strong.brand", icon("star"), t("app"))),
        h("div.wall", room(), h("div.onwall", showCard && card, h("div.sofaside", sum, sofaBox, s.me && h("p.hint", t("jumpHint"))))),
        h("div.floor", startBox, h("div.row.center",
          s.boss && button(t("settings"), () => { const d = dialog(t("settings"), setupForm(state.settings, (v) => { send({ t: "settings", v }); d.close(); }, t("save"))); }, { ico: "gear" }),
          !showCard && button(t("invite"), share, { ico: "share" }),
          screen && canRead(getLang()) && toggle(t("readAloud"), null, readOn(), (v) => localStorage.setItem("fq.read", v ? "on" : "off")),
          screen && document.fullscreenEnabled && button(t("fullscreen"), full, { ico: "full" })))),
      update: (s, was) => { if (loud() && s.players.length > was.players.length) play("join"); paint(s); },
    };
  }

  function ready() {
    if (loud()) play("go");
    return { el: h("div.ready", room(), h("h1", t("ready")), h("div.clock.giant", "3"), h("div.sofaside", sofa(state.players.filter((p) => p.on).slice(0, screen ? 7 : 3), { names: false, perRow: 7 }))) };
  }

  // ---------- question ----------
  const top = (s) => bar([h("span.count", t("qOf", s.q.i + 1, s.q.n)), s.me && me(s) && h("span.mypoints", face(me(s).avatar), h("b", num(me(s).score)))]);

  function asking(s) {
    if (loud()) play("question");
    if ((screen || (!s.screens && s.boss)) && readOn()) read(speech(s.q), getLang());
    return { el: h("div.play", top(s), h("div.wall.qwall", s.q.double && h("p.double", t("double")), heading(s.q)), h("div.skirting"), h("div.floor.waitfloor", h("div.dots", h("i"), h("i"), h("i")))) };
  }

  function answering(s) {
    const q = s.q, mine = s.me, floor = h("div.floor");
    const status = h("p.status", { role: "status" });
    const answer = (v) => { if (!send({ t: "answer", i: q.i, v })) return toast(t("lost"), true); play("locked"); buzz(30); };
    let body;
    if (screen || !mine) {
      body = q.kind === "choice" ? options(q, {}) : q.kind === "number" ? h("div.bignote", icon("phones"), h("p", t("guessSub"))) : h("div.votes.show", q.options.map((o) => h("div.vote", face(o.avatar), h("b", { dir: "auto" }, o.name))));
    } else if (q.kind === "choice") {
      body = options(q, { shown: mine.shown, onpick: (i, list) => { lock(list, i); answer(i); } });
      if (mine.answer != null) lock(body, mine.answer);
    } else if (q.kind === "number") {
      if (mine.range) [q.num.min, q.num.max] = mine.range;
      body = mine.answer != null ? h("div.sentbig", amount(mine.answer, q)) : guesser(q, (v) => { fill(body, h("div.sentbig", amount(v, q))); answer(v); });
    } else {
      body = h("div.votes", { class: mine.answer != null ? "locked" : "" }, q.options.map((o) => h("button.vote", { type: "button", "data-id": o.id, class: o.id === mine.answer ? "mine" : "", disabled: mine.answer != null, onclick: (e) => {
        body.classList.add("locked");
        body.querySelectorAll("button").forEach((b) => { b.disabled = true; });
        e.currentTarget.classList.add("mine");
        answer(o.id);
      } }, face(o.avatar), h("b", { dir: "auto" }, o.name))));
    }
    const foot = h("div.foot");
    const paint = (s) => {
      const on = s.players.filter((p) => p.on), done = on.filter((p) => p.answered).length;
      if (screen) fill(foot, strip(s));
      status.textContent = s.me && s.me.answer != null ? `${t("sent")}. ${t("sentWait")}` : on.length > 1 ? t("answered", done, on.length) : "";
    };
    paint(s);
    add2(floor, body, status, foot);
    return {
      el: h("div.play", { class: `k-${q.kind}` }, top(s), h("div.wall.qwall", heading(q), h("div.clock", "")), h("div.timer", h("i")), floor),
      update: (s, was) => {
        if (screen && s.players.filter((p) => p.answered).length > was.players.filter((p) => p.answered).length) play("locked");
        paint(s);
      },
    };
  }
  const add2 = (el, ...kids) => { for (const k of kids) if (k) el.append(k); };

  // ---------- the right answer ----------
  function reveal(s) {
    hush();
    const q = s.q, r = s.result || {}, mine = s.me, my = me(s), floor = h("div.floor");
    if (r.kind === "choice") {
      const list = options(q, { shown: screen ? null : mine?.shown });
      markRight(list, r.right, mine?.answer);
      if (screen || !s.screens) r.who.forEach((ids, i) => { const el = list.querySelector(`[data-i="${i}"] .who`); if (el && ids.length) el.append(stack(ids.map((id) => person(s, id)))); });
      add2(floor, list);
    } else if (r.kind === "number") {
      add2(floor, h("p.bigright", h("small", t("rightIs")), h("b", amount(r.answer, q))),
        numberLine(q, r.answer, r.guesses.map(([id, value]) => ({ value, person: person(s, id), best: r.closest.includes(id) }))));
    } else if (r.kind === "vote") {
      const top = r.votes.filter(([id]) => r.top.includes(id));
      add2(floor, h("div.voted", top.map(([id, n]) => h("div.star", icon("trophy"), face(person(s, id).avatar), h("b", person(s, id).name), h("span", t("votesN", n))))),
        h("div.votesrow", r.votes.filter(([id, n]) => n && !r.top.includes(id)).map(([id, n]) => h("span.chip", face(person(s, id).avatar), person(s, id).name, h("b", n)))));
    }
    let verdict = null;
    if (my) {
      const none = mine.answer == null;
      const text = none ? t("noAnswer") : q.kind === "choice" ? (my.ok ? t(pickOne(["yes1", "yes2", "yes3"])) : t(pickOne(["no1", "no2"])))
        : q.kind === "number" ? (r.closest.includes(my.id) && s.players.length > 1 ? t("closest") : my.gain > 0 ? t("goodGuess") : t("farGuess")) : my.ok ? t("sameMind") : t("otherMind");
      verdict = h("div.verdict", { class: my.gain > 0 ? "good" : "calm" }, face(my.avatar, my.gain > 0 ? "happy" : ""), h("div", h("b", text), h("span", { dir: "ltr" }, my.gain ? `+${num(my.gain)}` : ""), my.streak >= 3 && h("small", t("inRow", my.streak))));
      if (!screen) { play(my.gain > 0 ? "right" : "wrong"); buzz(my.gain > 0 ? [40, 40, 90] : 60); }
    }
    if (screen) play("reveal");
    add2(floor, factCard(r.fact));
    return { el: h("div.play.reveal", { class: `k-${q.kind}` }, top(s), verdict && !screen ? h("div.wall.qwall.said", verdict, h("p.again", q.text)) : h("div.wall.qwall", heading(q)), h("div.timer.thin", h("i")), floor, nextButton(s)) };
  }
  const nextButton = (s) => s.boss && h("div.nextbox", button(t("next"), () => send({ t: "next" }), { ico: "next", cls: "soft" }));

  // ---------- ranking ----------
  function scores(s) {
    if (loud()) play("scores");
    const max = screen ? 8 : 30;
    const now = s.players.slice(0, max);
    const before = [...s.players].sort((a, b) => (a.score - a.gain < b.score - b.gain ? 1 : a.score - a.gain > b.score - b.gain ? -1 : 0));
    const list = h("ol.board.moving", { style: { "--n": now.length } });
    for (const p of now) {
      const from = Math.min(before.indexOf(p), max), to = now.indexOf(p), up = p.was && p.rank < p.was;
      const points = h("b", num(p.score - p.gain));
      const li = h("li", { class: `${p.id === s.me?.id ? "mine" : ""} ${p.on ? "" : "off"}`, style: { "--at": from } }, h("span.rank", p.rank), face(p.avatar), h("span.name", { dir: "auto" }, p.name, p.streak >= 3 && h("small.streak", t("inRow", p.streak))),
        up && icon("up", "climb"), p.gain > 0 && h("span.gain", { dir: "ltr" }, `+${num(p.gain)}`), points);
      list.append(li);
      setTimeout(() => { li.style.setProperty("--at", to); points.textContent = num(p.score); }, 700);
    }
    return { el: h("div.play.scores", top(s), h("div.wall", h("h1", t("standings")), list), h("div.timer.thin", h("i")), h("div.floor.slim"), nextButton(s)) };
  }

  // ---------- winners ----------
  function final(s) {
    if (loud()) play("win");
    const best = s.players.filter((p) => p.rank === 1 && p.score > 0), my = me(s);
    const names = best.map((p) => p.name).join(" + ");
    const title = !best.length ? t("thanks") : best.length > 1 ? t("winners", names) : t("winner", names);
    const three = s.players.filter((p) => p.score > 0).slice(0, 3);
    const spot = (p, i) => p && h("div.spot", { class: `p${i + 1}`, "data-id": p.id }, face(p.avatar, i ? "" : "crowned"), h("b", { dir: "auto" }, p.name), h("div.cushion", h("span", p.rank), h("small", num(p.score))));
    const award = (p) => { const a = s.awards[p.id]; return a ? (a === "streak" ? t("aw_streak", p.best) : t(`aw_${a}`)) : ""; };
    const buttons = h("div.row.center.finalbtns",
      s.boss && button(t("again"), () => send({ t: "start" }), { cls: "main big", ico: "play" }),
      s.boss && button(t("change"), () => { const d = dialog(t("settings"), setupForm(state.settings, (v) => { send({ t: "settings", v }); d.close(); setTimeout(() => send({ t: "start" }), 200); }, t("start"))); }, { ico: "gear" }),
      button(t("home"), leave, { ico: "exit" }));
    return {
      el: h("div.final", confetti(), bar(h("strong.brand", icon("trophy"), t("app"))),
        h("div.wall", h("h1", title), my && h("p.myplace", t("place", my.rank), " · ", t("points", num(my.score))), three.length ? h("div.podium", spot(three[1], 1), spot(three[0], 0), spot(three[2], 2)) : h("div.sofabox", sofa(s.players.slice(0, 6), { perRow: screen ? 6 : 3 }))),
        h("div.floor", h("ul.awards", s.players.map((p) => h("li", { class: p.id === my?.id ? "mine" : "", "data-id": p.id, onclick: () => p.id === my?.id && send({ t: "jump" }) }, face(p.avatar), h("div", h("b", h("bdi", p.name)), h("span", award(p))), h("i", num(p.score))))),
          !s.boss && h("p.hint", t("waitAgain")), buttons)),
    };
  }

  const SCREENS = { lobby, ready, ask: asking, answer: answering, reveal, scores, final };
}

export function openHosted(code, host, asScreen) {
  keepHostKey(code, host);
  go(asScreen ? `/tv/${code}` : `/j/${code}`);
}
