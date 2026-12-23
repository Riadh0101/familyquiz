// Talking to the server.
import { getLang, t } from "./i18n.js";

const KEY = "fq.players";
export const device = localStorage.getItem("fq.device") || (() => {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
  localStorage.setItem("fq.device", id);
  return id;
})();

/** Players known on this phone: [{id, name, avatar, token}], the first one is playing now. */
export const known = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
export const current = () => known()[0] || null;
export function remember(p) {
  const small = { id: p.id, name: p.name, avatar: p.avatar, kid: p.kid, token: p.token };
  localStorage.setItem(KEY, JSON.stringify([small, ...known().filter((x) => x.id !== p.id)].slice(0, 8)));
}
export const forget = (id) => localStorage.setItem(KEY, JSON.stringify(known().filter((x) => x.id !== id)));

export async function api(method, path, data, raw) {
  const headers = {};
  if (current()) headers["X-Player"] = current().token;
  if (data !== undefined) headers["Content-Type"] = raw ? data.type : "application/json";
  let res, out;
  try {
    res = await fetch(`/api/${path}`, { method, headers, body: data === undefined ? undefined : raw ? data : JSON.stringify(data) });
    out = await res.json();
  } catch {
    throw Object.assign(new Error("net"), { code: "net" });
  }
  if (!res.ok) throw Object.assign(new Error(out.error), { code: out.error, info: out });
  return out;
}
export const problem = (e) => ({ net: t("netError"), too_many: t("tooMany"), bad_name: t("badName"), no_room: t("noRoom"), no_questions: t("noQuestions") }[e.code] || t("netError"));

export const hostKey = (code) => { try { return JSON.parse(localStorage.getItem("fq.host") || "{}")[code]; } catch { return undefined; } };
export function keepHostKey(code, key) { localStorage.setItem("fq.host", JSON.stringify({ [code]: key })); }

/** The live line. It comes back by itself when the network or the phone was away. */
export class Live {
  constructor(code, screen, on) {
    Object.assign(this, { code, screen, on, tries: 0, over: false, offset: 0 });
    this.back = () => { if (document.visibilityState === "visible") { this.awake(); if (!this.ws || this.ws.readyState > 1) this.open(); else this.send({ t: "ping" }); } };
    document.addEventListener("visibilitychange", this.back);
    addEventListener("online", this.back);
    this.beat = setInterval(() => { this.send({ t: "ping" }); if (Date.now() - this.heard > 45000) this.ws?.close(); }, 20000);
    this.awake();
    this.open();
  }
  async awake() { try { this.lock = await navigator.wakeLock?.request("screen"); } catch { /* old phone: the screen may go dark */ } }
  now() { return Date.now() / 1000 + this.offset; }
  open() {
    if (this.over) return;
    clearTimeout(this.timer);
    this.heard = Date.now();
    const ws = (this.ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/live`));
    ws.onopen = () => ws.send(JSON.stringify({ code: this.code, screen: this.screen, host: hostKey(this.code), token: current()?.token, device, lang: getLang() }));
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      const msg = JSON.parse(e.data);
      this.heard = Date.now();
      this.tries = 0;
      if (msg.now) this.offset = msg.now - Date.now() / 1000;
      if (["error", "kicked", "closed", "bye"].includes(msg.t)) this.stop();
      this.on(msg);
    };
    ws.onclose = () => {
      if (this.over || ws !== this.ws) return;
      if (this.tries++ > 0) this.on({ t: "lost" });
      this.timer = setTimeout(() => this.open(), Math.min(5000, 400 * this.tries));
    };
  }
  send(msg) { if (this.ws?.readyState === 1) { this.ws.send(JSON.stringify(msg)); return true; } return false; }
  stop() {
    this.over = true;
    clearInterval(this.beat);
    clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.back);
    removeEventListener("online", this.back);
    this.lock?.release?.().catch(() => {});
    setTimeout(() => this.ws?.close(), 150);
  }
}
