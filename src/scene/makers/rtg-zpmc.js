import { bake, beam, box, cylinder } from "../kit.js";
import {
  black,
  board,
  drum,
  floor,
  glass,
  handrail,
  iron,
  ladder,
  pale,
  panel,
  pipe,
  plumb,
  prismX,
  prismY,
  stairs,
  wheel,
} from "./parts.js";

const low = 16.0,
  high = 17.8,
  leg = 3.6, // from the middle to each leg, along the travel
  fork = 0.85; // from the middle of a corner to each of its wheels
// Quarter of a circle between a leg and its girder, as [z, y] corners from the leg to the girder
const curve = (z, y, r, side) =>
  [0, 1, 2, 3].map((k) => {
    const a = (k / 3) * (Math.PI / 2);
    return [z + side * r * (1 - Math.cos(a)), y - r + r * Math.sin(a)];
  });
// Plate of w by d metres with round ends, seen from above, as [x, z] corners around x, z
const oval = (x, z, w, d) =>
  [-90, -45, 0, 45, 90, 90, 135, 180, 225, 270].map((a, k) => {
    const turn = (a * Math.PI) / 180;
    return [
      x + (k < 5 ? 1 : -1) * (w / 2 - d / 2) + (d / 2) * Math.cos(turn),
      z + (d / 2) * Math.sin(turn),
    ];
  });
