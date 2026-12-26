// The map with the distance to the land that the shader of the water reads
import assert from "node:assert/strict";
import test from "node:test";
import { preset, terminal } from "../src/model/layout.js";
import { compose, shapes } from "../src/model/shapes.js";
import { shoreMap } from "../src/model/shore.js";
import { angled, ashore, fenced } from "./outlines.js";

// What the graphics card gives at x, z: the four nearest values, mixed, and those of the edge outside
function read({ x: x0, z: z0, step, cols, rows, data, from, to }, x, z) {
  const [u, v] = [(x - x0) / step - 0.5, (z - z0) / step - 0.5],
    at = (i, k) =>
      data[Math.min(cols - 1, Math.max(0, i)) + cols * Math.min(rows - 1, Math.max(0, k))] / 255,
    [i, k] = [Math.floor(u), Math.floor(v)],
    [f, g] = [u - i, v - k];
  const value =
    (at(i, k) * (1 - f) + at(i + 1, k) * f) * (1 - g) +
    (at(i, k + 1) * (1 - f) + at(i + 1, k + 1) * f) * g;
  return Math.max(0, from + value * (to - from));
}
const plans = {
  "la de ejemplo": preset(),
  "una dársena": compose(shapes.dock()),
  "un muelle en bisel": compose(angled["en bisel"]()),
  "un muelle que vuelve hacia atrás": compose(angled["que vuelve hacia atrás"]()),
  "una de cinco kilómetros": compose(angled["de cinco kilómetros"]()),
  "una con los dos lados hasta la valla": fenced["con los dos lados"](),
  "una que se abre hasta la valla": fenced["que se abre hacia tierra"](),
};
for (const [name, plan] of Object.entries(plans))
  test(`El agua sabe a cuántos metros está la tierra: ${name}`, () => {
    const G = terminal(plan),
      map = shoreMap(G);
    assert.equal(map.data.length, map.cols * map.rows);
    assert.ok(map.data.length < 3e6, `${map.data.length} puntos`);
    const side = G.side ? { ...G, half: G.half + 45 } : G;
    let seen = 0;
    for (let i = 0; i < 4000; i++) {
      // Points all over the terminal and 300 m around it, the same ones every time
      const x = (((i * 0.754877666) % 1) - 0.5) * (2 * G.half + 600),
        z = G.gate.fence + 60 + ((i * 0.569840291) % 1) * (300 - G.gate.fence),
        far = ashore(side, x, z);
      if (far < 0 || (G.side && Math.abs(x) > G.half)) continue;
      seen++;
      const said = read(map, x, z);
      if (far > map.to) assert.ok(said > map.to - 1, `a ${far} m dice ${said}`);
      // Close to the wall, where the water darkens, it is finer.
      else assert.ok(Math.abs(said - far) < (far < 12 ? 1 : 2.4), `en ${x}, ${z}: ${said}, ${far}`);
    }
    assert.ok(seen > 500, `${seen}`);
  });
