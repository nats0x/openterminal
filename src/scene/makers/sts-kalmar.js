import { stay } from "../../model/boom.js";
import { bake, beam, box, cylinder } from "../kit.js";
import { floor, handrail, iron, pipe, prismZ } from "./parts.js";
import * as reels from "./reels.js";
import * as sts from "./sts-parts.js";
import * as rooms from "./sts-rooms.js";

const { back, land, pale, reach, sea } = sts,
  side = 9.8, // X of the legs
  arm = 3.2, // X of the middle of both girders
  saddle = 27, // where the trestle stands on the boom
  apex = 39.4,
  red = 0xc4262b,
  head = { y: 50.6, z: -3 },
  level = 35.6, // floor of the house
  knee = 43.1, // top of the low trestle
  // Section of the girder on side d, wider above than below, as [x, y]
  section = (d) => [
    [d * arm - 0.42, 31.9],
    [d * arm + 0.42, 31.9],
    [d * arm + 0.6, 34.3],
    [d * arm - 0.6, 34.3],
  ];
// Its cable reel, over the beam of the portal, for reels.js
const reel = { x: 9.5, y: 19.75, z: sts.cableZ, R: 2.7, c: 0xe3e8e8, hub: red, side: 1, back: -1 };
// One wide house in front of the legs of the land side, under the front tubes of the trestle, and the
// electric room on the leg with the lift, for room()
const roomsOf = ({ body }) => [
  {
    ...{ x: 0, y: level, z: -12.75, w: 11.6, h: 3.1, d: 6.1, ridge: 0.5 },
    ...{ c: body, roof: 0xc3cbcc, trim: body, hatches: [-4, 0, 4] },
    fit: [
      ["left", 1.9, "door"],
      ["left", -0.7, "gate"],
      ["right", 1.7, "louvre"],
      ["right", -0.4, "louvre"],
      ["right", -2.2, "door"],
      ["front", -4.3, "louvre"],
      ["front", 4.3, "louvre"],
      ["front", 0, "window"],
      ["back", -4.3, "louvre"],
      ["back", 4.3, "louvre"],
    ],
  },
  {
    ...{ x: side, y: 37.2, z: land, w: 3.2, h: 2.7, d: 3.2, slope: 0.2 },
    ...{ c: 0xd3dadb, roof: 0xc3cbcc, trim: body, fans: [[0.6, 0.5]] },
    fit: [
      ["left", 0, "door"],
      ["right", 0, "window"],
      ["front", 0, "cabinet"],
      ["back", 0, "ac"],
    ],
  },
];
// Rails on the inner side of both girders, for the trolley between them, and the walkways outside, from
// z0 to z1
function along(z0, z1, c) {
  const mid = (z0 + z1) / 2;
  for (const d of [-1, 1]) {
    box(d * (arm - 0.68), 32.05, mid, 0.55, 0.12, z1 - z0, c);
    box(d * (arm - 0.8), 32.18, mid, 0.12, 0.14, z1 - z0, iron);
    sts.gangway(d * (arm + 1.1), 33.9, z0, z1, d);
  }
}
// Bar between both girders, over the trolley
const tie = (z, c) => box(0, 33.95, z, 2 * arm - 0.9, 0.5, 0.5, c);
// Quay crane as Kalmar makes them: two narrow girders with the trolley between them, legs joined by round tubes, a
// deep portal beam with a board and the reel on it, a low trestle over the legs of the land side and
// another on the boom, which spread the pull of the stays.
function tower({ body, second, boom: beamed = body }) {
  for (const z of [sea, land]) {
    for (const d of [-1, 1]) {
      sts.bogies(d * 10.3, z, second);
      sts.leg(body, d * side, z, 1.2, {
        high: 36.4,
        low: 14.5,
        foot: z === sea ? 1.1 : 1.3,
        knot: z === sea ? 2.5 : 1.3,
        deep: 1.3,
      });
      pipe(body, [d * (arm + 0.5), 35.0, z], [d * 6.6, 35.6, z], 0.16);
      box(d * arm, 34.85, z, 1.3, 1.1, 1.5, body);
    }
    box(0, 3.55, z, 25.0, 1.15, 1.4, body);
    box(0, 36.2, z, 20.6, 1.7, 1.3, body);
  }
  for (const d of [-1, 1]) {
    const x = d * side;
    box(x, 15.7, (sea + land) / 2, 1.15, 2.3, 15.6, body);
    // The walkway stops before the reel.
    const end = d * reel.x > 0 ? reel.z - 2.2 : sea - 0.4;
    floor(x + d * 1.0, 16.9, (end + land) / 2, 0.9, end - land);
    handrail([
      [x + d * 1.42, 16.9, land + 0.4],
      [x + d * 1.42, 16.9, end - 0.1],
    ]);
    // Tubes: one long across, and the tie at the top
    pipe(body, [x, 16.8, land + 1.2], [x, 35.7, sea - 0.4], 0.4);
    pipe(body, [x, 36.2, land], [x, 36.2, sea], 0.38);
    pipe(body, [d * (side - 0.4), 36.9, sea], [d * 1.3, 50.4, -3], 0.44);
    // The low trestle, with a tube to the mast, one to the end of the girder and one that goes over
    // the roof of the house to the beam of the water side
    box(d * arm, (37 + knee) / 2, land, 0.5, knee - 37, 0.5, body);
    pipe(body, [d * arm, knee, land], [d * 1.3, 50.2, -3.4], 0.3);
    pipe(body, [d * arm, knee, land], [d * arm, 34.4, -28], 0.3);
    pipe(body, [d * arm, knee, land], [d * arm, 37.0, sea - 0.5], 0.28);
    // The girder of this side, up to its hinge
    prismZ(beamed, back, -0.5, section(d));
    box(d * arm, 32.4, 0, 0.84, 1, 1, beamed);
    box(d * (arm + 0.78), 33.4, 1.0, 0.3, 1.4, 1.7, beamed);
    sts.pin(d * (arm + 0.25), 1.7, 1.1);
  }
  box(0, knee, land, 2 * arm + 0.6, 0.5, 0.6, body);
  for (const z of [back + 0.3, -24.5, -9.5]) tie(z, beamed);
  along(back, 0.4, beamed);
  sts.crown(50.8, -3.5, 4.2, body);
  const [house, electric] = roomsOf({ body });
  rooms.deck([-6.75, 6.75, -16.2, -8.8], level, body);
  for (const z of [-15, -10.4]) box(0, 35.0, z, 11.5, 0.7, 0.45, body);
  rooms.deck([side - 2.5, side + 2.5, land - 2.4, land + 2.4], 37.2, body);
  for (const o of [house, electric]) rooms.room(o);
  rooms.davit(house, -1, -0.7, 2.75, body);
  rooms.haul(house, [-1.5, -1.0, 1.0, 1.5], 1.85, [sea - 0.4], 37.05);
  rooms.lifting(house, 0.5, [50.4, -3.8], 0.8);
  sts.festoon(-(arm + 2.1), 33.7, back + 1, -3, 12);
  sts.balcony(31.0, back + 0.3, 2 * arm + 1.6, 3.2, -1);
  // Reel on the portal beam, stairs and lift at the land side
  reels.stand(reel, 16.85, body);
  reels.guide(reel, [3.5, sea - 0.65]);
  sts.mastStairs([-(side - 0.4), 37.0, sea], [-1.5, 50.4, -3], 6);
  sts.stairTower(-side - 1.4, land + 0.4, 4.2, 33.9, 11);
  floor(-(side + arm + 2.2) / 2, 33.9, land + 2.6, side - arm - 1.0, 1.0);
  sts.lift(side + 1.1, land - 0.4, 3.2, 36.0, 21);
  return bake();
}
// Its boom, down, with the trestle where the stays pull and the red bands of the tip
function boom({ body, boom: c = body }) {
  along(2, reach, c);
  for (const d of [-1, 1]) {
    prismZ(c, 1.7, reach - 5.4, section(d));
    for (const e of [-4.6, 4.6])
      beam([d * arm, 34.3, saddle + e], [d * 0.45, apex, saddle], 0.3, c);
    beam([d * arm, 34.4, saddle - 13], [d * 0.45, apex, saddle], 0.19, c);
    beam([d * arm, 34.4, saddle + 15], [d * 0.45, apex, saddle], 0.19, c);
    for (let k = 0; k < 3; k++)
      prismZ(
        k % 2 ? pale : red,
        reach - 1.9 - k * 1.8,
        reach - 0.1 - k * 1.8,
        section(d).map(([x, y]) => [d * arm + (x - d * arm) * 1.03, 33.1 + (y - 33.1) * 1.015]),
      );
  }
  for (const z of [4, saddle - 4.6, saddle + 4.6]) tie(z, c);
  box(0, apex, saddle, 1.5, 0.7, 0.9, c);
  // The beam that closes the tip, with the number of the crane
  box(0, 33.5, reach - 0.35, 2 * arm - 0.9, 1.5, 0.5, red);
  sts.balcony(33.2, reach + 0.6, 2 * arm + 1.6, 2.2, 1);
  return bake();
}
// Its trolley, with y 0 at the rails: it hangs from the wheels between both girders, small and open, with
// the ropes, and the cab behind the load
function trolley({ body, second }, manned = true) {
  for (const d of [-1, 1]) {
    for (const z of [-1.8, 1.8]) {
      box(d * (arm - 0.8), 0.26, z, 0.36, 0.2, 0.36, iron, null, cylinder).rotation.z = Math.PI / 2;
      box(d * (arm - 1.2), -0.12, z, 0.34, 1.3, 0.5, second);
    }
    box(d * (arm - 1.2), 0.36, 0, 0.34, 0.34, 4.4, second);
    box(d * 3.4, -0.85, 0, 0.36, 0.4, 3.4, second);
    for (const e of [-0.4, 0.4]) sts.sheave(d * 1.3, -1.2, e);
  }
  for (const z of [-1.55, 1.55]) box(0, -0.95, z, 7.1, 0.45, 0.4, second);
  floor(0, -0.68, 0, 7.0, 3.0);
  if (manned) {
    box(0, -0.85, -3.4, 0.8, 0.26, 3.4, body);
    sts.cab(-0.98, -2.6, 2.1, 2.7, 2.4);
  } else sts.eyes(2.7, -1.5);
  return bake();
}
const stays = [{ ...stay(head, apex, saddle, -3.4), from: 1.1, to: 0.5, wide: 0.4 }];

