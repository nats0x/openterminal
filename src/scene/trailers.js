import * as T from "three";
import { bake, box, dark, steel, white, yellow } from "./kit.js";

// Trailers for one container of 40 ft, or two of 20, seen in the frame of the load: the kingpin at
// x = -5 and the container on y = 1.45. One of 45 ft goes past both ends. Pure white takes the
// colour of each unit.
const tint = 0xffffff,
  tyre = 0x121c25,
  red = 0xd84232,
  top = 1.45;
const round = new T.CylinderGeometry(0.5, 0.5, 1, 18);
// Wheel of 1.15 m for the next bake(), with its centre at height y. The rim looks outwards, to the
// side that the sign of z tells.
export function wheel(x, z, wide, y = 0.66) {
  const s = Math.sign(z) || 1;
  for (const [out, d, w, c] of [
    [0, 1.15, wide, tyre],
    [wide / 2, 0.66, 0.05, steel],
    [wide / 2 + 0.03, 0.26, 0.08, dark],
  ])
    box(x, y, z + s * out, d, w, d, c, null, round).rotation.x = Math.PI / 2;
}
const both = [-1, 1];
// Axle with a wheel at each end. The outer faces of the tyres are 1.29 m from the middle for any
// width.
export function axle(x, wide = 0.42) {
  box(x, 0.66, 0, 0.16, 0.16, 1.9, dark);
  for (const s of both) wheel(x, s * (1.29 - wide / 2), wide);
}
// The two long beams of a frame, centred at height y and h tall, with a crossbar every 1.5 m
function rails(from, to, y, h) {
  for (const s of both) {
    box((from + to) / 2, y, s * 0.46, to - from, h, 0.07, tint);
    for (const d of both)
      box((from + to) / 2, y + (d * (h - 0.04)) / 2, s * 0.46, to - from, 0.04, 0.2, tint);
  }
  for (let x = from + 0.6; x < to; x += 1.5) box(x, y, 0, 0.1, h * 0.6, 0.86, tint);
}
// Crossbar with a twist lock at each end. The one in the middle holds the corners of two of 20 ft,
// so it is `wide` enough for both.
function bolster(x, bottom = 1.07, wide = 0.24) {
  box(x, (top + bottom) / 2, 0, wide, top - bottom, 1.1, tint);
  box(x, top - 0.1, 0, wide, 0.2, 2.42, tint);
  for (const s of both) box(x, top - 0.09, s * 1.17, wide + 0.06, 0.17, 0.14, yellow);
}
// Tail: the panel of the lamps and the number plate, with the bumper below
function rear(x = 6.24) {
  box(x, 0.98, 0, 0.1, 0.26, 2.42, dark);
  box(x - 0.08, 0.58, 0, 0.12, 0.14, 2.3, tint);
  for (const s of both) {
    box(x - 0.08, 0.78, s * 0.5, 0.08, 0.36, 0.08, dark);
    box(x + 0.06, 0.98, s * 0.98, 0.05, 0.15, 0.36, red);
    box(x + 0.06, 0.98, s * 0.7, 0.05, 0.13, 0.14, 0xf0a030);
  }
  box(x + 0.055, 0.98, 0, 0.03, 0.12, 0.52, 0xf2f2ea);
}
// Landing gear up, with its feet 0.4 m off the ground
function legs(x) {
  for (const s of both) {
    box(x, 0.8, s * 0.72, 0.15, 0.66, 0.15, steel);
    box(x, 0.45, s * 0.72, 0.32, 0.06, 0.3, dark);
  }
  box(x, 0.95, 0, 0.08, 0.08, 1.4, steel);
}
// Side guards: two rails on each side, from one x to another
function guards(from, to) {
  for (const s of both) {
    for (const y of [0.62, 0.9]) box((from + to) / 2, y, s * 1.2, to - from, 0.1, 0.04, 0xc3ccd1);
    for (const x of [from + 0.3, to - 0.3]) box(x, 0.86, s * 1.17, 0.06, 0.6, 0.05, dark);
  }
}
// Mudguards over the axles, from one x to another, with a flap behind
function mudguards(from, to) {
  for (const s of both) box((from + to) / 2, 1.27, s * 1.04, to - from, 0.03, 0.46, dark);
  for (const s of both) box(to + 0.02, 0.92, s * 1.04, 0.03, 0.66, 0.44, dark);
}
// Road semi-trailer without its side guards. `axles` has the x of each one from front to back,
// because the mudguards go from the first to the last.
function skeletal(axles) {
  rails(-6.2, 6.2, 1.22, 0.3);
  for (const x of [-5.9, 5.9]) bolster(x);
  bolster(0, 1.07, 0.42);
  legs(-2.7);
  mudguards(axles[0] - 0.65, axles.at(-1) + 0.65);
  for (const x of axles) axle(x);
  rear();
}
// The kingpin is 7.6 m ahead of the middle axle, as in the traffic model.
const tridem = [1.29, 2.6, 3.91];
// Straight frame with three axles
function straight() {
  skeletal(tridem);
  guards(-1.9, 0.4);
}
// Two axles, with their middle where the three of the others have it, and a box behind them
function twin() {
  skeletal([1.93, 3.27]);
  guards(-1.9, 1);
  box(4.75, 0.78, 0, 0.7, 0.46, 1.9, tint);
}
function gooseneck() {
  // The neck fits in the tunnel of the container floor; the frame behind it runs lower.
  rails(-6.2, -3, 1.3, 0.16);
  for (const s of both) box(-2.9, 1.13, s * 0.46, 0.3, 0.52, 0.2, tint);
  rails(-2.9, 6.2, 1.02, 0.3);
  bolster(-5.95, 1.2);
  for (const x of [-2.6, 5.9]) bolster(x, 0.9);
  bolster(0, 0.9, 0.42);
  legs(-2.2);
  guards(-1.6, 0.4);
  mudguards(0.64, 4.56);
  for (const x of tridem) axle(x);
  rear();
}
// Generator slung under the frame, which keeps a reefer cold on the road.
function genset() {
  skeletal(tridem);
  box(-1.05, 0.72, 0, 1.7, 0.66, 2.1, 0xe9edec);
  for (const s of both) {
    box(-1.3, 0.72, s * 1.06, 0.9, 0.46, 0.03, dark);
    for (let y = 0.56; y < 0.95; y += 0.11) box(-1.3, y, s * 1.08, 0.86, 0.03, 0.03, steel);
    box(-0.5, 0.8, s * 1.06, 0.36, 0.26, 0.03, 0x2f7d4f);
  }
}
// For a single one of 20 ft: the front half of the others, with its two axles closer to the kingpin
function brief() {
  rails(-6.2, 0.1, 1.22, 0.3);
  for (const x of [-5.9, -0.18]) bolster(x);
  legs(-2.95);
  mudguards(-2.6, 0.02);
  for (const x of [-1.95, -0.64]) axle(x);
  rear(0.18);
}
// Terminal chassis: no road gear, and guides that open outwards to centre the container. Those of
// the ends stand on brackets, far enough for one of 45 ft, and the front ones leave room for the
// tractor.
function guides(xs) {
  for (const x of xs)
    for (const s of both) {
      box(x, 1.4, s * 1.3, 0.5, 0.36, 0.06, yellow);
      box(x, 1.72, s * 1.39, 0.5, 0.36, 0.06, yellow).rotation.x = s * 0.5;
    }
  for (const e of both)
    for (const s of both) {
      const z = s * (e < 0 ? 0.42 : 0.85),
        w = e < 0 ? 0.3 : 0.5;
      box(e * 6.52, 1.28, z, 0.8, 0.12, 0.12, tint);
      box(e * 6.93, 1.4, z, 0.06, 0.36, w, yellow);
      box(e * 7.01, 1.7, z, 0.06, 0.34, w, yellow).rotation.z = -e * 0.45;
    }
}
// Trailer of the terminal, with guides() in place of twist locks. `side` adds a beam along each
// edge.
function cart(side) {
  rails(-6.15, 6.15, 1.18, 0.38);
  const xs = [-5.75, -2, 0, 2, 5.75];
  for (const x of xs) box(x, 1.33, 0, 0.3, 0.22, 2.6, tint);
  guides(xs.filter(Boolean));
  if (side)
    for (const s of both) {
      box(0, 1.3, s * 1.24, 12.2, 0.26, 0.08, tint);
      for (let x = -4.6; x < 5; x += 1.3) box(x, 1.24, s * 0.85, 0.09, 0.14, 0.75, tint);
    }
  legs(-2.6);
  // 8.6 m from the kingpin to the middle of both axles
  for (const x of [2.95, 4.25]) axle(x, 0.6);
  for (const s of both) box(6.2, 1.12, s * 0.95, 0.06, 0.18, 0.3, red);
  for (const s of both) box(6.2, 1.12, s * 0.45, 0.05, 0.16, 0.5, white);
}
// Geometry of what build() leaves in the batch. bake() takes all that waits there, so nothing else
// may be pending.
const make = (build, ...args) => {
  build(...args);
  return bake();
};
export const carts = [make(cart), make(cart, true)].map((geometry) => ({ geometry }));
export const semis = [
  { geometry: make(straight) },
  { geometry: make(gooseneck) },
  { geometry: make(genset), reefer: true },
  { geometry: make(twin) },
];
export const short = make(brief);
// Dolly in the frame of a tractor: fifth wheel over its axles and drawbar to the trailer ahead
for (const x of [-0.62, 0.62]) axle(x);
for (const s of both) {
  box(0, 0.98, s * 0.46, 2.3, 0.2, 0.1, tint);
  box(-2.15, 0.86, s * 0.24, 2.05, 0.14, 0.12, tint).rotation.y = -s * 0.23;
  box(0, 1.27, s * 1.04, 2.5, 0.03, 0.46, dark);
}
for (const x of [-1.1, 0, 1.1]) box(x, 0.98, 0, 0.12, 0.18, 0.86, tint);
box(0, 1.1, 0, 0.9, 0.08, 0.9, dark);
box(-3.25, 0.82, 0, 0.36, 0.1, 0.2, steel);
export const dolly = bake();
wheel(0, 0.001, 0.4, 0);
export const steered = bake();
