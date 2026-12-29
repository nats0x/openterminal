import * as T from "three";
import { prism } from "./cabs.js";
import { bake, beam, box, cylinder } from "./kit.js";
import { floor, glass, handrail, hazard, iron, panel, prismZ, zinc } from "./makers/parts.js";
import { gauge, slim } from "./railtrack.js";

// Rolling stock of a rail yard, in the frame of each piece: x along it, 0 in the middle between its
// pivots, and the ground at y = 0. White takes the colour of each instance.
const paint = 0xffffff,
  black = 0x1a2126,
  head = 0.43; // top of the rails
const tread = new T.CylinderGeometry(0.5, 0.5, 1, 12);

// The same without the face that looks inside, for the bogies, because a yard has hundreds of them
const cheap = new T.CylinderGeometry(0.5, 0.5, 1, 10);
cheap.setIndex([...cheap.index.array].slice(0, cheap.groups[2].start));
// A wheel on each rail, `size` metres across
export const axle = (x, size) => {
  for (const s of [-1, 1]) {
    const turn = (s * Math.PI) / 2,
      y = head + size / 2;
    box(x, y, s * gauge, size, 0.13, size, 0x59646b, null, cheap).rotation.x = turn;
    box(x, y, s * (gauge + 0.12), 0.26, 0.2, 0.26, iron, null, cheap).rotation.x = turn;
  }
};
// Freight bogie at x: two axles, a side frame with its springs over each pair of wheels and the
// bolster. It waits for bake().
function truck(x) {
  for (const d of [-1, 1])
    for (const s of [-1, 1])
      box(x + d * 0.9, head + 0.43, s * gauge, 0.86, 0.13, 0.86, 0x59646b, null, cheap).rotation.x =
        (s * Math.PI) / 2;
  for (const s of [-1, 1]) {
    prismZ(0x39434a, s * 1.02 - 0.07, s * 1.02 + 0.07, [
      [x - 1.25, 0.86],
      [x - 0.55, 0.62],
      [x + 0.55, 0.62],
      [x + 1.25, 0.86],
      [x + 1.25, 1.02],
      [x - 1.25, 1.02],
    ]);
    box(x, 0.8, s * 1.1, 0.5, 0.3, 0.12, iron);
  }
  box(x, 0.86, 0, 2.1, 0.24, 0.42, 0x39434a, null, slim).rotation.y = Math.PI / 2;
}
export function bogie() {
  truck(0);
  return bake();
}
// Buffers and coupling at the end of a wagon or an engine, at x and looking to d
export function buffers(x, d, y = 1.06) {
  box(x - d * 0.06, y, 0, 0.16, 0.42, 2.5, black);
  for (const z of [-0.88, 0.88]) {
    box(x + d * 0.21, y, z, 0.42, 0.18, 0.18, iron, null, slim);
    box(x + d * 0.45, y, z, 0.42, 0.06, 0.42, iron, null, cheap).rotation.z = (-d * Math.PI) / 2;
  }
  box(x + d * 0.25, y - 0.06, 0, 0.5, 0.12, 0.1, iron);
}
// Four pins of a container of `feet` centred at x, on the deck
const pins = (x, feet, y) => {
  const a = feet === 20 ? 2.85 : 5.85;
  for (const d of [-a, a])
    for (const s of [-1, 1]) box(x + d, y + 0.05, s * 1.04, 0.26, 0.1, 0.22, 0xf2b51d, null, slim);
};
// Deck of a flat wagon between two X: two side sills, deeper in the middle, and cross beams that
// leave the bogies in sight
function deck(a, b, top, { belly = 0.34, beams }) {
  for (const s of [-1, 1])
    prismZ(paint, s * 1.18 - 0.08, s * 1.18 + 0.08, [
      [a, top - 0.3],
      [a + 2.6, top - 0.3],
      [a + 3.4, top - 0.3 - belly],
      [b - 3.4, top - 0.3 - belly],
      [b - 2.6, top - 0.3],
      [b, top - 0.3],
      [b, top],
      [a, top],
    ]);
  box((a + b) / 2, top - 0.2, 0, b - a, 0.26, 0.5, 0x39434a);
  for (let i = 0; i < beams; i++)
    box(
      a + 0.25 + ((b - a - 0.5) * i) / (beams - 1),
      top - 0.12,
      0,
      2.3,
      0.2,
      0.34,
      paint,
      null,
      slim,
    ).rotation.y = Math.PI / 2;
}
// Label with the numbers of the wagon, on both sides
const plates = (x, y) => {
  for (const s of [-1, 1]) {
    box(x, y, s * 1.27, 1.5, 0.2, 0.02, 0xe9eeee, null, slim);
    box(x + 1.5, y, s * 1.27, 0.45, 0.2, 0.02, black, null, slim);
  }
};
// Parts of the wagons, one for each kind of wagonKinds in railyard.ts
export const wagonBodies = [
  // Short wagon with two axles
  () => {
    deck(-6.55, 6.55, 1.17, { belly: 0.12, beams: 6 });
    for (const d of [-1, 1]) {
      axle(d * 4.2, 0.94);
      for (const s of [-1, 1]) {
        box(d * 4.2, 0.92, s * 1.08, 0.5, 0.42, 0.16, iron);
        box(d * 4.2, 1.02, s * 1.1, 1.7, 0.1, 0.1, iron);
      }
      buffers(d * 6.55, d);
    }
    pins(0, 40, 1.17);
    plates(-1.4, 0.9);
    return bake();
  },
  // Flat wagon for 60 ft, on two bogies
  () => {
    deck(-9.4, 9.4, 1.17, { beams: 9 });
    for (const d of [-1, 1]) buffers(d * 9.4, d);
    pins(-3.09, 40, 1.17);
    pins(6.14, 20, 1.17);
    box(1.2, 0.62, 0.55, 1.5, 0.4, 0.5, iron); // brake cylinder
    box(-1.4, 0.62, -0.55, 0.5, 0.45, 1.1, iron, null, cylinder);
    plates(-2.6, 0.78);
    return bake();
  },
  // Half of an articulated wagon, whose other half shares the bogie at +X
  () => {
    deck(-7.7, 5.2, 1.17, { beams: 7 });
    buffers(-7.7, -1);
    pins(-1.1, 40, 1.17);
    box(5.45, 1.02, 0, 0.9, 0.3, 0.9, iron, null, cylinder);
    plates(-3.4, 0.8);
    // Hand wheel of the brake
    for (const s of [-1, 1])
      box(-4.6, 0.84, s * 1.3, 0.42, 0.05, 0.42, 0xc4262b, null, tread).rotation.x = Math.PI / 2;
    return bake();
  },
  // The same with a low deck, for the tallest containers: it goes up over the bogies
  () => {
    deck(-7.4, 5.0, 0.95, { belly: 0.3, beams: 7 });
    for (const s of [-1, 1]) box(-7.98, 1.02, s * 0.9, 1.14, 0.36, 0.5, paint);
    buffers(-8.45, -1);
    pins(-1.25, 40, 0.95);
    box(5.9, 0.98, 0, 1.5, 0.3, 0.9, iron);
    plates(-3.2, 0.62);
    for (const s of [-1, 1]) box(3.2, 0.55, s * 1.22, 1.1, 0.32, 0.14, iron);
    return bake();
  },
];
// Flat wagon for one of 40 ft on two bogies, 14.6 m long over its buffers
export function flatWagon() {
  deck(-6.8, 6.8, 1.17, { beams: 7 });
  for (const d of [-1, 1]) {
    truck(d * 4.9);
    buffers(d * 6.8, d);
  }
  pins(0, 40, 1.17);
  box(1.2, 0.62, 0.55, 1.5, 0.4, 0.5, iron); // brake cylinder
  plates(-1.6, 0.72);
  return bake();
}

