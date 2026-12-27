import { box, cylinder } from "../kit.js";
import { ahead, antenna, beacon, cab, forks, landing, silver } from "./carrier-parts.js";
import { black, drum, handrail, iron, ladder, panel, pipe, prismZ, zinc } from "./parts.js";

const leg = 3.2,
  roof = 9.4,
  axles = [-3.85, 0, 3.85],
  shell = 0xeef1f1;
// Shuttle carrier as Konecranes makes them: slim legs of H section with two thin rods that cross on
// each side, a pot over each wheel, high wedges in front of the wheels and the drums over the rear
// legs.
function body({ body: c }) {
  for (const s of [-1, 1]) {
    const z = s * 2.085;
    forks(axles, z + s * 0.05, 0.775, 2.2, s, silver);
    box(0, 2.59, z, 8.6, 0.78, 0.68, c);
    box(0, 2.2, z, 8.6, 0.06, 0.74, c);
    pipe(silver, [-3.6, 2.02, z - s * 0.2], [3.6, 2.02, z - s * 0.2], 0.05);
    for (const x of axles) box(x, 3.25, z, 0.48, 0.54, 0.48, silver, null, cylinder);
    for (const e of [-1, 1]) {
      prismZ(panel, z - 0.33, z + 0.33, [
        [e * 4.05, 3.0],
        [e * 5.15, 3.0],
        [e * 5.15, 0.5],
        [e * 4.86, 0.5],
        [e * 4.45, 2.15],
        [e * 4.05, 2.15],
      ]);
      for (let k = 0; k < 9; k++)
        box(e * 5.16, 0.72 + k * 0.26, z + s * 0.19, 0.03, 0.13, 0.26, black);
      // Leg open to the front and to the back
      for (const u of [-0.27, 0.27])
        box(e * leg, (2.98 + roof) / 2, z + u, 0.36, roof - 2.98, 0.06, c);
      box(e * leg, (2.98 + roof) / 2, z, 0.06, roof - 2.98, 0.5, c);
      box(e * leg, 1.72, z - s * 0.27, 0.2, 1.1, 0.12, iron);
      box(e * 2.45, 3.24, z, 0.42, 0.5, 0.4, panel);
      pipe(iron, [-e * leg, 3.2, z], [e * leg, roof - 1.2, z], 0.032);
    }
    box(0, roof - 0.42, s * 1.95, 2 * leg, 0.5, 0.22, c);
  }
  // The two deep beams that close the portal
  for (const e of [-1, 1]) {
    box(e * leg, roof - 0.55, 0, 0.06, 1.1, 4.2, c);
    for (const y of [roof - 0.03, roof - 1.07]) box(e * leg, y, 0, 0.36, 0.07, 4.76, c);
    for (const z of [-1.2, 0, 1.2]) box(e * leg, roof - 0.55, z, 0.32, 1.0, 0.05, c);
  }
  box(0, roof - 0.68, 0, 2 * leg - 0.2, 0.1, 3.7, iron);
  box(0, roof - 0.2, 0, 2 * leg, 0.05, 3.9, zinc);
  // Generator in the middle, the long cabinets on both sides, drums and battery at the back
  for (const x of [-0.85, 0.55]) {
    box(x, roof + 0.32, -0.15, 1.34, 1.0, 1.5, panel);
    for (let k = 0; k < 5; k++) box(x - 0.44 + k * 0.22, roof + 0.84, -0.15, 0.1, 0.03, 1.2, iron);
  }
  box(-0.7, roof + 0.2, 2.16, 3.5, 1.0, 0.5, shell);
  box(-0.5, roof + 0.2, -2.0, 4.6, 0.9, 0.42, silver);
  for (const e of [-1, 1]) {
    drum(-leg + 0.1, roof + 0.46, e * 1.35, 0.34, 1.5, true);
    box(-leg + 0.1, roof + 0.2, e * 2.2, 0.62, 0.8, 0.12, c);
  }
  box(-leg + 0.1, roof + 0.42, 0, 0.62, 0.56, 1.0, iron);
  box(-leg - 0.72, roof + 0.1, 0, 0.66, 1.0, 3.3, shell);
  const edge = roof - 0.16;
  handrail(
    [
      [-leg + 0.6, edge, 2.44],
      [1.1, edge, 2.44],
      [leg + 0.2, edge, 2.44],
      [leg + 0.2, edge, -1.9],
    ],
    zinc,
    { toe: false },
  );
  ladder(0.35, 0.45, 2.52, 2.9);
  landing(3.42, 4.9, 4.0, 1.75, 2.5);
  for (const x of [3.6, 4.7]) box(x, 3.5, 2.1, 0.08, 1.0, 0.08, zinc);
  ladder(3.62, 4.0, 2.38, roof - 3.3);
  cab(leg + 0.42, leg + 2.65, roof - 2.35, -0.02, 1.8, 2.35);
  box(leg + 1.2, roof - 2.44, 1.1, 2.4, 0.14, 2.76, iron);
  landing(leg + 0.3, leg + 2.3, roof - 2.35, 1.82, 2.5);
  for (const z of [0.05, 1.75]) pipe(c, [leg, roof - 3.3, z], [leg + 1.6, roof - 2.5, z], 0.08);
  beacon(leg + 1.95, roof + 0.2, 0.9);
  antenna(-leg - 0.4, roof + 0.6, 1.5, 0.5);
  beacon(-leg - 0.72, roof + 0.6, -1.5);
  return ahead();
}
export const konecranesShc = {
  reach: 2.75,
  wide: 1.6,
  rope: 9,
  sheaves: true,
  axles,
  track: 2.135,
  wheel: 0.775,
  hub: panel,
  body,
};
