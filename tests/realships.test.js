// The real ships of the scene, without a browser: what draws, the page and the connector give way to
// the little that src/scene/realships.js asks of them.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const three = 'import * as T from "three"; export const',
  stands = {
    "ui/live.js":
      'export const real = true, plan = undefined, zone = "UTC", fleet = { site: { length: 620 }, hulls: new Map() };',
    "scene/stage.js": `${three} scene = new T.Scene(), software = false, V = (...v) => new T.Vector3(...v);`,
    "scene/ships.js": `${three} build = () => new T.Group(), dismantle = (o) => o.removeFromParent();`,
  };
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.document = {
  createElement: () => ({ remove() {} }),
  querySelector: () => ({ append() {} }),
  querySelectorAll: () => [],
};
const { updateReal } = await import("../src/scene/realships.js"),
  { fleet } = await import("../src/ui/live.js"),
  { tags } = await import("../src/ui/tags.js");

test("Un barco que cambia de nombre lejos de la terminal no se lleva los rótulos de los demás", () => {
  const now = 1_797_000_000,
    still = { angle: 0, length: 200, beam: 30, speed: 0, vx: 0, vz: 0, t: now, x: 0, z: 20 },
    names = () => tags.map((o) => o.el.textContent).filter(Boolean),
    frames = (hull) => {
      fleet.hulls.set(2, { ...still, mmsi: 2, z: 300, ...hull });
      for (let i = 0; i < 9; i++) updateReal(now, 0.03, false);
    };
  fleet.hulls.set(1, { ...still, mmsi: 1, name: "ALFA" });
  frames({ name: "BRAVO" });
  assert.deepEqual(names(), ["ALFA", "BRAVO"]);
  frames({ name: "BRAVO", x: 9000 });
  frames({ name: "CHARLIE", x: 9000 });
  assert.deepEqual(names(), ["ALFA"]);
  frames({ name: "CHARLIE" });
  assert.deepEqual(names(), ["ALFA", "CHARLIE"]);
});
