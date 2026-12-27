// The rooms over the girders of the quay crane of OpenTerminal and what holds its cable reel. The rest
// is drawn by src/scene/sts.js.
import { bake, box } from "../kit.js";
import { iron, panel } from "./parts.js";
import * as reels from "./reels.js";
import { cableZ, land, sea } from "./sts-parts.js";
import * as rooms from "./sts-rooms.js";

const level = 35.7; // floor of the rooms
// The machinery house and the electric room behind it, between both stays, for room()
export const plainRooms = ({ body }) => [
  {
    ...{ x: 0, y: level, z: -22, w: 12.2, h: 4.3, d: 6.2, slope: 0.5 },
    ...{ c: 0xe7eeed, roof: 0xb4c0c4, trim: body, hatches: [-3.8, 0, 3.8] },
    fit: [
      ["left", 1.8, "door"],
      ["left", -0.8, "gate"],
      ["right", 1.8, "louvre"],
      ["right", -0.2, "louvre"],
      ["right", -2.1, "door"],
      ["front", -4.4, "louvre"],
      ["front", 4.4, "louvre"],
    ],
  },
  {
    ...{ x: 0, y: level, z: -27.6, w: 10.2, h: 3.1, d: 2.8, slope: 0.25 },
    ...{ c: panel, roof: 0xb4c0c4, trim: body, fans: [[4.2, 0]] },
    fit: [
      ["left", 0, "door"],
      ["right", 0, "ac"],
      ["back", -4, "ac"],
      ["back", 4, "ac"],
      ["front", -3.4, "cabinet"],
      ["front", -1.2, "door"],
      ["front", 1.2, "window"],
      ["front", 3.4, "cabinet"],
    ],
  },
];
// Its cable reel, outside the legs, for reels.js
export const plainReel = {
  ...{ x: -11.2, y: 18.75, z: cableZ, R: 2.5, c: 0xd3dadb, hub: iron, side: -1, back: -1 },
};
// Number at the back of the electric room, as [x, y, z, wide, high]
export const plainPlate = [0, 37.4, -29.08, 4.4, 2.2];
// All of it as one geometry, with the deck and what goes from the rooms to the crane
export function plainHouse(paint) {
  const { body } = paint,
    [house, electric] = plainRooms(paint);
  rooms.deck([-7.1, 7.1, -30, -17.9], level, body);
  for (const z of [-19, -24.6, -29.2]) {
    box(0, 35.2, z, 15.6, 0.5, 0.4, body);
    for (const d of [-1, 1]) box(d * 7.9, 34.9, z, 0.6, 0.7, 0.6, body);
  }
  for (const o of [house, electric]) rooms.room(o);
  rooms.serviceCrane(house, -1.4, body);
  rooms.haul(house, [-1.9, -1.4, 1.4, 1.9], 1.4, [land, sea - 0.6], 34.9);
  rooms.lifting(house, 0.6, [50.8, -3.9], 0.9);
  // The reel stands on two arms that come out of the beam of the portal.
  for (const z of [-5.4, -7.3]) box(-10.35, 15.88, z, 3.3, 0.5, 0.4, body);
  box(-11.2, 16.1, -6.4, 1.64, 0.1, 3.0, 0x8f9a9e);
  reels.stand(plainReel, 16.15, body);
  reels.guide(plainReel, [2.3, sea - 0.6]);
  return bake();
}
