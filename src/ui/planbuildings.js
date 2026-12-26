// How the buildings are drawn on the plan. The brush is that of planbrush.js, and a building is a
// piece as the ones of planpieces.js.
import { sizeOf } from "../model/buildings.js";
import { noise } from "../model/noise.js";
import { tone } from "./planbrush.js";
import { glass, spread } from "./planstacks.js";

// Boxes in a line from u0 to u1, each at the v that `at` gives for its place, from -1 to 1
const curve = (n, u0, u1, at, ...rest) =>
  Array.from({ length: n }, (_, i) => {
    const v = at((2 * i + 1) / n - 1);
    return [u0 + ((u1 - u0) * i) / n, v, u0 + ((u1 - u0) * (i + 1)) / n, v + 0.2, ...rest];
  });
// Boxes of each style in its plot, with the front at v = 1: from u, v to u, v in parts of it, from
// y to y in parts of its height, the colour of the roof and of the walls, what the walls have and
// the shape of the box or of its roof
const boxes = {
  plain: [[0.03, 0.05, 0.97, 0.95, 0, 1, "#dfe5e4", "#cdd6d6", "doors"]],
  headquarters: [
    [0.14, 0.12, 0.74, 0.48, 0, 0.36, "#dbe3e6", "#7ea3b6", "glass"],
    [0.22, 0.08, 0.9, 0.5, 0.36, 0.7, "#e6ecee", "#6f9bb1", "glass"],
    [0.1, 0.14, 0.7, 0.46, 0.7, 1, "#f1f4f4", "#7ea3b6", "glass"],
  ],
  terraces: [
    [0.08, 0.06, 0.92, 0.66, 0, 0.27, "#a9c08a", "#e3ddd0", "glass"],
    [0.08, 0.06, 0.8, 0.53, 0.27, 0.52, "#b7cb98", "#e3ddd0", "glass"],
    [0.08, 0.06, 0.68, 0.4, 0.52, 0.76, "#c6d6a9", "#e3ddd0", "glass"],
    [0.08, 0.06, 0.52, 0.28, 0.76, 1, "#e9ebe4", "#e3ddd0", "glass"],
  ],
  curved: curve(9, 0.07, 0.93, (s) => 0.07 + 0.24 * s * s, 0, 1, "#eef2f1", "#dfe6e6", "glass"),
  cantilever: [
    [0.06, 0.05, 0.94, 0.27, 0, 0.4, "#c2c8c3", "#8f5136", "glass"],
    [0.22, 0.05, 0.54, 0.56, 0.42, 1, "#5d6b74", "#3f4c55", "glass"],
  ],
  twin: [
    [0.07, 0.06, 0.45, 0.46, 0, 1, "#ece6d8", "#d9ceb9", "holes"],
    [0.45, 0.24, 0.57, 0.31, 0.34, 0.48, "#e9eeed", "#bfe0e6"],
    [0.57, 0.12, 0.93, 0.52, 0, 0.7, "#66757e", "#3b4a54", "glass"],
  ],
  lattice: [[0.09, 0.06, 0.91, 0.56, 0, 1, "#d6dedd", "#e2c07e", "mesh"]],
  courtyard: [
    [0.09, 0.04, 0.91, 0.21, 0, 1, "#cfd5d1", "#b96f52", "holes"],
    [0.09, 0.21, 0.26, 0.7, 0, 1, "#cfd5d1", "#b96f52", "holes"],
    [0.74, 0.21, 0.91, 0.7, 0, 1, "#cfd5d1", "#b96f52", "holes"],
    [0.26, 0.55, 0.45, 0.7, 0, 1, "#cfd5d1", "#b96f52", "holes"],
    [0.55, 0.55, 0.74, 0.7, 0, 1, "#cfd5d1", "#b96f52", "holes"],
    [0.45, 0.55, 0.55, 0.7, 0.56, 1, "#cfd5d1", "#b96f52", "holes"],
  ],
  brick: [
    [0.08, 0.08, 0.92, 0.4, 0, 0.5, "#7b858b", "#b5654f", "holes", "gable"],
    [0.38, 0.08, 0.62, 0.45, 0, 0.56, "#8a949a", "#b5654f", "holes", "gable"],
    [0.79, 0.28, 0.89, 0.43, 0, 0.8, "#dcd3bf", "#b5654f"],
    [0.8, 0.3, 0.88, 0.41, 0.8, 1, "#6fa892", "#6fa892"],
  ],
  meadow: [[0.06, 0.05, 0.94, 0.68, 0, 1, "#93b06a", "#c0b195", "glass", "slope"]],
  stacked: [
    [0.06, 0.08, 0.28, 0.4, 0, 0.32, "#d9772b", "#c56a25", "glass"],
    [0.1, 0.2, 0.2, 0.56, 0.32, 0.66, "#2b8a90", "#1f7f86", "glass"],
    [0.4, 0.08, 0.62, 0.4, 0, 0.32, "#e4e1d6", "#d3d0c4", "glass"],
    [0.48, 0.2, 0.62, 0.56, 0.32, 0.66, "#d6ab36", "#c39b2f", "glass"],
    [0.38, 0.1, 0.6, 0.26, 0.66, 1, "#35587a", "#2d4c66", "glass"],
    [0.74, 0.08, 0.96, 0.4, 0, 0.32, "#a63d33", "#96372e", "glass"],
    [0.8, 0.2, 0.9, 0.56, 0.32, 0.66, "#7d9a66", "#6f8b57", "glass"],
  ],
  modules: [
    [0.06, 0.04, 0.94, 0.2, 0, 1, "#d5dcda", "#eef1f0", "glass"],
    [0.06, 0.36, 0.94, 0.52, 0, 1, "#d5dcda", "#eef1f0", "glass"],
  ],
  tower: [
    [0.06, 0.08, 0.94, 0.5, 0, 0.26, "#dfe5e4", "#cfd8d8", "glass"],
    [0.24, 0.18, 0.36, 0.4, 0.26, 0.82, "#c9d3d4", "#dde3e2"],
    [0.18, 0.1, 0.42, 0.48, 0.82, 1, "#2f8f86", "#5fb3ad", "glass"],
  ],
  beacon: [
    [0.12, 0.05, 0.88, 0.62, 0, 0.13, "#93b06a", "#dde4e3", "glass", "round"],
    [0.44, 0.24, 0.56, 0.36, 0.13, 0.84, "#f0f2ef", "#eef1ef", "", "round"],
    [0.38, 0.18, 0.62, 0.42, 0.42, 0.5, "#e9edeb", "#cfd9da", "glass", "round"],
    [0.34, 0.14, 0.66, 0.46, 0.84, 0.97, "#e2744a", "#e9edeb", "glass", "round"],
  ],
  canteen: [
    [0.04, 0.08, 0.3, 0.46, 0, 0.62, "#dfe8ec", "#3f8fbd", "tiles"],
    [0.33, 0.06, 0.97, 0.5, 0, 0.9, "#f1f4f2", "#cdd9dc", "glass", "waves"],
    [0.33, 0.53, 0.97, 0.7, 0, 0.03, "#c49a68", "#a9794a"],
  ],
  clinic: [
    [0.06, 0.06, 0.36, 0.36, 0, 1, "#eef1ef", "#d5e8de", "glass", "round"],
    [0.22, 0.06, 0.95, 0.36, 0, 1, "#eef1ef", "#e0ebe5", "glass"],
    [0.47, 0.19, 0.61, 0.23, 1, 1.06, "#2f9e6b", "#2f9e6b"],
    [0.52, 0.14, 0.56, 0.28, 1, 1.06, "#2f9e6b", "#2f9e6b"],
    [0.68, 0.66, 0.94, 0.95, 0, 0.01, "#5a6a76", "#5a6a76", "", "round"],
  ],
  academy: [
    [0.05, 0.04, 0.95, 0.25, 0, 1, "#e6e3d9", "#e6b04a", "glass"],
    [0.16, 0.27, 0.36, 0.56, 0.2, 0.62, "#f1f3f0", "#d9643a", "glass"],
    [0.74, 0.28, 0.91, 0.5, 0, 0.62, "#ffffff", "#dde5e7", "", "ball"],
  ],
  parkdeck: [
    [0.05, 0.06, 0.77, 0.62, 0, 1, "#e4e7e4", "#4fae9f", "slats"],
    [0.79, 0.2, 0.96, 0.44, 0, 1, "#cfd5d2", "#e0b04a", "", "round"],
  ],
  workshop: [
    [0.04, 0.08, 0.7, 0.68, 0, 1, "#d7dbd3", "#c7cdc6", "doors", "saw"],
    [0.72, 0.16, 0.95, 0.62, 0, 0.55, "#e4e7e2", "#d5a640", "glass"],
  ],
  cfs: [[0.03, 0.06, 0.97, 0.56, 0, 1, "#dfe6ea", "#4d86b5", "doors", "ridge"]],
  store: [
    [0.04, 0.06, 0.64, 0.72, 0, 1, "#d6dee2", "#40718c", "", "ridge"],
    [0.66, 0.16, 0.95, 0.66, 0, 0.46, "#e6ebec", "#c3d0d6", "doors"],
  ],
  coldstore: [
    [0.17, 0.04, 0.98, 0.58, 0, 1, "#d3e2e8", "#eaf0f1", "ribbons"],
    [0.17, 0.58, 0.98, 0.7, 0, 0.34, "#4f8ba8", "#dfe7e9", "doors"],
    ...[0.24, 0.32, 0.4, 0.48].map((v) => [
      ...[0.02, v, 0.14, v + 0.035, 0, 0.16, "#f4f7f7", "#dfe6e8"],
    ]),
  ],
  wash: [
    [0.04, 0.3, 0.26, 0.62, 0, 0.62, "#35607c", "#2f96b5", "doors"],
    [0.05, 0.08, 0.1, 0.16, 0, 0.45, "#cfe4ec", "#9ccbdc", "", "round"],
    [0.12, 0.08, 0.17, 0.16, 0, 0.4, "#cfe4ec", "#9ccbdc", "", "round"],
    [0.19, 0.08, 0.24, 0.16, 0, 0.35, "#cfe4ec", "#9ccbdc", "", "round"],
    [0.34, 0.04, 0.97, 0.48, 0, 0.74, "#e9eeec", "#e0b04a", "doors"],
    [0.52, 0.88, 0.66, 0.93, 0, 0.44, "#d9772b", "#c56a25"],
    [0.68, 0.88, 0.82, 0.93, 0, 0.22, "#35789e", "#2d6a8f"],
    [0.84, 0.88, 0.98, 0.93, 0, 0.44, "#4d8a63", "#437a57"],
  ],
  border: [
    [0.03, 0.18, 0.18, 0.56, 0, 0.74, "#cfdcda", "#1d7d84", "glass"],
    [0.2, 0.05, 0.97, 0.64, 0, 1, "#f1f4f2", "#cfdad8", "doors", "waves"],
  ],
  scanner: [
    [0.05, 0.32, 0.28, 0.68, 0.34, 0.76, "#f1f3f0", "#5fa3b8", "glass"],
    [0.45, 0.28, 0.48, 0.72, 0, 0.78, "#dadfd8", "#c3c8c0"],
    [0.44, 0.44, 0.62, 0.5, 0.56, 0.84, "#ffffff", "#e2744a"],
    [0.59, 0.28, 0.62, 0.72, 0, 0.78, "#dadfd8", "#c3c8c0"],
    [0.76, 0.28, 0.79, 0.72, 0, 0.78, "#dadfd8", "#c3c8c0"],
    [0.75, 0.5, 0.93, 0.56, 0.56, 0.84, "#ffffff", "#e2744a"],
    [0.9, 0.28, 0.93, 0.72, 0, 0.78, "#dadfd8", "#c3c8c0"],
  ],
  customs: [
    [0.04, 0.08, 0.28, 0.6, 0, 0.8, "#e6e4e0", "#a55a52", "glass"],
    [0.36, 0.22, 0.95, 0.6, 0.42, 0.56, "#dcd6d2", "#a55a52"],
  ],
  firehouse: [
    [0.05, 0.3, 0.15, 0.44, 0, 1, "#c2473d", "#dde1dc", "glass"],
    [0.16, 0.06, 0.58, 0.44, 0, 0.42, "#f0f2ef", "#b5261f", "doors"],
    [0.6, 0.1, 0.95, 0.42, 0, 0.42, "#cdd2cd", "#9a4a40", "glass"],
  ],
  fuel: [
    [0.04, 0.24, 0.5, 0.48, 0.44, 0.54, "#f1f4f3", "#2f7fb8"],
    [0.04, 0.5, 0.5, 0.74, 0.44, 0.54, "#ffffff", "#2f7fb8"],
    [0.56, 0.1, 0.6, 0.36, 0, 0.24, "#e6ecee", "#c3d0d6"],
    [0.56, 0.42, 0.6, 0.68, 0, 0.24, "#e6ecee", "#c3d0d6"],
    [0.89, 0.06, 0.95, 0.17, 0, 1, "#f4f6f5", "#dfe7ea", "", "round"],
    ...[0.3, 0.4, 0.5].map((v) => [...[0.74, v, 0.94, v + 0.07, 0, 0.27, "#cfe2ea", "#5f9cc6"]]),
  ],
  battery: [
    [0.04, 0.08, 0.24, 0.64, 0, 0.8, "#dfe9e0", "#59a878", "glass"],
    [0.32, 0.16, 0.96, 0.4, 0.4, 0.52, "#cfe3d4", "#59a878"],
    [0.32, 0.56, 0.96, 0.8, 0.4, 0.52, "#cfe3d4", "#59a878"],
  ],
  substation: [
    [0.05, 0.1, 0.27, 0.68, 0, 0.6, "#dfe5e0", "#7fa58b"],
    [0.34, 0.2, 0.46, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
    [0.54, 0.2, 0.66, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
    [0.74, 0.2, 0.86, 0.5, 0, 0.42, "#8c9aa0", "#75838a"],
  ],
  pumps: [
    [0.05, 0.08, 0.38, 0.44, 0, 0.5, "#c9483e", "#d9ddd8", "doors"],
    [0.47, 0.06, 0.7, 0.42, 0, 0.92, "#dfe7e9", "#d3dcde", "", "round"],
    [0.73, 0.06, 0.96, 0.42, 0, 0.92, "#dfe7e9", "#d3dcde", "", "round"],
  ],
};
// What each one has before it, when it is not a row of spaces for cars
const lawns = [
    "curved",
    "cantilever",
    "courtyard",
    "brick",
    "meadow",
    "beacon",
    "canteen",
    "clinic",
    "academy",
    "parkdeck",
    "pumps",
  ],
  yards = ["scanner", "firehouse", "fuel", "wash", "border", "coldstore"],
  before = (style) => (lawns.includes(style) ? "lawn" : yards.includes(style) ? "yard" : "cars");
// Points of the ellipse inside a box, `by` times as big
const ellipse = ([a, b, c, e], by = 1) =>
  Array.from({ length: 28 }, (_, i) => {
    const t = (i * Math.PI) / 14;
    return [
      (a + c) / 2 + (Math.cos(t) * by * (c - a)) / 2,
      (b + e) / 2 + (Math.sin(t) * by * (e - b)) / 2,
    ];
  });
// What a wall of planbrush.js has, from y0 to y1
function details(p, o, y0, y1, has, side) {
  const [ru, rv] = p.rise,
    long = o.to - o.from,
    on = (u, y) => (o.axis === "x" ? [u + ru * y, o.at + rv * y] : [o.at + ru * y, u + rv * y]);
  if (has === "glass" || has === "mesh")
    for (let y = y0 + 1; y < y1 - 1.6; y += 3.4)
      p.patch(
        o,
        o.from + 0.6,
        o.to - 0.6,
        y,
        Math.min(y + 1.9, y1 - 0.5),
        tone(glass, o.by + 0.12),
      );
  if (has === "holes")
    for (const u of spread(long - 2, 3.6))
      for (let y = y0 + 1.2; y < y1 - 1.8; y += 3.6) {
        const mid = (o.from + o.to) / 2 + u;
        p.patch(o, mid - 0.75, mid + 0.75, y, y + 1.9, tone(glass, o.by + 0.12));
      }
  if (has === "doors" && o.axis === "x")
    for (const u of spread(long - 3, 7)) {
      const mid = (o.from + o.to) / 2 + u;
      p.patch(o, mid - 2, mid + 2, 0, Math.min(4.6, y1 * 0.7), tone("#5d6b73", o.by));
    }
  if (has === "mesh") {
    // Lattice over the glass
    const n = Math.max(1, Math.round(long / 6)),
      tall = Math.max(1, Math.round((y1 - y0) / 7));
    p.g.strokeStyle = tone(side, o.by + 0.16);
    p.g.lineWidth = 0.8;
    p.g.beginPath();
    for (let i = 0; i < n; i++)
      for (let k = 0; k < tall; k++)
        for (const f of [0, 1]) {
          const at = (s, q) => on(o.from + ((i + s) * long) / n, y0 + ((k + q) * (y1 - y0)) / tall);
          p.g.moveTo(...at(f, 0));
          p.g.lineTo(...at(1 - f, 1));
        }
    p.g.stroke();
  }
  if (has === "slats")
    for (let u = o.from + 0.6; u < o.to - 0.6; u += 1.9)
      p.patch(
        o,
        u,
        u + 0.9,
        y0 + 2.4,
        y1,
        tone("#e6c65a", o.by + 0.1 * noise("lama", u.toFixed(1))),
      );
  if (has === "tiles")
    for (let u = o.from; u < o.to - 1; u += 2.4)
      for (let y = y0; y < y1 - 1; y += 1.7)
        if (noise("azulejo", u.toFixed(1), y.toFixed(1)) < 0.5)
          p.patch(o, u, Math.min(o.to, u + 2.4), y, y + 1.7, tone("#8fc6dc", o.by));
  if (has === "ribbons")
    for (let u = o.from + 5; u < o.to - 5 - (y1 - y0) * 0.45; u += 13)
      for (const [e, w, c] of [
        [0, 1.4, "#3f7f9f"],
        [2.6, 3, "#8fcbe0"],
      ])
        p.shape(
          [
            on(u + e, y0),
            on(u + e + w, y0),
            on(u + e + w + (y1 - y0) * 0.45, y1),
            on(u + e + (y1 - y0) * 0.45, y1),
          ],
          tone(c, o.by + 0.1),
        );
}
// Cylinder, or dome when it is a "ball", inside a box
function drum(p, box, y0, y1, roof, side, has, ball) {
  const size = (y) => (ball ? Math.sqrt(Math.max(0, 1 - ((y - y0) / (y1 - y0)) ** 2)) : 1);
  if (p.lean)
    for (let y = y0; y < y1; y += 0.6) {
      const c = has === "glass" && (y - y0) % 3.4 > 1.4 ? glass : side;
      p.shape(
        ellipse(box, size(y)),
        tone(c, ball ? 0.86 + 0.16 * ((y - y0) / (y1 - y0)) : 0.88),
        y,
      );
    }
  if (!ball) p.shape(ellipse(box), roof, y1);
  else if (!p.lean)
    for (const [by, c] of [
      [1, tone(side, 0.94)],
      [0.6, roof],
    ])
      p.shape(ellipse(box, by), c);
}
// Volume whose roof goes up from the ground at the back to y1 at the front
function slope(p, [a, b, c, e], y1, roof, side) {
  const [ru, rv] = p.rise,
    top = [a, c].map((u) => [u + ru * y1, e + rv * y1]);
  if (p.lean)
    for (const w of p.walls([a, b, c, e]))
      if (w.axis === "z")
        p.shape([[w.at, b], [w.at, e], top[w.at === a ? 0 : 1]], tone(side, w.by));
      else if (w.n > 0) {
        p.patch(w, a, c, 0, y1, tone(side, w.by));
        details(p, w, 0, y1, "glass", side);
      }
  p.shape([[a, b], [c, b], top[1], top[0]], roof);
  // Path and skylights on it
  const on = (s, t) => [a + (c - a) * s + ru * y1 * t, b + (e - b) * t + rv * y1 * t],
    patch = (s, t, w, d, color) =>
      p.shape([on(s, t), on(s + w, t), on(s + w, t + d), on(s, t + d)], color);
  patch(0.1, 0, 0.05, 0.86, "#c49a68");
  patch(0.1, 0.84, 0.4, 0.13, "#c49a68");
  for (const [s, t] of [
    [0.3, 0.3],
    [0.5, 0.52],
    [0.7, 0.3],
    [0.84, 0.6],
  ])
    patch(s, t, 0.05, 0.08, "#dff0f4");
}
// A building of `style` on a plot in the middle of x, z, with its front to +Z or, with `back`, to
// the gate
export function building({ x, z, w, d, h, style = "plain", back }) {
  const turned = style !== "plain" && d > w * 1.15,
    [W, D] = turned ? [d, w] : [w, d],
    frame = { x, z, angle: (turned ? Math.PI / 2 : 0) + (back ? Math.PI : 0) },
    n = style === "plain" ? 1 : Math.max(1, Math.round(W / sizeOf(style)[0])),
    own = (draw) => (p) => p.within(frame, () => draw(p));
  // Its boxes in metres, one building after another
  const parts = Array.from({ length: n }, (_, k) => k).flatMap((k) =>
    boxes[style].map(([u0, v0, u1, v1, y0, y1, ...looks]) => ({
      box: [((k + u0) / n - 0.5) * W, (v0 - 0.5) * D, ((k + u1) / n - 0.5) * W, (v1 - 0.5) * D],
      ...{ y0: y0 * h, y1: y1 * h, looks },
    })),
  );
  return {
    box: [x - w / 2, z - d / 2, x + w / 2, z + d / 2],
    high: h + 2,
    key: ["edificio", w, d, h, style, back].join("|"),
    ground: own((p) => {
      p.flat([-W / 2, -D / 2, W / 2, D / 2], "#cdd2d0");
      if (style === "plain") return;
      const has = before(style);
      if (has === "yard") return p.flat([-W / 2 + 1, -D / 2 + 1, W / 2 - 1, D / 2 - 1], "#8d999e");
      if (has === "cars") {
        p.flat([-W / 2 + 2, D * 0.27, W / 2 - 2, D / 2 - 2], "#b4bdc1");
        for (const u of spread(W - 8, 3.2))
          p.flat([u - 0.12, D / 2 - 7, u + 0.12, D / 2 - 2.4], "#fff");
        return;
      }
      // Lawns on both sides of the path of each one, with their trees
      const long = W / n / 2 - 4;
      if (long > 4 && D > 24)
        for (let k = 0; k < n; k++)
          for (const e of [-1, 1]) {
            const u = ((k + 0.5) / n - 0.5) * W + e * (2.4 + long / 2);
            p.flat([u - long / 2, D * 0.27, u + long / 2, D / 2 - 2], "#a9c283");
            for (const f of spread(long - 3, 6))
              p.shape(
                ellipse([u + f - 1.7, D * 0.38 - 1.7, u + f + 1.7, D * 0.38 + 1.7]),
                "#5d8a5e",
              );
          }
      if (style === "courtyard")
        for (let k = 0; k < n; k++) {
          const u = ((k + 0.5) / n - 0.5) * W;
          p.flat([u - (W / n) * 0.24, -D * 0.29, u + (W / n) * 0.24, D * 0.05], "#a9c283");
        }
    }),
    shade: own((p) => {
      for (const { box, y0, y1 } of parts) p.shadow(box, y1, y0);
    }),
    solid: own((p) => {
      // From below up, and with the same height the far ones first
      const [ru, rv] = p.rise,
        eye = ({ box: [a, b, c, e] }) => -(a + c) * ru - (b + e) * rv,
        list = [...parts].sort((a, b) => a.y0 - b.y0 || eye(a) - eye(b));
      for (const { box, y0, y1, looks } of list) {
        const [roof, side, has, top] = looks,
          [a, b, c, e] = box,
          mid = (a + c) / 2;
        if (top === "round" || top === "ball") {
          drum(p, box, y0, y1, roof, side, has, top === "ball");
          continue;
        }
        if (top === "slope") {
          slope(p, box, y1, roof, side);
          continue;
        }
        p.prism(box, y0, y1, roof, side, (o) => details(p, o, y0, y1, has, side));
        if (top === "saw")
          for (const u of spread(c - a, 7))
            p.flat([mid + u - 1.6, b + 0.6, mid + u + 1.6, e - 0.6], "#8fb0bf", y1);
        if (top === "ridge" || top === "gable")
          p.flat([a, (b + e) / 2, c, e], tone(roof, 0.93), y1);
        if (top === "ridge")
          for (const u of spread(c - a - 6, 14))
            p.flat(
              [mid + u - 2, b + (e - b) * 0.2, mid + u + 2, b + (e - b) * 0.34],
              "#a9c3cf",
              y1,
            );
        if (top === "waves") {
          const m = Math.max(1, Math.round((c - a) / 8.6)),
            each = (c - a) / m;
          for (let k = 0; k < m; k++)
            p.flat([a + (k + 0.5) * each, b, a + (k + 1) * each, e], tone(roof, 0.86), y1);
        }
        // Machines on a flat roof
        if (y1 === h && c - a > 12 && !["waves", "gable"].includes(top))
          for (const u of spread(c - a - 6, 17)) {
            const m = (b + e) / 2;
            p.prism(
              [mid + u - 1.8, m - 1.5, mid + u + 1.8, m + 1.5],
              y1,
              y1 + 1.4,
              "#b9c3c6",
              "#9fabb0",
            );
          }
      }
    }),
  };
}
