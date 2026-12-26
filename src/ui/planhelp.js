// Help to put a piece in its place: what it is level with, how far its neighbours are and how much room
// there is. Boxes go as [x0, z0, x1, z1] in metres, and nothing here draws.
import { common, cornersOf, frameOf } from "../model/polygon.js";

// Lines through the edges that `box` shares with others, each one as long as all of them together
export function levels(box, others) {
  const out = [];
  for (const [i, across] of [
    [0, 1],
    [1, 0],
  ])
    for (const at of [box[i], box[i + 2]]) {
      const same = others.filter((o) => [o[i], o[i + 2]].some((v) => Math.abs(v - at) < 0.1));
      if (!same.length) continue;
      const from = Math.min(box[across], ...same.map((o) => o[across])),
        to = Math.max(box[across + 2], ...same.map((o) => o[across + 2]));
      out.push(i ? [from, at, to, at] : [at, from, at, to]);
    }
  return out;
}
// The nearest box on each side, if it is less than `most` metres away: { gap, line }, with the line in
// the middle of what both share. The ones that touch it do not count.
export function gaps(box, others, most) {
  const out = [];
  for (const [i, across] of [
    [0, 1],
    [1, 0],
  ])
    for (const far of [false, true]) {
      let best = null;
      for (const o of others) {
        const from = Math.max(box[across], o[across]),
          to = Math.min(box[across + 2], o[across + 2]),
          gap = far ? o[i] - box[i + 2] : box[i] - o[i + 2];
        if (to - from > 0.5 && gap > -0.1 && gap < (best?.gap ?? most))
          best = { gap, at: (from + to) / 2 };
      }
      if (!best || best.gap < 0.1) continue;
      const [a, b] = far ? [box[i + 2], box[i + 2] + best.gap] : [box[i] - best.gap, box[i]];
      out.push({ gap: best.gap, line: i ? [best.at, a, best.at, b] : [a, best.at, b, best.at] });
    }
  return out;
}
// What a box has of a convex shape in front of it, along X and along Z, as the box around each part
export const facing = (shape, [a, b, c, d]) =>
  [
    [-1e5, b, 1e5, d],
    [a, -1e5, c, 1e5],
  ]
    .map((band) => common(shape, cornersOf(band)))
    .filter((part) => part.length > 2)
    .map(frameOf);
// The free ground around a point of `site`, up to the nearest box on each side, or null inside of one
export function room([x, z], others, site) {
  const free = [...site];
  for (const [a, b, c, d] of others) {
    const [along, deep] = [x > a && x < c, z > b && z < d];
    if (along && deep) return null;
    if (deep && c <= x) free[0] = Math.max(free[0], c);
    if (deep && a >= x) free[2] = Math.min(free[2], a);
    if (along && d <= z) free[1] = Math.max(free[1], d);
    if (along && b >= z) free[3] = Math.min(free[3], b);
  }
  return free;
}
