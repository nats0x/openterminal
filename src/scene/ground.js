import { box, cylinder, dark, flush, steel, strip, yellow } from "./kit.js";
import { G, layout } from "./plan.js";
import { arrow } from "./surroundings.js";

// Quay deck, crane rails and fenders
const { R, half, off } = G,
  fenceZ = G.gate.fence,
  asphalt = 0x354858,
  concrete = 0x8b979c;
box(0, -2, fenceZ / 2, layout.quay, 4, -fenceZ, concrete);
box(0, 0.01, -10, layout.quay - 4, 0.04, 16, 0x5a666e);
for (const z of [-2, -17]) {
  box(0, 0.02, z, layout.quay - 4, 0.06, 1.2, 0xb6b8b2);
  box(0, 0.06, z, layout.quay - 4, 0.04, 0.16, steel);
}
for (let x = 4 - half; x < half - 3; x += 8) {
  box(x, -1.25, 0.25, 2, 2, 0.8, dark);
  box(x, 0.09, -0.45, 4, 0.1, 0.7, yellow);
  box(x + 4, 0.09, -0.45, Math.min(4, 2 * (half - x - 4)), 0.1, 0.7, dark);
}
for (const { x } of G.bollards) {
  if (Math.abs(x) > half - 0.6) continue;
  box(x, 0.42, -0.75, 0.78, 0.85, 0.78, yellow, null, cylinder);
  box(x, 0.9, -0.75, 1.14, 0.2, 1.14, dark, null, cylinder);
}
// The truck lane under the cranes, dashed on both sides.
for (let x = 10 - half; x < half - 10; x += 8)
  for (const d of [-2.1, 2.1]) strip(x, -10 + d, 3.6, 0.14, yellow);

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
  x1 = G.aisles.at(-1) + R / 2;
for (const [k, z] of G.roadsZ.entries()) {
  box(0, 0.04, z, x1 - x0, 0.08, R, asphalt);
  const gate = k === G.roadsZ.length - 1 && !G.aisles.includes(G.gate.x);
  const crossings = [...G.aisles, ...(gate ? [G.gate.x] : [])]
    .sort((a, b) => a - b)
    .map((x) => [x - R / 2 - 1, x + R / 2 + 1]);
  for (const [a, b] of pieces(x0, x1, crossings)) {
    if (b - a < 12) continue;
    for (const d of [-1, 1]) {
      strip((a + b) / 2, z + d * (R / 2 - 0.4), b - a, 0.16);
      // Stop line on the right-hand side of each approach
      strip(d > 0 ? b - 1.2 : a + 1.2, z + d * off, 0.5, R / 2 - 1.4);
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
    for (const [d, col] of [
      [-1, i - 1],
      [1, i],
    ])
      for (const [u, v] of pieces(a + 1, b - 1, entries(col)))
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
flush();

export { asphalt, concrete, dashes, fenceZ, half, pieces, R, x0, x1 };
