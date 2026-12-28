// Gate under an industrial roof in teeth, with solar panels on their slopes and glass on their upright
// sides, over trusses and columns of yellow steel.
import { ramp } from "../buildings/shapes.js";
import { box, placed, sign } from "../kit.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, lines } from "./lanes.js";
import { graphite, hatch, island, navy, planter, truss } from "./parts.js";

const yellow = 0xf0a423,
  deep = 14, // from the middle of the roof to each edge along Z
  [wide, high] = [5, 2.9], // of a tooth
  foot = 7.75; // height where they begin

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function sawtooth({ gate, arrow, stop }) {
  const { x, portal, width, lanes: n } = gate,
    half = width / 2 - 2.5,
    lean = Math.atan(high / wide);
  placed(x, portal, 0, () => {
    box(0, foot - 0.16, 0, 2 * half + 0.6, 0.3, 2 * deep + 0.6, graphite);
    for (let i = 0; i < (2 * half) / wide; i++) {
      const u = wide * i - half;
      box(u + wide / 2, foot + high / 2, 0, wide, high, 2 * deep, 0xd3dadb, null, ramp);
      // Point of the slope at a fraction of it, `up` metres over it
      const on = (t, up) => [
        u + wide * t + up * Math.sin(lean),
        foot + high * (1 - t) + up * Math.cos(lean),
      ];
      for (const t of [0.27, 0.73])
        for (let v = -12.9; v < 13; v += 1.84)
          box(...on(t, 0.09), v, 2.5, 0.07, 1.74, 0x1c3f5c).rotation.z = -lean;
      box(...on(0.01, 0.03), 0, 0.5, 0.16, 2 * deep + 0.3, 0xaab4b8).rotation.z = -lean;
      box(u - 0.05, foot + 1.35, 0, 0.1, 2.1, 2 * deep - 0.8, 0x7fb2c6);
      for (let v = -13.5; v < 14; v += 2.7)
        box(u - 0.08, foot + 1.35, v, 0.12, 2.5, 0.12, graphite);
    }
    for (const e of [-1, 1]) {
      box(0, foot - 0.16, e * (deep + 0.34), 2 * half + 0.7, 0.42, 0.12, yellow);
      truss(0.5 - half, half - 0.5, 6.85, e * 8.5, 1.1, 0.7, yellow);
      island(e * islandAt(n), -11, 11, 1.5, 0.24);
    }
    for (const u of lines(n)) {
      box(u, 7.2, 0, 0.26, 0.6, 2 * deep - 1, yellow);
      for (const v of [-8.5, 8.5]) {
        // Column with the shape of an H on its block of concrete
        box(u, 3.3, v, 0.14, 6.2, 0.56, yellow);
        for (const e of [-1, 1]) box(u, 3.3, v + e * 0.33, 0.5, 6.2, 0.1, yellow);
        box(u, 0.8, v, 0.95, 1.1, 1.2, 0xb9bfbc);
        box(u, 1.2, v, 0.97, 0.2, 1.22, graphite);
      }
    }
    for (const e of [-1, 1])
      for (let k = 0; k < n; k++)
        for (const v of [-10.5, -3.5, 3.5, 10.5])
          box(e * (10 + 10 * k), 7.5, v, 0.3, 0.1, 4.4, lamps);
    // What the panels feed: the inverters, in the middle
    planter(0, 5, 4.6, 14, 0.6);
    for (const v of [-10.5, -8.2, -5.9]) {
      box(0, 1.2, v, 2.2, 2.2, 1.6, 0xdfe4e4);
      box(0, 2.34, v, 2.4, 0.12, 1.8, graphite);
      for (const y of [0.8, 1.2, 1.6]) box(0, y, v, 2.26, 0.14, 1.1, 0x8b989e);
    }
    hatch(-2.6, 2.6, -28, -13.5);
    for (const e of [-6, 6]) box(e, 10.2, -deep - 0.05, 0.24, 4.6, 0.2, graphite);
    sign("OpenTerminal", 0, 12, -deep - 0.25, 16, 2.1, navy, 0xffffff, Math.PI);
  });
  return lanes({ gate, arrow, stop }, { panel: [6.5, 13.4], roof: () => foot - 0.3 });
}
