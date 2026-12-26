// Those who answer an incident and what they bring: vehicles, people, cones and fences. Each one is
// one geometry with its colours, and the white parts take the colour of its instance. The vehicles look
// to -X, like the trucks, and stand on the ground at the origin.
import { barge as pontoon } from "../../model/incidents/sea.js";
import { bake, beam, box, cylinder } from "../kit.js";
import { ahead } from "../makers/carrier-parts.js";
import { black, glass, hazard, iron, prismZ, wheel, zinc } from "../makers/parts.js";
import { launch, tug } from "../tugs.js";

const white = 0xf3f5f5,
  orange = 0xf26a1b,
  amber = 0xffa21a,
  red = 0xc8201c,
  lamp = 0xfff6da,
  skin = 0xc99a78,
  navy = 0x26333d,
  silver = 0xe9eeee;

// Both sides of a vehicle that is `half` metres wide from its middle: draw(z, s) with s = -1 and 1
const sides = (half, draw) => {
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
// Panel van of the maintenance team, 5.9 m long, with ladders on its roof. Front to +X, as all below.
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
    box(0, 0.44, z - s * 0.03, 5.8, 0.16, 0.08, 0x3a444a);
    box(1.72, 1.66, z + s * 0.16, 0.12, 0.34, 0.2, black);
    box(2.8, 0.94, z - s * 0.2, 0.2, 0.2, 0.34, lamp);
    box(-2.94, 1.5, z - s * 0.08, 0.06, 0.62, 0.13, red);
    box(-2.95, 1.12, z - s * 0.08, 0.05, 0.14, 0.13, amber);
  });
  box(2.93, 0.56, 0, 0.12, 0.26, 1.98, 0x3a444a);
  box(2.92, 0.84, 0, 0.05, 0.16, 1.2, black);
  box(-2.97, 0.5, 0, 0.1, 0.18, 1.96, 0x3a444a);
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
// Person in a reflective vest, with a helmet, who looks to -X. `step` is how far one foot is ahead of the
// other, from -1 to 1, and `arm` lifts the right hand, for whoever points at something or phones.
function figure(step = 0, arm = 0) {
  const vest = 0xffffff;
  for (const s of [-1, 1]) {
    const swing = s * step * 0.34,
      hip = [0, 0.86, s * 0.1],
      knee = [-0.5 * swing - 0.05 * Math.abs(step), 0.46, s * 0.1],
      foot = [-swing, 0.07, s * 0.1];
    beam(hip, knee, 0.155, navy);
    beam(knee, foot, 0.135, navy);
    box(foot[0] - 0.05, 0.05, foot[2], 0.27, 0.1, 0.11, black);
    // Two reflective bands under the knee
    box((knee[0] + foot[0]) / 2, 0.27, foot[2], 0.16, 0.05, 0.16, silver);
    const lifts = s > 0 ? arm : 0,
      elbow = [0.55 * swing - 0.2 * lifts, 1.13 + 0.08 * lifts, s * 0.27],
      hand = [0.95 * swing - 0.06 - 0.38 * lifts, 0.88 + 0.55 * lifts, s * (0.27 - 0.06 * lifts)];
    beam([0, 1.41, s * 0.235], elbow, 0.115, vest);
    beam(elbow, hand, 0.095, vest);
    box(hand[0], hand[1] - 0.03, hand[2], 0.09, 0.1, 0.09, skin);
  }
  box(0, 0.93, 0, 0.23, 0.18, 0.34, navy);
  box(0, 1.2, 0, 0.24, 0.5, 0.42, vest);
  for (const y of [1.08, 1.26]) box(0, y, 0, 0.25, 0.05, 0.43, silver);
  for (const z of [-0.12, 0.12]) box(0, 1.36, z, 0.25, 0.2, 0.05, silver);
  box(0, 1.52, 0, 0.12, 0.1, 0.12, skin, null, cylinder);
  box(-0.01, 1.64, 0, 0.2, 0.2, 0.18, skin, null, cylinder);
  box(0, 1.75, 0, 0.27, 0.13, 0.25, 0xf6f7f4, null, cylinder);
  box(-0.12, 1.7, 0, 0.14, 0.03, 0.2, 0xf6f7f4);
  return bake();
}
// Cone 75 cm tall with two white bands
function cone() {
  box(0, 0.025, 0, 0.42, 0.05, 0.42, 0x23282b);
  const ring = (y0, y1, c) => {
    const at = (y) => 0.155 - 0.165 * (y - 0.05),
      m = box(0, (y0 + y1) / 2, 0, at(y0) + at(y1), y1 - y0, at(y0) + at(y1), c, null, cylinder);
    return m;
  };
  const cuts = [0.05, 0.14, 0.22, 0.3, 0.36, 0.42, 0.5, 0.56, 0.61, 0.68, 0.75];
  for (const [i, y] of cuts.slice(0, -1).entries())
    ring(y, cuts[i + 1], [2, 3, 4, 6, 7].includes(i) ? 0xf4f6f6 : 0xf0501a);
  return bake();
}
// Lamp that flashes, over its foot, for a crane that has none
function dome() {
  box(0, 0.05, 0, 0.42, 0.1, 0.42, iron, null, cylinder);
  box(0, 0.21, 0, 0.32, 0.24, 0.32, amber, null, cylinder);
  box(0, 0.35, 0, 0.2, 0.06, 0.2, amber, null, cylinder);
  return bake();
}
// Barge with a crane, its bow at +X and the water at Y 0, without what turns
function barge() {
  const { long, wide, deck, crane, slots, aft } = pontoon,
    [end, half] = [long / 2, wide / 2],
    hull = 0x22303a,
    rail = 0xe3b431;
  prismZ(hull, -half, half, [
    [-end, deck],
    [end, deck],
    [end, 0.5],
    [end - 3, -1.4],
    [3 - end, -1.4],
    [-end, 0.5],
  ]);
  box(0, deck + 0.02, 0, long - 0.8, 0.06, wide - 0.8, 0x7a6a58);
  sides(half, (z, s) => {
    box(0, deck - 0.12, z, long, 0.24, 0.16, rail);
    for (let x = 4 - end; x < end - 2; x += 5.2)
      box(x, 0.55, z + s * 0.16, 1.2, 0.34, 1.2, black, null, cylinder).rotation.x = Math.PI / 2;
    // Handrail, but for the bow, where the crane works
    for (let x = 0.6 - end; x < 6; x += 2.6)
      box(x, deck + 0.55, z - s * 0.3, 0.07, 1.1, 0.07, rail);
    for (const y of [0.58, 1.08])
      box((6.4 - end) / 2, deck + y, z - s * 0.3, end + 5.4, 0.06, 0.06, rail);
    for (const x of [2 - end, 0, end - 1.4])
      for (const u of [-0.35, 0.35])
        box(x + u, deck + 0.3, z - s * 0.95, 0.28, 0.6, 0.28, iron, null, cylinder);
    // Legs that hold it in its place, through their sleeves
    box(1.7 - end, deck + 4.2, z - s * 1.6, 0.8, 17, 0.8, 0x9aa5aa, null, cylinder);
    box(1.7 - end, deck + 0.8, z - s * 1.6, 1.5, 1.7, 1.5, hull);
  });
  // Timber under the containers
  for (const x of [aft - 5, aft - 1.7, aft + 1.7, aft + 5])
    box(x, deck + 0.07, 0, 0.3, 0.12, slots.at(-1) - slots[0] + 2.8, 0x9c7a4b);
  // Deckhouse with its windows and its mast
  const x = 5 - end;
  box(x, deck + 1.45, 0, 4.4, 2.8, 6.2, white);
  box(x, deck + 2.94, 0, 4.7, 0.18, 6.5, orange);
  for (const s of [-1, 1]) {
    for (const z of [-1.9, 0, 1.9]) box(x + s * 2.21, deck + 1.85, z, 0.05, 0.8, 1.2, glass);
    box(x, deck + 1.85, s * 3.11, 2.6, 0.8, 0.05, glass);
  }
  box(x + 2.22, deck + 1.05, -2.6, 0.05, 2, 0.8, 0x44545e);
  beam([x, deck + 3, 0], [x, deck + 7.6, 0], 0.16, white);
  box(x, deck + 6.4, 0, 0.1, 0.1, 2.4, white);
  for (const z of [-1.1, 1.1]) box(x + 0.1, deck + 6.4, z, 0.24, 0.26, 0.42, lamp);
  box(x, deck + 7.7, 0, 0.26, 0.3, 0.26, lamp, null, cylinder);
  // Foot of the crane, a winch and a tool box
  box(crane, deck + 0.35, 0, 4.4, 0.7, 4.4, hull, null, cylinder);
  box(end - 1.6, deck + 0.5, 0, 1.1, 1, 1.5, 0x44545e);
  box(end - 1.6, deck + 0.6, 0, 1.2, 0.8, 1.2, iron, null, cylinder).rotation.x = Math.PI / 2;
  box(8.6, deck + 0.45, 6.4, 2.4, 0.9, 1.1, orange);
  return bake();
}
// What turns of that crane, with its axis at the origin and the deck at Y 0. The jib goes to +X.
function slewer() {
  const paint = 0xf0b323;
  box(0, 0.95, 0, 3.4, 0.5, 3.4, iron, null, cylinder);
  box(-1.1, 1.32, 0, 7.2, 0.3, 3, 0x2b353b);
  // Engine house with its louvres, and the weight behind it
  box(-2.6, 2.65, 0, 3.8, 2.4, 2.9, paint);
  sides(1.45, (z, s) => {
    for (const x of [-3.7, -2.7, -1.7]) box(x, 2.6, z + s * 0.02, 0.7, 1.3, 0.04, 0x2b353b);
    box(-2.6, 3.92, z - s * 0.1, 3.8, 0.07, 0.07, iron);
    // Cheeks that hold the foot of the jib, and the frame of its cables
    prismZ(paint, Math.min(z, z - s * 0.24) - s * 0.28, Math.max(z, z - s * 0.24) - s * 0.28, [
      [-0.8, 1.4],
      [1.2, 1.4],
      [0.45, 3.4],
      [-0.45, 3.4],
    ]);
    beam([-0.9, 3.8, z - s * 0.35], [-3.6, 9.7, z - s * 0.35], 0.24, paint);
    beam([-4.4, 3.8, z - s * 0.35], [-3.6, 9.7, z - s * 0.35], 0.18, paint);
  });
  box(-3.6, 9.7, 0, 0.3, 0.3, 2.5, iron);
  box(-5.1, 2.4, 0, 1.2, 1.9, 3.1, 0x2b353b);
  // Cab
  prismZ(paint, 1.5, 2.9, [
    [-0.7, 1.4],
    [1.5, 1.4],
    [1.7, 2.1],
    [1.15, 3.7],
    [-0.7, 3.7],
  ]);
  prismZ(glass, 1.6, 2.8, [
    [1.72, 2.12],
    [1.18, 3.6],
    [1.21, 3.6],
    [1.75, 2.12],
  ]);
  box(0.25, 2.95, 2.91, 1.5, 1.1, 0.04, glass);
  return bake();
}
// Its jib, from its foot at the origin to its head at +X, drawn flat
function jib() {
  const { jib: long } = pontoon,
    paint = 0xf0b323,
    // Half its side at x
    wide = (x) => 0.32 + 0.4 * Math.min(1, x / 5, (long - x) / 5),
    n = 17,
    at = (k, y, z) => {
      const x = (k * (long - 0.6)) / n;
      return [x, y * wide(x), z * wide(x)];
    };
  for (const [y, z] of [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ]) {
    for (const [a, b] of [
      [0, 3],
      [3, 14],
      [14, n],
    ])
      beam(at(a, y, z), at(b, y, z), 0.14, paint);
    // Lacing on the side that begins at this chord
    for (let k = 0; k < n; k++) {
      const [u, v] = [
        [y, z],
        [z, -y],
      ];
      beam(at(k, ...(k % 2 ? u : v)), at(k + 1, ...(k % 2 ? v : u)), 0.075, paint);
    }
  }
  box(long - 0.35, 0, 0, 0.9, 0.9, 0.5, iron, null, cylinder).rotation.x = Math.PI / 2;
  return bake();
}
// Hook of a crane, with its block, hanging from the origin
function hook() {
  box(0, -0.28, 0, 0.75, 0.75, 0.5, 0xf0b323);
  box(0, -0.28, 0, 0.5, 0.56, 0.5, iron, null, cylinder).rotation.x = Math.PI / 2;
  box(0, -0.72, 0, 0.16, 0.3, 0.16, iron);
  box(0, -0.9, 0, 0.42, 0.14, 0.16, iron);
  return bake();
}
// Buoy with a lamp, as tall as a person over the water
function buoy() {
  const paint = 0xf2c11d;
  box(0, 0.12, 0, 1.3, 0.62, 1.3, paint, null, cylinder);
  box(0, 0.12, 0, 1.36, 0.16, 1.36, black, null, cylinder);
  for (const [x, z] of [
    [0.34, 0.34],
    [0.34, -0.34],
    [-0.34, 0.34],
    [-0.34, -0.34],
  ])
    beam([x, 0.4, z], [0.4 * x, 1.5, 0.4 * z], 0.08, paint);
  box(0, 0.95, 0, 0.6, 0.42, 0.6, paint);
  box(0, 1.54, 0, 0.44, 0.08, 0.44, black, null, cylinder);
  box(0, 1.7, 0, 0.24, 0.26, 0.24, amber, null, cylinder);
  return bake();
}
// Piece of a boom that floats, along X
function float() {
  box(0, 0.06, 0, 0.46, 1.5, 0.46, orange, null, cylinder).rotation.z = Math.PI / 2;
  box(0, -0.25, 0, 1.62, 0.5, 0.05, 0x3a2a1c);
  return bake();
}
// Bar of 1 m from the origin up, for the ropes
function rod() {
  box(0, 0.5, 0, 1, 1, 1, 0xffffff);
  return bake();
}
const makers = {
  ...{ van, cone, dome, barge, slewer, jib, hook, buoy, float, rod, tug, launch },
  // The poses of a person: still, pointing, and the four of a step
  person: () => figure(),
  pointing: () => figure(0, 1),
  step0: () => figure(0.9),
  step1: () => figure(0.25),
  step2: () => figure(-0.9),
  step3: () => figure(-0.25),
};
const made = new Map();
// Geometry of one of them, made the first time and kept
export function model(name) {
  if (!made.has(name)) {
    // Without what a batch of different geometries does not need
    const own = makers[name](),
      g = own.index ? own.toNonIndexed() : own;
    g.deleteAttribute("uv");
    made.set(name, g);
  }
  return made.get(name);
}
export const strides = ["step0", "step1", "step2", "step3"];
