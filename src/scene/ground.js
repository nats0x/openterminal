import * as T from "three";
import { box, cylinder, dark, flush, mat, steel, strip, yellow } from "./kit.js";
import { G, layout } from "./plan.js";
import { craneLane, quayside } from "./quay.js";
import { scene } from "./stage.js";
import { arrow } from "./surroundings.js";

// Quay deck. With the side berth it runs on to the corner, where both fronts meet.
const { R, half, off } = G,
  fenceZ = G.gate.fence,
  asphalt = 0x354858,
  concrete = 0x8b979c,
  end = G.side ? G.side.x : half;
// A single solid: two slabs side by side would cast a shadow line along their joint.
const outline = [
  [-half, 0],
  [end, 0],
  ...(G.side
    ? [
        [end, G.side.length],
        [half, G.side.length],
      ]
    : []),
  [half, -fenceZ],
  [-half, -fenceZ],
];
const slab = new T.Mesh(
  new T.ExtrudeGeometry(new T.Shape(outline.map((p) => new T.Vector2(...p))), {
    depth: 4,
    bevelEnabled: false,
  }),
  mat(concrete),
);
slab.rotation.x = -Math.PI / 2;
slab.position.y = -4;
slab.castShadow = slab.receiveShadow = true;
scene.add(slab);
quayside(end, -1, end + half, {
  rails: G.side ? 30 : 3,
  bollards: (end + half) % 20 || 20,
});
craneLane(10 - half, G.side ? end - 27 : half - 10);
if (G.side) {
  // The lane turns into the one of the side berth.
  for (const r of [12.9, 17.1])
    for (const a of [0.26, 0.785, 1.31])
      strip(end - 25 + r * Math.sin(a), -25 + r * Math.cos(a), 3.6, 0.14, yellow).rotation.y = a;
  // Roller fender that shields the corner
  for (const y of [-0.85, -2.05]) box(end, y, 0, 2.6, 1, 2.6, dark, null, cylinder);
  for (const y of [-0.3, -1.45]) box(end, y, 0, 1.9, 0.2, 1.9, steel, null, cylinder);
}

// Road grid. Lines and arrows are cut at every crossing and block entrance.
function dashes(x0, x1, paintDash) {
  const n = Math.floor((x1 - x0 + 5) / 9),
    first = (x0 + x1 - (n - 1) * 9) / 2;
  for (let i = 0; i < n; i++) paintDash(first + i * 9);
}
function pieces(a, b, gaps) {
  const out = [];
  let from = a;
  for (const [u, v] of gaps.filter(([u, v]) => v > a && u < b).sort((p, q) => p[0] - q[0])) {
    if (u > from) out.push([from, u]);
    from = Math.max(from, v);
  }
  if (b > from) out.push([from, b]);
  return out;
}
const x0 = G.aisles[0] - R / 2,
  x1 = G.aisles.at(-1) + R / 2,
  corner = 7; // kerb radius where two roads meet
// Asphalt between two edges at right angles and the kerb that joins them
const bend = new T.Shape().moveTo(0, 0).lineTo(corner, 0);
bend.absarc(corner, corner, corner, -Math.PI / 2, -Math.PI, true).lineTo(0, 0);
const kerb = new T.ShapeGeometry(bend, 10).rotateX(-Math.PI / 2);
// Quarter turns anticlockwise from the corner that opens towards +X and -Z
function rounded(x, z, turn) {
  box(x, 0.075, z, 1, 1, 1, asphalt, null, kerb).rotation.y = (turn * Math.PI) / 2;
}
for (const [k, z] of G.roadsZ.entries()) {
  box(0, 0.04, z, x1 - x0, 0.08, R, asphalt);
  const gate = k === G.roadsZ.length - 1 && !G.aisles.includes(G.gate.x);
  const crossings = [...G.aisles, ...(gate ? [G.gate.x] : [])]
    .sort((a, b) => a - b)
    .map((x) => [x - R / 2 - 1, x + R / 2 + 1]);
  for (const [a, b] of pieces(x0, x1, crossings)) {
    if (b - a < 12) continue;
    for (const d of [-1, 1]) {
      const cut = k - d in G.roadsZ ? corner - 1 : 0,
        // The far side of the rear road opens at the gate road.
        mouth = k - d === G.roadsZ.length ? [[G.gate.x - R - corner, G.gate.x + R + corner]] : [];
      for (const [u, v] of pieces(a + cut, b - cut, mouth))
        strip((u + v) / 2, z + d * (R / 2 - 0.4), v - u, 0.16);
      // Stop line on the right-hand side of each approach
      const halt = d > 0 ? b - 1.2 : a + 1.2;
      if (!mouth.some(([u, v]) => halt > u && halt < v)) strip(halt, z + d * off, 0.5, R / 2 - 1.4);
      for (let x = a + 24; x < b - 12; x += 62)
        arrow(d > 0 ? x : a + b - x, z + d * off, (d * Math.PI) / 2);
    }
    dashes(a + 5, b - 5, (x) => strip(x, z, 4, 0.18));
  }
}
for (const [i, x] of G.aisles.entries())
  for (let k = 1; k < G.roadsZ.length; k++) {
    const a = G.roadsZ[k] + R / 2,
      b = G.roadsZ[k - 1] - R / 2;
    box(x, 0.04, (a + b) / 2, R, 0.08, b - a, asphalt);
    const entries = (col) =>
      G.blocks
        .filter((q) => q.col === col && q.use === "stack")
        .map((q) => [q.lane - 9, q.lane + 9]);
    const cut = (col) => (col in layout.cols ? corner : 1);
    if (i < layout.cols.length) {
      rounded(x + R / 2, b, 0);
      rounded(x + R / 2, a, 3);
    }
    if (i) {
      rounded(x - R / 2, b, 1);
      rounded(x - R / 2, a, 2);
    }
    for (const [d, col] of [
      [-1, i - 1],
      [1, i],
    ])
      for (const [u, v] of pieces(a + cut(col), b - cut(col), entries(col)))
        strip(x + d * (R / 2 - 0.4), (u + v) / 2, 0.16, v - u);
    dashes(a + 5, b - 5, (z) => strip(x, z, 0.18, 4));
    // Heading +Z keeps to the left of the plan, heading -Z to the right.
    strip(x - off, b - 1.2, R / 2 - 1.4, 0.5);
    strip(x + off, a + 1.2, R / 2 - 1.4, 0.5);
    for (let z = a + 20; z < b - 12; z += 40) {
      arrow(x - off, z, 0);
      arrow(x + off, a + b - z, Math.PI);
    }
  }
rounded(G.gate.x + R, G.rear - R / 2, 0);
rounded(G.gate.x - R, G.rear - R / 2, 1);
flush();

export { asphalt, concrete, corner, dashes, fenceZ, half, pieces, R, x0, x1 };
