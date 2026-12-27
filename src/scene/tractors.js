import { prism } from "./cabs.js";
import { bake, beam, box, cylinder, dark, steel } from "./kit.js";
import { axle } from "./trailers.js";

// Terminal tractors, in the frame of the kingpin and facing -X, with the driver's side on
// +Z. One seat, a door at the back to reach the air lines, and a fifth wheel that lifts.
const tint = 0xffffff,
  glass = 0x1b3340,
  lamp = 0xfff6d0,
  amber = 0xffa21f,
  red = 0xd84232;
const both = [-1, 1],
  front = -4.2;
// A prism() of a colour for the next bake(), centred on z
const solid = (points, z, width, color) => box(0, 0, z, 1, 1, 1, color, null, prism(points, width));
// Frame, lifting fifth wheel, nose and bumper, with a driven axle at each x of `drive`. The front
// wheels are not part of it, because they steer: see fleet().
function chassis(drive) {
  for (const s of both) box(-1.6, 0.86, s * 0.42, 5, 0.26, 0.12, dark);
  for (const x of [-2, -1.1, 0.84]) box(x, 0.86, 0, 0.14, 0.2, 0.84, dark);
  box(0.92, 0.84, 0, 0.06, 0.24, 1.9, dark);
  for (const s of both) box(0.96, 0.84, s * 0.78, 0.04, 0.15, 0.28, red);
  // Fifth wheel on its lifting frame
  for (const s of both) {
    beam([-1.6, 0.94, s * 0.26], [0.1, 0.99, s * 0.26], 0.11, amber);
    beam([-1.1, 0.72, s * 0.14], [-0.3, 0.95, s * 0.14], 0.09, 0xc3ccd1);
  }
  box(0.05, 1.03, 0, 1, 0.07, 0.95, steel, null, cylinder);
  for (const x of drive) axle(x, 0.6);
  // Nose, wings and bumper
  box(-3.25, 1.14, 0, 1.9, 0.28, 1.5, tint);
  for (const s of both) {
    box(-3.4, 1.29, s * 1.03, 1.48, 0.06, 0.46, tint);
    box(-4.12, 1.08, s * 1.03, 0.08, 0.46, 0.46, tint);
    box(-4.18, 1.1, s * 0.98, 0.06, 0.17, 0.3, lamp);
    box(-4.18, 1.1, s * 0.74, 0.06, 0.12, 0.1, amber);
  }
  box(front - 0.02, 0.68, 0, 0.26, 0.38, 2.44, dark);
  for (const z of [-0.9, -0.3, 0.3, 0.9]) box(front - 0.16, 0.68, z, 0.02, 0.3, 0.26, amber);
}
// Cab centred on z, with its door and its work lights at the back. The platform behind it and the
// steps stay in the same place for any z.
function cabin(z, width) {
  const w = width / 2;
  solid(
    [
      [-4.08, 1.3],
      [-4.08, 1.95],
      [-3.86, 2.96],
      [-2.4, 2.96],
      [-2.4, 1.3],
    ],
    z,
    width - 0.06,
    glass,
  );
  solid(
    [
      [-4.12, 1.28],
      [-4.12, 1.86],
      [-2.36, 1.86],
      [-2.36, 1.28],
    ],
    z,
    width,
    tint,
  );
  for (const s of both) {
    beam([-4.09, 1.86, z + s * (w - 0.04)], [-3.86, 2.98, z + s * (w - 0.04)], 0.08, tint);
    for (const x of [-3.2, -2.4]) box(x, 2.4, z + s * (w - 0.04), 0.08, 1.12, 0.09, tint);
    // Mirrors
    beam([-3.95, 2.72, z + s * w], [-4.12, 2.66, z + s * (w + 0.2)], 0.04, dark);
    box(-4.12, 2.42, z + s * (w + 0.2), 0.07, 0.5, 0.2, dark);
    // Work lights that look back at the coupling
    box(-2.34, 2.92, z + s * (w - 0.2), 0.08, 0.13, 0.2, lamp);
  }
  box(-3.14, 3.02, z, 1.7, 0.11, width + 0.1, tint);
  box(-3.4, 3.11, z + w - 0.25, 0.2, 0.06, 0.2, dark, null, cylinder);
  box(-3.4, 3.22, z + w - 0.25, 0.16, 0.18, 0.16, amber, null, cylinder);
  box(-3.98, 1.98, z, 0.05, 0.05, width * 0.7, dark);
  // Back door, its handle and the platform behind it
  box(-2.35, 1.66, z, 0.04, 0.6, 0.66, dark);
  box(-2.335, 1.66, z, 0.03, 0.54, 0.6, tint);
  box(-2.32, 1.85, z + 0.22, 0.05, 0.05, 0.14, dark);
  box(-2.12, 1.1, 0, 0.42, 0.06, 2.2, steel);
  for (const s of both) beam([-2.3, 1.3, z + s * w], [-2.3, 2.7, z + s * w], 0.04, amber);
  for (const y of [0.52, 0.82]) box(-2.42, y, 1.08, 0.5, 0.05, 0.3, steel);
  for (const x of [-2.66, -2.18]) box(x, 0.8, 1.2, 0.04, 0.64, 0.04, dark);
}
// Cover beside the cab, for the engine or the batteries, from z0 to z1 and up to `top` metres over
// the road. Without `grille` it has no vents.
function hood(z0, z1, top, grille = true) {
  const z = (z0 + z1) / 2,
    w = z1 - z0;
  solid(
    [
      [-4.12, 1.28],
      [-4.12, top - 0.25],
      [-3.8, top],
      [-2.5, top],
      [-2.5, 1.28],
    ],
    z,
    w,
    tint,
  );
  if (!grille) return;
  box(-4.13, 1.44, z, 0.04, 0.34, w * 0.8, dark);
  for (const y of [1.34, 1.44, 1.54]) box(-4.155, y, z, 0.03, 0.03, w * 0.76, steel);
  box(-3.1, 1.56, z0 - 0.01, 0.9, 0.3, 0.03, dark);
}
// Upright silencer and its pipe, up to 3.3 m
function exhaust(x, z) {
  box(x, 2.1, z, 0.24, 1.3, 0.24, 0xc3ccd1, null, cylinder);
  box(x, 3, z, 0.12, 0.6, 0.12, dark, null, cylinder);
}
// A tank on each side, held by two straps
function tanks(color) {
  for (const s of both) {
    box(-1.45, 0.74, s * 0.86, 1.1, 0.54, 0.6, color);
    for (const x of [-1.85, -1.05]) box(x, 0.74, s * 0.86, 0.06, 0.56, 0.62, dark);
  }
}
// One driven axle, the engine beside the cab and a tank on each side
function diesel() {
  chassis([0]);
  cabin(0.6, 1.24);
  hood(-1.22, -0.06, 1.86);
  exhaust(-2.66, -0.98);
  box(-3.1, 2.06, -0.72, 0.42, 0.44, 0.42, dark, null, cylinder);
  tanks(steel);
}
// Battery packs instead of tanks and engine, with a cooler on the roof
function electric() {
  chassis([0]);
  cabin(0.6, 1.24);
  hood(-1.22, -0.06, 2.2, false);
  box(-4.13, 1.6, -0.64, 0.04, 0.12, 0.9, 0x35b46a);
  box(-3.3, 1.75, -1.23, 1.3, 0.12, 0.03, 0x35b46a);
  box(-2.8, 1.5, -1.24, 0.26, 0.26, 0.04, dark);
  box(-2.95, 3.16, 0.55, 0.8, 0.2, 0.8, 0xdfe5e5);
  for (const s of both) {
    box(-1.42, 0.78, s * 0.85, 1.3, 0.66, 0.66, 0xe4e9e8);
    box(-1.42, 0.94, s * 1.19, 1.3, 0.1, 0.02, 0x35b46a);
  }
}
// Heavy duty: two driven axles, cab nearer the middle and a guard at the front
function heavy() {
  chassis([-0.65, 0.65]);
  cabin(0.16, 1.3);
  hood(-1.22, -0.52, 1.7);
  exhaust(-2.62, -1);
  hood(0.84, 1.22, 1.55, false);
  for (const y of [0.98, 1.3, 1.62]) beam([-4.36, y, -1.1], [-4.36, y, 1.1], 0.07, dark);
  for (const z of [-1.1, -0.4, 0.4, 1.1]) beam([-4.36, 0.6, z], [-4.36, 1.64, z], 0.07, dark);
  box(-1.95, 0.74, -0.86, 0.6, 0.5, 0.58, steel);
}
export const tractors = [diesel, electric, heavy].map((build) => {
  build();
  return { body: bake() };
});