// Barrel and frame of a 20 ft tank container, 1 m of the box being a metre
export function tank() {
  const w = 6.02,
    h = 2.56,
    d = 2.4,
    e = 0.13;
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) box((x * (w - e)) / 2, 0, (z * (d - e)) / 2, e, h, e, panel);
    for (const y of [-1, 1]) box((x * (w - e)) / 2, (y * (h - e)) / 2, 0, e, e, d, panel);
    for (const z of [-1, 1])
      beam([(x * (w - e)) / 2, -h / 2, z * 1.1], [(x * (w - e)) / 2, h / 2 - 0.9, 0], 0.09, panel);
  }
  for (const z of [-1, 1]) box(0, (-h + e) / 2, (z * (d - e)) / 2, w, e, e, panel);
  const long = new T.CapsuleGeometry(1.08, 3.45, 3, 14).rotateZ(Math.PI / 2);
  box(0, 0.02, 0, 1, 1, 1, paint, null, long);
  for (const x of [-1.6, 0, 1.6])
    box(x, 0.02, 0, 2.2, 0.1, 2.2, 0xb7bfc1, null, tread).rotation.z = Math.PI / 2;
  floor(0, 1.24, 0, 4.6, 0.5);
  box(0, 1.2, 0, 0.6, 0.2, 0.6, iron, null, cylinder);
  for (const z of [-1, 1]) box(-2.4, -0.35, z * 1.16, 0.5, 0.36, 0.03, 0xf08a1c);
  return bake();
}

