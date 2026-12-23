// Small helpers to build the pages. Text always goes in as text, never as HTML.
import { icon, SHAPES } from "./icons.js";
import { character } from "./characters.js";
import { t, getLang, setLang, LANGS, LANG_NAMES } from "./i18n.js";
import { play, soundOn, setSound } from "./sound.js";

/** h("button.big", {onclick}, "text", otherNode) */
export function h(spec, props, ...kids) {
  const [tag, ...classes] = spec.split(".");
  const el = document.createElement(tag || "div");
  if (classes.length) el.className = classes.join(" ");
  if (props == null || typeof props !== "object" || props instanceof Node || Array.isArray(props)) { kids.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "class") el.classList.add(...String(v).split(" ").filter(Boolean));
    else if (k === "style") for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k in el && !["list", "form", "role"].includes(k) && !k.startsWith("aria")) el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  add(el, kids);
  return el;
}
export function add(el, kids) {
  for (const k of [kids].flat(9)) if (k != null && k !== false) el.append(k);
  return el;
}
export const fill = (el, ...kids) => { while (el.firstChild) el.firstChild.remove(); return add(el, kids); };
export const root = document.getElementById("app");

let cleanup = null;
/** Put a new page on the screen. `onLeave` runs when the next page comes. */
export function show(page, onLeave = null, cls = "") {
  const old = cleanup;
  cleanup = onLeave;
  if (old) old();
  document.querySelectorAll("dialog").forEach((d) => d.remove());
  document.body.className = cls;
  fill(root, page);
  scrollTo(0, 0);
}

export function button(label, onclick, { ico, cls = "", sub, disabled } = {}) {
  return h("button.btn", { type: "button", class: cls, disabled, onclick: (e) => { play("tap"); onclick?.(e); } },
    ico && icon(ico), sub ? h("span.two", h("b", label), h("small", sub)) : h("span", label));
}
export const iconButton = (ico, label, onclick, cls = "") =>
  h("button.round", { type: "button", class: cls, "aria-label": label, title: label, onclick: (e) => { play("tap"); onclick(e); } }, icon(ico));

/** The character in its round frame. */
export const face = (avatar, cls = "") => h("span.face", { class: `${cls} av-${avatar}` }, character(avatar));

let toastTimer;
export function toast(text, bad = false) {
  document.querySelector(".toast")?.remove();
  const el = h("div.toast", { class: bad ? "bad" : "", role: "status" }, text);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), 4500);
}

/** A window over the page. Returns {el, close}. */
export function dialog(title, content, { cls = "", onclose } = {}) {
  const el = h("dialog.box", { class: cls, "aria-label": title });
  const close = () => { if (el.isConnected) { el.close(); el.remove(); onclose?.(); } };
  add(el, [h("div.boxhead", h("h2", title), iconButton("cross", t("close"), close)), h("div.boxbody", content)]);
  el.addEventListener("cancel", (e) => { e.preventDefault(); close(); });
  el.addEventListener("click", (e) => { if (e.target === el) close(); });
  document.body.append(el);
  el.showModal();
  return { el, close };
}
export function ask(question, yes, no = t("cancel")) {
  return new Promise((done) => {
    let answer = false;
    const d = dialog(question, h("div.row.end", button(no, () => d.close()), button(yes, () => { answer = true; d.close(); }, { cls: "main" })),
      { cls: "small", onclose: () => done(answer) });
  });
}

export function langSwitch(onchange) {
  return h("div.langs", { role: "group", "aria-label": "Language" }, LANGS.map((l) =>
    h("button", { type: "button", lang: l, "aria-label": LANG_NAMES[l], "aria-pressed": String(l === getLang()), onclick: () => { setLang(l); onchange(l); } },
      l === "ar" ? "ع" : l.toUpperCase())));
}
export function soundSwitch() {
  const b = iconButton(soundOn() ? "sound" : "mute", t("sound"), () => { setSound(!soundOn()); fill(b, icon(soundOn() ? "sound" : "mute")); b.setAttribute("aria-pressed", String(soundOn())); });
  b.setAttribute("aria-pressed", String(soundOn()));
  return b;
}
export const topbar = (left, right) => h("header.bar", h("div.row", left), h("div.row", right));

/** One choice out of a few. items: [value, label, sub?] */
export function segment(name, items, value, onchange) {
  return h("div.segment", { role: "radiogroup", "aria-label": name }, items.map(([v, label, sub]) =>
    h("label", h("input", { type: "radio", name, value: String(v), checked: v === value, onchange: () => { play("tap"); onchange(v); } }),
      h("span", label, sub && h("small", sub)))));
}
export function toggle(label, sub, checked, onchange, id) {
  return h("label.toggle", h("input", { type: "checkbox", id, checked, onchange: (e) => { play("tap"); onchange(e.target.checked); } }), h("i.knob"),
    h("span", h("b", label), sub && h("small", sub)));
}

// ---------- the sofa: the picture of this app ----------
/** people: [{id, name, avatar, on}]; tap(id) when a character is touched */
export function sofa(people, { names = true, tap, perRow = 6, mine } = {}) {
  const rows = [];
  for (let i = 0; i < Math.max(1, people.length); i += perRow) rows.push(people.slice(i, i + perRow));
  return h("div.sofas", { style: { "--rows": rows.length } }, rows.map((row) => h("div.sofa", { class: row.length ? "" : "free", style: { "--n": Math.max(2, row.length) } }, h("i.sback"), h("i.sarm.a"), h("i.sarm.b"),
    h("div.seats", row.map((p) => h(tap ? "button.sitter" : "div.sitter", {
      class: `${p.on === false ? "off" : ""} ${p.id === mine ? "mine" : ""}`, "data-id": p.id, type: tap ? "button" : null, onclick: tap ? () => tap(p) : null,
    }, character(p.avatar), names && h("span.tag", { dir: "auto" }, p.name)))),
    h("i.sfront"), h("i.sleg.a"), h("i.sleg.b"))));
}
export function hop(id) {
  for (const el of document.querySelectorAll(`[data-id="${id}"] .char`)) {
    el.classList.remove("hop");
    void el.offsetWidth;
    el.classList.add("hop");
  }
}
export const room = () => [h("i.lamp"), h("i.frame.f1", icon("star")), h("i.frame.f2", icon("moon")), h("i.frame.f3", icon("leaf"))];

export function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  return h("div.confetti", { "aria-hidden": "true" }, Array.from({ length: 42 }, (_, i) => {
    const s = icon(SHAPES[i % 4], `s-${SHAPES[i % 4]}`);
    s.style.setProperty("inset-inline-start", `${(i * 37) % 100}%`);
    s.style.setProperty("animation-delay", `${((i * 53) % 40) / 10}s`);
    s.style.setProperty("animation-duration", `${4 + ((i * 29) % 30) / 10}s`);
    return s;
  }));
}
