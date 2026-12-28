// Parts that the quay cranes of all the makers share. The crane stands at the origin, with X along
// the quay and the water on +Z, as src/model/boom.js has it.
import * as T from "three";
import { beam, box, cylinder, polished, yellow } from "../kit.js";
import { black, floor, glass, handrail, iron, panel, pipe, prismX, stairs, zinc } from "./parts.js";

export const sea = -2, // Z of the rails
  land = -17,
  cableZ = -4.6, // of the channel of the cable, between the rail of the water side and the lane
  back = -32.5, // ends of the girder and of the boom
  reach = 48.5,
  pale = 0xe9eeee;
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 14);
// Eight steel wheels under a leg, in pairs that share the load through balance beams
export function bogies(x, z, c) {
  prismX(c, x - 0.35, x + 0.35, [
    [z - 0.42, 1.9],
    [z + 0.42, 1.9],
    [z + 0.42, 3.05],
    [z - 0.42, 3.05],
  ]);
  box(x, 1.95, z, 4.4, 0.5, 0.75, c);
  for (const a of [-1.55, 1.55]) {
    box(x + a, 1.5, z, 0.5, 0.5, 0.8, c);
    box(x + a, 1.28, z, 2.5, 0.36, 0.66, c);
    for (const b of [-0.76, 0.76]) {
      box(x + a + b, 0.92, z, 1.38, 0.5, 0.6, c);
      for (const w of [-0.36, 0.36]) {
        box(x + a + b + w, 0.5, z, 0.7, 0.5, 0.7, polished, null, disc).rotation.x = Math.PI / 2;
        box(x + a + b + w, 0.5, z, 0.26, 0.58, 0.26, yellow, null, disc).rotation.x = Math.PI / 2;
      }
    }
  }
  for (const d of [-1, 1]) {
    pipe(iron, [x + d * 3.0, 1.0, z], [x + d * 3.65, 1.0, z], 0.14);
    pipe(black, [x + d * 3.65, 1.0, z], [x + d * 3.85, 1.0, z], 0.22);
  }
}
// Leg from the sill to y = `high`, a box w wide along the quay. Its outer face is upright, and under
// the beam of the portal, which starts at `low`, the inner one leans: it is `foot` deep at the
// bottom, `knot` right under the beam and `deep` from there up.
export function leg(c, x, z, w, { high, low, foot, knot, deep, rise = 2.6 }) {
  const o = z === sea ? -1 : 1, // towards the inside of the portal
    face = z - (o * deep) / 2;
  prismX(c, x - w / 2, x + w / 2, [
    [face, 3.9],
    [face, high],
    [face + o * deep, high],
    [face + o * deep, low + rise],
    [face + o * knot, low],
    [face + o * foot, 3.9],
  ]);
}
// Pin of the hinge, long metres along the quay
export const pin = (x, long, d) => {
  box(x, 33, 1, d, long, d, iron, null, cylinder).rotation.z = Math.PI / 2;
};
// Tower of stairs with n short flights along Z, centred at x, z, from y0 to y1
export function stairTower(x, z, y0, y1, n, c = zinc) {
  const rise = (y1 - y0) / n;
  for (let i = 0; i < n; i++) {
    const d = i % 2 ? -1 : 1,
      y = y0 + i * rise;
    stairs([x, y, z - d * 1.15], [x, y + rise, z + d * 1.15], 0.72, c);
    floor(x, y + rise, z + d * 1.7, 1.0, 1.1, c);
    handrail(
      [
        [x + 0.46, y + rise, z + d * 1.2],
        [x + 0.46, y + rise, z + d * 2.22],
        [x - 0.46, y + rise, z + d * 2.22],
      ],
      c,
      { every: 1.3, toe: false },
    );
  }
}
// Lift on its mast, outside the leg that stands on that side, with the car at height y
export function lift(x, z, y0, y1, y, c = zinc) {
  for (const a of [-0.3, 0.3])
    for (const b of [-0.3, 0.3]) box(x + a, (y0 + y1) / 2, z + b, 0.07, y1 - y0, 0.07, c);
  for (let h = y0 + 0.8, k = 0; h < y1; h += 1.6, k++) {
    const s = k % 2 ? 0.3 : -0.3;
    beam([x - 0.3, h, z + s], [x + 0.3, h + 0.8, z + s], 0.045, c);
  }
  const u = x + Math.sign(x) * 0.85;
  box(u, y + 1.08, z, 0.91, 2.17, 1.3, pale);
  box(u + Math.sign(x) * 0.46, y + 1.4, z, 0.03, 0.7, 0.7, glass);
}
// Stairs that climb beside a tube of the mast, from a to b, in n short flights
export function mastStairs([ax, ay, az], [bx, by, bz], n, c = zinc) {
  // Point at a fraction t of the climb
  const at = (t) => [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
  for (let i = 0; i < n; i++) {
    const d = i % 2 ? -1 : 1,
      [x, y, z] = at(i / n),
      [u, v, w] = at((i + 1) / n),
      side = Math.sign(ax) * 0.75,
      [mx, mz] = [(x + u) / 2, (z + w) / 2];
    stairs([mx + side, y, mz - d * 0.95], [mx + side, v, mz + d * 0.95], 0.6, c);
    floor(mx + side * 0.9, v, mz + d * 1.4, 1.5, 0.95, c);
    handrail(
      [
        [mx + side * 1.75, v, mz + d * 0.95],
        [mx + side * 1.75, v, mz + d * 1.85],
        [mx + side * 0.2, v, mz + d * 1.85],
      ],
      c,
      { every: 1.2, toe: false },
    );
    beam([u, v - 0.1, w], [mx + side, v - 0.06, mz + d * 1.3], 0.09, c);
  }
}
// Cables in n loops from a rail that goes from z0 to z1 at x, y
export function festoon(x, y, z0, z1, n) {
  box(x, y, (z0 + z1) / 2, 0.12, 0.16, Math.abs(z1 - z0), iron);
  const step = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    // Point at step k of this festoon, which hangs in the middle
    const at = (k) => [x, y - 0.2 - 1.5 * Math.sin((k / 6) * Math.PI), z0 + step * (i + k / 6)];
    for (let k = 0; k < 6; k++) beam(at(k), at(k + 1), 0.1, black);
  }
}
// Walkway with its handrail along the girder or the boom, from z0 to z1. The handrail goes on the
// side of `out`, at 0.47 from the middle. Both stop short of the hinge, where the raised boom takes
// the place that they would have.
export function gangway(x, y, z0, z1, out, c = zinc) {
  const [a, b] = z0 > 0 ? [2.6, z1] : [z0, -0.6];
  floor(x, y, (a + b) / 2, 0.95, b - a, c);
  handrail(
    [
      [x + out * 0.47, y, z0 > 0 ? 3.4 : z0 + 0.05],
      [x + out * 0.47, y, z0 > 0 ? z1 - 0.1 : -1.9],
    ],
    c,
    { every: 2.5 },
  );
}
// Outline of a girder that ends at the hinge, as [z, y] corners, from y = low to high. Its upper
// edge is cut, for the boom to come back over it as it goes up.
export const toHinge = (low, high) => [
  [back, low],
  [back, high],
  [-0.8, high],
  [0.6, 32.7],
  [0.6, low],
];
// Top of the mast at y, z: sheaves, platform, rails, aerial and red light
export function crown(y, z, wide, c, rails = zinc) {
  const [a, b] = [wide / 2, 1.7];
  floor(0, y, z, wide, 2 * b, rails);
  handrail(
    [
      [-a, y, z - b],
      [a, y, z - b],
      [a, y, z + b],
      [-a, y, z + b],
      [-a, y, z - b],
    ],
    rails,
    { every: 1.7 },
  );
  for (const d of [-1, 1]) {
    box(d * 0.9, y + 0.6, z + 0.6, 1.1, 0.28, 1.1, iron, null, disc).rotation.z = Math.PI / 2;
    box(d * 0.9, y + 0.45, z + 0.6, 0.5, 0.9, 0.3, c);
  }
  pipe(rails, [0, y, z - 1.2], [0, y + 3.4, z - 1.2], 0.05);
  box(0, y + 3.5, z - 1.2, 0.35, 0.4, 0.35, 0xff3d24, null, cylinder);
}
// Platform with rails on three of its sides, open towards `open` (1 the land, -1 the water)
export function balcony(y, z, w, d, open) {
  const [a, b] = [w / 2 - 0.05, d / 2 - 0.05];
  floor(0, y, z, w, d);
  handrail([
    [-a, y, z - open * b],
    [-a, y, z + open * b],
    [a, y, z + open * b],
    [a, y, z - open * b],
  ]);
}
// Sheave under a trolley that takes two of its ropes, at x, z with its axle along Z
export const sheave = (x, y, z) => {
  box(x, y, z, 0.95, 0.16, 0.95, iron, null, cylinder).rotation.x = Math.PI / 2;
};
// Cab w wide on the side of the land, under y = `high`. Its front, at z = `front`, leans over the
// load. It hangs from what each maker puts over it.
export function cab(high, front, w, long, tall, c = panel) {
  const low = high - tall,
    chin = high - tall * 0.6;
  prismX(c, -w / 2, w / 2, [
    [front - long, high],
    [front - 0.45, high],
    [front, chin],
    [front - 0.65, low],
    [front - long, low],
  ]);
  prismX(glass, -w / 2 - 0.02, w / 2 + 0.02, [
    [front - 1.7, high - 0.25],
    [front - 0.32, high - 0.25],
    [front + 0.03, chin],
    [front - 0.63, low - 0.02],
    [front - 1.7, low - 0.02],
  ]);
}
// What reads the ship from a trolley without a driver, y metres over its rails: two laser scanners,
// two cameras and the one of the middle that follows the marks of the spreader
export function eyes(x, y) {
  for (const d of [-1, 1]) {
    box(d * x, y, 0, 0.62, 0.46, 0.5, pale);
    box(d * x, y - 0.26, 0, 0.46, 0.14, 0.4, glass);
    for (const z of [-1.35, 1.35]) {
      box(d * x, y, z, 0.34, 0.34, 0.5, pale);
      box(d * x, y - 0.2, z, 0.22, 0.1, 0.22, glass, null, cylinder);
    }
  }
  box(0, y + 0.3, 0, 0.4, 0.4, 0.4, pale);
  box(0, y + 0.08, 0, 0.24, 0.1, 0.24, glass, null, cylinder);
  box(0, y + 0.5, 0, 2 * x, 0.12, 0.2, iron);
}
