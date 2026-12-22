import assert from "node:assert/strict";
import test from "node:test";
import { preset, terminal } from "../src/model/layout.js";
import { cycleSeconds, idleRtg, laneRtg, stacked, stationRtg } from "../src/model/sim.js";

const G = terminal(preset()),
  blocks = G.blocks.filter((b) => b.use === "stack"),
  stops = [26, -26];
const cases = {
  "grúa de muelle": (t) => laneRtg(t, stops, { trucks: 2, boxes: 1 }),
  "grúa de muelle, doble remolque": (t) => laneRtg(t, stops, { trucks: 2, boxes: 2 }),
  "puerta cada 150 s": (t) => stationRtg(t, 150, stops),
  "puerta cada 300 s": (t) => stationRtg(t, 300, stops),
  "sin órdenes": (t) => idleRtg(t, stops),
};

test("Cada RTG tiene otra bahía a la que ir dentro de su bloque", () => {
  for (const b of blocks) {
    assert.ok(b.stops.length > 0, b.name);
    for (const dx of b.stops) assert.ok(dx && b.bays.some((x) => Math.abs(x - b.x - dx) < 1e-6));
  }
});

for (const [name, at] of Object.entries(cases))
  test(`RTG, ${name}: recorre el bloque sin saltos ni exceso de velocidad`, () => {
    const dt = 0.05,
      seen = new Set();
    let a = at(-700);
    for (let t = -700 + dt; t < 2000; t += dt) {
      const b = at(t);
      seen.add(Math.round(b.dx));
      assert.ok(Math.abs(b.dx - a.dx) / dt < 2.6, `pórtico en ${t.toFixed(1)}`);
      assert.ok(Math.abs(b.trolley - a.trolley) / dt < 2, `carro en ${t.toFixed(1)}`);
      assert.ok(Math.abs(b.height - a.height) / dt < 1.2, `gancho en ${t.toFixed(1)}`);
      // It only travels with the spreader up over the truck lane.
      if (Math.abs(b.dx - a.dx) > 1e-9)
        assert.ok(Math.abs(b.trolley) < 1e-6 && b.height > 10.4, `traslado en ${t.toFixed(1)}`);
      b.moved.forEach((m, i) => {
        const o = a.moved[i];
        assert.ok(Math.hypot(m.row - o.row, m.y - o.y) < 0.2, `carga en ${t.toFixed(1)}`);
        if (!m.held) assert.ok(m.y === stacked && [6.5, 9.5].includes(m.row));
      });
      a = b;
    }
    assert.ok(seen.has(26) && seen.has(-26));
  });

test("La RTG está en su sitio mientras atiende a un camión", () => {
  for (let t = 0; t < 10 * cycleSeconds; t += 0.25) {
    const s = t % cycleSeconds,
      u = t % (2 * cycleSeconds);
    // One truck to unload and one to load, every two cycles
    if (u >= 89 && u <= 270) assert.equal(laneRtg(t, stops, { trucks: 2, boxes: 1 }).dx, 0);
    if (s <= 87) assert.equal(stationRtg(t, 150, stops).dx, 0);
  }
});
