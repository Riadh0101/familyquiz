// Small icons, 24 x 24. Lines unless marked with "f:" (filled).
const I = {
  star: "f:M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.7l-6.3 3.5L7 14.1 1.8 9.2l7.1-.9z",
  moon: "f:M20.6 14.9A9.4 9.4 0 0 1 9.1 3.4 9.4 9.4 0 1 0 20.6 14.9z",
  heart: "f:M12 21.2S2 15.2 2 8.6A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 10 2.6c0 6.6-10 12.6-10 12.6z",
  leaf: "f:M21.5 2.5C9 2 3 8 3 14c0 1.7.5 3.2 1.3 4.400L2 21.500l1.6 1 2.3-3C13.5 23 22 17 21.5 2.500zM7 17c1.5-4 4.5-7 9-9-3 3-6 5.5-9 9z",
  back: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", check: "M4.5 12.500l5 5 10-11", cross: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14", minus: "M5 12h14",
  sound: "M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM15.5 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11", mute: "M4 9.500v5h3.500L12 18.500v-13L7.5 9.500zM16 9.500l5 5M21 9.500l-5 5",
  pause: "M8.5 5v14M15.5 5v14", play: "f:M7 4.500v15l12.5-7.500z", end: "f:M6 6h12v12H6z",
  tv: "M3 5h18v12H3zM8 21h8M12 17v4", phone: "M7.5 2.500h9v19h-9zM11 18.500h2", phones: "M3 6h7.500v14H3zM13.5 6H21v14h-7.500zM6 17h1.500M16.5 17H18",
  trophy: "M7 4h10v6a5 5 0 0 1-10 0zM7 6H3.500c0 4 2 5 4 5M17 6h3.500c0 4-2 5-4 5M12 15v4M8 20h8",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.500v2M12 19.500v2M2.5 12h2M19.5 12h2M5.3 5.300l1.4 1.400M17.3 17.300l1.4 1.400M5.3 18.700l1.4-1.400M17.3 6.700l1.4-1.4",
  one: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 21c0-4 3-6.5 7.5-6.500s7.5 2.5 7.5 6.5", share: "M12 15V3.500M8 7l4-4 4 4M5 12v8.500h14V12",
  gear: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5", full: "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5",
  edit: "M4 20l1-4.500L16.5 4l3.5 3.500L8.5 19z", trash: "M5 7h14M9.5 7V4h5v3M7 7l1 13.500h8L17 7", photo: "M3 5.500h18v13H3zM3 16l5-5 4 4 3-3 6 5M15.5 9.500h.01",
  lock: "M6 11h12v9.500H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3", search: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.500L20.5 20.5", up: "M12 19V5M6 11l6-6 6 6", down: "M12 5v14M6 13l6 6 6-6",
  exit: "M14 4H5v16h9M10 12h11M17.5 8.500L21 12l-3.5 3.5",
};
export const SHAPES = ["star", "moon", "heart", "leaf"];
const NS = "http://www.w3.org/2000/svg";

export function icon(name, cls = "") {
  const svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  const d = I[name] || "", filled = d.startsWith("f:");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("class", `icon ${filled ? "filled" : ""} ${["back", "next", "exit"].includes(name) ? "flip" : ""} ${cls}`);
  svg.setAttribute("aria-hidden", "true");
  path.setAttribute("d", filled ? d.slice(2) : d);
  if (name === "leaf") path.setAttribute("fill-rule", "evenodd");
  svg.append(path);
  return svg;
}

// "How many do you count?" - the same picture on every phone, made from the seed.
export function countPicture({ count, shape, seed }) {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 240 120");
  svg.setAttribute("class", `count s-${shape}`);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) % 1000) / 1000;
  const cells = Array.from({ length: 18 }, (_, i) => i).map((i) => [rnd(), i]).sort((a, b) => a[0] - b[0]).slice(0, count);
  for (const [, i] of cells) {
    const g = document.createElementNS(NS, "path");
    const x = (i % 6) * 39 + 6 + rnd() * 5, y = Math.floor(i / 6) * 38 + 4 + rnd() * 5, turn = rnd() * 40 - 20;
    g.setAttribute("d", I[shape].slice(2));
    g.setAttribute("transform", `translate(${x} ${y}) scale(1.2) rotate(${turn} 12 12)`);
    svg.append(g);
  }
  return svg;
}
