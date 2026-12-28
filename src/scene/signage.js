import { box, hex, paint } from "./kit.js";

// Building signs. The canvas keeps the proportions of the panel, so letters are never
// stretched, and equal signs share their material.
const faces = new Map();
const draw = {
  wrench: "M15 4a6 6 0 0 0-6 8L3 18l3 3 6-6a6 6 0 0 0 8-6l-4 3-3-3z",
  box: "M3 8l9-5 9 5v9l-9 5-9-5z",
  search: "M10 3a7 7 0 1 0 4.2 12.6L20 21l2-2-5.6-5.8A7 7 0 0 0 10 3z",
  truck: "M2 6h12v10H2z M15 9h4l3 4v3h-7z M4 17h4v3H4z M16 17h4v3h-4z",
  drop: "M12 2c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z",
  flame: "M12 2c1 5 6 7 6 13a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 2-3 2-6 1-10z",
  shield:
    "M12 1.5l8.5 3V11c0 5.2-3.5 9.4-8.5 11.5C7 20.4 3.5 16.2 3.5 11V4.5z M12 6l-1.5 3.3-3.5.4 2.6 2.5-.7 3.6 3.1-1.8 3.1 1.8-.7-3.6 2.6-2.5-3.5-.4z",
  anchor:
    "M11 7a3 3 0 1 1 2 0v2h4v2h-4v8c3 0 5-2 6-5l2 1c-1 5-4 7-9 7s-8-2-9-7l2-1c1 3 3 5 6 5v-8H7V9h4z",
};
// Material of a panel `ratio` times as wide as tall, with an icon of `draw`. It is painted the
// first time, and all the equal panels share it.
function face(text, icon, ratio, back, accent) {
  const id = [text, icon, ratio.toFixed(2), back, accent].join();
  if (faces.has(id)) return faces.get(id);
  const H = 96,
    W = Math.round(H * ratio);
  // The icon on a square of the accent colour and the text in the rest, squeezed when it is long
  const m = paint(W, H, (g) => {
    g.fillStyle = hex(back);
    g.fillRect(0, 0, W, H);
    g.fillStyle = hex(accent);
    g.fillRect(0, 0, H, H);
    g.fillRect(0, H - 6, W, 6);
    g.save();
    g.translate(H * 0.17, H * 0.15);
    g.scale((H * 0.66) / 24, (H * 0.66) / 24);
    g.fillStyle = "#ffffff";
    g.fill(new Path2D(draw[icon]), "evenodd");
    g.restore();
    g.fillStyle = "#ffffff";
    g.font = "600 52px 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
    g.letterSpacing = "3px";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, H + (W - H) / 2, H / 2, W - H - 28);
  });
  // Faint backlight, so that signs stay readable at night.
  m.emissiveMap = m.map;
  m.emissive.set(0xffffff);
  m.emissiveIntensity = 0.22;
  faces.set(id, m);
  return m;
}
// Panel on a thin frame. It faces +Z, turned by `turn` radians.
export function label(text, icon, x, y, z, w, h, { back = 0x17303f, accent = 0x119689, turn = 0 }) {
  box(x, y, z, w + 0.3, h + 0.3, 0.2, 0xdfe5e6).rotation.y = turn;
  // Slightly proud of its frame.
  const out = [x + 0.13 * Math.sin(turn), z + 0.13 * Math.cos(turn)];
  box(out[0], y, out[1], w, h, 0.06, face(text, icon, w / h, back, accent)).rotation.y = turn;
}
