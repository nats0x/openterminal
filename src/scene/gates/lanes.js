// What the gates under a great roof share: the paint of their lanes, the islands, where the driver
// stops, the barriers and the panels of lights. `u` goes along the gate from its middle.
import { t } from "../../i18n/index.js";
import { beam, box, strip } from "../kit.js";
import { addLight } from "../light.js";
import { black } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  barrier,
  bollard,
  clear,
  graphite,
  island,
  ivory,
  kiosk,
  led,
  person,
  screen,
  teal,
} from "./parts.js";

export const timber = 0xc79a69;
// u of the middle of island k of a direction. The one after the last lane is the edge of the gate.
export const islandAt = (k) => 5.9 + 10 * k;
// The same of all of them, also those of the edges
export const lines = (lanes) =>
  [-1, 1].flatMap((d) => Array.from({ length: lanes + 1 }, (_, k) => d * islandAt(k)));

// Booth of glass with somebody at work inside. Its window looks to the lane, on the side of -d. `wall`
// is the colour of its base and `roof` that of its roof.
export function booth(x, z, d, { wall = ivory, roof = ivory } = {}) {
  const [w, l, floor] = [2, 4.4, 0.42],
    face = x - d * (w / 2);
  box(x, floor - 0.08, z, w + 0.24, 0.26, l + 0.24, graphite);
  box(x, floor + 0.45, z, w, 0.8, l, wall);
  box(face - d * 0.02, floor + 0.45, z, 0.03, 0.12, l, teal);
  box(x, floor + 1.68, z, w - 0.06, 1.66, l - 0.06, clear);
  for (const e of [-1, 1])
    for (const f of [-1, -0.33, 0.33, 1])
      box(x + (e * w) / 2, floor + 1.68, z + (f * (l - 0.08)) / 2, 0.08, 1.7, 0.08, graphite);
  // Roof that flies over the window, with its light
  box(x - d * 0.25, floor + 2.62, z, w + 0.9, 0.2, l + 0.9, roof);
  box(x - d * 0.25, floor + 2.5, z, w + 0.7, 0.06, l + 0.7, timber);
  box(x, floor + 2.44, z, 0.5, 0.05, l - 1, lamps);
  box(x + d * 0.3, floor + 2.95, z + 0.6, 0.9, 0.5, 1.1, 0xc9d1d1);
  // Inside: a desk with two screens, a chair and whoever is on duty
  box(face + d * 0.42, floor + 0.92, z, 0.6, 0.07, 3.2, timber);
  for (const e of [-0.75, 0.5]) {
    box(face + d * 0.42, floor + 1.22, z + e, 0.05, 0.4, 0.62, black);
    box(face + d * 0.46, floor + 1.22, z + e, 0.03, 0.33, 0.54, screen);
  }
  box(x + d * 0.35, floor + 0.75, z - 0.2, 0.5, 0.7, 0.5, black);
  person(x + d * 0.3, floor - 0.02, z - 0.2, (-d * Math.PI) / 2, 0x2f6f9a);
}

// Draws all of that and returns the barriers. `stop` is the material of a red signal and `cab` the
// colours of the booths, without which there are kiosks. The panels go at a height and so many metres
// ahead of the middle, and hang from `roof(u, v)`, if they are not on a wall.
export function lanes({ gate, arrow, stop }, { cab, panel: [high, ahead], roof }) {
  const { x: gx, portal: P, lanes: n } = gate,
    gates = [];
  for (const d of [-1, 1])
    for (let k = 0; k < n; k++) {
      const x = gate.lane(d, k),
        mid = x + d * 4.1,
        z = P - ahead * d,
        turn = d > 0 ? Math.PI : 0;
      for (const e of [-2, 2]) strip(x + e, P - 11, 0.16, 48);
      for (const v of [-44, -26, 19]) arrow(x, P + v, turn ? 0 : Math.PI);
      strip(x, P + 7.4 * d, 3.8, 0.5);
      island(mid, P - 14 * d, P + 11.5 * d, 3.5, 0.24);
      if (cab) booth(x + d * 3.5, P + 1.6 * d, d, cab);
      else kiosk(x, P + 2 * d, d, 2.95);
      for (const e of [-1.2, 1.2]) for (const v of [-13, 10.6]) bollard(mid + e, P + v * d);
      gates.push({ ...barrier(x, P + 9 * d, d, 2.9, stop), d, k });
      led(
        t(d > 0 ? "ENTRADA {n}" : "SALIDA {n}", { n: k + 1 }),
        x + d * 0.8,
        high,
        z,
        4.2,
        0.95,
        turn,
        0xffffff,
      );
      led("↓", x - d * 1.9, high, z, 0.95, 0.95, turn, 0x5dff9b);
      if (roof)
        for (const e of [-1.9, 2.4]) {
          const u = x + d * e,
            v = z + 0.1 * d;
          beam([u, high + 0.4, v], [u, roof(u - gx, v - P), v], 0.08, graphite);
        }
      // Faint, because the roof takes it too
      for (const v of [-10, 8]) addLight(x, P + v, 22, true, 0.55);
    }
  return gates;
}
