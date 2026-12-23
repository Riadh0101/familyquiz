// All sounds are made here with simple tones: no files to load.
let ctx = null, on = localStorage.getItem("fq.sound") !== "off";
const start = () => { if (!ctx && window.AudioContext) ctx = new AudioContext(); if (ctx && ctx.state === "suspended") ctx.resume(); };
for (const ev of ["pointerdown", "keydown"]) addEventListener(ev, start, { passive: true });

function tone(freq, at = 0, len = 0.15, type = "triangle", vol = 0.16, to = freq) {
  if (!on || !ctx || ctx.state !== "running") return;
  const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + len + 0.02);
}
const run = (notes, step, len, type, vol) => notes.forEach((n, i) => tone(n, i * step, len, type, vol));

const SOUNDS = {
  tap: () => tone(520, 0, 0.07, "sine", 0.12, 700),
  join: () => run([440, 660], 0.08, 0.14),
  jump: () => tone(300, 0, 0.18, "sine", 0.14, 720),
  count: () => tone(440, 0, 0.13, "square", 0.06),
  go: () => run([523, 659, 784], 0.07, 0.22),
  question: () => run([392, 523], 0.11, 0.2),
  tick: () => tone(980, 0, 0.05, "square", 0.045),
  locked: () => tone(600, 0, 0.08, "sine", 0.1),
  right: () => run([523, 659, 784, 1047], 0.075, 0.2),
  wrong: () => run([311, 233], 0.13, 0.22, "sine", 0.14),
  reveal: () => run([392, 494, 587], 0.06, 0.24),
  scores: () => run([330, 392, 440], 0.09, 0.14, "sine"),
  win: () => { run([523, 523, 523, 698, 880, 784, 1047], 0.15, 0.32); run([262, 349, 262, 523], 0.28, 0.4, "sine", 0.12); },
};
export const play = (name) => SOUNDS[name]?.();
export const soundOn = () => on;
export function setSound(value) { on = value; localStorage.setItem("fq.sound", on ? "on" : "off"); start(); if (on) play("tap"); }
export const buzz = (ms) => { try { if (on) navigator.vibrate?.(ms); } catch { /* not allowed: fine */ } };

// Reading aloud, with the voices of the phone itself.
const VOICE = { en: "en-US", ar: "ar-SA", fr: "fr-FR" };
export function canRead(lang) {
  if (!("speechSynthesis" in window)) return false;
  const all = speechSynthesis.getVoices();
  return !all.length || all.some((v) => v.lang.toLowerCase().startsWith(lang));
}
export function read(text, lang) {
  if (!canRead(lang)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = VOICE[lang];
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (voice) u.voice = voice;
  u.rate = 0.92;
  speechSynthesis.speak(u);
}
export const hush = () => { if ("speechSynthesis" in window) speechSynthesis.cancel(); };
