// Parts of the shuttle carriers of all the makers. They are drawn with the front to +X and the cab
// on +Z, and ahead() leaves them as the traffic model wants them. The origin is on the ground, in
// the middle of the machine.
import { bake, beam, box, cylinder } from "../kit.js";
import { black, handrail, hazard, iron, panel, pipe, prismZ, wheel, zinc } from "./parts.js";

export const silver = 0xc9d2d7;
const pane = 0x4d7c92;
// All that waits in the batch as one geometry, with its front to -X like the trucks. It is a mirror,
// so the cab stays on its left.
export function ahead() {
  const geometry = bake(),
    { position, normal } = geometry.attributes,
    n = geometry.index.array;
  for (const a of [position, normal]) for (let i = 0; i < a.count; i++) a.setX(i, -a.getX(i));
  for (let i = 0; i < n.length; i += 3) [n[i], n[i + 1]] = [n[i + 1], n[i]];
  return geometry;
}
// Wheel of radius r with its centre at the origin and its axle along Z. The nuts of the hub, alike on
// both sides, show that it turns.
export function roller(r, wide, hub) {
  wheel(0, 0, 0, r, wide, hub);
  for (let k = 0; k < 5; k++) {
    const a = (k * 2 * Math.PI) / 5;
    box(0.4 * r * Math.cos(a), 0.4 * r * Math.sin(a), 0, 0.2 * r, 0.2 * r, wide + 0.09, iron);
  }
  return bake();
}
// Arc of plates over a wheel of centre x, y, from one angle to another in degrees
export function mudguard(x, y, z, r, wide, c, from = 20, to = 160, n = 5) {
  for (let i = 0; i < n; i++) {
    const a = ((from + ((to - from) * (i + 0.5)) / n) * Math.PI) / 180,
      long = (r * ((to - from) / n) * Math.PI) / 180;
    box(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0.05, long * 1.12, wide, c).rotation.z = a;
  }
}
// What holds the wheels of one side under its sill beam, which is `under` metres high. `out` is 1 or
// -1, the outer side.
export function forks(xs, z, r, under, out, guard) {
  for (const x of xs) {
    box(
      x,
      (r * 1.75 + under) / 2 + 0.05,
      z,
      0.26,
      under - r * 1.75 + 0.2,
      0.26,
      iron,
      null,
      cylinder,
    );
    // The arm that goes down on the inner side with its motor
    box(x, r * 1.02, z - out * 0.36, 0.5, r * 1.5, 0.16, iron);
    box(x, r * 1.86, z - out * 0.06, 0.62, 0.12, 0.74, guard);
    mudguard(x, r, z, r * 1.13, 0.5, guard);
  }
}
// Cab with slanted glass and its floor at y, from x0 to x1 and from z0 to z1
export function cab(x0, x1, y, z0, z1, high, frame = panel) {
  const nose = x1 - 0.62,
    mid = y + high * 0.62,
    z = (z0 + z1) / 2;
  prismZ(pane, z0 + 0.05, z1 - 0.05, [
    [x0 + 0.05, y + 0.1],
    [nose - 0.05, y + 0.1],
    [x1 - 0.05, mid],
    [x1 - 0.32, y + high - 0.12],
    [x0 + 0.05, y + high - 0.12],
  ]);
  box((x0 + nose) / 2, y + 0.05, z, nose - x0, 0.14, z1 - z0, frame);
  box((x0 + x1 - 0.3) / 2, y + high - 0.06, z, x1 - x0 - 0.24, 0.18, z1 - z0 + 0.06, frame);
  box(x0 + 0.62, y + high + 0.16, z, 0.9, 0.28, (z1 - z0) * 0.62, silver);
  for (const e of [z0, z1]) {
    beam([nose, y + 0.05, e], [x1, mid, e], 0.09, frame);
    beam([x1, mid, e], [x1 - 0.3, y + high - 0.1, e], 0.09, frame);
    beam([x0, mid, e], [x1, mid, e], 0.07, frame);
    beam([x0 + 0.95, y + 0.1, e], [x0 + 0.95, y + high - 0.1, e], 0.08, frame);
    box(x0, y + high / 2, e, 0.12, high, 0.1, frame);
  }
  box(x0 + 0.04, y + high * 0.3, z, 0.08, high * 0.55, z1 - z0, frame);
  beam([x1, mid, z0], [x1, mid, z1], 0.09, frame);
  beam([nose, y + 0.05, z0], [nose, y + 0.05, z1], 0.09, frame);
  box(x0 + 0.75, y + 0.62, z, 0.5, 0.9, 0.5, black);
}
// Yellow light on a short post
export function beacon(x, y, z) {
  box(x, y + 0.12, z, 0.09, 0.24, 0.09, iron);
  box(x, y + 0.33, z, 0.22, 0.24, 0.22, 0xf07a1c, null, cylinder);
}
// Satellite antenna on a mast `high` metres tall
export function antenna(x, y, z, high) {
  pipe(zinc, [x, y, z], [x, y + high, z], 0.035);
  box(x, y + high + 0.05, z, 0.34, 0.1, 0.34, 0xf4f6f6, null, cylinder);
}
// Landing over the sill beam with its handrail
export function landing(x0, x1, y, z0, z1, c = zinc) {
  box((x0 + x1) / 2, y - 0.04, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, c);
  handrail(
    [
      [x0, y, z1],
      [x1, y, z1],
      [x1, y, z0],
    ],
    c,
    { toe: false },
  );
}
// Spreader, with its origin at the centre of the container that it holds. `reach` goes from its middle
// to each yoke, and `wide` from there to where the ropes take it, by the legs.
export function carrierSpreader(c, { reach, wide, sheaves }) {
  const y = 1.31;
  box(0, y + 0.56, 0, 5.4, 0.62, 0.78, c);
  // The twistlocks of the middle, for two of 20 ft
  box(0, y + 0.44, 0, 0.8, 0.4, 2.44, c);
  for (const x of [-0.24, 0.24])
    for (const z of [-1.13, 1.13]) box(x, y + 0.05, z, 0.24, 0.2, 0.2, iron);
  for (const s of [-1, 1]) {
    box(s * 4.4, y + 0.52, 0, 3.4, 0.44, 0.5, c);
    box(s * 6.0, y + 0.3, 0, 0.34, 0.4, 2.44, c);
    hazard(s * 6.19, y + 0.3, 0, 2.3, 0.32, (s * Math.PI) / 2, 0.04);
    for (const z of [-1.13, 1.13]) box(s * 5.98, y + 0.05, z, 0.24, 0.2, 0.2, iron);
    box(s * reach, y + 1.0, 0, 0.36, 0.3, 2 * wide, c);
    box(s * reach, y + 0.86, 0, 0.7, 0.22, 1.1, c);
    if (sheaves)
      for (const z of [-0.82, 0.82])
        box(s * reach, y + 1.32, wide * z, 0.62, 0.08, 0.62, black, null, cylinder).rotation.x =
          Math.PI / 2;
  }
  box(0.4, y + 1.0, 0, 1.5, 0.3, 0.9, iron);
  box(-1.2, y + 0.98, 0.1, 0.7, 0.26, 0.6, panel);
  return bake();
}
// From the centre of a container up to where the ropes take the spreader
export const slack = 2.4;
// Four pairs of ropes and the folding arm that feeds the spreader, 1 m long under the origin. They
// are drawn as long as with a container on the way, `long` metres, for the bars to keep their width.
export function carrierRopes({ reach, wide }, long) {
  for (const s of [-1, 1])
    for (const e of [-1, 1])
      for (const k of [-0.14, 0.14])
        box(s * reach + k, -long / 2, e * wide, 0.035, long, 0.035, 0x20282d);
  const elbow = [-0.6, -long / 2, 0.2];
  beam([2.7, -0.4, 0.2], elbow, 0.13, iron);
  beam(elbow, [1.7, 0.1 - long, 0.2], 0.13, iron);
  box(...elbow, 0.26, 0.26, 0.26, iron);
  return ahead().scale(1, 1 / long, 1);
}
