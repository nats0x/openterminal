import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  glass,
  handrail,
  hazard,
  iron,
  ladder,
  panel,
  pipe,
  plumb,
  prismX,
  stairs,
  taper,
  wheel,
  zinc,
} from "./parts.js";

// Heights of the girders and places of the legs, in metres
const low = 16.05,
  high = 17.75,
  leg = 3.35, // from the middle to each leg, along the travel
  pivot = 4.35;
// Rubber tyred crane as Konecranes makes them: two slim portals joined low by the sills and, on
// each side, by one strut and one diagonal. The first argument holds the Z of both rows of legs, and
// `second` paints the bogies and the rooms.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    long = Math.abs(front - back),
    mid = (front + back) / 2;
  for (const z of [front, back]) {
    const out = z === front ? -inward : inward;
    // Four wheels on each corner, in two axles that turn
    for (const d of [-1, 1]) {
      for (const w of [-1.12, 1.12])
        for (const e of [-0.36, 0.36]) wheel(d * pivot + w, 0.69, z + e, 0.69, 0.38, second);
      box(d * pivot, 1.62, z, 2.5, 0.42, 0.62, second);
      for (const w of [-1.12, 1.12]) box(d * pivot + w, 1.2, z, 0.34, 0.8, 0.26, second);
      prismX(second, d * pivot - 0.5, d * pivot + 0.5, [
        [z - 0.62, 2.55],
        [z + 0.62, 2.55],
        [z + 0.38, 1.6],
        [z - 0.38, 1.6],
      ]);
      hazard(d * (pivot + 2.02), 0.95, z, 1.25, 0.9, (d * Math.PI) / 2);
      box(d * (pivot + 1.75), 1.25, z, 0.5, 0.1, 0.5, second);
      for (const s of [-1, 1])
        hazard(d * pivot, 0.72, z + s * 0.57, 0.62, 0.62, s > 0 ? 0 : Math.PI, 0.04);
      // Leg: outer face upright, the inner one opens towards the girder
      const top = 1.5,
        foot = 1.02;
      taper(
        body,
        [d * leg, 2.95, z + (out * (top - foot)) / 2 - out * 0.14],
        [d * leg, low - 0.02, z - out * 0.14],
        [0.98, foot],
        [0.86, top],
      );
      box(d * leg, low - 0.9, z - out * 0.14, 1.0, 0.09, top + 0.06, iron);
      // Foot of the leg over the pivot of the bogie
      box((d * (leg + pivot)) / 2, 2.78, z, pivot - leg + 1.3, 0.5, 1.0, body);
    }
    // Sill, strut and diagonal
    box(0, 3.18, z, 2 * leg - 0.6, 0.55, 0.62, body);
    beam([-leg, 13.05, z + out * 0.1], [leg, 13.05, z + out * 0.1], 0.36, body);
    beam([-leg + 0.2, 12.75, z + out * 0.1], [leg - 0.1, 7.1, z + out * 0.1], 0.36, body);
  }
  // Double girder, with the rail, the walkway outside and its floodlights
  for (const d of [-1, 1]) {
    const x = d * leg,
      a = Math.min(front, back) - 0.62,
      b = Math.max(front, back) + 0.62;
    box(x, (low + high) / 2, mid, 0.82, high - low, b - a, body);
    box(x, high + 0.02, mid, 1.0, 0.08, b - a, body);
    box(x, low + 0.02, mid, 1.0, 0.08, b - a, body);
    box(x - d * 0.18, high + 0.12, mid, 0.1, 0.13, long - 0.4, iron);
    for (const z of [a + 0.25, b - 0.25]) box(x - d * 0.18, high + 0.4, z, 0.3, 0.6, 0.3, iron);
    const edge = d * (leg + 1.42);
    floor(d * (leg + 0.92), high + 0.02, mid, 1.0, b - a - 0.04);
    handrail(
      [
        [x + d * 0.42, high, a],
        [edge, high, a],
        [edge, high, b],
        [x + d * 0.42, high, b],
      ],
      zinc,
      { every: 2.1 },
    );
    for (let z = a + 2.2; z < b; z += 5.2) {
      beam([x + d * 0.4, low + 0.9, z], [d * (leg + 1.3), high - 0.08, z], 0.09, zinc);
    }
  }
  board(front, back, low, high, leg - 0.4, 0.55, body);
  // Front side: tank between the bogies and the stairs, in flights that follow the diagonal
  box(0, 1.95, front, 4.3, 1.75, 1.3, second);
  box(0, 2.86, front, 4.5, 0.08, 1.5, zinc);
  const s = front - inward * 1.3;
  floor(1.9, 3.5, s, 2.6, 0.9);
  ladder(3.0, 0.5, s - inward * 0.42, 3.0, inward > 0 ? Math.PI : 0);
  const flights = [
    [2.2, 3.5, -2.2, 7.6],
    [-2.2, 7.6, 2.2, 11.7],
    [2.2, 11.7, -2.2, 15.8],
  ];
  for (const [i, [x0, y0, x1, y1]] of flights.entries()) {
    stairs([x0, y0, s], [x1, y1, s], 0.8);
    const d = Math.sign(x1);
    if (i < 2) {
      floor(d * 2.85, y1, s, 1.5, 1.0);
      handrail([
        [d * 2.3, y1, s - inward * 0.48],
        [d * 3.55, y1, s - inward * 0.48],
        [d * 3.55, y1, s + inward * 0.3],
      ]);
    }
  }
  floor(-3.3, 15.8, s, 2.3, 1.0);
  handrail([
    [-2.3, 15.8, s - inward * 0.48],
    [-4.4, 15.8, s - inward * 0.48],
    [-4.4, 15.8, s + inward * 0.4],
  ]);
  stairs([-4.35, 15.8, s + inward * 0.35], [-4.35, high, s + inward * 2.2], 0.7);
  // Back side: the electric room over the sill, with the resistors on its roof, and the power pack
  box(0, 5.15, back, 5.3, 3.3, 1.55, second);
  for (const u of [-1.32, 0, 1.32])
    for (const e of [-1, 1]) box(u, 5.15, back + e * 0.79, 0.035, 3.0, 0.03, iron);
  for (const e of [-1, 1]) box(1.0, 5.9, back + e * 0.79, 0.62, 0.62, 0.04, black);
  box(0, 6.86, back, 5.6, 0.1, 1.9, iron);
  handrail([
    [-2.75, 6.9, back - 0.9],
    [2.75, 6.9, back - 0.9],
    [2.75, 6.9, back + 0.9],
    [-2.75, 6.9, back + 0.9],
    [-2.75, 6.9, back - 0.9],
  ]);
  box(-0.9, 7.75, back, 1.15, 1.65, 0.9, 0x8a969b);
  for (const [u, w, h] of [
    [0.35, 0.8, 0.8],
    [1.3, 0.8, 1.05],
    [2.1, 0.6, 0.8],
  ])
    box(u, 6.92 + h / 2, back, w, h, 0.9, 0x8a969b);
  box(0, 1.72, back, 3.9, 2.25, 1.5, second);
  for (const u of [-1.3, -0.45, 0.4])
    for (const e of [-1, 1]) box(u, 1.75, back + e * 0.76, 0.035, 2.0, 0.03, iron);
  for (const e of [-1, 1]) box(-0.88, 2.2, back + e * 0.765, 0.45, 0.45, 0.03, black);
  pipe(iron, [1.6, 2.85, back + 0.35], [1.6, 7.6, back + 0.98], 0.09);
  ladder(2.45, 0.6, back + inward * 0.95, 6.3, inward > 0 ? 0 : Math.PI);
  // Cable trays down two legs, the aerial and the turning light
  for (const e of [-0.24, 0, 0.24]) box(leg + 0.5, 9.4, front + e, 0.07, 12.4, 0.12, zinc);
  pipe(zinc, [-leg, high, back + inward * 0.4], [-leg, high + 3.0, back + inward * 0.4], 0.035);
  box(leg, high + 0.45, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: two drums along the girders, a
// low frame and the cab hung between them on the side of the lane.
function trolley({ second }, cab) {
  const up = high - 15.6 + 0.19;
  for (const d of [-1, 1]) {
    const x = d * (leg - 0.18);
    box(x, up + 0.42, 0, 0.5, 0.5, 5.4, second);
    for (const z of [-2.2, 2.2]) {
      const m = box(x, up + 0.24, z, 0.48, 0.18, 0.48, iron, null, cylinder);
      m.rotation.z = Math.PI / 2;
    }
    box(d * 2.3, up + 0.95, 0.2, 1.5, 0.62, 3.6, second);
    drum(d * 2.3, up + 1.75, 0.2, 0.52, 2.9, true);
    for (const z of [-1.42, 1.82]) box(d * 2.3, up + 1.55, z, 0.9, 0.95, 0.14, second);
    box(d * 2.3, up + 1.72, -1.95, 0.75, 0.75, 0.85, iron);
  }
  for (const z of [-2.0, 2.2]) box(0, up + 0.55, z, 2 * leg - 0.3, 0.5, 0.46, second);
  box(0, up + 0.62, 0, 3.2, 0.1, 3.8, zinc);
  box(-0.1, up + 1.5, -1.6, 2.2, 1.6, 0.9, panel);
  handrail(
    [
      [-3.1, up + 0.68, 2.55],
      [3.1, up + 0.68, 2.55],
    ],
    zinc,
    { toe: false },
  );
  handrail(
    [
      [-3.1, up + 0.68, -2.55],
      [3.1, up + 0.68, -2.55],
    ],
    zinc,
    { toe: false },
  );
  // Legs of the frame that take the ropes and the cab below the girders
  for (const d of [-1, 1])
    for (const z of [-0.9, 0.9])
      beam([d * 1.6, up + 0.4, z], [d * 1.6, up - 1.5, z * 0.8], 0.16, second);
  for (const d of [-1, 1]) box(d * 1.6, up - 1.55, 0, 0.5, 0.36, 2.1, second);
  if (cab) {
    for (const d of [-0.7, 0.7]) box(d, up - 0.6, 3.5, 0.12, 2.3, 0.12, second);
    box(0, up + 0.5, 3.1, 1.7, 0.3, 1.6, second);
    prismX(panel, -0.95, 0.95, [
      [2.6, 0.25],
      [4.45, 0.25],
      [4.45, -2.1],
      [3.2, -2.1],
      [2.6, -1.5],
    ]);
    prismX(glass, -0.97, 0.97, [
      [2.58, 0.05],
      [4.0, 0.05],
      [4.0, -1.95],
      [3.22, -1.95],
      [2.58, -1.45],
    ]);
    box(0, 0.32, 3.45, 2.1, 0.12, 2.0, zinc);
  }
  return bake();
}

export const konecranesRtg = {
  leg,
  tower,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 3.9, build: () => plumb(1.3) },
  lamps: [leg + 1.15, high - 0.26],
  dome: [4.7, 3.03],
  sign: [16.9, 0.72],
};
