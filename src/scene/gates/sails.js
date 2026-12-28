// Gate under sails: white membranes that rise to a point around each mast, two rows of them.
import * as T from "three";
import { box, cylinder, placed, sign } from "../kit.js";
import { pipe } from "../makers/parts.js";
import { lamps } from "../stage.js";
import { islandAt, lanes, lines } from "./lanes.js";
import { graphite, hatch, island, navy, planter } from "./parts.js";

const white = 0xf6f5ef,
  [wide, deep] = [5, 8.5], // half of a sail
  low = 7.3, // its corners
  sides = 6, // points on each of its four edges
  rings = [0, 0.06, 0.15, 0.29, 0.48, 0.72, 1];
// The points of its edge, from -1 to 1, and how far up each one is out of 1: the cloth rises between
// the corners
const edge = Array.from({ length: 4 * sides }, (_, i) => {
  const s = (2 * (i % sides)) / sides - 1,
    [u, v] = [
      [s, -1],
      [1, s],
      [-s, 1],
      [-1, -s],
    ][Math.floor(i / sides)];
  return [u, v, 0.13 * (1 - s * s)];
});
// A sail with corners at 0, its top at 1 and its edge at -1 and 1, seen from above or from below
function cloth(above) {
  const points = rings.flatMap((r) =>
      edge.flatMap(([u, v, y]) => {
        const far = Math.hypot(u * wide, v * deep),
          // From the ring of the mast, 0.45 m wide, out to the edge
          k = (0.45 / far) * (1 - r) + r;
        return [u * k, y + (1 - y) * (1 - r) ** 2.3 - (above ? 0 : 0.006), v * k];
      }),
    ),
    index = [],
    m = edge.length;
  for (let i = 0; i < rings.length - 1; i++)
    for (let j = 0; j < m; j++) {
      const [a, b] = [i * m + j, i * m + ((j + 1) % m)];
      index.push(...(above ? [a, b + m, a + m, a, b, b + m] : [a, a + m, b + m, a, b + m, b]));
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const [top, belly] = [cloth(true), cloth(false)];

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function sails({ gate, arrow, stop }) {
  const { x, portal, lanes: n } = gate;
  placed(x, portal, 0, () => {
    for (const [i, u] of lines(n).entries())
      for (const e of [-1, 1]) {
        const v = e * deep,
          // One tall and the next one not so much
          high = ((i % (n + 1)) + (e > 0 ? 1 : 0)) % 2 ? 5.4 : 7.4,
          peak = low + high;
        box(u, low, v, wide, high, deep, white, null, top);
        box(u, low, v, wide, high, deep, 0xe3e4dc, null, belly);
        pipe(graphite, [u, 0.3, v], [u, peak + 1.7, v], 0.21);
        box(u, peak + 0.02, v, 1.15, 0.5, 1.15, graphite, null, cylinder);
        box(u, peak + 1.75, v, 0.5, 0.2, 0.5, 0xf05222, null, cylinder);
        box(u, 0.6, v, 0.9, 0.7, 0.9, 0xb9bfbc, null, cylinder);
        // Arms that hold the middle of its edges, with lamps that light it from below
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const y = low + 0.12 * high;
          pipe(graphite, [u, 5.3, v], [u + a * (wide - 0.1), y, v + b * (deep - 0.1)], 0.09);
          box(u + a * 0.45, 5, v + b * 0.45, 0.34, 0.24, 0.34, lamps);
        }
        // Rope along the edge that looks out
        const rope = edge.slice(e < 0 ? 0 : 2 * sides, (e < 0 ? 1 : 3) * sides + 1),
          [p, q] = [edge[2 * sides], edge[3 * sides]];
        if (e > 0) rope.splice(0, rope.length, p, ...edge.slice(2 * sides + 1, 3 * sides), q);
        for (const [k, a] of rope.slice(1).entries())
          pipe(
            0xc9d1d1,
            ...[rope[k], a].map(([s, t, y]) => [u + s * wide, low + y * high, v + t * deep]),
            0.07,
          );
      }
    // Kerbs of the masts at both ends
    for (const e of [-1, 1]) island(e * islandAt(n), -11, 11, 1.5, 0.24);
    planter(0, 0, 4.6, 24, 0.6);
    hatch(-2.6, 2.6, -28, -13.5);
    // The name on a stand before the lanes
    for (const e of [-3.2, 3.2]) box(e, 2.6, -18, 0.24, 5, 0.24, graphite);
    sign("OpenTerminal", 0, 4.4, -18.2, 7.6, 1.5, navy, 0xffffff, Math.PI);
  });
  return lanes({ gate, arrow, stop }, { cab: {}, panel: [6.4, 16], roof: () => 7.7 });
}