export const kalmarSts = {
  tower,
  reel,
  boom,
  trolley,
  rails: 32.23,
  sheaves: -1.2,
  stays,
  rope: { ...stay(head, apex, saddle), from: 0.45, to: 0.15 },
  half: arm + 1.6,
  tall: 55,
  sill: 4.13,
  portal: { x: side + 0.58, low: 14.55 },
  boards: [
    [side + 0.6, 15.8, -10.8, 7.8, 1.23, 1],
    [-side - 0.6, 15.8, -10.8, 7.8, 1.23, -1],
  ],
  rooms: roomsOf,
  plates: [
    [0, 37.4, -15.9, 3.0, 1.5, 2],
    [side + 0.6, 15.8, -4.9, 1.9, 0.95, 1],
    [-side - 0.6, 15.8, -4.9, 1.9, 0.95, -1],
  ],
  tip: [33.78, reach - 0.1, 1.7, 0.85],
  lamps: {
    tower: [
      ...[-28, -9].flatMap((z) => [
        [arm, 31.8, z],
        [-arm, 31.8, z],
      ]),
      ...rooms.roomLamps(roomsOf({})),
    ],
    boom: [14, 28, 42].flatMap((z) => [
      [arm, 31.8, z],
      [-arm, 31.8, z],
    ]),
  },
};
