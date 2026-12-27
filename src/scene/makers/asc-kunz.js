import * as T from "three";
import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  drum,
  floor,
  glass,
  handrail,
  iron,
  ladder,
  pale,
  panel,
  pipe,
  prismZ,
  taper,
  zinc,
} from "./parts.js";
import { eyes, railBogie } from "./rails.js";
import { fall, guide } from "./reels.js";

const low = 16.25,
  high = low + 2.15,
  foot = 4.6, // from the middle to each leg on the ground
  ear = [1.8, 0.6]; // where the ropes take the spreader
const round = new T.CylinderGeometry(0.5, 0.5, 1, 24);
// Its cable reel, in front of the legs of the lane, for reels.js
const reel = { x: -foot + 0.4, y: 3.55, z: 7.55, R: 2.5, c: 0xe3e8e8, side: 1, back: -1 };
// Section of the only girder, as [x, y]: a flat top with a wing on each side, which carries the
// rail of the trolley, and a round belly
const wing = [
  [-1.95, 2.15],
  [-1.95, 1.93],
  [-1.42, 1.78],
  [-1.32, 1.25],
  [-1.05, 0.66],
  [-0.6, 0.2],
  [0, 0.05],
  [0.6, 0.2],
  [1.05, 0.66],
  [1.32, 1.25],
  [1.42, 1.78],
  [1.95, 1.93],
  [1.95, 2.15],
].map(([x, y]) => [x, low + y]);
// Ladder with hoops that climbs along a leg, from a to b, on the side `out` of Z
function climb(a, b, out, c) {
  // Point at a fraction t of the climb, u to the side and v outwards
  const at = (t, u, v) => [
    a[0] + (b[0] - a[0]) * t + u,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t + v * out,
  ];
  for (const u of [-0.24, 0.24]) beam(at(0, u, 0), at(1, u, 0), 0.05, c);
  const n = Math.round((b[1] - a[1]) / 0.42);
  for (let i = 1; i < n; i++) beam(at(i / n, -0.24, 0), at(i / n, 0.24, 0), 0.035, c);
  for (let i = 5; i < n; i += 3)
    for (const [p, q] of [
      [
        [-0.24, 0],
        [-0.36, 0.42],
      ],
      [
        [-0.36, 0.42],
        [0, 0.72],
      ],
      [
        [0, 0.72],
        [0.36, 0.42],
      ],
      [
        [0.36, 0.42],
        [0.24, 0],
      ],
    ])
      beam(at(i / n, ...p), at(i / n, ...q), 0.045, c);
  for (const [u, v] of [
    [-0.36, 0.42],
    [0, 0.72],
    [0.36, 0.42],
  ])
    beam(at(5 / n, u, v), at((n - 1) / n, u, v), 0.035, c);
}
// Automatic crane on rails as Künz makes them: one girder with a round belly, closed by a disc at each
// end, on two pairs of legs that lean on each other in an A. The pair of the machinery is of round
// tubes with a flange under the girder, and the other one is flat and slim. The first argument holds
// the Z of both rails, and `second` paints the bogies.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    out = -inward,
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  prismZ(body, a - 0.5, b + 0.7, wing);
  for (const d of [-1, 1]) {
    box(d * 1.75, high + 0.07, mid, 0.1, 0.14, b - a + 0.4, iron);
    // Cable trays under the wings
    box(d * 1.62, high - 0.36, mid, 0.3, 0.1, b - a - 1.5, black);
  }
  // Machinery side: round tubes up to the belly of the girder
  for (const d of [-1, 1]) {
    const head = [d * 0.9, 17, front],
      base = [d * foot, 1.75, front];
    pipe(body, base, head, 0.64);
    // Flange
    const k = 0.095,
      // Point at a fraction t of the leg, from its head down
      p = (t) => head.map((v, i) => v + (base[i] - v) * t);
    pipe(body, p(k), p(k + 0.02), 0.84);
    railBogie(d * foot, front, second, d);
    box(d * foot, 1.85, front, 1.7, 0.5, 1.3, body);
    // Far side: flat legs on both faces of the disc
    taper(body, [d * foot, 1.9, back], [d * 0.72, low + 0.9, back], [0.72, 0.42], [0.82, 0.42]);
    railBogie(d * foot, back, second, d);
    box(d * foot, 1.85, back, 1.5, 0.45, 0.7, body);
  }
  for (const z of [front, back]) box(0, 1.95, z, 2 * foot, 0.5, 0.55, body);
  for (const [w, r, c] of [
    [0.9, 1.3, body],
    [1.1, 0.5, second],
  ])
    box(0, low + 1.05, back, 2 * r, w, 2 * r, c, null, round).rotation.x = Math.PI / 2;
  box(0, low + 1.05, front + out * 0.9, 2.3, 0.5, 2.3, body, null, round).rotation.x = Math.PI / 2;
  // A container between the feet is the electric room, with a smaller one with windows over it
  box(0.3, 3.65, front, 6.0, 2.6, 2.3, panel);
  for (const e of [-1, 1])
    for (let u = -2.55; u <= 3.2; u += 0.3)
      box(u, 3.65, front + e * 1.16, 0.1, 2.3, 0.03, 0xc3cbcc);
  box(0.7, 6.05, front, 2.9, 2.1, 2.0, panel);
  for (const e of [-1, 1])
    for (const u of [-0.1, 1.4]) box(u, 6.35, front + e * 1.01, 0.9, 0.75, 0.03, glass);
  floor(-1.9, 5.0, front, 1.5, 2.34);
  handrail([
    [-2.65, 5.0, front - 1.1],
    [-2.65, 5.0, front + 1.1],
  ]);
  for (const d of [-1, 1]) box(d * 2.6 + 0.3, 2.2, front, 0.3, 0.4, 2.2, second);
  // What holds the great reel, out of the foot
  box(reel.x, reel.y, front + out * 0.85, 0.6, 0.7, 1.3, iron);
  guide(reel, [1.95, front + out * 0.2]);
  fall(reel, 1);
  box(-foot + 0.4, 2.5, front + out * 0.85, 0.7, 1.9, 0.5, body);
  // Ladder along the other leg, in three runs with their landings, and the way up to the girder
  const side = front + out * 0.78,
    // Point of the leg at the height y
    along = (y) => [foot - ((y - 1.75) / 15.25) * (foot - 0.9) + 0.1, y, side];
  let from = 2.3;
  for (const y of [6.9, 11.6, low - 0.6]) {
    climb(along(from), along(y), out, zinc);
    const [x] = along(y);
    floor(x + 0.75, y, side + out * 0.25, 1.1, 1.3);
    handrail(
      [
        [x + 0.25, y, side + out * 0.88],
        [x + 1.28, y, side + out * 0.88],
        [x + 1.28, y, side - out * 0.35],
      ],
      zinc,
      { every: 1.1 },
    );
    from = y;
  }
  const x = along(low - 0.6)[0];
  ladder(x + 1.0, low - 0.6, side + out * 0.35, high + 1.6 - low);
  floor(1.4, high + 0.02, front + out * 0.95, 3.4, 1.0);
  handrail([
    [-0.3, high, front + out * 1.42],
    [2.5, high, front + out * 1.42],
  ]);
  // Frame of the sign at both ends, over the girder
  for (const [z, d] of [
    [front, out],
    [back, inward],
  ])
    for (const e of [-1.5, 1.5]) {
      box(e, high + 0.06, z + d * 0.9, 0.14, 0.12, 1.08, body);
      box(e, high + 0.75, z + d * 1.38, 0.12, 1.4, 0.1, body);
    }
  pipe(zinc, [0, high, back], [0, high + 2.6, back], 0.035);
  box(-1.2, high + 0.35, front + out * 0.4, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: it straddles the girder, with a
// platform at each side and, on top, a white deck with closed sides, its drum and a cabinet.
function trolley({ second }) {
  const top = high - 15.6 + 0.62,
    deck = high - 15.6 - 1.2;
  for (const z of [-1.9, 1.9]) {
    box(0, top, z, 5.6, 0.42, 0.4, panel);
    for (const d of [-1, 1]) {
      box(d * 1.75, high - 15.6 + 0.3, z, 0.24, 0.46, 0.46, iron, null, cylinder).rotation.z =
        Math.PI / 2;
      box(d * 2.6, (top + deck) / 2 - 0.2, z, 0.34, top - deck + 0.5, 0.36, panel);
      beam([d * 2.6, top, z], [d * 4.1, deck + 0.1, z], 0.14, panel);
    }
  }
  for (const d of [-1, 1]) {
    floor(d * 3.3, deck + 0.05, 0, 1.9, 6.2);
    handrail(
      [
        [d * 2.4, deck + 0.05, -3.05],
        [d * 4.22, deck + 0.05, -3.05],
        [d * 4.22, deck + 0.05, 3.05],
        [d * 2.4, deck + 0.05, 3.05],
      ],
      zinc,
      { every: 1.7 },
    );
    box(d * 2.6, deck - 0.2, 0, 0.42, 0.42, 5.2, panel);
    for (const e of [-1, 1]) {
      box(d * 2.6, deck - 0.45, e * 1.3, 0.7, 0.15, 0.7, iron, null, cylinder).rotation.x =
        Math.PI / 2;
      eyes(d * 3.6, deck - 0.25, e * 2.6);
    }
  }
  const deckY = top + 0.24;
  box(0, deckY, 0, 5.6, 0.12, 4.2, panel);
  for (const e of [-1, 1]) {
    box(0, deckY + 0.5, e * 2.07, 5.6, 1, 0.07, pale);
    box(e * 2.77, deckY + 0.5, 0, 0.07, 1, 4.1, pale);
  }
  drum(0.3, deckY + 1.05, -0.8, 0.5, 4, false, pale);
  box(2, deckY + 0.6, 0.6, 1, 1, 0.9, second);
  box(-1.8, deckY + 0.95, 1, 1.5, 1.9, 1.1, panel);
  box(-1.8, deckY + 2.1, 1, 2.2, 0.1, 1.6, pale).rotation.x = 0.12;
  return bake();
}
// Its eight ropes, 1 m tall under the origin: a V from each ear of the spreader to the platform over
// it. hoist() stretches them.
function ropes() {
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      for (const e of [-0.5, 0.5])
        beam([a * 2.6 + e, 0, b * 1.3], [a * ear[0], -1, b * ear[1]], 0.05, iron);
  return bake();
}
export const kunzAsc = {
  leg: 2.8, // halfway up: they are an A
  tower,
  reel,
  trolley,
  spreader: { ears: ear, boxes: true },
  ropes: { top: 1.1, build: ropes },
  lamps: [1.62, high - 0.46],
  dome: [1.9, 5, 2.2],
  sign: [high + 0.75, 1.46],
};
