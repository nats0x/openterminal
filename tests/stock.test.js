// The containers of the yard as the scene keeps them, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { waterside } from "../src/model/waterside.js";

const stands = {
  "ui/live.js": "export const real = false, plan = undefined, fleet = null;",
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v), r = { shadowMap: {} },
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: V(0, 1, 0) } };`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.Path2D = class {
  addPath() {}
};
const data = new Uint8ClampedArray(2 ** 24);
const ink = new Proxy(
  {},
  { get: () => () => ({ width: 99, data, addColorStop() {} }), set: () => true },
);
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
globalThis.openterminalPlan = waterside();
const { storage } = await import("../src/scene/containers.js");
await import("../src/scene/blocks.js");
await import("../src/scene/zones.js");

test("Entre los contenedores del patio no se cuelan las cajas que adornan los edificios", () => {
  let n = 0;
  for (const { userData } of storage.children)
    for (const c of userData.inventory) {
      assert.ok(c?.position, "una caja sin número ni sitio");
      n++;
    }
  assert.ok(n > 5000, String(n));
});