// The two pantographs of an electric engine, whose roof is 3.98 m high: `down` with both folded and
// `up` with one that reaches the wire
export function pantographs() {
  const roof = 3.98,
    wire = 6.18;
  // Frame on its insulators
  const base = (x) => {
    for (const s of [-0.6, 0.6]) box(x, roof + 0.3, s, 1.7, 0.1, 0.1, 0xb23a2c);
    for (const a of [-0.8, 0.8]) box(x + a, roof + 0.2, 0, 0.12, 0.28, 1.3, 0x7a3b2c);
  };
  // The strips that touch the wire, with their horns
  const shoe = (x, y) => {
    for (const a of [-0.2, 0.2]) box(x + a, y, 0, 0.09, 0.06, 1.5, iron);
    for (const s of [-1, 1]) beam([x, y, s * 0.72], [x, y - 0.22, s * 0.98], 0.05, iron);
  };
  const fold = (x) => {
    base(x);
    beam([x - 0.75, roof + 0.42, 0], [x + 0.8, roof + 0.5, 0], 0.1, 0xb23a2c);
    for (const s of [-0.35, 0.35])
      beam([x + 0.8, roof + 0.5, s * 0.6], [x - 0.6, roof + 0.6, s], 0.05, 0xb23a2c);
    shoe(x - 0.6, roof + 0.64);
  };
  fold(5.9);
  fold(-5.9);
  const down = bake();
  fold(5.9);
  base(-5.9);
  beam([-5.15, roof + 0.4, 0], [-6.75, 5.15, 0], 0.11, 0xb23a2c);
  for (const s of [-0.35, 0.35])
    beam([-6.75, 5.15, s * 0.5], [-5.9, wire - 0.08, s], 0.055, 0xb23a2c);
  shoe(-5.9, wire - 0.05);
  return { up: bake(), down };
}

