import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  drum,
  floor,
  handrail,
  iron,
  panel,
  pipe,
  prismZ,
  rod,
  stairs,
  zinc,
} from "./parts.js";
import { eyes, railBogie } from "./rails.js";
import { fall, guide, stand } from "./reels.js";

const low = 16.1, // both girders, and the walkway beside them
  high = 17.95,
  top = 18.5, // of the portals at both ends
  leg = 4.3,
  side = leg + 0.65, // outer face of the legs
  walk = side + 0.5,
  ear = [1.8, 0.6]; // where the ropes take the spreader
// Its cable reel, halfway up the legs of the lane, for reels.js
const reel = { x: 0, y: 8.5, z: 7.4, R: 2.2, c: 0xe3e8e8, side: 1, back: -1 };
// Outline of a portal: two square legs and the beam over them, with its corners filled
const frame = [
  [-side, 2.4],
  [-side, top - 0.35],
  [-side + 0.35, top],
  [side - 0.35, top],
  [side, top - 0.35],
  [side, 2.4],
  [side - 1.3, 2.4],
  [side - 1.3, low - 1.7],
  [side - 2.9, low],
  [2.9 - side, low],
  [1.3 - side, low - 1.7],
  [1.3 - side, 2.4],
];
// Spiral stairs around a post at x, z, from y0 to y1, that end on the side of -X
function spiral(x, y0, y1, z, c) {
  const n = Math.round((y1 - y0) / 0.31),
    r = 0.92,
    // Point at step i, u from the post and h over the step
    at = (i, u, h) => {
      const a = Math.PI - ((n - i) * Math.PI) / 6.5;
      return [x + u * Math.cos(a), y0 + ((y1 - y0) * i) / n + h, z + u * Math.sin(a)];
    };
  pipe(c, [x, y0 - 0.2, z], [x, y1 + 1.1, z], 0.1);
  for (let i = 0; i <= n; i++) {
    const [u, y, v] = at(i, 0.5, 0);
    box(u, y, v, 0.86, 0.05, 0.36, c).rotation.y = -Math.atan2(v - z, u - x);
    if (i % 2) continue;
    rod(c, at(i, r, 0), at(i, r, 1), 0.045);
    if (i < n) for (const h of [0.52, 1]) rod(c, at(i, r, h), at(Math.min(n, i + 2), r, h), 0.05);
  }
}
// Automatic crane on rails as Künz makes them for terminals with their blocks end-on to the quay: a
// portal of square legs at each end, taller than the two girders that it holds, with the electric room
// between the feet, the cable reel over it, spiral stairs at the corner and tubes that brace it all.
// The first argument holds the Z of both rails, and `second` paints the bogies.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    out = -inward,
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const [z, o] of [
    [front, out],
    [back, inward],
  ]) {
    prismZ(body, z - 0.55, z + 0.55, frame);
    box(0, 2.32, z, 2 * leg + 2.7, 0.8, 0.94, body);
    for (const d of [-1, 1]) {
      railBogie(d * (leg + 0.5), z, second, d);
      // Flanges where the legs are bolted
      for (const y of [2.78, 9.6]) box(d * leg, y, z, 1.56, 0.12, 1.36, body);
    }
    // White band under the name
    box(0, 17.28, z + o * 0.57, 7.6, 1.6, 0.06, panel);
  }
  // Tubes: a K over the reel and another one, upside down, at the far side
  const [u, v] = [leg - 0.6, front - out * 0.05];
  pipe(body, [-u, 11.4, v], [u, 11.4, v], 0.2);
  pipe(body, [-u, 9.3, back], [u, 9.3, back], 0.2);
  for (const d of [-1, 1]) {
    pipe(body, [0, 11.5, v], [d * u, 14.6, v], 0.17);
    pipe(body, [0, 2.8, back], [d * u, 9.2, back], 0.17);
    pipe(body, [0, 9.4, back], [d * u, 14.4, back], 0.17);
  }
  for (const d of [-1, 1]) {
    const x = d * leg,
      w = b - a - 1,
      long = b - a + 1.9;
    // Girder with its flanges, its rail and the cable tray
    box(x, (low + high) / 2, mid, 0.8, high - low - 0.1, w, body);
    for (const y of [low + 0.05, high - 0.05]) box(x, y, mid, 1.06, 0.1, w, body);
    box(x, high + 0.07, mid, 0.1, 0.14, w - 0.2, iron);
    for (let z = a + 2.4; z < b - 1.5; z += 2.7)
      box(x + d * 0.44, 17, z, 0.1, high - low - 0.3, 0.12, body);
    box(x - d * 0.47, low + 0.5, mid, 0.14, 0.24, w - 0.6, black);
    // Walkway outside, past both portals
    floor(d * walk, high, mid, 0.94, long);
    const e = d * (walk + 0.44);
    handrail(
      [
        [d * (side + 0.08), high, a - 0.9],
        [e, high, a - 0.9],
        [e, high, b + 0.9],
        [d * (side + 0.08), high, b + 0.9],
      ],
      zinc,
      { every: 2 },
    );
    for (let z = a + 1.1; z < b - 0.4; z += 2.7)
      beam([d * (leg + 0.42), high - 1, z], [d * (walk + 0.36), high - 0.1, z], 0.1, body);
  }
  // Electric room: a white container with its ribs, its doors and its coolers on top
  box(0, 4.2, front, 6.9, 2.8, 2.36, panel);
  for (const e of [-1, 1]) {
    for (let x = -3.2; x < 3.3; x += 0.32)
      if (Math.abs(x - 2.1) > 0.75) box(x, 4.2, front + e * 1.19, 0.12, 2.5, 0.05, 0xc6ced0);
    box(2.1, 4.02, front + e * 1.2, 1.1, 2.2, 0.06, 0x9fabb0);
    box(2.1, 5.36, front + e * 1.2, 1.1, 0.2, 0.05, second);
  }
  for (const x of [-2.5, 2.5]) {
    box(x, 6.06, front, 1.3, 0.72, 1.3, panel);
    box(x, 6.45, front, 0.95, 0.08, 0.95, iron, null, cylinder);
  }
  floor(0, 5.74, front, 7.2, 2.5);
  // Reel over the room, with its motors and what guides the cable at the foot
  stand(reel, 5.74, body);
  guide(reel, [2.4, front + out * 0.45]);
  fall(reel, 1);
  // Stairs up to the walkway, held by the leg
  const x = -walk - 1.42,
    z = front + out * 0.35;
  stairs([x - 2.2, 0.3, front + out * 1.4], [x - 0.5, 2.3, front + out * 1.4], 0.7);
  floor(x, 2.3, front + out * 0.85, 1.9, 2);
  spiral(x, 2.4, high, z, zinc);
  floor(x + 0.86, high, z, 0.9, 1.3);
  for (const y of [2.1, 7.2, 12.3, 17.2]) {
    beam([-side + 0.1, y, front], [x, y, z], 0.16, body);
    beam([-side + 0.1, y - 1, front], [x + 0.5, y - 0.08, z], 0.1, body);
  }
  // Mast with the antennas and the wind gauge, and a box of lights at the corner of the lane
  pipe(zinc, [leg, top, back], [leg, top + 2.6, back], 0.05);
  for (const y of [1.3, 2.3]) box(leg, top + y, back, 0.7, 0.06, 0.06, zinc);
  box(leg, top + 2.65, back, 0.34, 0.12, 0.34, second, null, cylinder);
  box(leg, top + 0.3, front, 0.3, 0.6, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: a frame on both girders with the two
// drums and their motors in sight, a white room for the electronics and a railing around it all.
function trolley({ body, second }) {
  const rail = high - 15.6 + 0.14,
    deck = rail + 0.86;
  for (const d of [-1, 1]) {
    box(d * leg, rail + 0.52, 0, 0.5, 0.5, 5.4, body);
    for (const z of [-2.2, 2.2]) {
      box(d * leg, rail + 0.28, z, 0.24, 0.56, 0.56, iron, null, cylinder).rotation.z = Math.PI / 2;
      box(d * leg, rail + 0.36, z, 0.62, 0.3, 0.9, second);
    }
    for (const z of [-2.74, 2.74])
      box(d * leg, rail + 0.5, z, 0.26, 0.16, 0.26, black, null, cylinder).rotation.x = Math.PI / 2;
    // Sheaves of the ropes, that go down inside the girders
    for (const e of [-1.3, 1.3]) {
      box(d * 2.6, deck - 0.42, e, 0.9, 0.18, 0.9, iron, null, cylinder).rotation.x = Math.PI / 2;
      box(d * 2.6, deck - 0.3, e, 0.3, 0.5, 0.42, body);
    }
    eyes(d * 3.2, rail - 0.1, 2.3);
    eyes(d * 3.2, rail - 0.1, -2.3);
  }
  for (const z of [-2.45, -0.75, 0.75, 2.45])
    box(0, rail + 0.5, z, 2 * leg - 0.5, 0.42, 0.34, body);
  floor(0, deck, 0, 2 * leg + 0.5, 5.5);
  const [u, v] = [leg + 0.2, 2.7];
  handrail(
    [
      [-u, deck, -v],
      [u, deck, -v],
      [u, deck, v],
      [-u, deck, v],
      [-u, deck, -v],
    ],
    zinc,
    { every: 2.2 },
  );
  for (const z of [0.5, 1.85]) {
    drum(-1.1, deck + 0.62, z, 0.44, 3.2, false, body);
    box(0.95, deck + 0.62, z, 0.75, 0.8, 0.7, iron);
    box(1.95, deck + 0.62, z, 0.62, 1.2, 0.62, second, null, cylinder).rotation.z = Math.PI / 2;
    for (const x of [-2.6, 0.4]) box(x, deck + 0.2, z, 0.2, 0.44, 0.6, body);
  }
  // Room with a sloping roof and its cooler
  box(-0.5, deck + 1.1, -1.55, 5.6, 2.1, 1.7, panel);
  for (let x = -3; x < 2.2; x += 0.5) box(x, deck + 1.1, -2.42, 0.08, 1.8, 0.04, 0xc6ced0);
  box(-0.5, deck + 2.22, -1.55, 5.9, 0.12, 2, body).rotation.x = 0.07;
  box(3.2, deck + 0.75, -1.55, 1.2, 1.4, 1.2, 0xc6ced0);
  return bake();
}
// Its eight ropes, 1 m tall under the origin: a V from each ear of the spreader to the trolley, that
// keeps the load from swinging. hoist() stretches them.
function ropes() {
  for (const a of [-1, 1])
    for (const b of [-1, 1])
      for (const e of [-0.5, 0.5])
        beam([a * 2.6 + e, 0, b * 1.3], [a * ear[0], -1, b * ear[1]], 0.05, iron);
  return bake();
}
export const kunzAsc = {
  leg,
  tower,
  reel,
  trolley,
  spreader: { ears: ear, boxes: true },
  ropes: { top: 2.9, build: ropes },
  lamps: [walk, high - 0.17],
  dome: [5.3, 2.74],
  sign: [17.28, 0.64],
};
