// What the equipment from outside leaves behind when it goes, with a stand-in for the quay crane.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

const stands = {
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/containers.js": `import * as T from "three"; export const skins = () => new T.Material(),
    container = () => new T.Mesh();`,
  "scene/sts.js": `import * as T from "three"; export const gone = [], trolley = () => () => {},
    crane = () => { const face = { map: { dispose: () => gone.push("map") }, dispose: () => gone.push("face") };
      return { g: new T.Group(), raise() {}, face }; };`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.Path2D = class {};
const pen = new Proxy({}, { get: (_, key) => () => (key === "measureText" ? { width: 1 } : pen) });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { kindOf, outsider, typeNames } = await import("../src/scene/outsiders.js"),
  { gone } = await import("../src/scene/sts.js"),
  { scene } = await import("../src/scene/stage.js");

test("Una grúa de fuera que se va se lleva su número, y las de patio comparten su pórtico", () => {
  const shapes = () => {
    const unit = { id: "R", type: "RTG" },
      body = outsider(unit),
      g = scene.children.find((o) => o.userData.unit === unit),
      seen = new Set();
    g.traverse((m) => m.isMesh && !m.isInstancedMesh && seen.add(m.geometry));
    body.remove();
    return [...seen];
  };
  const [first, second] = [shapes(), shapes()];
  assert.equal(first.length, 1);
  assert.deepEqual(
    first.map((g) => g.uuid),
    second.map((g) => g.uuid),
  );
  outsider({ id: "S", type: "STS" }).remove();
  assert.deepEqual(gone, ["map", "face"]);
  assert.equal(scene.children.filter((o) => o.userData.unit).length, 0);
});
test("Un tipo que no existe se ve como un poste, se llame como se llame", () => {
  const post = kindOf(undefined);
  for (const type of ["UFO", "constructor", "toString", "__proto__"]) {
    assert.equal(kindOf(type), post, type);
    assert.equal(typeNames[type], undefined, type);
  }
});
