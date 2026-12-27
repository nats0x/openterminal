import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  drum,
  floor,
  glass,
  handrail,
  hazard,
  iron,
  ladder,
  panel,
  pipe,
  prismX,
  prismZ,
  stairs,
  taper,
  wheel,
  zinc,
} from "./parts.js";
import { fall, guide } from "./reels.js";

const low = 16.1,
  high = 17.68,
  leg = 3.45, // from the middle to each leg, along the travel
  pivot = 4.6, // 9.2 m between the pins of the rockers
  ear = [2.1, 0.5]; // where the ropes take the spreader
// Its cable reel, `in` metres inside the legs of the far side, for reels.js
const reel = { x: 1.6, y: 9, in: 1.1, R: 1.9, side: 1, back: -1 };
// Rubber tyred crane as Liebherr makes them: legs that open upwards on their outer faces, no brace
// between them, a tube that ties the ends of the girders, rockers on a pin and the rooms stacked over
// the sill, under a great cable reel. The first argument holds the Z of both rows of legs, and
// `second` paints the sill and the rockers.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const z of [front, back]) {
    const out = z === front ? -inward : inward;
    for (const d of [-1, 1]) {
      // Rocker on its pin, with two axles of two wheels
      for (const w of [-1.25, 1.25]) {
        for (const e of [-0.38, 0.38]) wheel(d * pivot + w, 0.71, z + e, 0.71, 0.4, second);
        box(d * pivot + w, 1.3, z, 0.55, 0.36, 0.55, second);
      }
      prismZ(second, z - 0.36, z + 0.36, [
        [d * pivot - 1.6, 1.55],
        [d * pivot + 1.6, 1.55],
        [d * pivot + 1.6, 1.95],
        [d * pivot + 0.45, 2.3],
        [d * pivot - 0.45, 2.3],
        [d * pivot - 1.6, 1.95],
      ]);
      for (const e of [-0.44, 0.44]) box(d * pivot, 2.2, z + e, 0.62, 0.95, 0.1, second);
      const pin = box(d * pivot, 1.98, z, 0.24, 1.12, 0.24, iron, null, cylinder);
      pin.rotation.x = Math.PI / 2;
      hazard(d * (pivot + 2.02), 0.85, z, 1.25, 0.95, (d * Math.PI) / 2);
      box(d * (pivot + 1.75), 1.35, z, 0.5, 0.12, 0.4, second);
      // Leg: the faces that look inwards are upright, the other two lean out
      taper(
        body,
        [d * (leg + 0.16), 3.55, z],
        [d * leg, low - 0.02, z + out * 0.34],
        [1.06, 0.78],
        [0.76, 1.46],
      );
      box(d * (leg + 0.15), 3.74, z, 1.22, 0.07, 0.94, iron);
      box(d * leg, low - 0.42, z + out * 0.33, 0.9, 0.07, 1.6, iron);
    }
    // Sill
    box(0, 3.0, z, 2 * pivot + 0.7, 1.08, 0.78, second);
    box(0, 3.55, z, 2 * pivot + 0.7, 0.06, 0.95, second);
  }
  // Girders, flush with the outer face of the legs, and their walkway inside and out
  for (const d of [-1, 1]) {
    const x = d * leg,
      w = b - a + 2.14;
    box(x, (low + high) / 2, mid, 0.74, high - low, w, body);
    for (const y of [low, high]) box(x, y, mid, 0.92, 0.07, w, body);
    box(x - d * 0.3, high + 0.1, mid, 0.1, 0.13, w - 1.2, iron);
    const e = d * (leg + 1.32);
    floor(d * (leg + 0.88), high - 0.35, mid, 0.86, w);
    handrail(
      [
        [e, high - 0.35, a - 1.05],
        [e, high - 0.35, b + 1.05],
      ],
      zinc,
      { every: 2 },
    );
    for (let z = a - 0.6; z < b + 1; z += 3.2)
      beam([x + d * 0.36, low + 0.35, z], [e, high - 0.42, z], 0.08, zinc);
    for (const z of [a - 0.8, b + 0.8]) box(x, high + 0.38, z, 0.5, 0.62, 0.3, body);
  }
  for (const z of [a - 1, b + 1]) pipe(zinc, [-leg, 17.4, z], [leg, 17.4, z], 0.125);
  // Lane side: zigzag of stairs between the legs, on their inner line
  const s = front - inward * 0.75;
  floor(0, 3.61, s, 2 * leg + 1.6, 1.0);
  ladder(1.4, 0.5, s - inward * 0.55, 3.1, inward > 0 ? Math.PI : 0);
  handrail([
    [-leg - 0.8, 3.6, s - inward * 0.48],
    [0.8, 3.6, s - inward * 0.48],
  ]);
  for (let i = 0; i < 3; i++) {
    const d = i % 2 ? 1 : -1,
      y = 3.6 + i * 4.05;
    stairs([d * 2.1, y, s], [-d * 2.1, y + 4.05, s], 0.75);
    if (i === 2) continue;
    floor(-d * 2.55, y + 4.05, s, 1.3, 0.95);
    handrail([
      [-d * 2, y + 4.05, s - inward * 0.45],
      [-d * 3.02, y + 4.05, s - inward * 0.45],
      [-d * 3.02, y + 4.05, s + inward * 0.2],
    ]);
  }
  floor(-3.2, 15.8, s, 2.3, 1.0);
  handrail([
    [-2.1, 15.8, s - inward * 0.48],
    [-4.3, 15.8, s - inward * 0.48],
    [-4.3, 15.8, s + inward * 0.4],
  ]);
  stairs([-4.35, 15.8, s + inward * 0.3], [-4.35, high - 0.35, s + inward * 1.7], 0.65);
  // Far side: the rooms one over the other, the cabinets on their roof and the reel
  const r = back - inward * 0.1;
  box(-0.55, 4.95, r, 4.35, 2.5, 1.85, panel);
  for (const e of [-1, 1])
    for (let u = -2.2; u <= 1.4; u += 0.72) box(u, 4.95, r + e * 0.93, 0.035, 2.3, 0.03, 0xa6afb1);
  floor(-0.55, 6.32, r, 4.8, 2.3);
  handrail([
    [-2.9, 6.3, r - 1.1],
    [1.8, 6.3, r - 1.1],
    [1.8, 6.3, r + 1.1],
    [-2.9, 6.3, r + 1.1],
    [-2.9, 6.3, r - 1.1],
  ]);
  for (const [u, w, h] of [
    [-1.85, 1.2, 1.9],
    [-0.4, 1.3, 1.5],
    [0.85, 0.8, 1.7],
  ])
    box(u, 6.36 + h / 2, r, w, h, 1.0, panel);
  box(-0.6, 1.42, back, 4.2, 2.1, 1.35, panel);
  box(-0.6, 0.62, back, 4.24, 0.34, 1.39, second);
  for (const e of [-1, 1])
    for (let u = -2.3; u <= -0.9; u += 0.24) box(u, 1.6, back + e * 0.69, 0.1, 1.2, 0.03, black);
  ladder(2.35, 0.5, back + inward * 0.75, 5.8, inward > 0 ? 0 : Math.PI);
  // Second platform, from leg to leg, with two cabinets and the reel at its edge
  floor(0, 8.4, back, 5.9, 1.6);
  handrail([
    [-2.95, 8.4, back + inward * 0.76],
    [-0.4, 8.4, back + inward * 0.76],
  ]);
  box(-2.1, 9.35, back, 1.3, 1.9, 1.2, 0xaeb3b6);
  box(-0.5, 9, back - inward * 0.1, 1.3, 1.2, 1.2, 0xaeb3b6);
  const own = { ...reel, z: back + inward * reel.in };
  box(own.x, own.y - 0.1, back + inward * 0.5, 0.6, 1, 1, iron);
  guide(own, [2.8, back + inward * 0.35]);
  fall(own, 1);
  // Aerials and the turning light
  pipe(zinc, [-leg, high, b + 0.6], [-leg, high + 3.2, b + 0.6], 0.035);
  box(leg, high + 0.85, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: a wide platform with its rail all
// around, one long drum in the middle, sheaves on the four corners that open the ropes in a V and
// a small service crane.
function trolley({ second }, cab) {
  const up = high - 15.6 + 0.16;
  for (const d of [-1, 1]) {
    box(d * (leg - 0.3), up + 0.44, 0, 0.45, 0.5, 5.0, second);
    for (const z of [-2.15, 2.15]) {
      const m = box(d * (leg - 0.3), up + 0.27, z, 0.54, 0.2, 0.54, iron, null, cylinder);
      m.rotation.z = Math.PI / 2;
    }
  }
  for (const z of [-2.3, 0, 2.3]) box(0, up + 0.5, z, 2 * leg - 0.7, 0.46, 0.36, second);
  floor(0, up + 0.82, 0, 2 * leg + 0.7, 6.4);
  const w = leg + 0.3;
  handrail(
    [
      [-w, up + 0.82, -3.15],
      [-w, up + 0.82, 3.15],
      [w, up + 0.82, 3.15],
      [w, up + 0.82, -3.15],
      [-w, up + 0.82, -3.15],
    ],
    zinc,
    { every: 1.7 },
  );
  drum(0.35, up + 1.62, 0, 0.45, 3.1);
  for (const d of [-1.35, 2.05]) box(d, up + 1.25, 0, 0.16, 0.9, 0.95, second);
  box(-2.0, up + 1.45, 0, 0.95, 0.85, 0.8, 0xb52a24);
  box(2.65, up + 1.4, 0, 0.8, 0.8, 0.75, 0xb52a24);
  // Sheaves on the corners, leaning towards the load
  for (const d of [-1, 1])
    for (const e of [-1, 1]) {
      const m = box(d * 2.35, up + 1.25, e * 2.15, 0.95, 0.14, 0.95, iron, null, cylinder);
      m.rotation.x = Math.PI / 2 + e * 0.35;
      box(d * 2.35, up + 1.05, e * 2.35, 0.3, 0.5, 0.14, second);
    }
  box(-0.4, up + 1.65, -2.45, 2.2, 1.6, 0.85, panel);
  // Service crane
  box(2.9, up + 2.0, -2.5, 0.22, 2.4, 0.22, panel);
  beam([2.9, up + 3.15, -2.5], [0.9, up + 3.75, -1.7], 0.16, panel);
  if (cab) {
    for (const d of [-0.72, 0.72])
      for (const z of [3.3, 4.6]) box(d, up - 0.15, z, 0.11, 2.0, 0.11, second);
    prismX(panel, -0.95, 0.95, [
      [3.1, 0.75],
      [5.2, 0.75],
      [5.2, -1.75],
      [3.75, -1.75],
      [3.35, -1.5],
    ]);
    prismX(glass, -0.97, 0.97, [
      [3.09, 0.55],
      [4.35, 0.55],
      [4.35, -1.55],
      [3.78, -1.55],
      [3.36, -1.42],
    ]);
    box(0, 0.83, 4.15, 2.1, 0.12, 2.3, zinc);
    box(0, up + 0.62, 3.75, 1.8, 0.2, 2.2, second);
  }
  return bake();
}
// Its eight ropes, 1 m tall under the origin: a V from each ear of the spreader to the sheaves over
// it. hoist() stretches them.
function ropes() {
  for (const d of [-1, 1])
    for (const e of [-1, 1])
      for (const w of [-0.6, 0.6])
        beam([d * 2.35 + w, 0, e * 2.1], [d * ear[0], -1, e * ear[1]], 0.05, iron);
  return bake();
}
export const liebherrRtg = {
  leg,
  tower,
  reel,
  trolley,
  spreader: { ears: ear },
  ropes: { top: 3.3, build: ropes },
  lamps: [leg + 0.88, high - 0.5],
  dome: [4.75, 3.58],
  sign: [16.85, 1.12],
};
