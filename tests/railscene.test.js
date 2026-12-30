// Drawing of the trains of a terminal with one track, without a browser
import assert from "node:assert/strict";
import test from "node:test";
import { draw, preset } from "../src/model/layout.js";
import { trains } from "../src/model/rail.ts";
import { registerHooks } from "./hooks.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; export const crate = new T.BoxGeometry(),
    palettes = Array.from({ length: 8 }, () => new T.MeshBasicMaterial()), reefers = () => {};`,
  "scene/ground.js": "export const asphalt = 1, concrete = 2;",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.openterminalPlan = draw({ ...preset(), rail: 1 });
// A canvas that takes everything and draws nothing
const pen = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
globalThis.Path2D = class {};
const { railway } = await import("../src/scene/rail.js");

test("Con una sola vía, la página se puede abrir entre un tren y el siguiente", () => {
  const { site, bodies } = railway,
    wagons = bodies.at(-1);
  assert.equal(site.tracks, 1);
  let t = Date.UTC(2026, 11, 24, 12) / 1000;
  while (trains(site, t).length) t += 10;
  railway.update(t);
  assert.equal(wagons.count, 0);
  while (!trains(site, t).length) t += 10;
  railway.update(t);
  assert.equal(wagons.count, site.wagons);
});
test("Con una sola vía, el tren en marcha lleva la locomotora delante y sus vagones detrás", () => {
  for (let turn = 1000; turn < 1006; turn++) {
    const [engine, ...rest] = railway.stock(turn),
      wagons = rest.filter(([, , , , colour]) => colour !== undefined).map(([, x]) => x);
    assert.equal(engine[1], 0);
    assert.equal(wagons.length, railway.site.wagons);
    assert.ok(rest.every(([mesh, x]) => mesh.isMesh && x < -11));
    // Nothing overlaps.
    for (let i = 1; i < wagons.length; i++) assert.ok(wagons[i - 1] - wagons[i] > 14);
  }
});
