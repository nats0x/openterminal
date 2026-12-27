import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  glass,
  handrail,
  iron,
  ladder,
  panel,
  pipe,
  plumb,
  prismX,
  prismZ,
  stairs,
  warning,
  wheel,
  zinc,
} from "./parts.js";

const low = 16.15,
  high = 17.7,
  leg = 3.55, // from the middle to each leg, along the travel
  pivot = 4.35;
// Bumper with stripes in a V, w by h, that looks along the travel to d
function chevron(x, y, z, w, h, d) {
  box(x, y, z, 0.1, h, w, warning);
  for (const s of [-1, 1])
    for (let k = -1; k < 3; k++) {
      const y0 = y - h / 2 + k * 0.42,
        list = [
          [z, y0],
          [z + (s * w) / 2, y0 + w / 2],
          [z + (s * w) / 2, y0 + w / 2 + 0.2],
          [z, y0 + 0.2],
        ].map(([u, v]) => [u, Math.min(y + h / 2, Math.max(y - h / 2, v))]);
      if (list.every(([, v]) => v === list[0][1])) continue;
      prismX(black, x + d * 0.05 - (d < 0 ? 0.012 : 0), x + d * 0.05 + (d > 0 ? 0.012 : 0), list);
    }
}
// Rubber tyred crane as Kalmar makes them: plain legs with one slim tube between each pair, a low
// sill, a table over each corner that holds its wheels by two posts, white rooms above and below the
// sill, and grey platforms wrapped around the legs on the lane. The first argument holds the Z of
// both rows of legs, and `second` paints the hubs.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const z of [front, back]) {
    const out = z === front ? -inward : inward;
    for (const d of [-1, 1]) {
      // Table with a post to each axle. The outer one goes on upwards as a mast.
      for (const w of [-1.2, 1.2]) {
        for (const e of [-0.37, 0.37]) wheel(d * pivot + w, 0.72, z + e, 0.72, 0.4, second);
        pipe(body, [d * pivot + w, 0.72, z], [d * pivot + w, w * d > 0 ? 4 : 2.4, z], 0.14);
        box(d * pivot + w, 0.72, z, 0.36, 0.3, 0.3, body);
      }
      box(d * pivot, 2.5, z, 2.6, 0.45, 0.6, body);
      box(d * pivot, 1.55, z, 2.3, 0.12, 0.12, iron);
      chevron(d * (pivot + 2.05), 0.85, z, 1.3, 0.95, d);
      box(d * (pivot + 1.75), 1.0, z, 0.55, 0.16, 0.3, body);
      // Leg: a plain box, deeper across the block, on a foot that steps out over the wheels
      box(d * leg, (3.5 + low) / 2, z + out * 0.1, 0.78, low - 3.5, 1.2, body);
      box(d * leg, low - 0.05, z + out * 0.1, 0.94, 0.1, 1.36, body);
      prismZ(body, z - 0.5, z + 0.5, [
        [d * (leg - 0.45), 3.9],
        [d * (leg - 0.45), 3.1],
        [d * (pivot - 0.4), 2.7],
        [d * (pivot + 0.4), 2.7],
        [d * (pivot + 0.4), 3.2],
        [d * (leg + 0.42), 4.2],
      ]);
    }
    box(0, 3.5, z, 2 * leg - 0.6, 0.8, 0.7, body);
    pipe(body, [-leg + 0.35, 14.3, z], [leg - 0.35, 14.3, z], 0.14);
  }
  for (const d of [-1, 1]) {
    const x = d * leg,
      w = b - a + 1.4;
    box(x, (low + high) / 2, mid, 0.72, high - low, w, body);
    for (const y of [low, high]) box(x, y, mid, 0.88, 0.06, w, body);
    box(x - d * 0.12, high + 0.1, mid, 0.1, 0.13, w - 0.8, iron);
    // Walkway on brackets, with thin rails
    const e = d * (leg + 1.36);
    floor(d * (leg + 0.92), high - 0.08, mid, 0.86, w);
    handrail(
      [
        [x + d * 0.45, high - 0.08, a - 0.65],
        [e, high - 0.08, a - 0.65],
        [e, high - 0.08, b + 0.65],
        [x + d * 0.45, high - 0.08, b + 0.65],
      ],
      zinc,
      { every: 1.75 },
    );
    for (let z = a + 0.4; z < b + 0.6; z += 2.6)
      box(d * (leg + 0.75), high - 0.28, z, 0.85, 0.24, 0.1, body);
  }
  board(front, back, low, high, leg - 0.35, 0.65, body);
  // Lane side: stairs that turn around the leg, with a platform on every corner
  const s = front - inward * 1.2,
    x = -leg;
  floor(0.2, 3.95, s + inward * 0.2, 5.2, 1.1);
  ladder(1.9, 0.5, s, 3.4, inward > 0 ? Math.PI : 0, zinc, true);
  handrail([
    [-2.4, 3.95, s - inward * 0.34],
    [1.5, 3.95, s - inward * 0.34],
  ]);
  const flights = [
    [2.3, 3.95, -2.0, 7.8],
    [-2.0, 7.8, 2.0, 11.65],
    [2.0, 11.65, -2.3, 15.5],
  ];
  for (const [i, [x0, y0, x1, y1]] of flights.entries()) {
    stairs([x0, y0, s], [x1, y1, s], 0.8);
    const d = Math.sign(x1);
    floor(d * 2.9, y1, s, 1.7, 1.25);
    handrail([
      [d * 2.05, y1, s - inward * 0.6],
      [d * 3.72, y1, s - inward * 0.6],
      [d * 3.72, y1, s + inward * 0.55],
    ]);
    for (const e of [-0.5, 0.5])
      beam(
        [d * leg, y1 - 1.1, front - inward * 0.55],
        [d * (2.9 + e), y1 - 0.08, s - inward * 0.5],
        0.09,
        zinc,
      );
    if (i === 2) {
      // Wide platform at the top, to step on to the trolley
      floor(x - 0.55, 15.5, front + inward * 0.35, 1.9, 4.2);
      handrail([
        [x - 1.48, 15.5, s - inward * 0.6],
        [x - 1.48, 15.5, front + inward * 2.4],
        [x - 0.45, 15.5, front + inward * 2.4],
      ]);
      stairs(
        [x - 1.0, 15.5, front + inward * 0.2],
        [x - 1.0, high - 0.08, front + inward * 1.75],
        0.7,
      );
    }
  }
  // Far side: a white room over the sill, another one below it, and what cools them on the roof
  box(0, 5.3, back, 4.5, 2.75, 1.9, panel);
  for (const e of [-1, 1]) {
    for (const u of [-1.5, -0.75, 0, 0.75, 1.5])
      box(u, 5.3, back + e * 0.955, 0.035, 2.5, 0.03, 0xa9b2b4);
    box(1.85, 5.25, back + e * 0.96, 0.62, 2.1, 0.04, 0xc7cfd0);
  }
  box(0, 6.73, back, 4.7, 0.1, 2.1, 0xc7cfd0);
  box(-1.1, 7.15, back, 1.5, 0.75, 1.2, 0xb9c2c4);
  box(0.9, 7.1, back, 1.1, 0.65, 1.0, 0xb9c2c4);
  box(0, 1.77, back, 3.9, 2.56, 1.7, panel);
  for (const e of [-1, 1])
    for (let u = -1.8; u < 1.9; u += 0.3) box(u, 1.8, back + e * 0.86, 0.09, 2.2, 0.03, 0xb4bdbf);
  box(0, 0.48, back, 4.0, 0.16, 1.8, body);
  floor(0, 3.95, back + inward * 1.15, 5.6, 0.75);
  handrail([
    [-2.8, 3.95, back + inward * 1.5],
    [2.8, 3.95, back + inward * 1.5],
  ]);
  ladder(2.4, 0.5, back + inward * 1.45, 3.4, inward > 0 ? 0 : Math.PI);
  // Cables up the leg, aerials and the turning light
  for (const e of [-0.2, 0, 0.2]) box(leg - 0.44, 9.4, back + e, 0.07, 12, 0.1, black);
  for (const z of [a, b]) pipe(zinc, [leg, high, z], [leg, high + 2.4, z], 0.03);
  box(-leg, high + 0.45, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: a low frame that hides between the
// girders, with a white machine room on one side and the cab under the other.
function trolley({ body, second }, cab) {
  const up = high - 15.6 + 0.16;
  for (const d of [-1, 1]) {
    box(d * (leg - 0.12), up + 0.4, 0, 0.42, 0.42, 5.6, body);
    for (const z of [-2.4, 2.4]) {
      const m = box(d * (leg - 0.12), up + 0.25, z, 0.5, 0.18, 0.5, iron, null, cylinder);
      m.rotation.z = Math.PI / 2;
    }
  }
  for (const z of [-2.5, 2.5]) box(0, up + 0.42, z, 2 * leg - 0.3, 0.42, 0.42, body);
  floor(0, up + 0.7, 0, 2 * leg - 0.6, 5.3);
  drum(-0.9, up + 1.28, 0.4, 0.42, 2.7);
  box(1.1, up + 1.2, 0.4, 1.0, 0.8, 0.75, 0x6f7c82);
  box(-2.7, up + 1.15, 0.4, 0.5, 0.8, 0.9, second);
  box(1.0, up + 1.75, -1.75, 3.6, 2.0, 1.5, panel);
  for (const u of [-0.2, 0.7, 1.6]) box(u, up + 1.75, -2.51, 0.035, 1.7, 0.03, 0xa9b2b4);
  box(1.0, up + 2.79, -1.75, 3.8, 0.08, 1.7, 0xc7cfd0);
  handrail(
    [
      [-3.2, up + 0.72, 2.7],
      [3.2, up + 0.72, 2.7],
      [3.2, up + 0.72, -2.7],
      [-3.2, up + 0.72, -2.7],
      [-3.2, up + 0.72, 2.7],
    ],
    zinc,
    { every: 1.9, toe: false },
  );
  for (const d of [-1, 1]) {
    box(d * 1.35, up - 0.5, 0, 0.36, 1.6, 1.8, body);
    box(d * 1.35, up - 1.35, 0, 0.5, 0.3, 2.0, iron);
  }
  if (cab) {
    for (const d of [-0.8, 0.8])
      for (const z of [3.0, 4.5]) box(d, up - 0.25, z, 0.11, 1.9, 0.11, body);
    box(0, up + 0.45, 3.7, 1.9, 0.24, 2.4, body);
    prismX(panel, -1.0, 1.0, [
      [2.75, 0.55],
      [4.9, 0.55],
      [4.9, -1.7],
      [3.55, -1.7],
      [2.75, -0.85],
    ]);
    prismX(glass, -1.02, 1.02, [
      [2.74, 0.35],
      [4.0, 0.35],
      [4.0, -1.52],
      [3.56, -1.52],
      [2.74, -0.8],
    ]);
    box(0, 0.63, 3.8, 2.3, 0.12, 2.4, zinc);
    floor(1.45, -1.62, 4.1, 0.8, 1.7);
    handrail([
      [1.85, -1.62, 3.25],
      [1.85, -1.62, 4.95],
    ]);
  }
  return bake();
}

export const kalmarRtg = {
  leg,
  tower,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 3.5, build: () => plumb(1.3) },
  lamps: [leg + 0.75, high - 0.46],
  dome: [5.2, 2.72],
  sign: [17, 0.82],
};
