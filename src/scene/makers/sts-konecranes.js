import { stay } from "../../model/boom.js";
import { bake, beam, box, cylinder } from "../kit.js";
import { floor, handrail, iron, panel, pipe, prismX } from "./parts.js";
import * as reels from "./reels.js";
import * as sts from "./sts-parts.js";
import * as rooms from "./sts-rooms.js";

const { back, land, pale, reach, sea } = sts,
  side = 9.8, // X of the legs
  head = { y: 53.3, z: -3 },
  low = { y: 45.8, z: land + 0.3 }, // top of the mast over the legs of the land side
  level = 35.9; // floor of the rooms
// The machinery house, under the tie that goes back from the low top, and the electric room on the
// other side of the legs, for room()
const roomsOf = ({ second }) => [
  {
    ...{ x: 0, y: level, z: -21.5, w: 11.5, h: 4.2, d: 6.8, slope: 1.5 },
    ...{ c: second, roof: pale, trim: second, hatches: [-3.6, 3.6] },
    fit: [
      ["left", 2.1, "door"],
      ["left", -0.7, "gate"],
      ["right", 1.8, "louvre"],
      ["right", -0.4, "louvre"],
      ["right", -2.4, "door"],
      ["front", -3.8, "louvre"],
      ["front", 3.8, "louvre"],
      ["back", -4.6, "louvre"],
      ["back", 4.6, "louvre"],
    ],
  },
  {
    ...{ x: 3.4, y: level, z: -9.8, w: 4, h: 3.2, d: 6.5, slope: 0.4 },
    ...{ c: second, roof: pale, trim: second, fans: [[0.6, -1.6]] },
    fit: [
      ["right", 2.2, "ac"],
      ["right", 0.4, "ac"],
      ["right", -1.8, "cabinet"],
      ["front", 0, "window"],
      ["left", 1.6, "door"],
      ["left", -0.6, "window"],
      ["back", 0, "door"],
    ],
  },
];
// Its cable reel, over the beam of the portal, for reels.js
const reel = { x: -9.5, y: 20.0, z: sts.cableZ, R: 2.7, c: 0xaab4b8, side: -1, back: -1 };
// Quay crane as Konecranes makes them with a single box: one deep girder in the middle that the
// trolley wraps, two pyramids of tubes, the high one over the legs of the water side and the low one
// over those of the land side, one diagonal on each side, and rooms and wheels in its second colour.
function tower({ body, second }) {
  for (const d of [-1, 1]) {
    const x = d * side;
    for (const z of [sea, land]) {
      sts.bogies(d * 10.3, z, second);
      sts.leg(body, x, z, 1.2, { high: 36.6, low: 14.6, foot: 1.6, knot: 2.5, deep: 1.7 });
    }
    box(x, 15.9, (sea + land) / 2, 1.1, 2.5, 13.6, body);
    pipe(body, [x, 17.8, land + 1.3], [x, 35.4, sea - 0.7], 0.5);
    pipe(body, [x, 36.0, land + 0.5], [x, 36.0, sea - 0.5], 0.42);
    // The walkway stops before the reel.
    const end = d * reel.x > 0 ? reel.z - 2.2 : sea - 0.4;
    floor(x + d * 1.05, 17.2, (end + land + 0.2) / 2, 0.95, end - land - 0.2);
    handrail([
      [x + d * 1.5, 17.2, land + 0.6],
      [x + d * 1.5, 17.2, end - 0.1],
    ]);
    pipe(body, [d * 5.6, 37.0, sea], [d * 0.55, head.y + 0.2, head.z], 0.5);
    pipe(body, [d * 5.0, 37.0, land], [d * 0.5, low.y + 0.3, low.z], 0.42);
  }
  // From one top to the other, and from the low one to both ends of the girder
  pipe(body, [0, head.y, -3.4], [0, low.y, land + 0.7], 0.3);
  pipe(body, [0, low.y - 0.1, land - 0.3], [0, 34.4, back + 0.8], 0.3);
  pipe(body, [0, low.y - 0.3, land + 0.8], [0, 34.3, sea - 3], 0.28);
  sts.mastStairs([5.6, 37.2, sea], [0.85, head.y, head.z], 7);
  for (const z of [sea, land]) {
    box(0, 3.6, z, 25.0, 1.3, 1.5, body);
    box(0, 36.2, z, 20.9, 2.1, 1.6, body);
    box(0, 34.8, z, 2.6, 0.9, 1.9, body);
  }
  // The girder, its lower flange with the rails and a walkway on each side
  const long = 0.4 - back,
    mid = (0.4 + back) / 2;
  prismX(body, -0.87, 0.87, sts.toHinge(31.75, 34.4));
  box(0, 31.72, mid, 3.1, 0.14, long, body);
  for (const d of [-1, 1]) {
    box(d * 1.35, 31.86, mid, 0.12, 0.14, long, iron);
    sts.gangway(d * 1.42, 34.4, back, 0.4, d);
    for (let z = back + 1; z < 0; z += 2.5) box(d * 1.2, 34.2, z, 0.6, 0.28, 0.1, body);
    box(d * 1.22, 33.4, 0.95, 0.4, 1.4, 1.5, body);
  }
  sts.pin(0, 3.0, 1.1);
  sts.crown(head.y + 0.6, head.z, 3.6, body);
  box(0, low.y + 0.1, low.z, 1.5, 0.7, 1.0, body);
  floor(0, low.y + 0.5, low.z, 2.6, 2.4);
  const y = low.y + 0.5,
    [a, b] = [low.z - 1.2, low.z + 1.2];
  handrail([
    [-1.3, y, a],
    [1.3, y, a],
    [1.3, y, b],
    [-1.3, y, b],
    [-1.3, y, a],
  ]);
  // Rooms on posts over the girder, on both sides of the legs of the land side
  const [house, electric] = roomsOf({ second });
  rooms.deck([-6.8, 6.8, -26, -17.86], level, body);
  rooms.deck([0.45, 6.5, -14, -5.6], level, body);
  for (const o of [house, electric]) rooms.room(o);
  rooms.davit(house, -1, -0.7, 3.6, body);
  rooms.lifting(house, 2.2, [53.2, -3.9], 0.7);
  for (const z of [-12.6, -7]) box(2.6, 35.35, z, 6.6, 0.5, 0.4, body);
  for (const z of [land - 7.4, land - 2.2]) {
    box(0, 35.45, z, 12.4, 0.4, 0.35, body);
    for (const d of [-1, 1]) beam([d * 0.8, 34.2, z], [d * 2.4, 35.5, z], 0.28, body);
  }
  // End of the girder, with its cage and a service crane
  sts.balcony(31.4, back + 0.4, 6.4, 3.4, -1);
  box(0, 33.2, back - 0.3, 2.3, 1.8, 0.7, body);
  box(0.6, 35.8, back + 0.4, 0.26, 2.8, 0.26, second);
  beam([0.6, 37.1, back + 0.4], [-1.4, 37.3, back - 0.8], 0.24, second);
  sts.festoon(3.2, 34.3, back + 1.5, -2.8, 11);
  for (let z = back + 3; z < -3; z += 5.4) box(2.55, 34.32, z, 1.4, 0.1, 0.14, iron);
  reels.stand(reel, 17.15, body);
  reels.guide(reel, [3.5, sea - 0.7]);
  sts.stairTower(-side - 1.35, land + 0.3, 4.3, 34.4, 11);
  floor(-side / 2 - 1.6, 34.4, land + 2.0, side - 1.2, 1.0);
  sts.lift(side + 1.0, land - 0.4, 3.4, 35.8, 17.4);
  return bake();
}
// Its boom, down: the same box to the tip, with the walkways and a cage at the end
function boom({ body, second }) {
  const from = 1.8,
    long = reach - from,
    mid = (reach + from) / 2;
  prismX(body, -0.87, 0.87, [
    [from - 0.3, 31.8],
    [from - 0.3, 34.4],
    [reach, 34.4],
    [reach, 32.6],
    [reach - 4, 31.8],
  ]);
  box(0, 31.72, mid - 1, 3.1, 0.14, long - 2, body);
  for (const d of [-1, 1]) {
    box(d * 1.35, 31.86, mid - 1, 0.12, 0.14, long - 2, iron);
    sts.gangway(d * 1.42, 34.4, from, reach, d);
    for (let z = from + 1; z < reach; z += 2.5) box(d * 1.2, 34.2, z, 0.6, 0.28, 0.1, body);
    for (const { y, z } of stays) box(d * 0.4, (34.2 + y) / 2, z, 0.25, y - 33.8, 1.1, body);
  }
  sts.balcony(33.0, reach + 0.6, 5.2, 2.6, 1);
  box(0, 33.4, reach + 0.05, 2.2, 1.6, 0.1, body);
  box(1.6, 35.4, reach - 1.0, 0.3, 2.0, 0.3, second);
  beam([1.6, 36.3, reach - 1.0], [1.6, 36.7, reach + 1.2], 0.22, second);
  return bake();
}
// Its trolley, with y 0 at the rails: wider than the girder, hung from its lower flange, with the
// hoist on board and the cab on the side of the land
function trolley({ second }, manned = true) {
  for (const d of [-1, 1]) {
    for (const z of [-2.3, 2.3]) {
      box(d * 1.42, 0.3, z, 0.3, 0.5, 0.5, iron, null, cylinder).rotation.z = Math.PI / 2;
      box(d * 2.1, -0.35, z, 0.5, 1.6, 0.7, second);
      // Open frame that embraces the girder from both sides
      box(d * 2.5, 0.6, z, 0.3, 3.3, 0.36, second);
    }
    box(d * 2.1, -0.5, 0, 0.4, 0.5, 5.2, second);
    box(d * 4.1, -0.75, 0, 0.5, 0.45, 4.2, second);
    box(d * 3.1, -0.35, 0.2, 1.6, 0.7, 1.9, second);
    for (const e of [-0.4, 0.4]) sts.sheave(d * 1.3, -0.95, e);
    for (const y of [0.9, 2.05]) box(d * 2.5, y, 0, 0.26, 0.3, 4.6, second);
    beam([d * 2.5, 0.9, -2.2], [d * 2.5, 1.95, 2.2], 0.16, second);
  }
  for (const z of [-1.9, 1.9]) box(0, -0.8, z, 8.6, 0.55, 0.5, second);
  floor(0, -0.6, 0, 8.4, 3.6);
  handrail([
    [-4.4, -0.55, 2.2],
    [-2.8, -0.55, 2.2],
  ]);
  handrail([
    [2.8, -0.55, 2.2],
    [4.4, -0.55, 2.2],
  ]);
  if (manned) {
    box(0, -0.85, -3.7, 2.6, 0.3, 4.2, second);
    sts.cab(-1.0, -2.9, 2.4, 2.8, 2.7, second);
  } else {
    sts.eyes(3.4, -1.2);
    box(0, -0.85, -2.8, 2.2, 0.7, 1.0, panel);
  }
  return bake();
}
const stays = [18.9, 46].map((z, i) => ({
  ...stay(head, 35, z),
  from: 0,
  to: 0,
  wide: i ? 0.44 : 0.4,
}));

