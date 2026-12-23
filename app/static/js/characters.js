// The 16 family characters, drawn with a few simple shapes. Light comes from the top left.
const e = (x, y, a, b, f, more = "") => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${more}/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const l = (d, c = "#2a2230", w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const eyes = (y = 54, dx = 13, r = 4.6, c = "#2a2230") =>
  [60 - dx, 60 + dx].map((x) => e(x, y, r, r * 1.15, c) + e(x - r * 0.35, y - r * 0.45, r * 0.36, r * 0.36, "#fff")).join("");
const cheeks = (y = 66, dx = 21, c = "#ff9d8a") => e(60 - dx, y, 5, 3.2, c, 'opacity=".55"') + e(60 + dx, y, 5, 3.2, c, 'opacity=".55"');
const smile = (y = 68, w = 6) => l(`M${60 - w} ${y}q${w} ${w * 0.9} ${w * 2} 0`);
const head = (base, dark, a = 34, b = 31, y = 58) => e(60, y, a, b, dark) + e(57.8, y - 2.2, a - 2.4, b - 2.4, base);
const body = (base, dark) => p("M20 122c0-24 17-35 40-35s40 11 40 35z", dark) + p("M20 122c0-24 16-35 37-35 21 0 34 11 34 35z", base);
const pair = (f) => f(-1) + f(1);
const at = (s, x) => 60 + s * x;

const DRAW = {
  lion: () => body("#d4286f", "#a51c55") + e(60, 56, 47, 45, "#b45a16") + e(57, 53, 43, 41, "#d97a20") +
    pair((s) => e(at(s, 27), 30, 9, 9, "#f0b04a") + e(at(s, 27), 31, 4.5, 4.5, "#d97a20")) + head("#f8c765", "#e3a53e", 31, 29) +
    e(60, 69, 14, 10, "#ffe7b8") + eyes(53) + p("M54 61h12l-6 6z", "#7a3b1c") + l("M60 67v3m0 0q-4 5-8 2m8-2q4 5 8 2"),
  cat: () => body("#1f8a4f", "#176a3c") + pair((s) => p(`M${at(s, 32)} 50L${at(s, 31)} 17Q${at(s, 16)} 20 ${at(s, 10)} 32z`, "#e8791f") +
    p(`M${at(s, 27)} 40L${at(s, 27)} 25L${at(s, 17)} 32z`, "#ffc2ad")) + head("#ffa348", "#e8791f") + l("M60 29v9M50 31l2 8M70 31l-2 8", "#d2651a", 4) +
    e(60, 68, 12, 8, "#fff0dc") + eyes(54, 14) + p("M56 62h8l-4 4z", "#d4566b") + l("M60 66q-3 5-7 3m7-3q3 5 7 3") +
    l("M30 62l-14-3M30 68l-13 3M90 62l14-3M90 68l13 3", "#8a4a1c", 2),
  camel: () => body("#2b62c9", "#1f4a9c") + pair((s) => p(`M${at(s, 24)} 38Q${at(s, 40)} 20 ${at(s, 42)} 36Q${at(s, 38)} 46 ${at(s, 25)} 47z`, "#b98645")) +
    e(60, 28, 15, 11, "#a8733a") + e(60, 46, 28, 25, "#b98645") + e(58, 44, 26, 23, "#e0b071") + e(60, 71, 25, 19, "#c9985a") + e(58, 69, 23, 17, "#f3d09a") +
    eyes(47, 14) + l("M42 40q5-4 10-1M68 39q5-3 10 1", "#8a5a28", 3) + pair((s) => e(at(s, 7), 65, 2.4, 3, "#8a5a28")) + l("M50 76q10 7 20 0", "#6b4420"),
  fox: () => body("#0d8290", "#0a636e") + pair((s) => p(`M${at(s, 34)} 54L${at(s, 34)} 12Q${at(s, 15)} 18 ${at(s, 8)} 33z`, "#c9481a") +
    p(`M${at(s, 29)} 40L${at(s, 30)} 22L${at(s, 18)} 31z`, "#3a2430")) + p("M26 50Q34 28 60 28T94 50Q92 74 60 90Q28 74 26 50z", "#c9481a") +
    p("M26 50Q34 28 58 28T90 50Q87 72 60 87Q30 73 26 50z", "#ee6c2d") + p("M27 55Q44 56 60 74Q76 56 93 55Q88 76 60 90Q32 76 27 55z", "#fff3e4") +
    eyes(54, 14) + e(60, 77, 5.5, 4.4, "#2a2230") + l("M60 81v3"),
  rabbit: () => body("#f7b52c", "#d8931a") + pair((s) => e(at(s, 15), 20, 9.5, 25, "#cfc6d6", `transform="rotate(${s * 9} ${at(s, 15)} 20)"`) +
    e(at(s, 15), 21, 4.8, 18, "#f7a8bb", `transform="rotate(${s * 9} ${at(s, 15)} 20)"`)) + head("#f8f3fa", "#d6cbdd", 32, 29, 62) +
    eyes(58) + cheeks(69) + p("M56 65h8l-4 4z", "#e8718c") + l("M60 69q-3 5-7 3m7-3q3 5 7 3") + p("M56 73h8v7q-4 2-8 0z", "#fff") + l("M60 74v6", "#cfc6d6", 1.6),
  panda: () => body("#2c2a35", "#1d1b24") + pair((s) => e(at(s, 27), 31, 12, 12, "#2c2a35")) + head("#ffffff", "#d9d8e2", 35, 31) +
    pair((s) => e(at(s, 14), 56, 10, 12, "#2c2a35", `transform="rotate(${s * 24} ${at(s, 14)} 56)"`)) +
    pair((s) => e(at(s, 13), 55, 4.4, 5, "#fff") + e(at(s, 12.4), 55.5, 2.8, 3.4, "#15141b")) + e(60, 67, 5.5, 3.8, "#2c2a35") + smile(73, 6),
  bear: () => body("#e8e0d0", "#c9bda6") + pair((s) => e(at(s, 26), 32, 12, 12, "#70431f") + e(at(s, 26), 33, 6.5, 6.5, "#d79a68")) +
    head("#9a6033", "#70431f", 35, 31) + e(60, 69, 15, 11.5, "#e9bd8e") + eyes(53) + e(60, 64, 6, 4.4, "#2a2230") + l("M60 68v4m-6 2q6 4 12 0"),
  koala: () => body("#e2574c", "#b83e36") + pair((s) => e(at(s, 33), 42, 18, 18, "#7f8b9a") + e(at(s, 33), 43, 11, 11, "#f3d3d6")) +
    head("#aab6c4", "#7f8b9a", 32, 30) + eyes(54, 15) + e(60, 63, 7.5, 11, "#2f3542") + e(57.8, 58, 2.4, 3.6, "#66708a") + l("M52 78q8 4 16 0"),
  owl: () => body("#7b4a86", "#5d3566") + p("M28 60Q24 24 34 20Q44 30 60 30T86 20Q96 24 92 60Q90 90 60 90T28 60z", "#7a4f2c") +
    p("M28 58Q24 24 34 20Q44 30 59 30T84 21Q92 26 88 58Q86 87 59 87T28 58z", "#a56f42") + pair((s) => e(at(s, 14), 54, 16, 16, "#ffeccb") +
    e(at(s, 13), 54, 9.5, 9.5, "#f7b52c") + e(at(s, 12.5), 54, 5.6, 5.6, "#2a2230") + e(at(s, 12.5) - 2, 51.5, 2, 2, "#fff")) +
    p("M54 63h12l-6 11z", "#ee8a1d") + l("M48 80l4 3 4-3 4 3 4-3 4 3 4-3", "#7a4f2c", 2.4),
  penguin: () => body("#22354a", "#16232f") + e(60, 118, 21, 26, "#fff") + head("#2e4660", "#1b2b3b", 34, 32) + p("M60 48Q50 36 39 45T44 76Q52 84 60 84T76 76Q90 56 81 45T60 48z", "#fff") +
    eyes(56, 12) + p("M52 65Q60 60 68 65Q60 75 52 65z", "#f79a1e") + cheeks(68, 19) + p("M22 92q38 14 76 0v9q-38 14-76 0z", "#d4286f"),
  chick: () => body("#ffd34d", "#efb220") + p("M56 30q-6-14 3-18 1 7 4 9 3-6 9-5-2 8-6 14z", "#ee8a1d") + head("#ffe06b", "#f3bb2a", 34, 31) + eyes(55, 14, 5) + cheeks(66, 23) +
    p("M50 63Q60 56 70 63Q60 68 50 63z", "#f28a1c") + p("M51 64Q60 69 69 64Q60 77 51 64z", "#d4631a"),
  frog: () => body("#f28a1c", "#c96a0c") + pair((s) => e(at(s, 19), 33, 14, 14, "#3f8f2f") + e(at(s, 19.5), 32, 9, 9, "#fff") + e(at(s, 18.5), 32.5, 5, 5.6, "#2a2230") + e(at(s, 18.5) - 2, 30, 1.7, 1.7, "#fff")) +
    head("#6cc24a", "#3f8f2f", 37, 28, 61) + pair((s) => e(at(s, 5), 57, 1.6, 2, "#2f6f22")) + l("M40 67Q60 83 80 67", "#23521a", 3.4) + cheeks(67, 28, "#ffb27d"),
  monkey: () => body("#2f9e8f", "#20776b") + pair((s) => e(at(s, 35), 55, 12, 13, "#5f3a22") + e(at(s, 35), 56, 7, 8, "#f0bf92")) + head("#875434", "#5f3a22", 33, 32, 56) +
    p("M60 44Q50 34 40 44T44 66Q38 86 60 86T76 66Q86 54 80 44T60 44z", "#f6cfa5") + eyes(54, 12) + pair((s) => e(at(s, 3.5), 64, 1.7, 2, "#7a4a2c")) + l("M49 72q11 9 22 0", "#7a3f2c", 3.2),
  elephant: () => body("#f7b52c", "#d8931a") + pair((s) => e(at(s, 36), 52, 21, 25, "#6f86a8") + e(at(s, 36), 53, 14, 18, "#f1b9c0")) + head("#a5b9d6", "#7a91b5", 29, 29, 54) +
    p("M50 60Q49 84 56 92Q64 100 74 92L69 86Q63 90 62 82L70 60z", "#7a91b5") + p("M50 60Q49 83 55 90Q62 97 70 92L67 88Q59 90 59 82L66 60z", "#a5b9d6") +
    l("M52 73q6 2 9 0M53 81q4 2 7 0", "#7a91b5", 2) + eyes(51, 14) + cheeks(62, 21),
  octopus: () => pair((s) => l(`M${at(s, 12)} 84Q${at(s, 14)} 108 ${at(s, 6)} 118M${at(s, 24)} 80Q${at(s, 38)} 100 ${at(s, 28)} 116M${at(s, 30)} 72Q${at(s, 54)} 84 ${at(s, 47)} 106`, "#7d3fa8", 13)) +
    head("#a862d6", "#7d3fa8", 37, 37, 54) + e(44, 34, 5, 3.4, "#c78cec") + e(54, 28, 3, 2, "#c78cec") + eyes(56, 14, 6) + cheeks(68, 23) + smile(69, 7),
  dino: () => body("#2f9e62", "#20774a") + p("M60 8l9 14h-18zM36 17l14 10-14 7zM84 17l-14 10 14 7z", "#f28a1c") + head("#58c987", "#2f9e62", 34, 33, 57) + e(60, 70, 23, 15, "#45b574") + e(58, 68, 21, 13, "#8be0ae") +
    eyes(48, 15) + pair((s) => e(at(s, 7), 63, 2, 2.4, "#1f6b42")) + l("M45 73q15 9 30 0", "#1f6b42", 3) + p("M50 75.5l3 5 3-4zM64 76.5l3 4 3-5z", "#fff"),
};

export const CHARACTERS = Object.keys(DRAW);

export function character(id) {
  const box = document.createElement("span");
  box.className = "char";
  box.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">${(DRAW[id] || DRAW.cat)()}</svg>`; // only our own drawings
  return box;
}
