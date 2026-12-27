import { box } from "../kit.js";
import { ahead, antenna, beacon, cab, forks, landing } from "./carrier-parts.js";
import { black, drum, handrail, iron, ladder, panel, pipe, prismZ, taper, zinc } from "./parts.js";

const leg = 2.86;
// Shuttle carrier as Kalmar makes them: slim legs on flared feet, striped ends that go down in front
// of the wheels, a blue motor on each side and the machinery on the roof. The one with four wheels on
// each side is a straddle carrier, `up` metres higher.
function body(paint, xs, up = 0) {
  const { body: c } = paint,
    roof = 9.2 + up;
  for (const s of [-1, 1]) {
    const z = s * 2.125;
    forks(xs, s * 2.266, 0.78, 2.1, s, c);
    box(0, 2.54, z, 8.3, 0.9, 0.74, c);
    box(0, 2.07, z, 8.5, 0.07, 0.8, c);
    box(0, 3.01, z, 8.5, 0.07, 0.8, c);
    for (const e of [-1, 1]) {
      prismZ(
        c,
        z - 0.36,
        z + 0.36,
        [
          [4.1, 3.04],
          [4.98, 3.04],
          [4.98, 0.42],
          [4.76, 0.42],
          [4.7, 1.5],
          [4.1, 2.1],
        ].map(([x, y]) => [e * x, y]),
      );
      for (let k = 0; k < 14; k++)
        box(e * 5.0, 0.6 + k * 0.18, z, 0.03, 0.18, 0.7, k % 2 ? 0xd2232c : 0xf4f6f6);
      taper(
        c,
        [e * leg, 3.02, z + s * 0.02],
        [e * leg, 3.8, z + s * 0.04],
        [1.36, 0.72],
        [0.4, 0.66],
      );
      box(e * leg, (3.8 + roof) / 2, z + s * 0.04, 0.38, roof - 3.8, 0.65, c);
      for (const k of [-0.21, 0.21])
        box(e * leg + k, (3.9 + roof) / 2, z - s * 0.3, 0.05, roof - 4.2, 0.08, iron);
    }
    box(0, roof - 0.31, s * 2.2, 2 * leg, 0.6, 0.3, c);
    pipe(c, [-3.5, 1.94, z], [3.5, 1.94, z], 0.055); // steering rod
    pipe(0x3d78a8, [-0.62, 3.05, z], [-0.62, 3.95, z], 0.29);
    box(-1.5, 3.42, z, 0.5, 0.72, 0.5, panel);
    box(0.1, 3.22, z, 0.62, 0.36, 0.5, c);
    box(1.72, 3.2, z, 0.5, 0.3, 0.5, iron);
  }
  for (const e of [-1, 1]) box(e * leg, roof - 0.31, 0, 0.42, 0.6, 4.6, c);
  box(0, roof - 0.56, 0, 2 * leg - 0.3, 0.09, 4.1, black);
  for (const x of [-1.7, -0.6, 0.6, 1.7]) box(x, roof - 0.66, 0, 0.14, 0.16, 4.1, iron);
  box(0, roof - 0.02, 0, 2 * leg, 0.05, 4.3, zinc);
  handrail(
    [
      [-leg, roof, 2.36],
      [leg + 0.4, roof, 2.36],
      [leg + 0.4, roof, -2.36],
      [-leg, roof, -2.36],
    ],
    zinc,
    { toe: false },
  );
  // Engine and generator, cabinets, and exhaust
  box(-0.1, roof + 0.46, 0.1, 3.3, 0.9, 1.7, panel);
  for (let k = 0; k < 5; k++) box(-1.3 + k * 0.6, roof + 0.92, 0.1, 0.34, 0.04, 1.3, iron);
  box(-0.3, roof + 0.4, -1.75, 3.9, 0.76, 0.72, c);
  box(1.95, roof + 0.36, 1.35, 1.1, 0.7, 0.8, iron);
  pipe(iron, [-1.5, roof + 0.9, 0.72], [-1.5, roof + 1.2, 0.72], 0.1);
  // Two drums over the rear legs with the motor between them
  for (const e of [-1, 1]) drum(-leg - 0.05, roof + 0.34, e * 1.35, 0.27, 1.5, true);
  box(-leg - 0.06, roof + 0.32, 0, 0.5, 0.5, 0.9, iron);
  box(-leg - 0.72, roof - 0.1, 0, 0.6, 0.8, 2.9, c);
  ladder(1.15, 0.55, 2.62, 2.7);
  landing(3.1, 4.4, 4.0, 1.78, 2.6);
  box(3.7, 3.5, 2.1, 0.1, 1.0, 0.1, zinc);
  ladder(3.36, 4.0, 2.44, roof - 3.9);
  cab(leg + 0.3, leg + 2.95, roof - 2.24, -0.02, 1.8, 2.3);
  box(leg + 1.35, roof - 2.3, 1.0, 2.6, 0.16, 2.96, c);
  landing(leg + 0.25, leg + 2.6, roof - 2.2, 1.82, 2.5);
  for (const z of [0.05, 1.75]) pipe(c, [leg, roof - 3.1, z], [leg + 1.7, roof - 2.36, z], 0.08);
  antenna(-leg + 0.2, roof, -2.1, 1.1);
  beacon(leg + 0.35, roof + 0.72, 2.3);
  beacon(-leg, roof + 0.72, -2.36);
  return ahead();
}
export const kalmarShc = {
  reach: 2.5,
  wide: 1.62,
  rope: 8.7,
  axles: [-3.85, 0, 3.85],
  track: 2.266,
  wheel: 0.78,
  hub: panel,
  // That of the shuttle, with three pairs of legs
  body: (paint) => body(paint, [-3.85, 0, 3.85]),
};
const four = [-3.85, -1.75, 1.75, 3.85];
export const kalmarSc = {
  ...kalmarShc,
  rope: 14.2,
  axles: four,
  // The same one, taller and with four pairs of wheels
  body: (paint) => body(paint, four, 5.5),
};