export const konecranesSts = {
  tower,
  reel,
  boom,
  trolley,
  rails: 31.93,
  sheaves: -0.95,
  stays,
  rope: { ...stay(head, 35.3, 34), from: 0.9, to: 0.5 },
  half: 2.6,
  tall: 58,
  sill: 4.25,
  portal: { x: side + 0.55, low: 14.65 },
  boards: [
    [side + 0.58, 16.0, -10.4, 7.4, 1.17, 1],
    [-side - 0.58, 16.0, -10.4, 7.4, 1.17, -1],
  ],
  rooms: roomsOf,
  plates: [
    [0, 37.4, -24.98, 3.8, 1.9, 2],
    [side + 0.58, 16.0, -4.9, 1.9, 0.95, 1],
    [-side - 0.58, 16.0, -4.9, 1.9, 0.95, -1],
  ],
  tip: [33.4, reach + 0.1, 2.0, 1.0],
  lamps: {
    tower: [
      ...[-28, -9].flatMap((z) => [
        [1.05, 31.55, z],
        [-1.05, 31.55, z],
      ]),
      ...rooms.roomLamps(roomsOf({})),
    ],
    boom: [12, 28, 42].flatMap((z) => [
      [1.05, 31.55, z],
      [-1.05, 31.55, z],
    ]),
  },
};
