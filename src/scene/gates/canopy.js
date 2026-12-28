// Gate under one great roof that rises over every lane, on columns with branches, with glass booths.
import * as T from "three";
import { beam, box, cylinder } from "../kit.js";
import { lamps } from "../stage.js";
import { lanes, timber } from "./lanes.js";
import { graphite, hatch, ivory, navy, planter } from "./parts.js";

const deep = 19; // from the middle of the roof to each edge along Z

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function canopy({ gate, sign, arrow, stop }) {
  const { x: gx, portal: P, width } = gate,
    w = width / 2;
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
    for (let k = 0; k < gate.lanes; k++) {
      const x = gate.lane(d, k),
        mid = x + d * 4.1;
      planter(mid, P - 9.2 * d, 2.4, 5, 0.6);
      tree(mid, P - 5.2 * d, gx, P, roof);
      tree(mid, P + 6.6 * d, gx, P, roof);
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
  return lanes({ gate, arrow, stop }, { cab: {}, panel: [6.9, 15.5], roof });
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
      beam([gx + u, roof(u, v) - 0.47, P + v], [gx + u, roof(u, q) - 0.47, P + q], 0.2, timber);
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
