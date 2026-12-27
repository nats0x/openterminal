// The vehicles that answer an incident ashore, each one as one geometry with its colours. They are drawn
// with the front to +X, and ahead() leaves them looking to -X, like the trucks. They stand on the ground
// at the origin, in the middle of their length, and the stacker halfway between its axles.
import { bake, beam, box, cylinder, yellow } from "../kit.js";
import { ahead, beacon, cab } from "../makers/carrier-parts.js";
import { chassis } from "../makers/lifts.js";
import { black, glass, hazard, iron, prismZ, wheel, zinc } from "../makers/parts.js";

export const white = 0xf3f5f5,
  orange = 0xf26a1b,
  amber = 0xffa21a,
  red = 0xc8201c,
  lamp = 0xfff6da,
  navy = 0x26333d;
const blue = 0x1f6fe0,
  sulphur = 0xe8dc28, // of the ambulances and of the bands that reflect
  shutter = 0xc6ced2,
  dull = 0x3a444a; // bumpers and sills

// Both sides of a vehicle that is `half` metres wide from its middle: draw(z, s) with s = -1 and 1
export const sides = (half, draw) => {
  for (const s of [-1, 1]) draw(s * half, s);
};
// Wheels with their arches, for a vehicle with its axles at some x
function axles(xs, r, half, wide = 0.28, hub = 0xb9c1c5) {
  for (const x of xs)
    sides(half, (z, s) => {
      wheel(x, r, z - (s * wide) / 2, r, wide, hub);
      box(x, r + 0.06, z - s * 0.13, 2.5 * r, 0.24, 2.5 * r, black, null, cylinder).rotation.x =
        Math.PI / 2;
    });
}
// Panel van of the maintenance team, 5.9 m long, with ladders on its roof
function van() {
  const half = 1.0;
  prismZ(white, -half, half, [
    [-2.95, 0.48],
    [-2.95, 2.42],
    [-2.82, 2.56],
    [1.0, 2.56],
    [1.32, 2.44],
    [2.14, 1.52],
    [2.78, 1.24],
    [2.93, 1.0],
    [2.95, 0.48],
  ]);
  // Windscreen, a bit out of the body
  prismZ(glass, -0.86, 0.86, [
    [1.36, 2.42],
    [2.13, 1.56],
    [2.17, 1.58],
    [1.41, 2.45],
  ]);
  sides(half, (z, s) => {
    const [a, b] = [z, z + s * 0.012].sort((p, q) => p - q);
    // Window of the door, stripe, handle, rail of the sliding door and sill
    prismZ(glass, a, b, [
      [0.42, 1.5],
      [0.42, 2.22],
      [1.18, 2.22],
      [1.86, 1.5],
    ]);
    box(-0.55, 1.16, z, 4.7, 0.2, 0.03, orange);
    box(-0.55, 1.02, z, 4.7, 0.05, 0.03, navy);
    box(0.3, 1.36, z + s * 0.02, 0.05, 1.7, 0.012, 0xc9d0d2);
    box(-1.25, 1.36, z + s * 0.02, 0.05, 1.7, 0.012, 0xc9d0d2);
    box(-0.5, 1.86, z + s * 0.02, 1.7, 0.035, 0.03, 0xaab2b5);
    box(0.52, 1.34, z + s * 0.03, 0.2, 0.05, 0.05, iron);
    box(0, 0.44, z - s * 0.03, 5.8, 0.16, 0.08, dull);
    box(1.72, 1.66, z + s * 0.16, 0.12, 0.34, 0.2, black);
    box(2.8, 0.94, z - s * 0.2, 0.2, 0.2, 0.34, lamp);
    box(-2.94, 1.5, z - s * 0.08, 0.06, 0.62, 0.13, red);
    box(-2.95, 1.12, z - s * 0.08, 0.05, 0.14, 0.13, amber);
  });
  box(2.93, 0.56, 0, 0.12, 0.26, 1.98, dull);
  box(2.92, 0.84, 0, 0.05, 0.16, 1.2, black);
  box(-2.97, 0.5, 0, 0.1, 0.18, 1.96, dull);
  hazard(-2.965, 0.78, 0, 1.7, 0.24, -Math.PI / 2, 0.02);
  box(-2.955, 1.5, 0, 0.02, 1.9, 0.03, 0x9aa4a8);
  axles([-1.78, 1.72], 0.35, half);
  // Roof rack with two ladders, and the amber lights in front of it
  for (const x of [-2.4, -1.1, 0.2]) box(x, 2.68, 0, 0.06, 0.06, 1.8, iron);
  for (const z of [-0.62, -0.28, 0.24, 0.58]) beam([-2.7, 2.76, z], [0.6, 2.76, z], 0.06, zinc);
  for (const c of [-0.45, 0.41])
    for (let x = -2.55; x < 0.6; x += 0.3) box(x, 2.76, c, 0.035, 0.035, 0.34, zinc);
  box(0.92, 2.63, 0, 0.26, 0.08, 1.3, iron);
  for (const z of [-0.46, 0.46]) box(0.92, 2.72, z, 0.24, 0.13, 0.36, amber);
  return ahead();
}
// Bar of blue lamps across a roof at x, y, `wide` metres long
function flashers(x, y, wide) {
  box(x, y - 0.1, 0, 0.3, 0.07, wide, iron);
  box(x, y, 0, 0.26, 0.13, wide - 0.9, white);
  for (const s of [-1, 1]) box(x, y, s * (wide / 2 - 0.22), 0.3, 0.15, 0.42, blue);
}
// Ambulance with a high roof, 6.6 m long
function ambulance() {
  const half = 1.05;
  prismZ(sulphur, -half, half, [
    [-3.26, 0.5],
    [-3.26, 2.5],
    [-3.1, 2.68],
    [1.1, 2.68],
    [1.5, 2.52],
    [2.34, 1.6],
    [3.02, 1.32],
    [3.22, 1.04],
    [3.26, 0.5],
  ]);
  prismZ(glass, -0.9, 0.9, [
    [1.54, 2.5],
    [2.33, 1.64],
    [2.37, 1.66],
    [1.59, 2.53],
  ]);
  sides(half, (z, s) => {
    const [a, b] = [z, z + s * 0.012].sort((p, q) => p - q);
    prismZ(glass, a, b, [
      [0.62, 1.56],
      [0.62, 2.28],
      [1.36, 2.28],
      [2.04, 1.56],
    ]);
    // Frosted window of the back, bands, sliding door, sill and mirror
    box(-1.15, 1.98, z, 1.5, 0.5, 0.03, 0xb4c3c8);
    box(-0.36, 1.3, z, 5.6, 0.22, 0.03, red);
    box(-0.36, 1.08, z, 5.6, 0.09, 0.03, 0xf0f3f3);
    for (const x of [0.42, -0.2, -2.1]) box(x, 1.42, z + s * 0.02, 0.05, 1.8, 0.012, 0xb9af22);
    box(0, 0.47, z - s * 0.03, 6.4, 0.16, 0.08, dull);
    box(1.9, 1.72, z + s * 0.16, 0.12, 0.36, 0.2, black);
    box(3.08, 0.98, z - s * 0.2, 0.2, 0.2, 0.36, lamp);
    box(-3.25, 1.6, z - s * 0.08, 0.06, 0.66, 0.13, red);
    // The six arms of the star of those who care for people
    for (const k of [0, 1, 2])
      box(-2.72, 2.02, z + s * 0.012, 0.13, 0.56, 0.02, blue).rotation.z = (k * Math.PI) / 3;
  });
  box(3.24, 0.58, 0, 0.12, 0.28, 2.06, dull);
  box(3.23, 0.88, 0, 0.05, 0.16, 1.2, black);
  box(-3.28, 0.52, 0, 0.12, 0.18, 2.0, dull);
  hazard(-3.275, 0.82, 0, 1.8, 0.26, -Math.PI / 2, 0.02);
  box(-3.265, 1.56, 0, 0.02, 1.96, 0.03, 0x9aa4a8);
  for (const s of [-1, 1]) box(-3.27, 2.02, s * 0.5, 0.02, 0.5, 0.7, glass);
  axles([-1.95, 1.95], 0.37, half);
  flashers(1.15 - 0.05, 2.82, 1.7);
  for (const s of [-1, 1]) box(-3.02, 2.75, s * 0.8, 0.22, 0.15, 0.3, blue);
  box(-1.1, 2.74, 0, 1.1, 0.12, 0.9, 0xd9dfe0);
  return ahead();
}
// Fire engine with a double cab, 8.6 m long: its lockers have shutters and its ladder is on the roof.
function engine() {
  const half = 1.23;
  box(-0.1, 0.72, 0, 8.2, 0.34, 1.3, iron);
  // Cab, with its windscreen a bit out of it
  prismZ(red, -half, half, [
    [1.42, 0.6],
    [1.42, 2.92],
    [3.72, 2.92],
    [4.02, 2.62],
    [4.24, 1.5],
    [4.24, 0.6],
  ]);
  prismZ(glass, -1.08, 1.08, [
    [4.0, 2.58],
    [4.2, 1.58],
    [4.24, 1.58],
    [4.04, 2.6],
  ]);
  sides(half, (z, s) => {
    const [a, b] = [z, z + s * 0.012].sort((p, q) => p - q);
    for (const list of [
      [
        [1.66, 1.62],
        [1.66, 2.56],
        [2.58, 2.56],
        [2.58, 1.62],
      ],
      [
        [2.82, 1.62],
        [2.82, 2.56],
        [3.72, 2.56],
        [3.94, 1.62],
      ],
    ])
      prismZ(glass, a, b, list);
    for (const x of [1.54, 2.7]) box(x, 1.7, z + s * 0.012, 0.04, 2.1, 0.012, 0x8f1613);
    for (const x of [1.82, 2.98]) box(x, 1.44, z + s * 0.03, 0.26, 0.05, 0.05, 0xd9dfe0);
    // Bands that reflect, all along
    box(0, 1.2, z + s * 0.01, 8.3, 0.2, 0.03, sulphur);
    box(0, 1.04, z + s * 0.01, 8.3, 0.06, 0.03, 0xf0f3f3);
    // Shutters of the lockers, over the wheels and before and after them
    for (const [x, w, low] of [
      [-3.62, 1.02, 1.36],
      [-2.3, 1.34, 1.72],
      [-0.92, 1.12, 1.36],
      [0.46, 1.34, 1.36],
    ]) {
      const high = 2.72 - low;
      box(x, low + high / 2, z + s * 0.012, w, high, 0.03, shutter);
      for (let y = low + 0.17; y < 2.66; y += 0.17)
        box(x, y, z + s * 0.028, w, 0.022, 0.012, 0x98a3a8);
      box(x, low + 0.05, z + s * 0.035, 0.4, 0.04, 0.03, iron);
    }
    box(-0.1, 0.56, z - s * 0.04, 2.6, 0.2, 0.1, dull);
    box(4.0, 2.1, z + s * 0.2, 0.12, 0.5, 0.24, black);
    box(4.22, 0.98, z - s * 0.26, 0.08, 0.2, 0.36, lamp);
    box(-4.24, 1.5, z - s * 0.12, 0.06, 0.5, 0.14, red);
  });
  // Body of the pump, its roof and what is up there
  box(-1.42, 1.72, 0, 5.62, 2.16, 2 * half, red);
  box(-1.42, 2.83, 0, 5.62, 0.06, 2.3, 0x9aa5aa);
  for (const s of [-1, 1]) box(-1.42, 2.92, s * 1.16, 5.6, 0.2, 0.06, red);
  for (const z of [0.12, 0.42, -0.42, -0.12]) box(-1.3, 3.02, z + 0.35, 5.2, 0.07, 0.05, zinc);
  for (let x = -3.7; x < 1.2; x += 0.34) box(x, 3.02, 0.35, 0.045, 0.045, 0.84, zinc);
  box(-0.6, 3.02, -0.68, 2.2, 0.32, 0.5, 0xd9dfe0);
  box(4.27, 0.72, 0, 0.14, 0.36, 2.44, 0xf0f3f3);
  box(4.25, 1.24, 0, 0.05, 0.34, 1.5, black);
  box(-4.25, 1.9, 0, 0.04, 1.6, 1.3, shutter);
  hazard(-4.26, 0.9, 0, 2.3, 0.4, -Math.PI / 2, 0.02);
  axles([-2.3, 2.3], 0.52, half, 0.34);
  flashers(3.3, 3.05, 2.2);
  for (const s of [-1, 1]) box(-4.0, 3.06, s * 0.95, 0.26, 0.2, 0.36, blue);
  return ahead();
}
const machine = 0xe2521d, // of the reach stacker
  second = 0x3d474d;
