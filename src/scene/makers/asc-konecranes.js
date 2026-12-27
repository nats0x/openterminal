import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  handrail,
  iron,
  ladder,
  panel,
  pipe,
  plumb,
  stairs,
  taper,
  zinc,
} from "./parts.js";
import { eyes, railBogie, stairTower } from "./rails.js";
import { fall, guide } from "./reels.js";

const low = 16.0,
  high = 17.75,
  leg = 4.1;
// Its cable reel, in front of the legs of the lane, for reels.js
const reel = { x: -leg - 0.2, y: 5.6, z: 7.45, R: 2.3, side: 1, back: -1 };
// Automatic crane on rails as Konecranes makes them: on one side broad legs that open upwards and
// hold the girders, with the room, the reel and the stairs, and on the other slim ones that only
// lean. Each pair has one strut under the girders and one diagonal. The first argument holds the Z of
// both rails, and `second` paints the bogies.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const z of [front, back]) {
    const out = z === front ? -inward : inward,
      stiff = z === front,
      top = stiff ? 2.5 : 0.95,
      foot = stiff ? 1.25 : 0.8,
      shift = stiff ? -out * 0.5 : 0;
    for (const d of [-1, 1]) {
      railBogie(d * (leg + 0.35), z, second, d);
      taper(body, [d * leg, 2.95, z], [d * leg, low - 0.02, z + shift], [1.0, foot], [0.92, top]);
      box(d * leg, low - 0.35, z + shift, 1.06, 0.1, top + 0.14, iron);
      box(d * leg, 3.1, z, 1.14, 0.1, foot + 0.14, iron);
    }
    box(0, 2.45, z, 2 * leg + 2.1, 0.95, 0.95, body);
    beam([-leg, 15.3, z], [leg, 15.3, z], 0.3, body);
    beam([-leg + 0.3, 14.5, z], [leg - 0.35, stiff ? 7.6 : 6.6, z], 0.3, body);
    if (!stiff) beam([-leg, 5.4, z], [leg, 5.4, z], 0.3, body);
    // Clamp that holds the crane to the rail in a storm
    box(0, 1.2, z, 0.8, 1.6, 0.5, body);
  }
  for (const d of [-1, 1]) {
    const x = d * leg,
      w = b - a + 2.0;
    box(x, (low + high) / 2, mid, 0.95, high - low, w, body);
    for (const y of [low, high]) box(x, y, mid, 1.15, 0.08, w, body);
    box(x - d * 0.2, high + 0.12, mid, 0.1, 0.14, w - 1, iron);
    const e = d * (leg + 1.55);
    floor(d * (leg + 1.05), high + 0.02, mid, 1.0, w - 0.04);
    handrail(
      [
        [x + d * 0.5, high, a - 0.95],
        [e, high, a - 0.95],
        [e, high, b + 0.95],
        [x + d * 0.5, high, b + 0.95],
      ],
      zinc,
      { every: 2.1 },
    );
    // Energy chain along one girder
    if (d > 0) box(x + 0.62, high - 0.75, mid, 0.22, 0.7, w - 3, black);
  }
  board(front, back, low, high, leg - 0.47, 0.9, body);
  // Stiff side: the room over the sill, cabinets on its roof, the reel and eight short flights
  box(-0.2, 4.35, front, 5.6, 2.8, 2.2, panel);
  for (const e of [-1, 1])
    for (let u = -2.9; u <= 2.5; u += 0.36)
      box(u, 4.35, front + e * 1.11, 0.1, 2.5, 0.03, 0xc3cbcc);
  floor(-0.2, 5.84, front, 5.9, 2.5);
  const out = -inward;
  handrail([
    [-3.1, 5.8, front + out * 1.2],
    [2.7, 5.8, front + out * 1.2],
  ]);
  handrail([
    [-3.1, 5.8, front - out * 1.2],
    [2.7, 5.8, front - out * 1.2],
  ]);
  for (const [u, w, h] of [
    [-1.7, 1.5, 2.1],
    [0.1, 1.5, 2.1],
    [1.7, 1.1, 1.3],
  ])
    box(u, 5.86 + h / 2, front, w, h, 0.95, panel);
  box(reel.x, reel.y, front + out * 0.8, 0.5, 0.7, 0.9, iron);
  guide(reel, [2.6, front + out * 0.4]);
  fall(reel, 1);
  const s = front + out * 1.45,
    x = leg + 0.45;
  ladder(x + 1.6, 0.4, s, 2.6, out > 0 ? 0 : Math.PI);
  floor(x, 3.0, s, 3.0, 0.9);
  stairTower(x, 3.0, s, out, 2.14, 6);
  stairs([x + 0.1, 15.84, s - out * 0.5], [x + 0.6, high, s - out * 1.7], 0.6);
  for (const e of [-0.3, -0.1, 0.1]) box(-leg - 0.53, 9.6, front + e, 0.08, 12.6, 0.12, black);
  pipe(zinc, [leg, high, back], [leg, high + 2.6, back], 0.035);
  box(leg, high + 0.5, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: low, with two drums along the
// girders, a white cabinet and a service crane. Nobody rides on it.
function trolley({ second }) {
  const up = high - 15.6 + 0.19;
  for (const d of [-1, 1]) {
    const x = d * (leg - 0.2);
    box(x, up + 0.42, 0, 0.55, 0.5, 5.8, second);
    for (const z of [-2.4, 2.4])
      box(x, up + 0.25, z, 0.5, 0.2, 0.5, iron, null, cylinder).rotation.z = Math.PI / 2;
    box(d * 2.35, up + 0.92, 0.3, 1.7, 0.55, 3.8, second);
    drum(d * 2.35, up + 1.65, 0.3, 0.48, 3.0, true);
    for (const z of [-1.35, 1.95]) box(d * 2.35, up + 1.45, z, 0.95, 0.9, 0.14, second);
    box(d * 2.35, up + 1.6, -1.95, 0.75, 0.75, 0.9, iron);
    for (const z of [-0.9, 0.9])
      beam([d * 1.6, up + 0.4, z], [d * 1.6, up - 1.3, z * 0.8], 0.16, second);
    box(d * 1.6, up - 1.35, 0, 0.5, 0.36, 2.1, second);
    eyes(d * 3.2, up - 0.1, 2.2);
    eyes(d * 3.2, up - 0.1, -2.2);
  }
  for (const z of [-2.2, 2.4]) box(0, up + 0.52, z, 2 * leg - 0.4, 0.5, 0.46, second);
  floor(0, up + 0.72, 0, 3.0, 4.2);
  box(0.2, up + 1.6, -1.7, 2.3, 1.7, 0.85, panel);
  box(-0.9, up + 1.9, 1.7, 0.24, 2.4, 0.24, second);
  beam([-0.9, up + 3.0, 1.7], [1.5, up + 3.45, 0.8], 0.2, second);
  for (const e of [-1, 1])
    handrail(
      [
        [-leg + 0.3, up + 0.7, e * 2.75],
        [leg - 0.3, up + 0.7, e * 2.75],
      ],
      zinc,
      { toe: false },
    );
  return bake();
}

export const konecranesAsc = {
  leg,
  tower,
  reel,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 4, build: () => plumb(1.3) },
  lamps: [leg + 1.05, high - 0.12],
  dome: [4.95, 2.92],
  sign: [16.9, 1.07],
};
