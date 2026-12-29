// The surroundings of the terminal of several quays, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";

const stands = {
  "ui/live.js": `import { waterside } from "../model/waterside.js";
    export const real = false, plan = waterside(), fleet = null, zone = "Europe/Madrid";`,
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
  { boulder } = await import("../src/scene/rocks.js"),
  { around } = await import("../src/scene/around.js"),
  { G } = await import("../src/scene/plan.js"),
  { viaductHalf } = await import("../src/model/viaduct.js");

test("Todo el césped del puerto que da al agua tiene rocas delante", () => {
  const rocks = [],
    m = new T.Matrix4(),
    { position } = boulder.attributes;
  for (const o of scene.children)
    if (o.isInstancedMesh && o.geometry.attributes.position.count === position.count)
      if (o.geometry.type === boulder.type)
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          rocks.push([m.elements[12], m.elements[14]]);
        }
  const { fence: F, x: gx } = G.gate,
    [left, right] = [-G.half - 14, G.half + 14 + (G.side ? 45 : 0)],
    bare = [],
    look = (x, z) => {
      if (!rocks.some(([a, b]) => Math.hypot(a - x, b - z) < 3.6))
        bare.push([x, z].map(Math.round));
    };
  // Along the back, but for the bridge and the plots with a quay of their own
  for (let x = left; x <= right; x += 2) {
    const quay = around.shore.some(
      (p) => Math.abs(x - p.x) < 32 && ["boatyard", "gravel", "sailing", "market"].includes(p.kind),
    );
    if (Math.abs(x - gx) > 22 && !quay) look(x, G.shore);
  }
  // and along the right side, but under the viaduct to the city
  const under = (z) => around.viaduct && Math.abs(z - G.front) < viaductHalf;
  for (let z = G.shore; z <= F; z += 2) if (!under(z)) look(right, z);
  for (let x = G.half + 3; x <= right; x += 2) look(x, F);
  assert.ok(rocks.length > 1000);
  assert.deepEqual(bare, []);
});
