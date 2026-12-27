import * as T from "three";
import { t } from "../../i18n/index.js";
import { addLight } from "../light.js";

const navy = 0x123752,
  glass = 0x295469,
  white = 0xe7eeed,
  steel = 0x597282,
  asphalt = 0x354858,
  teal = 0x119689;
const crown = new T.DodecahedronGeometry(0.5);
// Offices on each side of the gate, where the plan leaves room for them. With a style, zones.js draws the building.
export function offices({ G, box, cylinder, sign, strip, lamps }) {
  const { x: gx, portal: P, width: W } = G.gate,
    w = W / 2;
  // Four floors of glass with their name over the door
  const block = (x, d) => {
    box(x, 7.65, P, 43, 15, 24, white);
    for (let floor = 0; floor < 4; floor++) {
      const y = 2.3 + floor * 3.65;
      box(x, y, P, 43.25, 2.75, 24.3, glass);
      box(x, y + 1.57, P, 45, 0.4, 25.9, white);
      for (let i = -20; i <= 20; i += 4)
        for (const f of [-1, 1]) box(x + i, y, P + f * 12.23, 0.2, 2.85, 0.35, steel);
      // A few offices stay lit at night.
      for (let i = -18; i <= 18; i += 4)
        if ((i * 7 + floor * 5 + d) % 3 === 0)
          for (const f of [-1, 1]) box(x + i, y, P + f * 12.2, 3.2, 1.9, 0.1, lamps);
    }
    box(x, 15.3, P, 45.1, 0.6, 26, teal);
    box(x, 16.75, P + 1, 15, 2.4, 12, steel);
    box(x, 4.5, P - 15, 17, 0.55, 7, navy);
    for (const i of [-7, 7]) box(x + i, 2.2, P - 17, 0.32, 4.4, 0.32, white);
    // Light box that stands clear of the floor slabs, which reach P - 12.95.
    box(x, 11.4, P - 12.7, 23.5, 3.7, 1.1, white);
    sign(
      t(d < 0 ? "CONTROL DE ACCESOS" : "OPERACIONES"),
      x,
      11.4,
      P - 13.27,
      23,
      3.2,
      navy,
      white,
      Math.PI,
    );
  };
  for (const d of G.offices) {
    const x = gx + d * (w + 38);
    // A building with a style brings its own ground.
    if (!G.plan.offices) {
      box(x, 0.18, P, 61, 0.35, 55, 0xb3bfc0);
      block(x, d);
    }
    // Visitor parking and planted verge.
    box(x, 0.055, P - 42, 60, 0.09, 22, asphalt);
    for (let j = -9; j <= 9; j++) strip(x + j * 3, P - 37, 0.12, 5.6);
    for (let j = -8; j <= 8; j += 1)
      if ((j * j + 3) % 4) {
        const c = [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b][(j + 8) % 4];
        box(x + j * 3 + 1.5, 0.75, P - 37, 1.8, 0.7, 4.3, c);
        for (const u of [-0.75, 0.75])
          for (const v of [-1.35, 1.35])
            box(
              x + j * 3 + 1.5 + u,
              0.41,
              P - 37 + v,
              0.64,
              0.24,
              0.64,
              0x14191d,
              null,
              cylinder,
            ).rotation.z = Math.PI / 2;
        box(x + j * 3 + 1.5, 1.35, P - 36.8, 1.6, 0.7, 2.3, 0x1b2c38);
      }
    box(x, 0.31, P - 24, 56, 0.58, 4.8, 0x557962);
    for (let j = -3; j <= 3; j++) {
      const u = x + j * 8;
      box(u, 2, P - 24, 0.35, 4, 0.35, 0x6a4830, null, cylinder);
      box(u, 4.45, P - 24, 4.5, 5.2, 4.5, 0x42715a, null, crown);
    }
    for (const u of [-22, 22]) addLight(x + u, P - 34, 34);
  }
}
