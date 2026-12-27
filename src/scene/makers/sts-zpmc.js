import { stay } from "../../model/boom.js";
import { inkOn } from "../../model/colours.js";
import { bake, beam, box, cylinder, hex } from "../kit.js";
import { floor, glass, handrail, iron, panel, pipe, prismX, taper } from "./parts.js";
import * as reels from "./reels.js";
import * as sts from "./sts-parts.js";
import * as rooms from "./sts-rooms.js";

const { back, land, pale, reach, sea } = sts,
  side = 9.7, // X of the legs
  arm = 3.7, // and of both girders
  head = { y: 53.4, z: -3 },
  level = 35.4, // floor of the rooms
  tail = 7; // X where the thin back pair takes the end of the girders, out of the rooms
// The machinery house and the electric room behind it, for room()
const roomsOf = ({ body }) => [
  {
    ...{ x: 0, y: level, z: -23, w: 9.2, h: 4.6, d: 6.6, slope: 0.6 },
    ...{ c: panel, roof: 0xc3cbcc, trim: body, hatches: [-2.7, 0, 2.7] },
    fit: [
      ["left", 1.9, "door"],
      ["left", -0.9, "gate"],
      ["right", 1.9, "louvre"],
      ["right", -0.2, "louvre"],
      ["right", -2.2, "door"],
      ["front", -3.2, "louvre"],
      ["front", 3.2, "louvre"],
    ],
  },
  {
    ...{ x: 0, y: level, z: -28.9, w: 7.6, h: 3.1, d: 2.8, slope: 0.25 },
    ...{ c: 0xd3dadb, roof: 0xb4bdbf, trim: body, fans: [[3, 0]] },
    fit: [
      ["left", 0.4, "door"],
      ["right", 0, "ac"],
      ["back", -2.9, "ac"],
      ["back", 2.9, "ac"],
      ["front", -2.3, "cabinet"],
      ["front", 0, "door"],
      ["front", 2.3, "window"],
    ],
  },
];
// Its cable reel, over the beam of the portal, for reels.js
const reel = { x: -9.4, y: 21.25, z: sts.cableZ, R: 2.9, c: 0xd9dfe0, side: -1, back: -1 };
// Quay crane as ZPMC makes them: two box girders, legs that are widest where they meet the deep beam
// of the portal, a thick pipe that climbs from it to the water side and a mast in A with a wide top.
function tower({ body }) {
  for (const z of [sea, land]) {
    for (const d of [-1, 1]) {
      sts.bogies(d * 10.3, z, body);
      sts.leg(body, d * side, z, 1.35, { high: 37, low: 15.6, foot: 1.45, knot: 2.9, deep: 1.95 });
    }
    box(0, 3.5, z, 25.4, 1.25, 1.55, body);
    box(0, 36.4, z, 20.8, 2.0, 1.6, body);
    for (const d of [-1, 1]) box(d * arm, 34.9, z, 0.9, 1.4, 1.3, body);
  }
  for (const d of [-1, 1]) {
    const x = d * side;
    box(x, 16.9, (sea + land) / 2, 1.3, 2.6, 16.6, body);
    // The walkway stops before the reel.
    const end = d * reel.x > 0 ? reel.z - 2.2 : sea - 0.4;
    floor(x + d * 1.1, 18.22, (end + land + 0.15) / 2, 1.0, end - land - 0.15, body);
    handrail(
      [
        [x + d * 1.58, 18.2, land + 0.4],
        [x + d * 1.58, 18.2, end - 0.1],
      ],
      body,
      { every: 2.4 },
    );
    pipe(body, [x, 18.0, land + 1.2], [x, 35.6, sea - 0.8], 0.55);
    pipe(body, [x, 36.4, land], [x, 36.4, sea], 0.45);
    // Mast in A, open from the beam to the top, its back legs, and the thin pair that goes down to the
    // end of the girder on both sides of the rooms, with a post under it
    taper(body, [d * 8.8, 37.2, sea], [d * 2.3, 53.5, -3], [1.5, 1.4], [1.0, 1.1]);
    pipe(body, [d * 2.3, 52.8, -3.3], [d * 8.9, 37.2, land], 0.42);
    pipe(body, [d * 2.9, 53.5, -3.5], [d * tail, 34.3, back + 0.6], 0.25);
    beam([d * 6.2, 37.3, land], [d * 4.86, 44.3, land], 0.24, body);
    box(d * tail, 34.0, back + 0.6, 0.5, 0.9, 1.0, body);
    prismX(body, d * arm - 0.52, d * arm + 0.52, sts.toHinge(31.9, 34.1));
    box(d * arm, 31.86, (back + 0.6) / 2, 1.35, 0.1, 0.6 - back, body);
    box(d * arm, 34.14, (back - 0.3) / 2, 1.3, 0.1, -0.3 - back, body);
    box(d * (arm - 0.62), 34.24, (back - 0.3) / 2, 0.12, 0.16, -0.34 - back, iron);
    sts.gangway(d * (arm + 1.1), 33.4, back, 0.6, d, body);
    sts.pin(d * arm, 1.5, 1.3);
  }
  beam([-4.86, 44.2, land], [4.86, 44.2, land], 0.18, body);
  box(0, 33.0, back + 0.4, 2 * arm + 1, 1.6, 0.8, body);
  box(0, 33.4, back + 0.6, 2 * tail + 0.7, 0.8, 0.7, body);
  box(0, 53.6, -3, 6.2, 1.3, 1.6, body);
  sts.crown(54.3, -3, 7.4, body, body);
  const [house, electric] = roomsOf({ body });
  rooms.deck([-5.6, 5.6, -31.3, -18.8], level, body);
  for (const z of [-19.6, -25.2, -30.6])
    for (const d of [-1, 1]) box(d * arm, 34.65, z, 0.7, 0.9, 0.5, body);
  for (const o of [house, electric]) rooms.room(o);
  rooms.serviceCrane(house, -1.6, body);
  rooms.haul(house, [-1.9, -1.4, 1.4, 1.9], 2.35, [land, sea - 0.5], 37.4);
  rooms.lifting(house, 0.45, [53.7, -3.9], 0.9);
  sts.festoon(-arm - 1.75, 32.9, back + 0.4, -3, 13);
  // Stairs and lift at the corners of the land side, and the reel in the middle of the portal
  sts.stairTower(side + 1.6, land + 0.6, 4.1, 33.4, 11, body);
  floor(side - 1.7, 33.4, land + 2.6, 7.6, 1.1, body);
  sts.lift(-side - 1.3, land - 0.4, 3.0, 36.0, 12, body);
  reels.stand(reel, 18.2, body);
  reels.guide(reel, [3.4, sea - 0.7]);
  sts.mastStairs([-8.8, 37.4, sea], [-2.6, 53.5, -3], 7, body);
  // Glazed box next to the hinge for whoever moves the boom
  box(side + 1.3, 32.2, sea - 0.3, 1.2, 2.2, 2.2, panel);
  box(side + 1.3, 32.5, sea - 0.3, 1.24, 1.0, 2.24, glass);
  box(side + 1.1, 31.0, sea - 0.3, 1.7, 0.2, 2.4, body);
  return bake();
}
// Its boom, down, with the bands of the tip, pale or, on a pale crane, red
function boom({ body }) {
  const band = inkOn(hex(body)) === "#ffffff" ? pale : 0xc4262b;
  const from = 1.4,
    bands = reach - 14,
    long = reach - from,
    mid = (from + reach) / 2,
    // The section gets lower towards the tip
    low = (z) => 32.0 + Math.max(0, z - bands) * 0.05;
  for (const d of [-1, 1]) {
    const x = d * arm;
    box(x, 33.025, (from + bands) / 2, 1, 2.05, bands - from, body);
    for (let k = 0; k < 4; k++) {
      const a = bands + k * 3.5,
        b = a + 3.5;
      prismX(k % 2 ? body : band, x - 0.5, x + 0.5, [
        [a, low(a)],
        [a, 34.05],
        [b, 34.05],
        [b, low(b)],
      ]);
    }
    box(d * (arm - 0.62), 34.24, mid, 0.12, 0.16, long, iron);
    box(x, 34.1, mid, 1.3, 0.08, long, body);
    sts.gangway(d * (arm + 1.1), 33.4, from, reach, d, body);
    // Lugs of the stays
    for (const { y, z } of stays) box(x, (34 + y) / 2, z, 0.4, y - 33.6, 1.0, body);
    box(x, 34.7, 32, 0.4, 1.4, 0.5, body);
  }
  // Bars over the trolley that keep both girders together, low enough for the stays to lie on them
  for (const z of [stays[0].z, 32, stays[1].z]) box(0, 35.35, z, 2 * arm, 0.4, 0.5, body);
  box(0, 33.4, reach - 0.25, 2 * arm + 1, 1.3, 0.6, body);
  sts.balcony(34.1, reach + 0.7, 2 * arm + 3.0, 1.6, 1);
  for (const d of [-1, 1])
    box(d * 1.4, 34.6, reach + 0.2, 1.0, 0.26, 1.0, iron, null, cylinder).rotation.z = Math.PI / 2;
  return bake();
}
// Its trolley, with y 0 at the rails: a frame between the girders, and the cab behind the load
function trolley({ body }, manned = true) {
  for (const d of [-1, 1]) {
    box(d * (arm - 0.7), 0.4, 0, 0.36, 0.5, 5.8, body);
    for (const z of [-2.4, 2.4])
      box(d * (arm - 0.62), 0.28, z, 0.4, 0.16, 0.4, iron, null, cylinder).rotation.z = Math.PI / 2;
    for (const z of [-1.7, 1.7]) box(d * 2.5, -0.9, z, 0.3, 2.6, 0.3, body);
    box(d * 2.5, -2.2, 0, 0.45, 0.45, 4.0, body);
    box(d * 1.3, -1.45, 0, 0.3, 0.9, 3.4, body);
    for (const e of [-0.4, 0.4]) sts.sheave(d * 1.3, -1.9, e);
  }
  for (const z of [-2.0, 0, 2.0]) box(0, 0.4, z, 2 * arm - 1.4, 0.4, 0.4, body);
  for (const z of [-1.7, 1.7]) box(0, -2.1, z, 5.0, 0.4, 0.35, body);
  floor(0, 0.66, 0, 5.4, 4.6);
  if (manned) {
    for (const d of [-0.9, 0.9])
      for (const z of [-5.4, -3.6]) box(d, -1.4, z, 0.14, 3.0, 0.14, body);
    box(0, 0.2, -3.9, 2.4, 0.35, 4.0, body);
    sts.cab(-2.6, -2.4, 2.3, 3.5, 2.5);
  } else sts.eyes(2.5, -2.7);
  return bake();
}
const stays = [18.9, 46].map((z) => ({ ...stay(head, 36, z), from: 2.2, to: arm, wide: 0.3 }));

