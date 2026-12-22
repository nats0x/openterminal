import * as T from "three";
import { bake, box, dark, steel, white, yellow } from "./kit.js";

// Trailers for 40 ft containers, seen in the frame of the load: the kingpin at x = -5 and
// the container on y = 1.45. Pure white takes the colour of each unit.
const tint = 0xffffff,
  tyre = 0x121c25,
  red = 0xd84232,
  top = 1.45;
const round = new T.CylinderGeometry(0.5, 0.5, 1, 18);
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
export function axle(x, wide = 0.42) {
  box(x, 0.66, 0, 0.16, 0.16, 1.9, dark);
  for (const s of both) wheel(x, s * (1.29 - wide / 2), wide);
}
function rails(from, to, y, h) {
  for (const s of both) {
    box((from + to) / 2, y, s * 0.46, to - from, h, 0.07, tint);
    for (const d of both)
      box((from + to) / 2, y + (d * (h - 0.04)) / 2, s * 0.46, to - from, 0.04, 0.2, tint);
  }
  for (let x = from + 0.6; x < to; x += 1.5) box(x, y, 0, 0.1, h * 0.6, 0.86, tint);
}
// Crossbar with a twist lock at each end
function bolster(x, bottom = 1.07) {
  box(x, (top + bottom) / 2, 0, 0.24, top - bottom, 1.1, tint);
  box(x, top - 0.1, 0, 0.24, 0.2, 2.42, tint);
  for (const s of both) box(x, top - 0.09, s * 1.17, 0.3, 0.17, 0.14, yellow);
}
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
function legs(x) {
  for (const s of both) {
    box(x, 0.8, s * 0.72, 0.15, 0.66, 0.15, steel);
    box(x, 0.45, s * 0.72, 0.32, 0.06, 0.3, dark);
  }
  box(x, 0.95, 0, 0.08, 0.08, 1.4, steel);
}
function guards(from, to) {
  for (const s of both) {
    for (const y of [0.62, 0.9]) box((from + to) / 2, y, s * 1.2, to - from, 0.1, 0.04, 0xc3ccd1);
    for (const x of [from + 0.3, to - 0.3]) box(x, 0.86, s * 1.17, 0.06, 0.6, 0.05, dark);
  }
}
function mudguards(from, to) {
  for (const s of both) box((from + to) / 2, 1.27, s * 1.04, to - from, 0.03, 0.46, dark);
  for (const s of both) box(to + 0.02, 0.92, s * 1.04, 0.03, 0.66, 0.44, dark);
}
function skeletal(axles) {
  rails(-6.2, 6.2, 1.22, 0.3);
  for (const x of [-5.9, -0.2, 5.9]) bolster(x);
  legs(-2.7);
  mudguards(axles[0] - 0.65, axles.at(-1) + 0.65);
  for (const x of axles) axle(x);
  rear();
}
// The kingpin is 7.6 m ahead of the middle axle, as in the traffic model.
const tridem = [1.29, 2.6, 3.91];
function straight() {
  skeletal(tridem);
  guards(-1.9, 0.4);
}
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
// Terminal chassis: no road gear, and guides that open outwards to centre the container.
function guides(xs) {
  for (const x of xs)
    for (const s of both) {
      box(x, 1.4, s * 1.3, 0.5, 0.36, 0.06, yellow);
      box(x, 1.72, s * 1.39, 0.5, 0.36, 0.06, yellow).rotation.x = s * 0.5;
    }
  for (const e of both)
    for (const s of both) {
      box(e * 6.14, 1.4, s * 0.85, 0.06, 0.36, 0.5, yellow);
      box(e * 6.22, 1.7, s * 0.85, 0.06, 0.34, 0.5, yellow).rotation.z = -e * 0.45;
    }
}
function cart(side) {
  rails(-6.15, 6.15, 1.18, 0.38);
  const xs = [-5.75, -2, 2, 5.75];
  for (const x of xs) box(x, 1.33, 0, 0.3, 0.22, 2.6, tint);
  guides(xs);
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
// Dolly in the frame of a tractor: fifth wheel over its axle and drawbar to the trailer ahead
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
