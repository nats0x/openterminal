import { box, cylinder } from "../kit.js";
import { ahead, antenna, beacon, cab, forks, landing, mudguard } from "./carrier-parts.js";
import { black, drum, handrail, iron, ladder, panel, pipe, zinc } from "./parts.js";

const leg = 3,
  roof = 9.4,
  axles = [-3.85, 0, 3.85],
  amber = 0xee8a1c;
// Shuttle carrier as ZPMC makes them: big wheels, each one in its own fork with a wide mudguard and a
// pot over it, plain legs without rods, a white cab high at the front corner and orange ladders.
function body({ body: c }) {
  for (const s of [-1, 1]) {
    const z = s * 2.1;
    forks(axles, z + s * 0.06, 0.86, 2.35, s, c);
    for (const x of axles) {
      box(x, 1.95, z + s * 0.06, 1.05, 0.34, 0.72, c);
      mudguard(x, 0.86, z + s * 0.06, 1.06, 0.62, c, 8, 172, 7);
      box(x, 3.4, z, 0.5, 0.66, 0.5, c, null, cylinder);
      box(x, 3.76, z, 0.56, 0.1, 0.56, iron, null, cylinder);
    }
    box(0, 2.7, z, 9.0, 0.72, 0.62, c);
    for (const y of [2.36, 3.05]) box(0, y, z, 9.1, 0.05, 0.7, c);
    for (const e of [-1, 1]) {
      box(e * 4.62, 2.7, z, 0.16, 0.8, 0.72, amber);
      for (let k = 0; k < 3; k++) box(e * 4.71, 2.46 + k * 0.24, z, 0.02, 0.1, 0.7, black);
      box(e * leg, (3.0 + roof) / 2, z, 0.46, roof - 3.0, 0.6, c);
      box(e * leg, 3.2, z, 0.74, 0.34, 0.66, c);
      for (const k of [-0.16, 0.16]) box(e * leg + k, 6.2, z - s * 0.32, 0.05, 5.6, 0.06, iron);
    }
    // On the sill beam: motor, cabinet and what steers the wheels
    box(-1.5, 3.4, z, 1.3, 0.62, 0.5, c);
    box(1.35, 3.3, z, 0.7, 0.5, 0.5, amber);
    pipe(amber, [0.95, 3.1, z - s * 0.2], [2.3, 4.4, z - s * 0.2], 0.09);
    box(0, roof - 0.3, s * 2.2, 2 * leg, 0.62, 0.3, c);
  }
  for (const e of [-1, 1]) box(e * leg, roof - 0.34, 0, 0.5, 0.7, 4.6, c);
  // Floor of the roof, with its beams in sight from below
  box(0, roof - 0.1, 0, 2 * leg, 0.08, 4.1, zinc);
  for (const x of [-2, -1, 0, 1, 2]) box(x, roof - 0.3, 0, 0.16, 0.34, 4.1, c);
  for (const z of [-0.8, 0.8]) box(0, roof - 0.46, z, 2 * leg, 0.2, 0.16, c);
  box(0.4, roof + 0.5, -0.6, 3.6, 1.0, 1.6, c);
  for (let k = 0; k < 6; k++) box(-0.95 + k * 0.54, roof + 1.02, -0.6, 0.3, 0.04, 1.2, iron);
  box(0.6, roof + 0.4, 1.3, 2.9, 0.8, 0.8, panel);
  for (const e of [-1, 1]) drum(-leg + 0.35, roof + 0.36, e * 1.25, 0.33, 1.4, true);
  box(-leg + 0.35, roof + 0.36, 0, 0.6, 0.6, 0.9, iron);
  box(-leg - 0.5, roof + 0.06, 0, 0.5, 0.8, 2.6, c);
  handrail(
    [
      [-leg, roof, 2.36],
      [leg + 0.3, roof, 2.36],
      [leg + 0.3, roof, -2.36],
      [-leg, roof, -2.36],
    ],
    zinc,
    { toe: false, high: 1 },
  );
  cab(leg + 0.35, leg + 2.75, roof - 1.75, -0.05, 1.85, 2.35, 0xf4f6f6);
  box(leg + 1.3, roof - 1.84, 1.0, 2.7, 0.16, 2.96, c);
  landing(leg + 0.25, leg + 2.6, roof - 1.75, 1.88, 2.5, amber);
  for (const z of [0.05, 1.75]) pipe(c, [leg, roof - 2.8, z], [leg + 1.7, roof - 1.9, z], 0.08);
  landing(3.35, 4.7, 5.2, 1.75, 2.5, amber);
  ladder(4.3, 0.6, 2.5, 4.6, 0, amber);
  ladder(3.6, 5.2, 2.42, roof - 6.9, 0, amber);
  antenna(-leg + 0.2, roof, -2.0, 1.05);
  beacon(leg + 0.3, roof + 0.68, -2.3);
  beacon(-leg, roof + 0.68, 2.3);
  return ahead();
}
export const zpmcShc = {
  reach: 2.7,
  wide: 1.6,
  rope: 9,
  axles,
  track: 2.16,
  wheel: 0.86,
  hub: 0xf4f6f6,
  body,
};