export const zpmcSts = {
  tower,
  reel,
  boom,
  trolley,
  rails: 34.3,
  sheaves: -1.9,
  stays,
  rope: { ...stay(head, 35.5, 32), from: 0.9, to: 0.9 },
  half: arm + 0.6,
  tall: 59,
  sill: 4.13,
  portal: { x: side + 0.65, low: 15.6 },
  boards: [
    [side + 0.68, 17.0, -10.2, 7.6, 1.2, 1],
    [-side - 0.68, 17.0, -10.6, 7.6, 1.2, -1],
  ],
  rooms: roomsOf,
  plates: [
    [0, 37.1, -30.4, 3.8, 1.9, 2],
    [side + 0.68, 17.0, -4.6, 1.9, 0.95, 1],
    [-side - 0.68, 17.0, -15.4, 1.9, 0.95, -1],
  ],
  tip: [33.4, reach + 0.1, 2.56, 1.28],
  lamps: {
    tower: [
      ...[-27, -9].flatMap((z) => [
        [arm, 31.75, z],
        [-arm, 31.75, z],
      ]),
      ...rooms.roomLamps(roomsOf({})),
    ],
    boom: [14, 30, 44].flatMap((z) => [
      [arm, 31.9, z],
      [-arm, 31.9, z],
    ]),
  },
};
