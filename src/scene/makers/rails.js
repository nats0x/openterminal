// What the automatic cranes on rails share
import * as T from "three";
import { beam, box, cylinder, polished, yellow } from "../kit.js";
import { black, floor, handrail, panel, pipe, prismZ, stairs, zinc } from "./parts.js";

const disc = new T.CylinderGeometry(0.5, 0.5, 1, 10);
// Bogie of four steel wheels on the rail, centred at x, z, with a buffer towards d. The side
// plates only cover the top of the wheels, and each one shows the cap of its axle.
export function railBogie(x, z, c, d, buffer = c) {
  for (const w of [-1.35, -0.55, 0.55, 1.35]) {
    box(x + w, 0.52, z, 0.72, 0.44, 0.72, polished, null, disc).rotation.x = Math.PI / 2;
    box(x + w, 0.52, z, 0.26, 0.52, 0.26, yellow, null, disc).rotation.x = Math.PI / 2;
  }
  for (const k of [-0.95, 0.95])
    prismZ(c, z - 0.27, z + 0.27, [
      [x + k - 0.85, 0.68],
      [x + k + 0.85, 0.68],
      [x + k + 0.8, 0.88],
      [x + k + 0.3, 1.18],
      [x + k - 0.3, 1.18],
      [x + k - 0.8, 0.88],
    ]);
  prismZ(c, z - 0.34, z + 0.34, [
    [x - 1.25, 1.1],
    [x + 1.25, 1.1],
    [x + 1.15, 1.5],
    [x + 0.45, 1.85],
    [x - 0.45, 1.85],
    [x - 1.15, 1.5],
  ]);
  pipe(buffer, [x + d * 1.7, 0.95, z], [x + d * 2.75, 0.95, z], 0.13);
  pipe(black, [x + d * 2.75, 0.95, z], [x + d * 3.0, 0.95, z], 0.21);
  box(x + d * 1.72, 0.9, z, 0.28, 0.5, 0.5, c);
}
// Cameras, laser scanners and floodlights that look down from the trolley, in place of the driver
export function eyes(x, y, z) {
  box(x, y, z, 0.42, 0.34, 0.5, panel);
  box(x, y - 0.24, z, 0.26, 0.16, 0.26, 0x1c5a78, null, cylinder);
}
// Tower of n short flights that climb from y, `rise` metres each, by the corner of a crane. It is
// centred at x, z and `out` is the way out of the crane on Z.
export function stairTower(x, y, z, out, rise, n, c = zinc) {
  for (let i = 0; i < n; i++) {
    const d = i % 2 ? -1 : 1,
      top = y + (i + 1) * rise;
    stairs([x - d * 0.9, top - rise, z], [x + d * 0.9, top, z], 0.7, c);
    floor(x + d * 1.4, top, z, 1.1, 0.95, c);
    handrail(
      [
        [x + d * 0.92, top, z + out * 0.45],
        [x + d * 1.92, top, z + out * 0.45],
        [x + d * 1.92, top, z - out * 0.42],
      ],
      c,
      { every: 1.2, toe: false },
    );
    beam([x + d * 0.75, top - 0.9, z - out * 0.8], [x + d * 1.4, top - 0.08, z], 0.08, c);
  }
}
