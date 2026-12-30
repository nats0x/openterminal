// The train on its way and the country that goes by it, without a browser
import assert from "node:assert/strict";
import test from "node:test";
import { consist, yardLoad } from "../src/model/railyard.ts";
import { registerHooks } from "./hooks.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    skyLight = { day: { value: 1 } }, lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; export const crate = new T.BoxGeometry(),
    palettes = Array.from({ length: 8 }, () => new T.MeshBasicMaterial()), reefers = () => {};`,
  "scene/ground.js": "export const asphalt = 1, concrete = 2;",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]?.split("?")[0]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = true; // the terminal of the demo, with four tracks
// The walls of the houses are painted on a canvas and read back.
const painted = { width: 99, data: new Uint8ClampedArray(4 * 512 * 512), addColorStop() {} },
  pen = new Proxy({}, { get: () => () => painted, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
globalThis.Path2D = class {};
const { railway } = await import("../src/scene/rail.js"),
  { site } = railway;
const { countryside } = await import("../src/scene/countryside.js");

test("El tren en marcha lleva la locomotora delante y todos los vagones detrás", () => {
  for (let turn = 1000; turn < 1012; turn++) {
    const [engine, ...rest] = railway.stock(turn),
      wagons = rest.filter(([, , , , colour]) => colour !== undefined).map(([, x]) => x);
    assert.equal(engine[1], 0);
    // Only its own pantograph goes over the engine, and all the rest behind its buffers.
    assert.ok(
      rest.every(([, x]) => x === 0 || x < -9),
      `turn ${turn}`,
    );
    assert.ok(wagons.length >= site.wagons);
    assert.ok(Math.min(...wagons) < -12 * site.wagons);
  }
});
test("El tren en marcha trae los contenedores con los que luego entra en la terminal", () => {
  for (let turn = 1000; turn < 1008; turn++) {
    const full = [...consist(site, turn).loads.entries()].filter(([, l]) => l.full),
      loaded = railway.stock(turn).filter(([, , y]) => y > 0);
    assert.equal(loaded.length, full.length);
    assert.ok(full.every(([id]) => yardLoad(site, turn, id)));
  }
});
test("El paisaje se repite sin escalones y siempre rodea al tren", () => {
  const land = countryside(),
    pieces = land.children.filter((g) => g.children[0]?.isMesh && !g.children[0].isInstancedMesh),
    // Heights of the first and the last column of a piece, by their Z
    edge = (g, last) => {
      const p = g.children[0].geometry.attributes.position,
        xs = Array.from({ length: p.count }, (_, i) => p.getX(i)),
        x = last ? Math.max(...xs) : Math.min(...xs);
      return xs.flatMap((v, i) => (Math.abs(v - x) < 1e-3 ? [p.getY(i)] : []));
    };
  assert.equal(pieces.length, 16);
  const seen = new Set();
  for (let k = 0; k < 400; k++) {
    land.run(27.8, 3.7);
    // From one end to the other, one after another
    const row = pieces
      .map((g) => {
        const p = g.children[0].geometry;
        p.computeBoundingBox();
        return {
          g,
          from: g.position.x + p.boundingBox.min.x,
          to: g.position.x + p.boundingBox.max.x,
        };
      })
      .sort((a, b) => a.from - b.from);
    assert.ok(row[0].from < -3700 && row.at(-1).to > 3700);
    for (let i = 1; i < row.length; i++) {
      assert.ok(Math.abs(row[i].from - row[i - 1].to) < 0.01);
      const pair = `${row[i - 1].g.id} ${row[i].g.id}`;
      if (seen.has(pair)) continue;
      seen.add(pair);
      const [a, b] = [edge(row[i - 1].g, true), edge(row[i].g, false)];
      assert.equal(a.length, b.length);
      assert.ok(a.every((y, j) => Math.abs(y - b[j]) < 0.01));
    }
  }
});
