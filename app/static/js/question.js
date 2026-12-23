// The question itself: used by the live game, by playing alone and by the big screen.
import { h, face, button, add, fill } from "./ui.js";
import { icon, SHAPES, countPicture } from "./icons.js";
import { t, num, getLang } from "./i18n.js";
import { canRead, read } from "./sound.js";

export function picture(image, small) {
  if (!image) return null;
  if (image.flag) return h("img.pic.flag", { src: `/static/flags/${image.flag}.svg`, alt: "", class: small ? "small" : "" });
  if (image.photo) return h("img.pic.photo", { src: `/photos/${image.photo}`, alt: "" });
  if (image.count) return h("div.pic.counted", countPicture(image));
  return null;
}

export function heading(q, lang = getLang()) {
  const long = q.text.length > 75 ? "long" : "";
  return h("div.ask", { class: q.image ? "withpic" : "" },
    h("div.meta", h("span", t(q.kind === "choice" ? q.topic : q.kind === "number" ? "guess" : "vote"))),
    h("h1", { class: long }, q.text), picture(q.image),
    canRead(lang) && h("button.listen", { type: "button", onclick: () => read(speech(q), lang) }, icon("sound"), t("listen")));
}
export const speech = (q) => [q.text, ...(q.kind === "choice" && q.options ? q.options : [])].join(". ");

/** Four coloured answers. shown = the answers a small child may choose from. */
export function options(q, { shown, onpick }) {
  const list = h("div.options", { class: `n${shown ? shown.length : q.options.length}` });
  q.options.forEach((text, i) => {
    if (shown && !shown.includes(i)) return;
    list.append(h(onpick ? "button.option" : "div.option", { type: onpick ? "button" : null, class: `o-${SHAPES[i]} ${text.length > 26 ? "longtext" : ""}`, "data-i": i, onclick: onpick ? () => onpick(i, list) : null },
      h("span.shape", icon(SHAPES[i])), h("span.txt", text), h("span.who")));
  });
  return list;
}
export function lock(list, i) {
  list.classList.add("locked");
  for (const b of list.children) { b.disabled = true; b.classList.toggle("mine", Number(b.dataset.i) === i); }
}
export function markRight(list, right, mine) {
  list.classList.add("shown");
  for (const b of list.children) {
    const i = Number(b.dataset.i);
    b.disabled = true;
    b.classList.toggle("right", i === right);
    b.classList.toggle("wrong", i !== right);
    b.classList.toggle("mine", i === mine);
    if (i === right) fill(b.querySelector(".shape"), icon("check"));
  }
}

const show = (n, unit, year) => (year ? String(n) : num(n)) + (unit ? ` ${unit}` : "");
const isYear = (q) => !q.num.unit && q.num.min >= 1500 && q.num.max <= 2100;
export const amount = (n, q) => show(n, q.num.unit, isYear(q));

/** Guess the number: a big value, a slider, and plus / minus for the last steps. */
export function guesser(q, onsend) {
  const { min, max, step } = q.num;
  let value = min + Math.round((max - min) / 2 / step) * step;
  const out = h("output.guess", { dir: "auto" });
  const slider = h("input", { type: "range", id: "guess", min, max, step, value, "aria-label": q.text });
  const set = (v) => { value = Math.max(min, Math.min(max, v)); slider.value = value; out.textContent = amount(value, q); slider.style.setProperty("--at", `${((value - min) / (max - min)) * 100}%`); };
  slider.oninput = () => set(Number(slider.value));
  let hold;
  const stop = () => { clearTimeout(hold); clearInterval(hold); };
  const nudge = (d) => h("button.round.big", {
    type: "button", "aria-label": d > 0 ? "+" : "−",
    onpointerdown: () => { set(value + d * step); hold = setTimeout(() => { hold = setInterval(() => set(value + d * step), 60); }, 400); },
    onpointerup: stop, onpointerleave: stop, onpointercancel: stop,
    onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); set(value + d * step); } },
  }, icon(d > 0 ? "plus" : "minus"));
  set(value);
  return h("div.guesser", out, h("div.slide", { dir: "ltr" }, nudge(-1), slider, nudge(1)),
    h("div.ends", { dir: "ltr" }, h("span", { dir: "auto" }, amount(min, q)), h("span", { dir: "auto" }, amount(max, q))),
    button(t("sendGuess"), () => onsend(value), { cls: "main big", ico: "check" }));
}

/** The line that shows every guess and the right number. guesses: [{value, person?}] */
export function numberLine(q, answer, guesses) {
  const all = [answer, ...guesses.map((g) => g.value)];
  let low = Math.min(...all), high = Math.max(...all);
  const room = (high - low || q.num.max - q.num.min) * 0.12;
  low -= room; high += room;
  const at = (v) => `${((v - low) / (high - low)) * 100}%`;
  const line = h("div.line", { dir: "ltr" }, h("i.track"));
  const sorted = [...guesses].sort((a, b) => a.value - b.value);
  let last = -99, lane = 0, lanes = 0;
  for (const g of sorted) {
    const x = ((g.value - low) / (high - low)) * 100;
    lane = x - last < 11 ? (lane + 1) % 3 : 0;
    last = x;
    lanes = Math.max(lanes, lane);
    line.append(h("div.mark", { class: `lane${lane} ${g.best ? "best" : ""}`, style: { left: at(g.value) } }, g.person ? face(g.person.avatar) : icon("one"), h("small", { dir: "auto" }, amount(g.value, q))));
  }
  line.style.setProperty("--lanes", lanes);
  line.append(h("div.truth", { style: { left: at(answer) } }, h("b", { dir: "auto" }, amount(answer, q))));
  return line;
}
export const factCard = (fact) => fact && h("div.fact", h("b", t("didYou")), h("p", fact));
export const stack = (people) => add(h("span.stack"), people.slice(0, 8).map((p) => face(p.avatar)));
