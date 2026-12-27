// The reel that feeds an electric crane and its cable: from the drum down to the guide, and from there
// along a channel to the pit where it comes out of the ground. A `reel` is { x, y, z, R, c, hub, side,
// back }: its middle on the crane, its radius, its colour and that of its hub, the side of X where the
// cable falls and that of Z where its motors are. Like box(), all but wheel() waits for bake() or flush().
import * as T from "three";
import { bake, beam, box, cylinder } from "../kit.js";
import { black, iron, panel, prismZ, rod, warning, zinc } from "./parts.js";

export const cord = 0xc9402f; // the sheath of these cables is red
const thick = 0.13, // twice the real one, for it to be seen from afar
  full = 0.86, // radius of the cable on the reel, as a share of its own
  bend = 0.62, // radius of the curve at the ground
  bed = 0.15; // height of the cable on its channel
const roller = new T.CylinderGeometry(0.5, 0.5, 1, 8);
export const wound = ({ R }) => R * full;
// X of the crane where its cable falls
export const dropOf = (reel) => reel.x + reel.side * wound(reel);
// The part that turns, around Z and centred at the origin, with `n` spokes on each side and the cable in
// so many turns between them
export function wheel({ R, c = zinc, hub }, { second }, n = 16, turns = 5) {
  const half = 0.16,
    step = (R * (full - 0.48)) / turns;
  // Each turn bulges on both faces, and they take turns in two shades.
  for (let k = 0; k < turns; k++) {
    const a = R * 0.48 + k * step,
      b = a + step,
      m = (a + b) / 2,
      ring = [
        ...(k ? [] : [[a, 0.04]]),
        [a, -0.04],
        [m, -0.12],
        [b, -0.04],
        ...(k < turns - 1 ? [] : [[b, 0.04]]),
      ],
      front = [
        [b, 0.04],
        [m, 0.12],
        [a, 0.04],
      ];
    for (const line of [ring, front]) {
      const g = new T.LatheGeometry(
        line.map(([r, h]) => new T.Vector2(r, h)),
        2 * n,
      );
      box(0, 0, 0, 1, 1, 1, k % 2 ? 0x96301f : cord, null, g.rotateX(Math.PI / 2));
    }
  }
  const rim = new T.TorusGeometry(R, 0.05, 3, 2 * n);
  for (const e of [-half, half]) box(0, 0, e, 1, 1, 1, c, null, rim);
  for (let i = 0; i < n; i++) {
    const [u, v] = [Math.cos((i * 2 * Math.PI) / n), Math.sin((i * 2 * Math.PI) / n)];
    for (const e of [-half, half])
      rod(c, [u * R * 0.16, v * R * 0.16, e], [u * R, v * R, e], 0.065);
    rod(c, [u * R, v * R, -half], [u * R, v * R, half], 0.07);
  }
  box(0, 0, 0, R * 0.36, 0.52, R * 0.36, iron, null, cylinder).rotation.x = Math.PI / 2;
  box(0, 0, 0, R * 0.6, 0.42, R * 0.6, hub ?? second, null, cylinder).rotation.x = Math.PI / 2;
  return bake();
}
// What holds the reel on a floor `foot` high: a trestle with the gearbox, three motors and the box of the
// slip rings behind it, its cabinet and the rollers that keep the cable in place as it leaves
export function stand(reel, foot, c) {
  const { x, y, z, R, side, back } = reel,
    // Something round along Z, `u` and `v` from the axis and `w` behind the wheel
    round = (u, v, w, d, long, paint) => {
      box(x + u, y + v, z + back * w, d, long, d, paint, null, cylinder).rotation.x = Math.PI / 2;
    };
  round(0, 0, 0.52, R * 0.42, 0.4, iron);
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + (k * 2 * Math.PI) / 3;
    round(Math.cos(a) * R * 0.13, Math.sin(a) * R * 0.13, 1.1, 0.34, 0.8, 0x4f7f9c);
  }
  box(x, y, z + back * 1.75, 0.62, 0.72, 0.5, panel);
  const [a, b] = [z + back * 0.62, z + back * 0.92].sort((p, q) => p - q);
  prismZ(c, a, b, [
    [x - 0.62, foot],
    [x + 0.62, foot],
    [x + 0.26, y - 0.1],
    [x - 0.26, y - 0.1],
  ]);
  box(x, (foot + y - 0.36) / 2, z + back * 1.75, 0.22, y - 0.36 - foot, 0.22, c);
  box(x, foot + 0.95, z + back * 2.75, 0.8, 1.9, 0.9, panel);
  box(x + side * 0.42, foot + 1.0, z + back * 2.75, 0.03, 1.5, 0.7, zinc);
  const u = dropOf(reel),
    v = foot + 0.35;
  beam([x, v, z + back * 0.77], [u, v, z + back * 0.77], 0.18, c);
  box(u, v, z + back * 0.54, 0.5, 0.1, 0.5, c);
  for (const e of [-0.15, 0.15]) {
    const m = box(u + e, v, z, 0.16, 0.6, 0.16, black, null, cylinder);
    m.rotation.x = Math.PI / 2;
  }
}
// Guide at the foot of the crane, which lays the cable to one side or the other: two plates with
// rollers between them, held from `sill`, [y, z] of a beam of the crane
export function guide(reel, [y, z], c = warning) {
  const u = dropOf(reel);
  for (const e of [-0.2, 0.2])
    prismZ(c, reel.z + e - 0.025, reel.z + e + 0.025, [
      [u - 0.78, 0.3],
      [u + 0.78, 0.3],
      [u + 0.78, 0.5],
      [u + 0.26, 1.3],
      [u - 0.26, 1.3],
      [u - 0.78, 0.5],
    ]);
  for (const d of [-1, 1])
    for (const [a, h] of [
      [0.17, 1.22],
      [0.34, 0.62],
    ])
      box(u + d * a, h, reel.z, 0.18, 0.44, 0.18, black, null, roller).rotation.x = Math.PI / 2;
  const o = Math.sign(z - reel.z);
  for (const e of [-0.2, 0.2]) beam([u + e, 1.1, reel.z + o * 0.2], [u + e, y, z], 0.13, c);
}
// The cable from the reel to the ground, where it bends towards `d` on X
export function fall(reel, d, x = 0) {
  const u = x + dropOf(reel),
    { y, z } = reel,
    at = (k) => {
      const a = (k * Math.PI) / 8;
      return [u + d * bend * (1 - Math.cos(a)), bed + bend * (1 - Math.sin(a)), z];
    };
  box(u, (y + bed + bend) / 2, z, thick, y - bed - bend, thick, cord);
  for (let k = 0; k < 4; k++) rod(cord, at(k), at(k + 1), thick);
}
// One metre of cable along X from the origin, to be stretched to what lies on the ground
export function metre() {
  box(0.5, 0, 0, 1, thick, thick, cord);
  return bake();
}
// Where that part begins, as X and height, which way it goes and its length up to the mouth of the pit,
// for a cable that falls at `u`
export function laid(u, pit) {
  const d = Math.sign(pit - u) || 1;
  return { d, x: u + d * bend, y: bed, long: Math.max(0.01, Math.abs(pit - u) - bend - 1) };
}
// Channel of the cable along X, in the concrete and with a rubber band over it, from `a` to `b`. With
// `put`, which takes what box() does, it goes to another frame.
export function channel(a, b, z, put = box) {
  const [x, w] = [(a + b) / 2, b - a];
  put(x, 0.03, z, w, 0.07, 0.56, 0x8e999d);
  put(x, 0.04, z, w - 0.04, 0.09, 0.3, 0x20272c);
}
// The pit at `x`: a frame with two lids, and the mouth where the cable comes out towards `d`
export function pit(x, z, d, put = box) {
  put(x, 0.05, z, 2.3, 0.1, 1.3, warning);
  put(x, 0.06, z, 2.14, 0.12, 1.14, 0x5b676d);
  for (const e of [-0.52, 0.52]) {
    put(x + e, 0.07, z, 0.96, 0.14, 1.0, 0x3c474d);
    put(x + e, 0.08, z + 0.3, 0.3, 0.15, 0.06, zinc);
  }
  put(x + d * 1.0, 0.16, z, 0.5, 0.24, 0.42, iron);
  put(x + d * 1.2, 0.17, z, 0.12, 0.3, 0.52, warning);
}
