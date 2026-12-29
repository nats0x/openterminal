// The containers of the yard as the scene keeps them, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { waterside } from "../src/model/waterside.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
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
const { container, reefers, resize, skins, storage } = await import("../src/scene/containers.js"),
  { scene } = await import("../src/scene/stage.js");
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

test("Los contenedores que se mueven se dibujan juntos por naviera y forma", () => {
  const eye = new T.PerspectiveCamera(),
    yard = new Set(storage.children);
  // What the camera draws besides the yard, in one call each
  const drawn = () => {
    const list = [];
    scene.updateMatrixWorld();
    scene.onBeforeRender();
    scene.traverseVisible((o) => {
      if (o.isMesh && o.material.map && o.layers.test(eye.layers) && !yard.has(o)) list.push(o);
    });
    return list;
  };
  const others = new Set(drawn()),
    all = Array.from({ length: 120 }, (_, i) => container(i, 2, -i, i % 3, scene));
  for (const [i, m] of all.entries()) m.rotation.y = i / 9;
  resize(all[3], 20, true); // two of 20 ft
  all[4].material = reefers(1);
  all[5].visible = false;
  all[6].material = skins(0, 123); // with its own number
  scene.remove(all[7]);
  const list = drawn().filter((o) => !others.has(o)),
    alone = list.filter((o) => !o.isInstancedMesh);
  // Three carriers, the two of 20 ft, the reefer and the one with its number
  assert.equal(list.length, 6);
  assert.deepEqual(
    alone.map((o) => all.indexOf(o)),
    [6],
  );
  const many = list.filter((o) => o.isInstancedMesh),
    at = new T.Matrix4(),
    // Whether the instance i of a mesh is where a container is
    there = (o, i, m) => {
      o.getMatrixAt(i, at);
      return at.elements.every((v, k) => Math.abs(v - m.matrixWorld.elements[k]) < 1e-4);
    };
  assert.equal(
    many.reduce((n, o) => n + o.count, 0),
    all.length - 3,
  );
  for (const m of all) {
    if ([all[5], all[6], all[7]].includes(m)) continue;
    const corners = m.geometry.attributes.position.count,
      own = many.find(
        (o) => o.material === m.material && o.geometry.attributes.position.count === corners,
      );
    assert.ok(own?.castShadow && own.receiveShadow);
    assert.ok(
      Array.from({ length: own.count }, (_, i) => there(own, i, m)).includes(true),
      `el ${all.indexOf(m)} no está en su sitio`,
    );
  }
  // One that changes its skin goes to the other group, and none is left where it was.
  all[8].material = reefers(1);
  all[4].visible = false;
  const cold = drawn().find((o) => o.isInstancedMesh && o.material === reefers(1));
  assert.equal(cold.count, 1);
  assert.ok(there(cold, 0, all[8]));
});
