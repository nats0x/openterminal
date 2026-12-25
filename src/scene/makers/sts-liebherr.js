import { stay } from "../../model/boom.js";
import { bake, beam, box, cylinder } from "../kit.js";
import { floor, handrail, iron, panel, pipe } from "./parts.js";
import * as reels from "./reels.js";
import * as sts from "./sts-parts.js";
import * as rooms from "./sts-rooms.js";

const { back, land, reach, sea } = sts,
  side = 9.6, // X of the legs
  low = 31.9, // height of the lower chords
  high = 34.9,
  wide = 1.95, // half the distance between the lower chords and between the upper ones
  slim = 1.35,
  head = { y: 53.4, z: -3 },
  level = 35.55; // floor of the rooms
// The hoist rides on the trolley, so there is only an electric room, as large as a container and set
// across the girder, and a small one for the winch of the boom, for room()
const roomsOf = ({ body }) => [
  {
    ...{ x: 0, y: level, z: -21.6, w: 12.2, h: 3.3, d: 3.6, slope: 0.45 },
    ...{ c: panel, roof: 0x8f9a9e, trim: body, fans: [[-4, 0]] },
    fit: [
      ["front", -4.6, "ac"],
      ["front", -3.1, "ac"],
      ["front", -1.2, "window"],
      ["front", 0.8, "door"],
      ["front", 2.7, "cabinet"],
      ["front", 4.7, "ac"],
      ["left", 0, "door"],
      ["right", 0, "gate"],
      ["back", -4.4, "louvre"],
      ["back", 4.4, "louvre"],
    ],
  },
  {
    ...{ x: 0, y: level, z: -9.8, w: 3.6, h: 2.6, d: 3.2, slope: 0.3 },
    ...{ c: panel, roof: 0x8f9a9e, trim: body, hatches: [0] },
    fit: [
      ["left", 0, "door"],
      ["right", 0, "louvre"],
      ["back", 0, "louvre"],
    ],
  },
];
// Its cable reel, over the beam of the portal, for reels.js
const reel = { x: 9.6, y: 16.3, z: sts.cableZ, R: 3.1, c: 0xaab4b8, hub: iron, side: 1, back: -1 };
// Lattice from z0 to z1: four chords, posts and a zigzag on every face but the lower one, where the
// trolley runs, and the walkway inside. The upper chords go down to the hinge and, on the boom, also
// over the last seven metres of the tip.
function lattice(z0, z1, c) {
  const n = Math.round((z1 - z0) / 3.05),
    step = (z1 - z0) / n,
    // Height of the upper chord at z, which comes down at both ends
    y = (z) =>
      Math.min(
        high,
        33.2 + 0.7 * (z < 1 ? 0.6 - z : z - 1.4),
        z < 1 ? high : high - ((z - z1 + 7) / 7) * 1.6,
      );
  // Where the upper chords bend
  const bends = z1 < 1 ? [z0, -1.83, z1] : [z0, 3.83, z1 - 7, z1];
  for (const d of [-1, 1]) {
    beam([d * wide, low, z0], [d * wide, low, z1], 0.36, c);
    for (const [i, z] of bends.entries())
      if (i) beam([d * slim, y(bends[i - 1]), bends[i - 1]], [d * slim, y(z), z], 0.3, c);
    box(d * (wide + 0.24), low + 0.14, (z0 + z1) / 2, 0.12, 0.16, z1 - z0, iron);
    for (let i = 0; i < n; i++) {
      const a = z0 + i * step,
        b = a + step,
        up = i % 2;
      beam(
        [d * (up ? slim : wide), up ? y(a) : low, a],
        [d * (up ? wide : slim), up ? low : y(b), b],
        0.15,
        c,
      );
      if (i) beam([d * wide, low, a], [d * slim, y(a), a], 0.11, c);
    }
  }
  for (let i = 0; i <= n; i++) {
    const z = z0 + i * step,
      d = i % 2 ? 1 : -1;
    beam([-slim, y(z), z], [slim, y(z), z], 0.12, c);
    box(0, low, z, 2 * wide, 0.12, 0.12, c);
    if (i < n) beam([d * slim, y(z), z], [-d * slim, y(z + step), z + step], 0.1, c);
  }
  floor(0, low + 0.14, (z0 + z1) / 2, 1.0, z1 - z0);
  handrail(
    [
      [0.5, low + 0.12, z0 + 0.1],
      [0.5, low + 0.12, z1 - 0.1],
    ],
    undefined,
    { every: step, toe: false },
  );
}
// Quay crane as Liebherr makes them: a single lattice for the girder and the boom, slender legs, a
// mast that closes in a point with two tubes that go back almost side by side to the girder, a long
// tube across each side and no more house than an electric room.
function tower({ body, second, boom: chord = body }) {
  for (const z of [sea, land]) {
    for (const d of [-1, 1]) {
      sts.bogies(d * 10.2, z, second);
      sts.leg(body, d * side, z, 1.15, { high: 37, low: 11.7, foot: 1.0, knot: 1.9, deep: 1.3 });
      for (const e of [-1, 1])
        beam([d * slim, high, z + e * 0.4], [d * 2.2, 35.8, z + e * 0.4], 0.2, body);
    }
    box(0, 3.45, z, 24.6, 1.1, 1.2, body);
    box(0, 36.3, z, 20.4, 1.4, 1.3, body);
  }
  for (const d of [-1, 1]) {
    const x = d * side;
    box(x, 12.4, (sea + land) / 2, 1.0, 1.3, 14.2, body);
    pipe(body, [x, 36.6, land], [x, 36.6, sea], 0.25);
    pipe(body, [x, 12.8, land + 0.6], [x, 35.6, sea - 0.7], 0.42);
    pipe(body, [d * (side - 0.3), 37.0, sea], [d * 0.6, 53.3, -3], 0.4);
    pipe(body, [d * 0.6, 53.0, -3.4], [d * 1.6, 35.0, -16.2], 0.4);
    // The walkway stops before the reel.
    const end = d * reel.x > 0 ? reel.z - 2.2 : sea - 0.4;
    floor(x + d * 0.95, 13.05, (end + land + 0.3) / 2, 0.85, end - land - 0.3);
    handrail([
      [x + d * 1.35, 13.05, land + 0.6],
      [x + d * 1.35, 13.05, end - 0.1],
    ]);
    box(d * wide, 32.5, 0.7, 0.34, 1.5, 1.2, chord);
  }
  lattice(back, 0.6, chord);
  sts.pin(0, 4.3, 0.9);
  sts.crown(53.8, -3, 3.2, body);
  const [electric, winch] = roomsOf({ body });
  rooms.deck([-7.05, 7.05, -24.4, -18.7], level, body);
  rooms.deck([-2.7, 2.7, -12.3, -7.3], level, body);
  for (const o of [electric, winch]) rooms.room(o);
  rooms.lifting(winch, 0.7, [53.0, -3.9], 0.9);
  for (const z of [-22.9, -20.1, -11.4, -8.2])
    box(0, 35.17, z, z < -15 ? 12.6 : 4.6, 0.4, 0.35, body);
  // Cage at the back of the girder
  const cage = low - 1.6;
  sts.balcony(cage, back + 1.0, 6.2, 3.6, -1);
  for (const d of [-1, 1])
    for (const z of [-0.7, 0.8])
      beam([d * 3.0, cage, back + z], [d * wide, low, back + Math.max(0, z)], 0.12, chord);
  sts.festoon(-3.3, low + 0.6, back + 1, -3, 12);
  reels.stand(reel, 13.05, body);
  reels.guide(reel, [3.4, sea - 0.55]);
  sts.mastStairs([-(side - 0.3), 37.1, sea], [-0.9, 53.3, -3], 7);
  sts.stairTower(-side - 1.2, land + 0.4, 4.1, 36.4, 12);
  sts.lift(side + 0.9, land - 0.4, 3.0, 36.2, 14);
  return bake();
}
// Its boom, down, with a lower tip, a cage at the end and the yoke that takes the stays
function boom({ body, boom: chord = body }) {
  lattice(1.4, reach, chord);
  for (const d of [-1, 1]) {
    box(d * wide, 32.4, 1.6, 0.34, 1.3, 0.8, chord);
    for (const e of [-3.2, 3.2])
      beam([d * slim, high, hold + e], [d * 0.2, high + 1.7, hold], 0.24, chord);
    beam([d * 2.6, low - 0.5, reach + 1.8], [d * slim, high - 1.6, reach], 0.12, chord);
  }
  box(0, high + 1.7, hold, 0.9, 0.6, 0.9, chord);
  sts.balcony(low - 0.5, reach + 0.5, 5.4, 2.8, 1);
  box(0, low + 0.5, reach + 0.2, 4.2, 0.9, 0.7, chord);
  return bake();
}
// Its trolley, with y 0 at the rails: a light frame hung outside the lattice, with the machinery on
// board, and the cab apart
function trolley({ body, second, boom: chord = second }, manned = true) {
  const x = wide + 0.24;
  for (const d of [-1, 1]) {
    for (const z of [-2.0, 2.0]) {
      box(d * (x + 0.05), 0.28, z, 0.36, 0.22, 0.36, iron, null, cylinder).rotation.z = Math.PI / 2;
      box(d * (x + 0.42), -0.3, z, 0.22, 1.4, 0.45, chord);
    }
    box(d * (x + 0.42), -0.55, 0, 0.3, 0.35, 4.6, chord);
    for (const e of [-0.4, 0.4]) sts.sheave(d * 1.3, -1.15, e);
    box(d * 2.55, -0.55, -0.9, 0.58, 0.5, 1.1, iron);
  }
  for (const z of [-1.8, 0, 1.8]) box(0, -0.9, z, 2 * x + 1.0, 0.36, 0.35, chord);
  floor(0, -0.68, 0, 4.8, 3.8);
  if (manned) {
    box(0, -0.9, -3.9, 0.9, 0.3, 4.2, body);
    sts.cab(-1.05, -3.0, 2.1, 2.9, 2.5);
  } else sts.eyes(2.5, -1.4);
  return bake();
}
const hold = 32, // Z of the yoke
  stays = [{ ...stay(head, high + 1.9, hold), from: 0, to: 0, wide: 0.4 }];