// Diesel shunter of 14.8 m: a long bonnet, the cab over the frame and a short bonnet, with walkways
// at both sides
export function dieselEngine() {
  const top = 1.62;
  box(0, 1.36, 0, 13.7, 0.36, 2.9, black);
  box(0, 1.58, 0, 13.7, 0.08, 3, 0x76858d);
  box(0.3, 0.86, 0, 3.4, 0.66, 2.5, 0x2a353b); // tank
  for (const d of [-1, 1]) {
    for (const w of [-1.15, 1.15]) axle(d * 4 + w, 1);
    for (const s of [-1, 1]) {
      box(d * 4, 0.94, s * 1.12, 3.5, 0.32, 0.16, 0x2a353b);
      for (const w of [-0.5, 0.5])
        box(d * 4 + w, 1.02, s * 1.22, 0.34, 0.4, 0.34, 0x59666d, null, cylinder);
    }
    buffers(d * 6.86, d, 1.12);
    hazard(d * 6.88, 1.42, 0, 2.7, 0.36, (d * Math.PI) / 2, 0.05);
    for (const s of [-1, 1]) {
      // Steps and handrails at the corners
      for (const y of [0.55, 0.9]) box(d * 6.4, y, s * 1.36, 0.6, 0.05, 0.3, zinc);
      handrail(
        [
          [d * 6.75, top, s * 0.4],
          [d * 6.75, top, s * 1.42],
          [d * (d > 0 ? 6.1 : 3.1), top, s * 1.42],
        ],
        0xd5dbdc,
        { toe: false },
      );
    }
  }
  box(0, 1.36, 0, 13.72, 0.09, 2.94, 0xe9eeee);
  // Bonnets with their upper edges cut: the long one towards +X, with its grilles, exhaust and fans
  const bonnet = (a, b, y) => {
    const outline = [
      [-1, top],
      [1, top],
      [1, y - 0.42],
      [0.66, y],
      [-0.66, y],
      [-1, y - 0.42],
    ];
    const body = box((a + b) / 2, 0, 0, 1, 1, 1, paint, null, prism(outline, Math.abs(b - a)));
    body.rotation.y = Math.PI / 2;
  };
  bonnet(-0.5, 6.25, 3.3);
  bonnet(-3.1, -6.25, 2.85);
  for (const s of [-1, 1]) {
    for (const [x, w] of [
      [5, 1.7],
      [2.9, 1.7],
      [-4.7, 1.9],
    ]) {
      box(x, 2.12, s * 1.01, w, 0.62, 0.03, 0x2a353b);
      for (let y = 1.92; y < 2.4; y += 0.16) box(x, y, s * 1.035, w - 0.1, 0.05, 0.03, 0x151b1f);
    }
    // The stripe goes from one end to the other.
    box(2.9, 2.6, s * 1.015, 6.6, 0.12, 0.03, 0xe9eeee);
    box(-4.7, 2.36 + 0.2, s * 0.93, 2.9, 0.05, 0.03, 0xe9eeee);
  }
  for (const x of [5, 3.6]) box(x, 3.33, 0, 1.1, 0.1, 1.1, iron, null, tread);
  box(1.3, 3.5, 0.3, 0.26, 0.5, 0.26, iron, null, cylinder);
  // Cab, higher than both bonnets, whose windows lean inwards all around
  box(-1.8, 2.2, 0, 2.7, 1.16, 2.86, paint);
  box(-1.8, 2.72, 0, 2.74, 0.1, 2.9, 0xe9eeee);
  const windows = [
    [-3.12, 2.77],
    [-0.48, 2.77],
    [-0.68, 3.66],
    [-2.92, 3.66],
  ];
  box(0, 0, 0, 1, 1, 1, glass, null, prism(windows, 2.74));
  for (const a of [-1, 1])
    for (const s of [-1, 1])
      box(-1.8 + a * 1.22, 3.2, s * 1.33, 0.13, 0.92, 0.13, paint).rotation.z = a * 0.22;
  for (const s of [-1, 1]) box(-1.8, 3.2, s * 1.36, 0.1, 0.9, 0.06, paint);
  box(-1.8, 3.72, 0, 2.62, 0.14, 2.96, 0xe9eeee);
  box(-1.8, 3.86, 0, 1.3, 0.16, 1.1, 0x59666d);
  box(-1, 3.92, 0.9, 0.16, 0.24, 0.16, 0xff8a1f, null, cylinder);
  // Lamps at both ends
  for (const [x, y] of [
    [6.28, 2.5],
    [-6.28, 2.2],
  ])
    for (const s of [-0.6, 0.6])
      box(x, y, s, 0.05, 0.26, 0.26, 0xfff6d0, null, tread).rotation.z = Math.PI / 2;
  return bake();
}
export const dieselPaints = [0x1f5273, 0x9c2f2a];