// Rubber tyred crane as ZPMC makes them: two closed portals of heavy box sections, one slim tube
// between the legs of each side, the wheels two by two under a round head, a white electric room
// between the legs and the handrails of the same colour as the crane. The first argument holds the Z
// of both rows of legs.
function tower([front, back], { body, second }) {
  const inward = Math.sign(back - front),
    a = Math.min(front, back),
    b = Math.max(front, back),
    mid = (a + b) / 2;
  for (const d of [-1, 1]) {
    const x0 = d * leg - 0.5,
      x1 = d * leg + 0.5,
      wide = 1.5, // of the leg at the girder
      thin = 1.2; // and at the sill
    // Portal in one piece: legs, girder and the round corners inside
    prismX(body, x0, x1, [
      [a - 0.6, 3.9],
      [a - 0.6, high],
      [b + 0.6, high],
      [b + 0.6, 3.9],
      [b + 0.6 - thin, 3.9],
      ...curve(b + 0.6 - wide, low, 0.5, -1),
      ...curve(a - 0.6 + wide, low, 0.5, 1).reverse(),
      [a - 0.6 + thin, 3.9],
    ]);
    // White boards along the girder
    for (const [k, w] of [
      [0.2, 1.5],
      [0.38, 2],
      [0.72, 2.6],
    ])
      box(d * (leg + 0.51), (low + high) / 2, front + (back - front) * k, 0.03, 0.75, w, pale);
    // Flange of the girder and its rail
    box(d * leg, high + 0.03, mid, 1.2, 0.08, b - a + 1.2, body);
    box(d * (leg - 0.25), high + 0.13, mid, 0.1, 0.14, b - a - 0.4, iron);
    // Walkway outside, with the handrail of the crane's own colour
    const e = d * (leg + 1.45);
    floor(d * (leg + 1.0), high + 0.02, mid, 0.9, b - a + 1.2, body);
    handrail(
      [
        [d * (leg + 0.6), high, a - 0.55],
        [e, high, a - 0.55],
        [e, high, b + 0.55],
        [d * (leg + 0.6), high, b + 0.55],
      ],
      body,
      { every: 2 },
    );
    for (let z = a + 1.5; z < b; z += 4.6)
      box(d * (leg + 0.72), low + 0.5, z, 0.36, 0.3, 0.4, black);
  }
  for (const z of [front, back]) {
    // Sill, as wide as the legs, and the tube between them
    box(0, 3.45, z, 2 * leg + 3.3, 1.2, 1.15, body);
    pipe(body, [-leg + 0.5, 13.8, z], [leg - 0.5, 13.8, z], 0.15);
    for (const d of [-1, 1]) {
      // Head that turns under the sill, with a fork for each wheel
      const at = d * (leg + 0.55);
      prismY(body, 2.15, 2.85, oval(at, z, 2.7, 1));
      for (const w of [-fork, fork]) {
        const x = at + w;
        box(x, 1.95, z, 0.5, 0.42, 1, body);
        for (const s of [-1, 1]) box(x, 1.25, z + s * 0.4, 0.4, 1.2, 0.12, body);
        wheel(x, 0.75, z, 0.75, 0.5, second);
      }
      // Guard in front of the wheels
      box(at + d * (fork + 0.95), 0.75, z, 0.08, 0.7, 1, body);
      beam([at + d * 1.2, 2.05, z], [at + d * (fork + 0.93), 1.05, z], 0.12, body);
    }
  }
  board(front, back, low, high, leg - 0.5, 0.55, body);
  // Lane side: electric room hung between the legs, its platform and the stairs above it
  const s = front + inward * 0.15,
    out = -inward,
    way = s + out * 1.55; // middle of the stairs
  box(0, 6.05, s, 2 * leg - 1.6, 3.2, 2.2, panel);
  for (let u = -2.4; u <= 2.5; u += 0.8) box(u, 6.05, s + out * 1.115, 0.035, 3.0, 0.03, 0xaab2b3);
  for (const u of [-0.95, 0.25]) box(u, 6.35, s + out * 1.12, 0.75, 1.15, 0.04, glass);
  for (const y of [4.35, 7.75]) box(0, y, s, 2 * leg - 0.9, 0.22, 2.45, body);
  for (const d of [-1, 1]) box(d * (leg - 0.75), 6.05, s + out * 1.12, 0.14, 3.4, 0.14, body);
  floor(0, 7.94, s, 2 * leg - 0.9, 2.6, body);
  handrail(
    [
      [-leg + 0.6, 7.9, s + out * 1.25],
      [leg - 0.6, 7.9, s + out * 1.25],
    ],
    body,
  );
  box(-1.2, 8.6, s - out * 0.2, 1.9, 1.3, 1.3, 0x8f9a9e);
  box(1.0, 8.45, s - out * 0.2, 1.4, 1.0, 1.2, 0x8f9a9e);
  floor(leg + 1.2, 3.86, way - out * 0.35, 1.5, 1.2, body);
  ladder(leg + 1.55, 0.7, way, 3.2, out > 0 ? 0 : Math.PI, body);
  stairs([leg + 0.9, 3.9, way], [-1.9, 7.9, way], 0.7, body);
  floor(-2.7, 7.94, way, 1.6, 0.88, body);
  stairs([-2.2, 7.95, way], [2.0, 12.0, way], 0.7, body);
  floor(2.75, 12.0, way, 1.6, 0.88, body);
  handrail(
    [
      [2.0, 12, way + out * 0.44],
      [3.5, 12, way + out * 0.44],
      [3.5, 12, way - out * 0.44],
    ],
    body,
  );
  stairs([2.2, 12.0, way], [-2.2, 16.2, way], 0.7, body);
  floor(-3.0, 16.2, way, 1.7, 0.88, body);
  handrail(
    [
      [-2.2, 16.2, way + out * 0.44],
      [-3.8, 16.2, way + out * 0.44],
      [-3.8, 16.2, way - out * 0.44],
    ],
    body,
  );
  stairs([-3.35, 16.2, way - out * 0.35], [-4.6, high, way - out * 1.2], 0.65, body);
  // Far side: power pack over the sill, with its radiators, and the tank below
  box(0, 5.15, back, 5.2, 2.5, 1.9, body);
  for (const e of [-1, 1]) {
    for (let u = -2.3; u <= 0.5; u += 0.32) box(u, 5.15, back + e * 0.965, 0.13, 1.9, 0.04, black);
    box(1.6, 5.05, back + e * 0.965, 1.1, 2.0, 0.03, 0xaab2b3);
  }
  box(0, 6.45, back, 5.4, 0.1, 2.1, second);
  pipe(iron, [2.0, 6.4, back], [2.0, 8.1, back], 0.13);
  pipe(iron, [1.1, 6.75, back], [-0.9, 6.75, back], 0.26);
  box(-1.2, 1.7, back, 1.9, 1.3, 1.1, 0x9aa5a9);
  ladder(leg - 0.72, 4.0, back + inward * 0.75, 12.2, inward > 0 ? 0 : Math.PI, body, false);
  // Festoon: the cable in loops at the end of one girder, over the lane
  for (let i = 0; i < 7; i++) {
    const z = front + inward * (0.4 + i * 0.36),
      deep = 1.25 - i * 0.05;
    for (const e of [-0.13, 0.13])
      box(-leg - 0.78, high + 0.35 - deep / 2, z + e, 0.12, deep, 0.06, black);
    box(-leg - 0.78, high + 0.35 - deep, z, 0.12, 0.08, 0.3, black);
    box(-leg - 0.78, high + 0.42, z, 0.2, 0.18, 0.2, iron);
  }
  box(-leg - 0.78, high + 0.56, mid, 0.09, 0.12, b - a, body);
  // Aerials and the turning light
  const tip = back + inward * 0.45;
  for (const e of [-0.2, 0.2]) pipe(body, [-leg + e, high, tip], [-leg + e, high + 2.6, tip], 0.03);
  box(leg, high + 0.45, front, 0.3, 0.5, 0.3, 0xff8a1f, null, cylinder);
  return bake();
}
// Its trolley, for a crane whose origin is 15.6 above the ground: a square machine room frame with
// a single long drum across, and the cab hung at one side.
function trolley({ body, second }, cab) {
  const up = high - 15.6 + 0.2;
  for (const d of [-1, 1]) {
    box(d * (leg - 0.25), up + 0.5, 0, 0.55, 0.62, 6.2, body);
    for (const z of [-2.6, 2.6]) {
      const m = box(d * (leg - 0.25), up + 0.27, z, 0.54, 0.22, 0.54, iron, null, cylinder);
      m.rotation.z = Math.PI / 2;
    }
  }
  for (const z of [-2.7, -0.95, 0.95, 2.7]) box(0, up + 0.55, z, 2 * leg - 0.5, 0.5, 0.4, body);
  box(0, up + 0.82, 0, 2 * leg - 0.6, 0.08, 5.76, second);
  drum(0, up + 1.75, -0.2, 0.62, 3.5);
  for (const d of [-2.05, 2.05]) box(d, up + 1.35, -0.2, 0.22, 1.1, 1.1, body);
  box(-2.65, up + 1.6, -0.2, 0.85, 1.2, 1.1, 0x2f6f8c);
  box(2.75, up + 1.55, 1.2, 0.95, 0.9, 0.9, 0x2f6f8c);
  box(0.6, up + 1.45, -2.2, 3.0, 1.2, 0.9, panel);
  handrail(
    [
      [-3.3, up + 0.86, -3.0],
      [-3.3, up + 0.86, 3.0],
      [3.3, up + 0.86, 3.0],
      [3.3, up + 0.86, -3.0],
      [-3.3, up + 0.86, -3.0],
    ],
    body,
    { every: 2.2, toe: false },
  );
  for (const d of [-1, 1]) box(d * 1.5, up + 0.1, 0, 0.42, 0.7, 2.0, body);
  if (cab) {
    // The cab looks down at the load, with its glazed front leaning
    for (const d of [-0.75, 0.75])
      for (const z of [3.05, 4.3]) box(d, up - 0.35, z, 0.12, 1.6, 0.12, body);
    box(0, up + 0.5, 3.6, 1.9, 0.3, 1.9, body);
    prismX(panel, -0.95, 0.95, [
      [2.9, 0.9],
      [4.7, 0.9],
      [4.7, -1.5],
      [3.3, -1.5],
      [2.9, -0.7],
    ]);
    prismX(glass, -0.97, 0.97, [
      [2.88, 0.55],
      [4.1, 0.55],
      [4.1, -1.35],
      [3.28, -1.35],
      [2.88, -0.68],
    ]);
    box(0, 0.98, 3.8, 2.15, 0.12, 2.1, second);
  }
  return bake();
}

export const zpmcRtg = {
  leg,
  tower,
  trolley,
  // The ropes, from the trolley down to the spreader
  ropes: { top: 4, build: () => plumb(1.3) },
  lamps: [leg + 1, high - 0.12],
  dome: [4.8, 4.05],
  sign: [17.05, 0.72],
};
