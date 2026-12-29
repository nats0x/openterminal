// The buildings at any size that a zone can have, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { sizeOf, styles } from "../src/model/buildings.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; export const crate = new T.BoxGeometry(),
    palettes = Array.from({ length: 8 }, () => new T.MeshBasicMaterial());`,
  "scene/surroundings.js": "export const windows = [];",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
const ink = new Proxy({}, { get: () => () => ({ width: 99, addColorStop() {} }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { scene } = await import("../src/scene/stage.js"),
  { flush } = await import("../src/scene/kit.js"),
  { building, finish, formats } = await import("../src/scene/buildings/index.js"),
  { charging, docked } = await import("../src/scene/buildings/site.js");

const m = new T.Matrix4(),
  piece = new T.Box3(),
  sizes = [
    [6, 6, 3],
    [6, 60, 40],
    [20, 14, 4],
    [30, 26, 6],
    [34, 60, 9],
    [60, 47, 19],
    [90, 24, 40],
    [140, 56, 14],
    [250, 200, 25],
    [800, 60, 12],
  ];
for (const style of styles) {
  // In the smallest plot that it takes, in its usual one and with several in a row
  const [W, D, H] = sizeOf(style),
    own = [formats[style][1], [W, D, H], [3.2 * W, D, H], [W, D, 3], [D, W, H]];
  test(`Un edificio «${style}» cabe en su zona a cualquier tamaño, sin piezas de más`, () => {
    for (const [w, d, h] of [...sizes, ...own]) {
      const what = `${w} × ${d} × ${h}`;
      docked.length = charging.length = 0;
      scene.clear();
      building(style, { name: "Edificio", x: 40, z: -300, w, d, h });
      flush();
      finish();
      let count = 0;
      for (const o of scene.children) {
        o.geometry.computeBoundingBox();
        for (let i = 0; i < (o.count ?? 1); i++) {
          if (o.isInstancedMesh) o.getMatrixAt(i, m);
          else m.identity();
          piece.copy(o.geometry.boundingBox).applyMatrix4(m);
          count += o.isInstancedMesh ? 1 : 0;
          const { min, max } = piece;
          assert.ok(
            [...min.toArray(), ...max.toArray()].every(Number.isFinite),
            `${what}, sin sitio`,
          );
          const out = Math.max(
            40 - w / 2 - min.x,
            max.x - 40 - w / 2,
            -300 - d / 2 - min.z,
            max.z + 300 - d / 2,
          );
          assert.ok(
            out < 0.8,
            `${what}: se sale ${out.toFixed(1)} m en ${min.toArray().map((v) => v.toFixed(1))}`,
          );
          assert.ok(max.y < h + 5, `${what}: llega a ${max.y.toFixed(1)} m`);
        }
      }
      assert.ok(count < 9000 + 1.2 * w * d, `${what}: ${count} piezas`);
      // The trucks and the AGV stand inside the zone too
      for (const p of [...docked, ...charging]) {
        const [du, dv] = [-Math.cos(p.angle), Math.sin(p.angle)];
        for (const k of [-6.6, 9.4]) {
          assert.ok(Math.abs(p.x + du * k - 40) < w / 2 + 0.5, `${what}: camión fuera`);
          assert.ok(Math.abs(p.z + dv * k + 300) < d / 2 + 0.5, `${what}: camión fuera`);
        }
      }
    }
  });
  test(`Dos edificios «${style}» no son iguales`, () => {
    // Where each piece is, how big and of what colour
    const drawn = (name) => {
      scene.clear();
      building(style, { name, x: 0, z: 0, w: W, d: D, h: H });
      flush();
      return scene.children
        .filter((o) => o.isInstancedMesh)
        .map((o) => [...o.instanceMatrix.array, ...(o.instanceColor?.array ?? [])].join())
        .join("|");
    };
    assert.notEqual(drawn(""), drawn(" "));
    finish();
  });
}
