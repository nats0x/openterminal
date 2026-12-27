// Machines of a yard that only come from outside, with no maker of their own: a reach stacker and
// the two trucks with a mast, for full containers and for empty ones. The origin is on the ground,
// between the axles, and they carry the container across, in front of them.
import { beam, box, yellow } from "../kit.js";
import { ahead, beacon, cab, mudguard } from "./carrier-parts.js";
import { black, handrail, iron, panel, pipe, prismZ, zinc } from "./parts.js";

const axle = 3.25,
  tyre = 0.81;
// Spreader across the machine, over a container centred at x, y
function clamp(x, y) {
  const top = y + 1.31;
  box(x, top + 0.42, 0, 0.8, 0.46, 6.2, yellow);
  for (const s of [-1, 1]) {
    box(x, top + 0.38, s * 4.5, 0.5, 0.34, 3.1, yellow);
    box(x, top + 0.32, s * 5.98, 2.44, 0.42, 0.36, yellow);
    for (const e of [-1.13, 1.13]) box(x + e, top + 0.06, s * 5.98, 0.2, 0.2, 0.24, iron);
  }
}
// Axles, fenders and steps that the three have
export function chassis(c) {
  box(axle, tyre + 0.1, 0, 0.7, 0.6, 2.2, iron);
  box(-axle, tyre, 0, 0.5, 0.5, 1.9, iron);
  for (const s of [-1, 1]) {
    mudguard(axle, tyre, s * 1.6, 0.96, 1.2, c, 25, 150, 6);
    box(-0.2, 1.72, s * 1.4, 3.4, 0.1, 0.4, iron);
    for (const y of [0.62, 1.12]) box(-0.8, y, s * 1.4, 0.7, 0.06, 0.3, zinc);
    handrail(
      [
        [-1.6, 1.76, s * 1.56],
        [0.4, 1.76, s * 1.56],
      ],
      zinc,
      { toe: false },
    );
    box(3.5, 1.9, s * 1.2, 0.16, 0.16, 0.3, 0xfff3c4);
  }
  // Counterweight, round at the back
  prismZ(c, -1.48, 1.48, [
    [-1.75, 1.3],
    [-1.55, 2.2],
    [-2.5, 2.62],
    [-3.7, 2.42],
    [-4.35, 2.05],
    [-4.62, 1.5],
    [-4.55, 0.72],
    [-4.18, 0.72],
    [-4.1, 1.42],
    [-3.6, 1.85],
    [-2.9, 1.85],
    [-2.36, 1.3],
  ]);
  box(-4.4, 1.1, 0, 0.5, 0.8, 2.1, c);
  prismZ(c, -1.05, 1.05, [
    [3.0, 0.45],
    [3.0, 1.62],
    [-2.2, 1.78],
    [-2.2, 0.45],
  ]);
}
const wheels = { axles: [-axle, axle], track: 1.6, wheel: tyre, tyre: 1, hub: panel };
// The boom goes over the cab from its hinge, behind, to the pin of the spreader.
const stacked = [5.7, 2.4],
  hinge = [-2.95, 3.72];
export const reachStacker = {
  ...wheels,
  kind: "lift",
  maker: "reach",
  hold: [-stacked[0], stacked[1]],
  // Chassis, cab and boom of a reach stacker
  body({ body: c, second }) {
    chassis(c);
    for (const s of [-1, 1])
      prismZ(c, s * 0.78 - 0.13, s * 0.78 + 0.13, [
        [-1.45, 2.1],
        [-2.62, 4.0],
        [-3.2, 4.0],
        [-3.3, 3.5],
        [-2.75, 2.3],
      ]);
    cab(-1.4, 0.75, 1.95, -0.7, 0.7, 1.75, black);
    const pin = [stacked[0], stacked[1] + 3.4],
      long = Math.hypot(pin[0] - hinge[0], pin[1] - hinge[1]),
      a = Math.atan2(pin[1] - hinge[1], pin[0] - hinge[0]),
      // Metres along the boom and over it
      at = (u, v) => [
        hinge[0] + u * Math.cos(a) - v * Math.sin(a),
        hinge[1] + u * Math.sin(a) + v * Math.cos(a),
      ];
    // Plate across the boom, from points along it and over it
    const plate = (colour, half, points) =>
      prismZ(
        colour,
        -half,
        half,
        points.map((p) => at(...p)),
      );
    plate(second, 0.42, [
      [-0.9, 0.7],
      [6.4, 0.94],
      [6.4, 0.02],
      [3.2, -0.2],
      [0.3, -0.18],
      [-0.9, -0.05],
    ]);
    plate(c, 0.46, [
      [6.1, 1.0],
      [6.5, 1.0],
      [6.5, -0.06],
      [6.1, -0.06],
    ]);
    plate(0xc9d2d7, 0.32, [
      [6.4, 0.82],
      [long, 0.82],
      [long, 0.16],
      [6.4, 0.16],
    ]);
    // What hangs from the end of the boom
    beam([...at(long - 0.1, 0.5), 0], [pin[0], stacked[1] + 1.7, 0], 0.5, iron);
    box(pin[0], stacked[1] + 2.0, 0, 1.2, 0.4, 1.2, iron);
    for (const s of [-1, 1]) {
      const [x, y] = at(3.15, 0),
        half = [(1.95 + x) / 2, (1.62 + y) / 2];
      pipe(black, [1.95, 1.62, s * 0.86], [...half, s * 0.72], 0.15);
      pipe(zinc, [...half, s * 0.72], [x, y, s * 0.56], 0.095);
    }
    clamp(...stacked);
    beacon(-4.0, 2.25, -1.1);
    return ahead();
  },
};
// A truck with a mast `tall` metres high. It holds the container by its lid or, when it is empty, by
// the side.
const masted = (maker, tall, y, side) => ({
  ...wheels,
  kind: "lift",
  maker,
  hold: [-6.1, y],
  // Chassis, cab and mast of a forklift
  body({ body: c, second }) {
    chassis(c);
    cab(-1.9, 0.5, 2.2, -0.8, 0.8, 2.1, black);
    for (const s of [-1, 1]) {
      box(4.5, tall / 2 + 0.3, s * 0.95, 0.42, tall, 0.26, second);
      box(4.3, tall / 2 + 0.8, s * 0.6, 0.24, tall - 0.6, 0.18, iron);
      pipe(zinc, [4.15, 1.2, s * 0.95], [4.15, tall * 0.7, s * 0.95], 0.09);
      beam([1.0, 1.7, s * 0.9], [4.3, 3.6, s * 0.9], 0.2, second);
    }
    for (const h of [1.1, tall * 0.5, tall + 0.1]) box(4.4, h, 0, 0.36, 0.34, 2.1, second);
    // The carriage that goes up the mast
    box(4.8, y + 0.9, 0, 0.2, 2.2, 2.4, iron);
    if (side) {
      box(4.86, y + 1.16, 0, 0.2, 0.4, 11.6, yellow);
      for (const s of [-1, 1]) box(4.96, y + 1.2, s * 5.98, 0.34, 0.5, 0.34, yellow);
    } else {
      clamp(6.1, y);
      for (const s of [-1, 1]) box(5.4, y + 1.75, s * 0.9, 1.3, 0.3, 0.24, yellow);
    }
    beacon(-4.0, 2.25, -1.1);
    return ahead();
  },
});
export const topHandler = masted("full", 7.4, 2.2, false),
  emptyHandler = masted("empty", 12, 2.6, true);
