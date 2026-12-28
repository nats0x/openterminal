// Gate made of containers: some stand on end as pillars, and those over the lanes are its offices.
import { noise } from "../../model/noise.js";
import { parasol, room } from "../buildings/cabins.js";
import { within } from "../buildings/site.js";
import { box, sign } from "../kit.js";
import { handrail, stairs } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, lines } from "./lanes.js";
import { clear, graphite, hatch, island, navy, planter } from "./parts.js";

const paints = [0xd9772b, 0x2b8a90, 0xe4e1d6, 0xd6ab36, 0x35587a, 0xa63d33, 0x7d9a66],
  long = 12.3, // of a container of 40 ft with the gap to the next one
  high = 2.86,
  floor = 6.36, // where the lower ones lie
  row = 6.4; // from the middle to both rows of pillars along Z
const paint = (key) => paints[Math.floor(paints.length * noise("contenedor", key))];

// Container of 20 ft on its end
function pillar(u, v, c) {
  const [w, h, d, y] = [2.44, 6.06, 2.6, 3.32];
  box(u, y, v, w - 0.12, h - 0.1, d - 0.12, c);
  for (const e of [-1, 1])
    for (const f of [-1, 1]) {
      box(u + e * (w / 2 - 0.1), y, v + f * (d / 2 - 0.1), 0.2, h, 0.2, c);
      for (const s of [-1, 1])
        box(
          ...[u + e * (w / 2 - 0.09), y + s * (h / 2 - 0.1), v + f * (d / 2 - 0.09)],
          ...[0.24, 0.22, 0.24, graphite],
        );
    }
  for (const e of [-1, 1])
    for (let k = -4; k <= 4; k++) {
      box(u + e * (w / 2 - 0.05), y + k * 0.6, v, 0.07, 0.3, d - 0.5, c);
      box(u, y + k * 0.6, v + e * (d / 2 - 0.05), w - 0.5, 0.3, 0.07, c);
    }
}
// Draws it and returns its barriers. `stop` is the material of a red signal.
export function crates({ gate, arrow, stop }) {
  const { x, portal, lanes: n } = gate,
    edge = islandAt(n),
    many = Math.ceil((2 * edge + 2.6) / long),
    half = (many * long) / 2;
  within(x, portal, 0, () => {
    for (const u of lines(n)) for (const v of [-row, row]) pillar(u, v, paint(`${u} ${v}`));
    // Two rows along the gate, with the windows outwards
    for (let i = 0; i < many; i++)
      for (const e of [-1, 1]) {
        const key = `fila ${i} ${e}`,
          glazed = noise("ventana", key) < 0.62;
        room((i + 0.5) * long - half, floor, e * row, 0, paint(key), key, [
          i === 0,
          i === many - 1,
          e > 0 && glazed,
          e < 0 && glazed,
        ]);
      }
    box(0, floor + 0.15, 0, 2 * edge, 0.08, 2 * row - 2.7, clear);
    // Others across them, with terraces where there is none
    const across = Math.floor((2 * half - 1) / 2.62);
    for (let i = 0; i < across; i++) {
      const u = (i - (across - 1) / 2) * 2.62,
        key = `encima ${i}`,
        lone = Math.abs(u) > 6.8 && noise("hueco", Math.floor(i / 2)) < 0.45;
      if (lone) {
        for (const e of [-1, 1])
          handrail(
            [
              [u - 1.31, floor + high, e * 7.55],
              [u + 1.31, floor + high, e * 7.55],
            ],
            0xd5dcdd,
            { every: 1.31 },
          );
        if (i % 2) parasol(u, floor + high, -row, 0xf0e6d2);
      } else room(u, floor + high, 0, Math.PI / 2, paint(key), key, [true, true, false, false]);
    }
    // And two more on top, with the name
    for (const e of [-1, 1])
      room(0, floor + 2 * high, e * 1.3, 0, 0x123752, `alto ${e}`, [true, true, e > 0, false]);
    sign("OpenTerminal", 0, floor + 2.5 * high, -2.68, 11, 1.9, navy, 0xffffff, Math.PI);
    for (const e of [-1, 1]) {
      island(e * edge, -9, 9, 3, 0.24);
      stairs([e * (edge + 2), 0.1, 5.5], [e * (edge + 2), floor + 0.1, -4.5], 1.1);
      for (let k = 0; k < n; k++)
        for (const v of [-3, 3]) box(e * (10 + 10 * k), floor + 0.06, v, 0.3, 0.06, 4, lamps);
    }
    planter(0, 0, 4.6, 9, 0.6);
    hatch(-2.6, 2.6, -28, -13.5);
  });
  return lanes({ gate, arrow, stop }, { panel: [floor + high / 2, 7.98] });
}
