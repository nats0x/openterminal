import { t } from "../../i18n/index.js";
import { addLight } from "../light.js";

const navy = 0x123752,
  glass = 0x295469,
  white = 0xe7eeed,
  steel = 0x597282,
  amber = 0xf5ab33,
  teal = 0x119689;
// The gate without a type: booths under a flat canopy. It returns the barrier of each lane.
export function booths({ G, box, beam, group, sign, arrow, strip, lamps, stop }) {
  const { x: gx, portal: P, lanes, width: W } = G.gate,
    w = W / 2,
    gates = [];
  // Portal that reads plates and containers before the booths.
  const reader = P - 42,
    a0 = gx - 4,
    a1 = gx - w + 2;
  for (const x of [a0, a1]) box(x, 3.4, reader, 0.6, 6.8, 0.6, steel);
  box((a0 + a1) / 2, 6.9, reader, a0 - a1 + 0.6, 0.7, 0.9, steel);
  for (let k = 0; k < lanes; k++) {
    const x = G.gate.lane(1, k);
    box(x, 6.35, reader - 0.2, 1.4, 0.4, 0.8, navy);
    box(x, 6.12, reader - 0.2, 1, 0.08, 0.5, lamps);
  }
  sign(t("LECTURA AUTOMÁTICA"), (a0 + a1) / 2, 8, reader - 0.3, 12, 1.5, navy, white, Math.PI);
  for (const d of [-1, 1])
    for (let k = 0; k <= lanes; k++) {
      const x = gx - d * (5 + 10 * k);
      box(x, 0.45, P, 2.1, 0.8, 27, 0xbcc4be);
      for (const z of [-12, 12]) {
        box(x, 0.9, P + z, 2.2, 1.05, 1.2, amber);
        box(x, 4.35, P + z, 0.78, 8, 0.78, steel);
        beam([x, 5, P + z], [x + 2.6, 8.2, P + z], 0.35, white);
        beam([x, 5, P + z], [x - 2.6, 8.2, P + z], 0.35, white);
      }
      if (k > 0) {
        box(x, 2.3, P, 2.4, 3.8, 5.2, white);
        box(x, 3.16, P, 2.48, 1.55, 5.28, navy);
        box(x, 4.28, P, 2.8, 0.29, 5.8, teal);
      }
      if (k < lanes && k > 0) for (const z of [-40, 22]) strip(x, P + z, 0.2, z < 0 ? 38 : 14);
      if (k === lanes) continue;
      const lx = G.gate.lane(d, k);
      for (const z of [-44, -26, 20]) arrow(lx, P + z, d > 0 ? 0 : Math.PI);
      strip(lx, P - 16 * d, 7, 0.6);
      for (const z of [-9, 9]) {
        box(lx, 7.86, P + z, 5.7, 0.16, 0.52, lamps);
        addLight(lx, P + z, 26, false, 0.8);
      }
      for (const face of [-1, 1])
        sign(
          t(d > 0 ? "ENTRADA {n}" : "SALIDA {n}", { n: k + 1 }),
          lx,
          8.4,
          P + face * 15.3,
          8.6,
          1.65,
          navy,
          white,
          face < 0 ? Math.PI : 0,
        );
      const z = P + 9 * d;
      box(lx - 3.7, 1.35, z, 0.7, 2.5, 0.75, amber);
      const arm = group();
      arm.position.set(lx - 3.7, 1.8, z);
      box(lx, 7.85, P - 14 * d, 0.16, 0.6, 0.16, steel);
      box(lx, 6.92, P - 14 * d, 1.8, 1.38, 0.4, navy);
      const lamp = box(lx, 6.92, P - 14 * d, 1.15, 0.85, 0.53, stop, group());
      gates.push({ arm, lamp, d, k });
    }
  box(gx, 8.64, P, W + 2, 1.25, 30, navy);
  box(gx, 9.52, P, W + 3, 0.55, 31, white);
  box(gx, 9.95, P, W + 3, 0.32, 31, teal);
  for (let x = -w + 2; x <= w - 2; x += 2) box(gx + x, 10.22, P, 1.85, 0.22, 26, glass);
  box(gx, 11.8, P - 14.5, 24, 3.85, 0.45, navy);
  for (const face of [-1, 1])
    sign(
      "OpenTerminal",
      gx,
      11.82,
      P - 14.5 + face * 0.3,
      21,
      3.45,
      navy,
      white,
      face < 0 ? Math.PI : 0,
    );
  return gates;
}
