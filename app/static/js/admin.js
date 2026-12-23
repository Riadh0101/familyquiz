// Admin area: own questions with photos, ready questions on / off, players.
import { h, fill, show, button, iconButton, face, toast, dialog, ask, topbar, langSwitch, segment, toggle } from "./ui.js";
import { icon } from "./icons.js";
import { t, num, getLang, LANGS, LANG_NAMES } from "./i18n.js";
import { api, problem } from "./api.js";
import { TOPICS } from "./home.js";
import { go } from "./main.js";

let tab = "own", data = null;
const bar = (again, out) => topbar(button(t("home"), () => go("/"), { ico: "back", cls: "ghost" }), [langSwitch(again), out]);
const textIn = (x) => (x ? x[getLang()] || LANGS.map((l) => x[l]).find(Boolean) || "" : "");

export async function adminPage() {
  try { data = await api("GET", "admin/overview"); } catch (e) { return e.code === "no_admin" ? login() : toast(problem(e), true); }
  const box = h("div.flow");
  const out = button(t("adOut"), async () => { await api("POST", "admin/logout", {}).catch(() => {}); go("/"); }, { ico: "exit", cls: "ghost" });
  show(h("div.page", bar(adminPage, out), h("main.wide", h("h1", t("adTitle")),
    segment("adtab", [["own", `${t("adOwn")} (${data.own.length})`], ["bank", t("adBank")], ["players", `${t("adPlayers")} (${data.players.length})`]], tab, (v) => { tab = v; paint(); }), box)), null, "plain");
  const paint = () => fill(box, { own, bank, players }[tab]());
  paint();
}

function login() {
  const pass = h("input", { id: "password", type: "password", autocomplete: "current-password", "aria-label": t("adPass") });
  const user = h("input.hide", { type: "text", name: "username", autocomplete: "username", value: "SuperAdmin", tabIndex: -1, "aria-hidden": "true" });
  show(h("div.page", bar(login), h("main.narrow", h("h1", t("adTitle")), h("form.card.whoform", {
    onsubmit: async (e) => {
      e.preventDefault();
      try { await api("POST", "admin/login", { password: pass.value }); adminPage(); } catch (err) { toast(err.code === "wrong_password" ? t("adWrong") : problem(err), true); pass.select(); }
    },
  }, user, h("label.lab", { htmlFor: "password" }, t("adPass")), pass, h("button.btn.main.big.wide", { type: "submit" }, icon("lock"), h("span", t("adEnter")))))), null, "plain");
  pass.focus();
}

// ---------- our questions ----------
function own() {
  const ideas = ["idea1", "idea2", "idea3", "idea4", "idea5"];
  return [h("section.card.intro", h("p", t("adOwnIntro")), button(t("adNew"), () => editor(), { cls: "main big", ico: "plus" }),
    h("p.lab", t("adIdeas")), h("div.pills", ideas.map((k) => h("button.idea", { type: "button", onclick: () => editor({ text: { [getLang()]: t(k) } }) }, t(k))))),
  data.own.length ? h("ul.qlist", data.own.map((q) => h("li", { class: q.active ? "" : "off" },
    q.image?.photo && h("img", { src: `/photos/${q.image.photo}`, alt: "", loading: "lazy" }),
    h("div.grow", h("b", textIn(q.text)), h("p", icon("check"), textIn(q.options[0]), h("span.soft", ` · ${t(q.topic)} · ${t(["", "easy", "mixed", "hard"][q.level])}`))),
    iconButton("edit", t("adEdit"), () => editor(q)),
    iconButton("trash", t("adDel"), async () => { if (await ask(t("adDelQ"), t("adDel"))) { await api("DELETE", `admin/questions/${q.id}`).catch((e) => toast(problem(e), true)); adminPage(); } }))))
    : h("p.soft.center", t("adNoneOwn"))];
}