export const liebherrSts = {
  tower,
  reel,
  boom,
  trolley,
  rails: 32.12,
  sheaves: -1.15,
  stays,
  rope: { ...stay(head, high + 0.2, 41), from: 0.9, to: 0.9 },
  half: 2.6,
  tall: 58,
  sill: 4.0,
  portal: { x: side + 0.5, low: 11.75 },
  boards: [
    [side + 0.53, 12.4, -13, 5.2, 0.82, 1],
    [-side - 0.53, 12.4, -6.5, 5.2, 0.82, -1],
  ],
  rooms: roomsOf,
  plates: [
    [0, 37.2, -23.48, 3.4, 1.7, 2],
    [side + 0.6, 14.2, -12.6, 1.8, 0.9, 1],
    [-side - 0.53, 12.4, -12.2, 1.8, 0.9, -1],
  ],
  tip: [low + 0.5, reach + 0.6, 1.8, 0.9],
  lamps: {
    tower: [
      ...[-26, -9].flatMap((z) => [
        [1.0, low - 0.1, z],
        [-1.0, low - 0.1, z],
      ]),
      ...rooms.roomLamps(roomsOf({})),
    ],
    boom: [14, 28, 42].flatMap((z) => [
      [1.0, low - 0.1, z],
      [-1.0, low - 0.1, z],
    ]),
  },
};