// Reach stacker without its boom, which moves
function stacker() {
  chassis(machine);
  for (const s of [-1, 1])
    prismZ(machine, s * 0.78 - 0.13, s * 0.78 + 0.13, [
      [-1.45, 2.1],
      [-2.62, 4.0],
      [-3.2, 4.0],
      [-3.3, 3.5],
      [-2.75, 2.3],
    ]);
  cab(-1.4, 0.75, 1.95, -0.7, 0.7, 1.75, black);
  for (const x of [-3.25, 3.25])
    for (const s of [-1, 1]) wheel(x, 0.81, s * 1.6, 0.81, 1, 0xdfe4e4);
  beacon(-4.0, 2.25, -1.1);
  return ahead();
}
// Its boom along +X, with the hinge at the origin
function boom() {
  prismZ(second, -0.42, 0.42, [
    [-0.9, 0.7],
    [6.4, 0.94],
    [6.4, 0.02],
    [3.2, -0.2],
    [0.3, -0.18],
    [-0.9, -0.05],
  ]);
  prismZ(machine, -0.46, 0.46, [
    [6.1, 1.0],
    [6.5, 1.0],
    [6.5, -0.06],
    [6.1, -0.06],
  ]);
  return bake();
}
// What comes out of it, from its tip at the origin back to -X
function arm() {
  box(-3.65, 0.49, 0, 7.5, 0.66, 0.64, 0xc9d2d7);
  box(-0.1, 0.4, 0, 0.5, 0.86, 0.72, machine);
  return bake();
}
// What hangs from that tip: the joint and the middle of the spreader, whose long axis goes along X
function clamp() {
  beam([0, 0.55, 0], [0, -1.0, 0], 0.5, iron);
  box(0, -1.2, 0, 1.2, 0.4, 1.2, iron, null, cylinder);
  box(0, -1.67, 0, 6.2, 0.46, 0.8, yellow);
  box(0.9, -1.34, 0, 0.9, 0.3, 0.62, iron);
  return bake();
}
// Each end of the spreader, at the origin, with the beam that goes back into its middle
function claw() {
  box(-1.55, -1.71, 0, 3.1, 0.34, 0.5, yellow);
  box(0, -1.77, 0, 0.36, 0.42, 2.44, yellow);
  hazard(0.19, -1.77, 0, 2.3, 0.32, Math.PI / 2, 0.04);
  for (const z of [-1.13, 1.13]) box(0, -2.03, z, 0.24, 0.2, 0.2, iron);
  return bake();
}
export const vehicles = { van, ambulance, engine, stacker, boom, arm, clamp, claw };
