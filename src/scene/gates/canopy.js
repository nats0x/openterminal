// Gate under one great roof that rises over every lane, on columns with branches, with glass booths.
import * as T from "three";
import { t } from "../../i18n/index.js";
import { beam, box, cylinder, strip } from "../kit.js";
import { addLight } from "../light.js";
import { black } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  barrier,
  bollard,
  clear,
  graphite,
  hatch,
  island,
  ivory,
  led,
  navy,
  person,
  planter,
  screen,
  teal,
} from "./parts.js";

const side = 3.5, // from the middle of a lane to its booth, on the side of the driver
  deep = 19, // from the middle of the roof to each edge along Z
  wood = 0xc79a69;

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function canopy({ G, sign, arrow, stop }) {
  const { x: gx, portal: P, width, lanes } = G.gate,
    w = width / 2,
    gates = [];
  // Height of the roof over a point, from the middle of the gate. Its waves rise over the lanes.
  const roof = (u, v) => {
    const far = Math.abs(u) - 5.9, // from the column nearest to the middle
      wave = far < 0 ? (Math.PI * far) / 5.9 : (Math.PI * far) / 5;
    return (
      8 +
      0.95 * (1 - Math.cos(wave)) +
      1.5 * (1 - (u / (w + 5)) ** 2) +
      1.9 * (v / deep) ** 2 * (v < 0 ? 1.25 : 0.7)
    );
  };
  shell(gx, P, w + 5, roof);
  for (const d of [-1, 1])
    for (let k = 0; k < lanes; k++) {
      const x = G.gate.lane(d, k),
        at = x + d * side,
        mid = x + d * 4.1;
      for (const e of [-2, 2]) strip(x + e, P - 11, 0.16, 48);
      for (const z of [-44, -26, 19]) arrow(x, P + z, d > 0 ? 0 : Math.PI);
      strip(x, P + 7.4 * d, 3.8, 0.5);
      island(mid, P - 14 * d, P + 11.5 * d, 3.5, 0.24);
      booth(at, P + 1.6 * d, d);
      for (const e of [-1.2, 1.2]) for (const z of [-13, 10.6]) bollard(mid + e, P + z * d);
      planter(mid, P - 9.2 * d, 2.4, 5, 0.6);
      tree(mid, P - 5.2 * d, gx, P, roof);
      tree(mid, P + 6.6 * d, gx, P, roof);
      gates.push({ ...barrier(x, P + 9 * d, d, 2.9, stop), d, k });
      led(
        t(d > 0 ? "ENTRADA {n}" : "SALIDA {n}", { n: k + 1 }),
        x + d * 0.8,
        6.9,
        P - 15.5 * d,
        4.2,
        0.95,
        d > 0 ? Math.PI : 0,
        0xffffff,
      );
      led("↓", x - d * 1.9, 6.9, P - 15.5 * d, 0.95, 0.95, d > 0 ? Math.PI : 0, 0x5dff9b);
      for (const e of [-1.9, 2.4])
        beam(
          [x + d * e, 7.3, P - 15.4 * d],
          [x + d * e, roof(x + d * e - gx, -15.4 * d), P - 15.4 * d],
          0.08,
          graphite,
        );
      // Faint, because the roof takes it too
      for (const z of [-10, 8]) addLight(x, P + z, 22, true, 0.55);
      // Lamps that hang from the wood over the lane
      for (const z of [-10, -3.5, 3.5, 10])
        box(x, roof(x - gx, z) - 0.62, P + z, 0.2, 0.08, 3.4, lamps);
    }
  planter(gx, P, 4.6, 24, 0.6);
  hatch(gx - 2.6, gx + 2.6, P - 26, P - 13.5);
  // The name stands on the edge of the roof.
  const front = P - deep - 0.7;
  sign("OpenTerminal", gx, roof(0, -deep) + 1.5, front, 17, 2.5, navy, 0xffffff, Math.PI);
  for (const e of [-7, 7]) box(gx + e, roof(0, -deep) + 0.4, front + 0.35, 0.2, 1.6, 0.2, graphite);
  return gates;
}
// Column on an island whose four arms open up to the roof
function tree(x, z, gx, P, roof) {
  box(x, 0.45, z, 0.95, 0.5, 0.95, graphite, null, cylinder);
  box(x, 2.8, z, 0.46, 5, 0.46, ivory, null, cylinder);
  for (const [u, v] of [
    [-2.9, -2.7],
    [2.9, -2.7],
    [-2.9, 2.7],
    [2.9, 2.7],
  ]) {
    const m = beam([x, 5.1, z], [x + u, roof(x + u - gx, z + v - P) - 0.4, z + v], 0.25, ivory);
    m.geometry = cylinder;
  }
}
// Booth of glass with somebody at work inside. Its window looks to the lane, on the side of -d.
function booth(x, z, d) {
  const [w, l, floor] = [2, 4.4, 0.42],
    face = x - d * (w / 2);
  box(x, floor - 0.08, z, w + 0.3, 0.26, l + 0.3, graphite);
  box(x, floor + 0.45, z, w, 0.8, l, ivory);
  box(face - d * 0.02, floor + 0.45, z, 0.03, 0.12, l, teal);
  box(x, floor + 1.68, z, w - 0.06, 1.66, l - 0.06, clear);
  for (const e of [-1, 1])
    for (const f of [-1, -0.33, 0.33, 1])
      box(x + (e * w) / 2, floor + 1.68, z + (f * (l - 0.08)) / 2, 0.08, 1.7, 0.08, graphite);
  // Roof that flies over the window, with its light
  box(x - d * 0.25, floor + 2.62, z, w + 0.9, 0.2, l + 0.9, ivory);
  box(x - d * 0.25, floor + 2.5, z, w + 0.7, 0.06, l + 0.7, wood);
  box(x, floor + 2.44, z, 0.5, 0.05, l - 1, lamps);
  box(x + d * 0.3, floor + 2.95, z + 0.6, 0.9, 0.5, 1.1, 0xc9d1d1);
  // Inside: a desk with two screens, a chair and whoever is on duty
  box(face + d * 0.42, floor + 0.92, z, 0.6, 0.07, 3.2, wood);
  for (const e of [-0.75, 0.5]) {
    box(face + d * 0.42, floor + 1.22, z + e, 0.05, 0.4, 0.62, black);
    box(face + d * 0.46, floor + 1.22, z + e, 0.03, 0.33, 0.54, screen);
  }
  box(x + d * 0.35, floor + 0.75, z - 0.2, 0.5, 0.7, 0.5, black);
  person(x + d * 0.3, floor - 0.02, z - 0.2, (-d * Math.PI) / 2, 0x2f6f9a);
}
// The roof: a skin of pale metal above and slats of wood below, which follow roof(u, v), with light
// along its edge
function shell(gx, P, half, roof) {
  const nx = Math.round((2 * half) / 1.25),
    nz = 14,
    at = (i, j) => [((i / nx) * 2 - 1) * half, ((j / nz) * 2 - 1) * deep];
  // Surface of the cells that keep() takes, `down` metres under the roof
  const skin = (down, keep, up) => {
    const points = [];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        if (!keep(i, j)) continue;
        const [a, b, c, e] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)].map(
          ([u, v]) => [gx + u, roof(u, v) - down, P + v],
        );
        points.push(...(up ? [a, e, c, a, c, b] : [a, c, e, a, b, c]).flat());
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    g.setAttribute(
      "uv",
      new T.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2),
    );
    g.computeVertexNormals();
    g.setIndex([...Array(points.length / 3).keys()]);
    return g;
  };
  const put = (g, c) => box(0, 0, 0, 1, 1, 1, c, null, g);
  // Strips of glass over the middle of each lane let the day in.
  const glazed = (i, j) => {
    const far = Math.abs(at(i + 0.5, 0)[0]) - 10.9;
    return far > -1 && Math.abs(far - 10 * Math.round(far / 10)) < 0.9 && j > 1 && j < nz - 2;
  };
  put(
    skin(0, (i, j) => !glazed(i, j), true),
    0xe6ebea,
  );
  put(skin(-0.02, glazed, true), 0x5f93a6);
  put(
    skin(0.42, () => true, false),
    0xa1744a,
  );
  for (let i = 0; i <= nx; i++)
    for (let j = 0; j < nz; j++) {
      const [u, v] = at(i, j),
        [, q] = at(i, j + 1);
      beam([gx + u, roof(u, v) - 0.47, P + v], [gx + u, roof(u, q) - 0.47, P + q], 0.2, wood);
      // Raised seams of the metal above
      if (i % 2 === 0)
        beam(
          [gx + u, roof(u, v) + 0.02, P + v],
          [gx + u, roof(u, q) + 0.02, P + q],
          0.08,
          0xcfd7d7,
        );
    }
  // Edge all around, with a line of light in its lower part
  const rim = [
    ...Array.from({ length: nx }, (_, i) => [at(i, 0), at(i + 1, 0)]),
    ...Array.from({ length: nx }, (_, i) => [at(i, nz), at(i + 1, nz)]),
    ...Array.from({ length: nz }, (_, j) => [at(0, j), at(0, j + 1)]),
    ...Array.from({ length: nz }, (_, j) => [at(nx, j), at(nx, j + 1)]),
  ];
  for (const [[u, v], [p, q]] of rim) {
    beam([gx + u, roof(u, v) - 0.2, P + v], [gx + p, roof(p, q) - 0.2, P + q], 0.52, ivory);
    beam([gx + u, roof(u, v) - 0.53, P + v], [gx + p, roof(p, q) - 0.53, P + q], 0.12, lamps);
  }
}
