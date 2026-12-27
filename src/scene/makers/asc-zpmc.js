import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  handrail,
  iron,
  ladder,
  pale,
  panel,
  pipe,
  plumb,
  prismX,
  stairs,
} from "./parts.js";
import { eyes, railBogie, stairTower } from "./rails.js";
import { fall, guide } from "./reels.js";

const low = 15.95,
  high = 18.35,
  leg = 4.6, // from the middle to each leg, along the travel
  amber = 0xe9a02b; // of the reel and of what is there to walk on the trolley
// Its cable reel, in front of the legs of the lane, for reels.js
const reel = { x: 3.4, y: 6.5, z: 7.5, R: 2.1, c: amber, hub: iron, side: 1, back: -1 };
// Automatic crane on rails as ZPMC makes them: deep double girder with white boards, legs that get
// thinner towards the ground, white above and of the crane's colour below, and a low sill. The rooms
// and the reel are on the side of the lane. The first argument holds the Z of both rails.
function tower([front, back], { body }) {
  const inward = Math.sign(back - front),
    out = -inward,
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const z of [front, back]) {
    const o = z === front ? out : inward;
    for (const d of [-1, 1]) {
      railBogie(d * (leg + 0.6), z, body, d, iron);
      // Leg from y0 to y1. Its middle goes 0.25 m into the crane as it climbs.
      const at = (y0, y1, c) => {
        const [p, q] = [y0, y1].map((y) => {
          const k = (y - 2.5) / (low - 2.5),
            half = 0.6 + 0.6 * k;
          return [z - o * 0.25 * k - half, z - o * 0.25 * k + half];
        });
        prismX(c, d * leg - 0.5, d * leg + 0.5, [
          [p[0], y0],
          [q[0], y1],
          [q[1], y1],
          [p[1], y0],
        ]);
      };
      at(2.5, 9.3, body);
      at(9.3, low + 0.02, pale);
    }
    box(0, 2.3, z, 2 * leg + 3.2, 1.05, 1.05, body);
  }
  board(front, back, low, high, leg - 0.5, 0.6, body);
  const w = b - a + 1.5;
  for (const d of [-1, 1]) {
    const x = d * leg;
    box(x, (low + high) / 2, mid, 1.05, high - low, w, body);
    for (const y of [low, high]) box(x, y, mid, 1.3, 0.08, w, body);
    box(x - d * 0.25, high + 0.12, mid, 0.1, 0.14, w - 1, iron);
    const e = d * (leg + 1.6);
    floor(d * (leg + 1.1), high + 0.02, mid, 1.0, w, body);
    handrail(
      [
        [x + d * 0.6, high, a - 0.7],
        [e, high, a - 0.7],
        [e, high, b + 0.7],
        [x + d * 0.6, high, b + 0.7],
      ],
      body,
      { every: 2 },
    );
    // Boards: a long one on the left of who looks at the crane and three short ones
    for (const [k, long, tall] of [
      [0.175, 6.5, 1.4],
      [0.47, 2.3, 1],
      [0.7, 2.3, 1],
      [0.91, 2.3, 1],
    ])
      box(
        d * (leg + 0.54),
        low + 0.3 + tall / 2,
        mid + d * (0.5 - k) * (b - a),
        0.03,
        tall,
        long,
        pale,
      );
  }
  // Two rooms between the legs, on the sill, and the reel outside next to one of them
  for (const u of [-1.9, 1.7]) {
    box(u, 4.25, front, 3.4, 2.8, 2.2, panel);
    box(u, 5.7, front, 3.5, 0.1, 2.3, 0xc7cfd0);
    box(u, 6.15, front, 1.4, 0.8, 1.2, 0x8f9a9e);
    for (const e of [-1, 1])
      for (const v of [-1.1, -0.4, 0.3, 1])
        box(u + v, 4.25, front + e * 1.11, 0.035, 2.6, 0.03, 0xb7bfc1);
  }
  box(reel.x, reel.y, front + out * 0.6, 0.6, 0.6, 1.4, iron);
  beam([reel.x, reel.y, front], [leg, reel.y, front], 0.5, body);
  guide(reel, [2.5, front + out * 0.4]);
  fall(reel, 1);
  // Stairs by the other leg
  const s = front + out * 1.45,
    x = -leg - 0.55;
  ladder(x + 1.6, 0.4, s, 2.7, out > 0 ? 0 : Math.PI, body);
  floor(x, 3.1, s, 3, 0.9, body);
  stairTower(x, 3.1, s, out, 2.15, 6, body);
  stairs([x - 0.1, 16, s - out * 0.5], [x - 0.5, high, s - out * 1.9], 0.6, body);
  for (const e of [-0.2, 0, 0.2]) box(leg + 0.54, 9.4, back + e, 0.07, 12.4, 0.12, black);
  const tip = back + inward * 0.5;
  for (const e of [-0.2, 0.2]) pipe(body, [-leg + e, high, tip], [-leg + e, high + 2.4, tip], 0.03);
  box(leg, high + 0.5, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: an open frame full of machinery,
// with one great drum along the girders and big sheaves over the corners of the load.
function trolley({ body, second }) {
  const up = high - 15.6 + 0.2;
  for (const d of [-1, 1]) {
    box(d * (leg - 0.25), up + 0.5, 0, 0.6, 0.62, 6.4, body);
    for (const z of [-2.7, 2.7])
      box(d * (leg - 0.25), up + 0.28, z, 0.56, 0.22, 0.56, iron, null, cylinder).rotation.z =
        Math.PI / 2;
    box(d * 1.5, up + 1.3, -1.2, 0.9, 0.85, 1.3, 0x2f6f8c);
    for (const e of [-1, 1]) {
      box(d * 3.3, up + 1.25, e * 1.9, 1.05, 0.16, 1.05, iron, null, cylinder).rotation.x =
        Math.PI / 2;
      box(d * 3.3, up + 1.0, e * 1.9 + 0.16, 0.34, 0.8, 0.08, body);
      eyes(d * 3.4, up - 0.1, e * 2.6);
    }
  }
  for (const z of [-2.8, -1.0, 1.0, 2.8]) box(0, up + 0.55, z, 2 * leg - 0.6, 0.5, 0.4, body);
  floor(0, up + 0.86, 0, 2 * leg - 1.4, 5.9, second);
  drum(0, up + 1.8, 0, 0.75, 3, true, black);
  box(-2.2, up + 1.65, 1.6, 1.4, 1.5, 1.8, panel);
  handrail(
    [
      [-leg + 0.4, up + 0.86, -3.1],
      [-leg + 0.4, up + 0.86, 3.1],
      [leg - 0.4, up + 0.86, 3.1],
      [leg - 0.4, up + 0.86, -3.1],
      [-leg + 0.4, up + 0.86, -3.1],
    ],
    amber,
    { every: 2.2, toe: false },
  );
  return bake();
}

export const zpmcAsc = {
  leg,
  tower,
  reel,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 4.6, build: () => plumb(1.3) },
  lamps: [leg + 1.1, high - 0.12],
  dome: [5.7, 2.82],
  sign: [17.1, 0.8],
};
