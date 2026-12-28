// Gate whose thin roof hangs by cables from two arches of steel that lean on each other over all the
// lanes.
import { beam, box, placed, sign } from "../kit.js";
import { pipe, prismX, rod } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, timber } from "./lanes.js";
import { graphite, hatch, ivory, navy, planter } from "./parts.js";

const red = 0xd9482b,
  deep = 13; // from the middle of the roof to each edge along Z

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function arch({ gate, arrow, stop }) {
  const { x, portal, width, lanes: n } = gate,
    half = width / 2 - 5.5, // of the roof
    foot = width / 2 + 3.3, // from the middle to where the arches stand
    tall = Math.min(44, 9 + 0.26 * width),
    thick = 0.42 + 0.004 * width,
    // Point of an arch, from s = -1 to 1. They lean inwards.
    at = (e, s) => {
      const k = 1 - s * s;
      return [s * foot, tall * k, e * (15 - 12.6 * k)];
    };
  placed(x, portal, 0, () => {
    const parts = 32;
    for (const e of [-1, 1]) {
      for (let i = 0; i < parts; i++) {
        const [a, b] = [i, i + 1].map((k) => at(e, (2 * k) / parts - 1));
        pipe(red, a, b, thick);
        // A line of light along its lower side
        if (i > 3 && i < parts - 4)
          beam(...[a, b].map(([u, y, v]) => [u, y - thick - 0.03, v]), 0.12, lamps);
      }
      for (const s of [-1, 1]) {
        box(s * foot, 0.7, e * 15, 3, 1.4, 3, 0xb9bfbc);
        box(s * foot, 1.5, e * 15, 2.2, 0.3, 2.2, graphite);
      }
      const cables = Math.round((2 * half - 2) / 4.4);
      for (let i = 0; i <= cables; i++) {
        const u = (half - 1) * ((2 * i) / cables - 1);
        rod(0xdfe5e6, at(e, u / foot), [u, 8.4, e * (deep - 0.6)], 0.09);
        box(u, 8.5, e * (deep - 0.6), 0.3, 0.4, 0.5, graphite);
      }
    }
    for (const s of [-0.6, -0.36, -0.12, 0.12, 0.36, 0.6]) pipe(red, at(-1, s), at(1, s), 0.26);
    // The roof is thick in the middle and sharp at its edges, with a ceiling of wood.
    prismX(ivory, -half, half, [
      [-deep, 7.95],
      [-deep + 0.4, 8.3],
      [0, 9],
      [deep - 0.4, 8.3],
      [deep, 7.95],
      [deep - 0.8, 7.7],
      [0.8 - deep, 7.7],
    ]);
    box(0, 7.66, 0, 2 * half - 1, 0.06, 2 * deep - 2.4, timber);
    for (const e of [-1, 1]) {
      box(0, 7.97, e * (deep + 0.02), 2 * half + 0.1, 0.16, 0.14, red);
      for (let u = 2 - half; u < half - 1; u += 2.5)
        beam([u, 8.32, e * (deep - 0.5)], [u, 9.02, 0], 0.07, 0xcdd5d6);
      for (let k = 0; k < n; k++) {
        // Skylight and lamps of each lane
        for (const v of [-5.6, 5.6]) box(e * (10 + 10 * k), 8.72, v, 2.8, 0.56, 6.4, 0x5f93a6);
        for (const v of [-1.2, 1.2])
          box(e * (10 + 10 * k) + v, 7.61, 0, 0.16, 0.05, 2 * deep - 5, lamps);
        // Slim columns that open under it
        for (const v of [-7, 7]) {
          const u = e * islandAt(k);
          pipe(ivory, [u, 0.3, v], [u, 4.9, v], 0.2);
          for (const s of [-1, 1]) pipe(ivory, [u, 4.8, v], [u + 2.3 * s, 7.66, v], 0.13);
        }
      }
    }
    planter(0, 0, 4.6, 24, 0.6);
    hatch(-2.6, 2.6, -26, -13.5);
    for (const e of [-6, 6]) box(e, 9.1, 0.7 - deep, 0.2, 1.4, 0.2, graphite);
    sign("OpenTerminal", 0, 10.1, 0.5 - deep, 15, 2.2, navy, 0xffffff, Math.PI);
  });
  return lanes({ gate, arrow, stop }, { cab: {}, panel: [6.6, 12], roof: () => 7.7 });
}
