import { box, cylinder, dark, steel, strip, yellow } from "./kit.js";

// What both berths share, in the frame of each one: X along the quay and the water on +Z.
// Distances are measured from one end, at `start`, and grow towards d. deck, rails and
// coping say where each part begins, so that two berths can meet at a corner.
export function quayside(start, d, length, { deck = 2, rails = 3, coping = 0.1, bollards }) {
  const at = (s) => start + d * s;
  const run = (from, to, y, z, h, w, c) => box(at((from + to) / 2), y, z, to - from, h, w, c);
  run(deck, length - 2, 0.01, -10, 0.04, 16, 0x5a666e);
  for (const z of [-2, -17]) {
    run(rails - 2.6, length - 0.4, 0.02, z, 0.06, 1.2, 0xb6b8b2);
    run(rails, length - 3, 0.06, z, 0.04, 0.16, steel);
  }
  for (let s = 0; s < length; s += 4)
    run(
      Math.max(s, coping),
      Math.min(s + 4, length - 0.1),
      0.09,
      -0.45,
      0.1,
      0.7,
      s % 8 ? dark : yellow,
    );
  for (let s = 4; s < length - 3; s += 8) box(at(s), -1.25, 0.25, 2, 2, 0.8, dark);
  for (let s = bollards; s < length - 0.6; s += 20) {
    box(at(s), 0.42, -0.75, 0.78, 0.85, 0.78, yellow, null, cylinder);
    box(at(s), 0.9, -0.75, 1.14, 0.2, 1.14, dark, null, cylinder);
  }
}
// The truck lane under the cranes, dashed on both sides.
export function craneLane(from, to) {
  for (let x = from; x < to; x += 8)
    for (const e of [-2.1, 2.1]) strip(x, -10 + e, 3.6, 0.14, yellow);
}
