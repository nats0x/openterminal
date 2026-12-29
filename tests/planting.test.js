// What stands around the terminal of the demo, without a browser: no tree on a road or on the tracks
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";

const stands = {
  "ui/live.js": `import { rotterdam } from "../model/rotterdam.js";
    export const real = false, plan = rotterdam(), fleet = null, zone = "Europe/Madrid";`,
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: new T.Vector3() } },
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; export const crate = new T.BoxGeometry(),
    palettes = Array.from({ length: 8 }, () => new T.MeshBasicMaterial());`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
const painted = { width: 99, data: new Uint8ClampedArray(4 * 512 * 512), addColorStop() {} },
  ink = new Proxy({}, { get: () => () => painted, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
globalThis.Path2D = class {};
globalThis.__DEMO__ = false;
await import("../src/scene/surroundings.js");
const { scene } = await import("../src/scene/stage.js"),
  { G } = await import("../src/scene/plan.js"),
  m = new T.Matrix4(),
  trees = [];
for (const o of scene.children)
  if (o.isInstancedMesh && ["round", "pine", "cypress"].includes(o.name))
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m);
      const [x, y, z] = m.elements.slice(12);
      // Those of the port area, and not on the hill of the tunnel
      if (Math.abs(x) < G.half + 14 && z > G.shore && z < G.gate.fence && y < 1) trees.push([x, z]);
    }
const none = (list) =>
  assert.deepEqual(
    list.map((p) => p.map(Math.round)),
    [],
  );

test("Ningún árbol está en las vías", () => {
  assert.ok(trees.length > 250);
  none(trees.filter(([x]) => G.rail.lineX.some((u) => Math.abs(x - u) < 3)));
});
test("Ningún árbol está en la avenida ni donde se abre hacia los carriles de la puerta", () => {
  const { bridge, x: gx, portal, width } = G.gate;
  none(
    trees.filter(([x, z]) => {
      const t = Math.min(1, Math.max(0, (z - portal + 124) / 64)),
        half = 10 + (width / 2 - 10) * t;
      return Math.abs(x - (t ? gx : bridge)) < half + 1;
    }),
  );
});
test("No hay dos árboles en el mismo sitio", () => {
  none(
    trees.filter(([x, z], i) => trees.slice(i + 1).some(([u, w]) => Math.hypot(x - u, z - w) < 2)),
  );
});
