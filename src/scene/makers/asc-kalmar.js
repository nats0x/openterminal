import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  handrail,
  iron,
  panel,
  pipe,
  plumb,
  prismX,
  prismZ,
  stairs,
  zinc,
} from "./parts.js";
import { eyes, railBogie, stairTower } from "./rails.js";
import { fall, guide } from "./reels.js";

const low = 16.1,
  high = 17.7,
  leg = 4.3;
// Its cable reel, in front of the legs of the lane, for reels.js
const reel = { x: 0.6, y: 7.7, z: 7.4, R: 2.1, c: 0xe3e8e8, hub: 0xc4262b, side: 1, back: -1 };
// Automatic crane on rails as Kalmar makes them: light double girder, plain upright legs with one tube
// under the girders and one diagonal, the cable reel hung between the legs over a white room, and a
// tower of short flights at the corner. The first argument holds the Z of both rails.
function tower([front, back], { body }) {
  const inward = Math.sign(back - front),
    out = -inward,
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const d of [-1, 1]) {
    railBogie(d * (leg + 0.5), front, body, d, iron);
    railBogie(d * (leg + 0.5), back, body, d, iron);
    // Reel side: upright outside, and it opens inside towards the girder
    prismX(body, d * leg - 0.43, d * leg + 0.43, [
      [front + out * 0.6, 2.4],
      [front + out * 0.6, low + 0.05],
      [front - out * 1.5, low + 0.05],
      [front - out * 1.05, low - 1.6],
      [front - out * 0.72, 2.4],
    ]);
    box(d * leg, (2.4 + low) / 2, back, 0.9, low - 2.4, 0.95, body);
  }
  for (const z of [front, back]) {
    box(0, 2.25, z, 2 * leg + 2.6, 0.75, 0.9, body);
    pipe(body, [-leg, 15.5, z], [leg, 15.5, z], 0.15);
  }
  beam([-leg + 0.3, 14.9, front], [leg - 0.4, 10.3, front], 0.32, body);
  pipe(body, [-leg + 0.4, 15.2, back], [leg - 0.4, 9.4, back], 0.165);
  pipe(body, [-leg, 9.1, back], [leg, 9.1, back], 0.15);
  for (const d of [-1, 1]) {
    const x = d * leg,
      w = b - a + 1.8;
    box(x, (low + high) / 2, mid, 0.78, high - low, w, body);
    for (const y of [low, high]) box(x, y, mid, 0.95, 0.06, w, body);
    box(x - d * 0.15, high + 0.1, mid, 0.1, 0.13, w - 1, iron);
    const e = d * (leg + 1.4);
    floor(d * (leg + 0.95), high - 0.1, mid, 0.86, w);
    handrail(
      [
        [x + d * 0.45, high - 0.1, a - 0.85],
        [e, high - 0.1, a - 0.85],
        [e, high - 0.1, b + 0.85],
        [x + d * 0.45, high - 0.1, b + 0.85],
      ],
      zinc,
      { every: 1.9 },
    );
    for (let z = a - 0.4; z < b + 0.7; z += 1.8)
      box(d * (leg + 0.75), high - 0.34, z, 0.8, 0.28, 0.08, body);
  }
  board(front, back, low, high, leg - 0.39, 0.8, body);
  // White room between the legs and the reel over it
  box(0, 4.6, front, 5.6, 3.2, 2.0, panel);
  for (const e of [-1, 1]) {
    for (const u of [-1.9, -0.95, 0, 0.95, 1.9])
      box(u, 4.6, front + e * 1.01, 0.035, 2.9, 0.03, 0xb7bfc1);
    box(2.3, 4.3, front + e * 1.015, 0.8, 2.1, 0.03, 0xc9d0d1);
  }
  box(0, 6.26, front, 5.8, 0.1, 2.2, 0xc7cfd0);
  box(-1.7, 6.7, front, 1.4, 0.8, 1.3, panel);
  box(reel.x, reel.y, front + out * 0.6, 0.6, 0.6, 1.2, iron);
  guide(reel, [2.5, front + out * 0.4]);
  fall(reel, 1);
  beam([-leg, 7.7, front + out * 0.1], [leg, 7.7, front + out * 0.1], 0.36, body);
  const s = front + out * 1.4,
    x = -leg - 0.55;
  stairTower(x, 2.3, s, out, 1.92, 7);
  floor(x, 2.26, s, 3.0, 0.95);
  stairs([x + 2.6, 0.3, s], [x + 1.35, 2.3, s], 0.7);
  stairs([x + 0.5, 15.74, s - out * 0.5], [x - 0.3, high - 0.1, s - out * 1.9], 0.6);
  // Cable ladder down the outer leg of the far side
  for (const e of [-0.22, 0.22])
    box(leg + 0.52, 9.2, back - inward * 0.3 + e, 0.07, 13.2, 0.07, black);
  for (let y = 3.2; y < 15.5; y += 0.75)
    box(leg + 0.52, y, back - inward * 0.3, 0.1, 0.12, 0.5, black);
  pipe(zinc, [leg, high, back], [leg, high + 2.4, back], 0.03);
  box(leg, high + 0.45, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: a light grey frame that shows its
// sheaves, with the ropes well apart, and one tall white cabinet.
function trolley() {
  const up = high - 15.6 + 0.16,
    grey = 0xcfd6d7;
  for (const d of [-1, 1]) {
    box(d * (leg - 0.15), up + 0.4, 0, 0.42, 0.42, 5.4, grey);
    for (const z of [-2.3, 2.3])
      box(d * (leg - 0.15), up + 0.25, z, 0.5, 0.18, 0.5, iron, null, cylinder).rotation.z =
        Math.PI / 2;
    for (const e of [-1, 1]) {
      box(d * 3.0, up + 0.95, e * 1.7, 0.9, 0.16, 0.9, iron, null, cylinder).rotation.x =
        Math.PI / 2;
      prismZ(grey, e * 1.7 - 0.16, e * 1.7 - 0.1, [
        [d * 3.0 - 0.5, up + 0.45],
        [d * 3.0 + 0.5, up + 0.45],
        [d * 3.0, up + 1.45],
      ]);
      eyes(d * 3.3, up - 0.15, e * 2.4);
    }
  }
  for (const z of [-2.4, -0.8, 0.8, 2.4]) box(0, up + 0.4, z, 2 * leg - 0.4, 0.4, 0.3, grey);
  floor(0, up + 0.64, 0, 3.6, 4.6);
  drum(0, up + 1.25, 0.7, 0.42, 3.0);
  box(2.0, up + 1.15, 0.7, 0.8, 0.8, 0.7, 0x6f7c82);
  box(0, up + 1.85, -1.5, 3.2, 2.3, 1.2, panel);
  for (const u of [-0.8, 0, 0.8]) box(u, up + 1.85, -2.11, 0.035, 2.0, 0.03, 0xb7bfc1);
  for (const e of [-1, 1])
    handrail(
      [
        [-leg + 0.4, up + 0.64, e * 2.6],
        [leg - 0.4, up + 0.64, e * 2.6],
      ],
      zinc,
      { toe: false },
    );
  return bake();
}

export const kalmarAsc = {
  leg,
  tower,
  reel,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 3.5, build: () => plumb(1.3) },
  lamps: [leg + 0.95, high - 0.26],
  dome: [5.1, 2.62],
  sign: [16.9, 0.97],
};
