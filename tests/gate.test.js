import assert from "node:assert/strict";
import test from "node:test";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import { dispatch } from "../src/model/traffic.js";

const hourly = (stations) => stations.reduce((a, s) => a + 3600 / s.period, 0);

test("La puerta de la plantilla atiende a todos los bloques libres", () => {
  const G = terminal(preset()),
    { stations } = dispatch(G);
  assert.equal(stations.length, G.service.length);
  assert.equal(hourly(stations), 24 * G.service.length);
});

test("Un plano guardado con dos carriles también gana camiones", () => {
  // The previous version stopped at 240 per hour. Muelle 2 would take three of the blocks.
  const plan = Object.assign(preset(), { side: false, gate: { x: 0, lanes: 2 } });
  assert.ok(hourly(dispatch(terminal(validate(repair(plan)))).stations) >= 264);
});

test("Una terminal grande mueve más de 500 camiones por hora y reparte los carriles", () => {
  const plan = Object.assign(preset(), { quay: 1600, bands: 12, gate: { x: 0, lanes: 4 } });
  plan.cols = Array(bestColumns(plan)).fill(1);
  const { stations } = dispatch(terminal(validate(repair(plan))));
  assert.ok(hourly(stations) >= 500, `${hourly(stations)} camiones por hora`);
  const use = [0, 1, 2, 3].map((k) => hourly(stations.filter((s) => s.lane === k)));
  assert.ok(Math.max(...use) - Math.min(...use) <= 48, use.join());
});