function editor(q = {}) {
  const v = { text: { ...q.text }, options: Array.from({ length: 4 }, (_, i) => ({ ...q.options?.[i] })), fact: { ...q.fact }, photo: q.image?.photo || null, topic: q.topic || "family", level: q.level || 1, active: q.active !== false };
  let lang = LANGS.find((l) => v.text[l] && l === getLang()) || LANGS.find((l) => v.text[l]) || getLang();
  const fields = h("div.stackbtn"), pic = h("div.photobox");
  const input = (id, label, obj, max, area) => {
    const el = h(area ? "textarea" : "input", { id, maxLength: max, rows: area ? 2 : null, type: area ? null : "text", value: obj[lang] || "", dir: "auto", lang, autocomplete: "off", oninput: () => { obj[lang] = el.value; } });
    return h("label.field", h("span", label), el);
  };
  const opt = (s) => h("span", s, h("small.soft", ` (${t("fOptional")})`));
  const paintFields = () => fill(fields, segment("qlang", LANGS.map((l) => [l, LANG_NAMES[l]]), lang, (l) => { lang = l; paintFields(); }), h("p.soft", t("fLangs")),
    input("q-text", t("fText"), v.text, 240, true), h("div.good", input("q-right", t("fRight"), v.options[0], 80)),
    input("q-w1", t("fWrong", 1), v.options[1], 80), input("q-w2", opt(t("fWrong", 2)), v.options[2], 80), input("q-w3", opt(t("fWrong", 3)), v.options[3], 80),
    input("q-fact", opt(t("fFact")), v.fact, 240, true));
  const file = h("input.hide", { type: "file", accept: "image/*", id: "q-photo", onchange: async () => {
    if (!file.files[0]) return;
    pic.classList.add("busy");
    try { v.photo = (await api("POST", "admin/photo", await smaller(file.files[0]), true)).photo; } catch (e) { toast(e.code === "bad_photo" || e.code === "too_big" ? t("adBadPhoto") : problem(e), true); }
    file.value = "";
    paintPic();
  } });
  const paintPic = () => { pic.classList.remove("busy"); fill(pic, v.photo && h("img", { src: `/photos/${v.photo}`, alt: "" }), button(t("fPhoto"), () => file.click(), { ico: "photo" }), v.photo && button(t("fPhotoOff"), () => { v.photo = null; paintPic(); }, { ico: "cross" })); };
  paintFields();
  paintPic();
  const topic = h("select", { id: "q-topic", onchange: () => { v.topic = topic.value; } }, ["family", ...TOPICS.filter((x) => x !== "family")].map((x) => h("option", { value: x, selected: x === v.topic }, t(x))));
  const d = dialog(q.id ? t("adEdit") : t("adNew"), h("div.stackbtn", fields, file, pic,
    h("label.field", h("span", t("fTopic")), topic), h("div.field", h("span", t("level")), segment("qlevel", [[1, t("easy")], [2, t("mixed")], [3, t("hard")]], v.level, (x) => { v.level = x; })),
    toggle(t("adOnOff"), null, v.active, (x) => { v.active = x; }),
    h("div.sticky", button(t("save"), async () => {
      try { await api(q.id ? "PUT" : "POST", `admin/questions${q.id ? `/${q.id}` : ""}`, v); } catch (e) {
        return toast({ missing_text: t("adNoText"), missing_options: t("adNoOptions"), same_options: t("adSame"), bad_photo: t("adBadPhoto") }[e.code] || problem(e), true);
      }
      d.close();
      toast(t("adSaved"));
      adminPage();
    }, { cls: "main big wide", ico: "check" }))));
}

/** Phone photos are very big: make them smaller here, before they travel. */
async function smaller(file) {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = h("canvas", { width: Math.round(img.width * k), height: Math.round(img.height * k) });
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no()), "image/jpeg", 0.88));
  } catch { return file; }
}

// ---------- ready questions ----------
function bank() {
  let topic = "", max = 40;
  const list = h("ul.qlist"), more = h("div.center");
  const search = h("input", { id: "search", type: "search", placeholder: t("adSearch", data.bank.length), "aria-label": t("adSearch", data.bank.length), oninput: () => { max = 40; paint(); } });
  const pick = h("select", { id: "bank-topic", "aria-label": t("fTopic"), onchange: () => { topic = pick.value; max = 40; paint(); } }, h("option", { value: "" }, t("allTopics")), [...new Set(data.bank.map((q) => q.topic))].map((x) => h("option", { value: x }, t(x))));
  const paint = () => {
    const word = search.value.trim().toLowerCase();
    const rows = data.bank.filter((q) => (!topic || q.topic === topic) && (!word || LANGS.some((l) => `${q.text[l]} ${q.right?.[l] || ""}`.toLowerCase().includes(word))));
    fill(list, rows.slice(0, max).map((q) => h("li", { class: q.on ? "" : "off" }, h("div.grow", h("b", textIn(q.text)), h("p", q.right && icon("check"), textIn(q.right), h("span.soft", ` · ${t(q.topic)}`))),
      h("label.toggle.only", h("input", { type: "checkbox", checked: q.on, "aria-label": t("adOnOff"), onchange: async (e) => {
        const on = e.target.checked;
        try { await api("POST", "admin/switch", { key: q.key, on }); q.on = on; e.target.closest("li").classList.toggle("off", !on); } catch (err) { e.target.checked = !on; toast(problem(err), true); }
      } }), h("i.knob")))));
    fill(more, rows.length > max && button(t("adMore"), () => { max += 60; paint(); }));
  };
  paint();
  return [h("p.soft", t("adBankIntro")), h("div.row.filter", search, pick), list, more];
}

// ---------- players ----------
function players() {
  if (!data.players.length) return h("p.soft.center", t("adNobody"));
  return h("ul.qlist", data.players.map((p) => h("li", face(p.avatar), h("div.grow", h("b", p.name), h("p.soft", t("adGames", num(p.games), num(p.points)), p.kid ? ` · ${t("adKid")}` : "")),
    iconButton("edit", t("adRename"), () => {
      const name = h("input", { id: "rename", type: "text", maxLength: 16, value: p.name, "aria-label": t("yourName") });
      const d = dialog(t("adRename"), h("form.stackbtn", { onsubmit: async (e) => { e.preventDefault(); try { await api("PATCH", `admin/players/${p.id}`, { name: name.value }); d.close(); adminPage(); } catch (err) { toast(problem(err), true); } } }, name, h("button.btn.main", { type: "submit" }, h("span", t("save")))), { cls: "small" });
    }),
    iconButton("trash", t("adDel"), async () => { if (await ask(t("adDelP", p.name), t("adDel"))) { await api("DELETE", `admin/players/${p.id}`).catch((e) => toast(problem(e), true)); adminPage(); } }))));
}
