// The gates of the terminal: whether a truck fits under every one of them and each one stays in its ground
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { aside, gateTypes, gateWidth } from "../src/model/gates.js";
import { limits } from "../src/model/layout.js";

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
globalThis.__DEMO__ = false;
// Canvases that only remember the texts and the shapes that are painted on them
const canvases = [];
globalThis.Path2D = class {
  constructor(d) {
    this.d = d;
  }
};
globalThis.document = {
  createElement() {
    const drawn = [],
      ink = {
        fillText: (text) => drawn.push(text),
        fill: (shape) => drawn.push(shape?.d),
      };
    canvases.push(drawn);
    return {
      getContext: () =>
        new Proxy(ink, {
          get: (o, k) => o[k] ?? (() => ({ width: 99, addColorStop() {} })),
          set: () => true,
        }),
    };
  },
};
const { scene, lamps } = await import("../src/scene/stage.js"),
  kit = await import("../src/scene/kit.js"),
  { designs } = await import("../src/scene/access.js"),
  { finish } = await import("../src/scene/buildings/site.js");

const lane = (d, k) => -d * (10 + 10 * k),
  skip = () => {},
  tall = 4.6, // of a truck with its container
  spot = new T.Matrix4();
// Draws a gate at the origin, and returns its barriers and the triangles of all the rest
function draw(type, lanes) {
  scene.clear();
  const gate = { x: 0, portal: 0, width: gateWidth(lanes), lanes, lane },
    bars = designs[type]({ gate, ...kit, arrow: skip, lamps, stop: new T.MeshBasicMaterial() });
  finish();
  kit.flush();
  const arms = new Set(bars.map((b) => b.arm)),
    list = [];
  scene.updateMatrixWorld(true);
  for (const child of scene.children)
    if (!arms.has(child))
      child.traverse((m) => {
        if (!m.isMesh) return;
        const { position } = m.geometry.attributes,
          order = m.geometry.index?.array ?? [...Array(position.count).keys()];
        for (let i = 0; i < (m.count ?? 1); i++) {
          if (m.isInstancedMesh) m.getMatrixAt(i, spot);
          else spot.identity();
          spot.premultiply(m.matrixWorld);
          for (let k = 0; k < order.length; k += 3)
            list.push(
              new T.Triangle(
                ...[0, 1, 2].map((v) =>
                  new T.Vector3().fromBufferAttribute(position, order[k + v]).applyMatrix4(spot),
                ),
              ),
            );
        }
      });
  return { bars, list };
}
for (const type of gateTypes)
  test(`En la puerta «${type}» cabe un camión por cada carril, y no se sale de su sitio`, () => {
    for (let lanes = limits.lanes[0]; lanes <= limits.lanes[1]; lanes++) {
      const { bars, list } = draw(type, lanes),
        all = new T.Box3().setFromPoints(list.flatMap((f) => [f.a, f.b, f.c]));
      assert.equal(bars.length, 2 * lanes);

      const most = gateWidth(lanes) / 2 + aside / 2 + 0.3; // with the trim of the roof
      assert.ok(all.min.x >= -most && all.max.x <= most, `${lanes}: ${all.min.x}, ${all.max.x}`);
      for (const d of [-1, 1])
        for (let k = 0; k < lanes; k++) {
          const x = lane(d, k),
            way = new T.Box3(new T.Vector3(x - 1.6, 0.35, -34), new T.Vector3(x + 1.6, tall, 34)),
            hit = list.find((f) => way.intersectsTriangle(f));
          assert.ok(!hit, `${lanes} carriles, ${d} ${k}: ${hit?.getMidpoint(spare).toArray()}`);
        }
    }
  });
const spare = new T.Vector3();

test("El nombre de la terminal va siempre con el logo de la página, en todas las puertas", () => {
  const [, page] = readFileSync("index.html", "utf8").split('<svg class="logo"'),
    logo = [...page.split("</svg")[0].matchAll(/ d="([^"]+)"/g)].map(([, d]) => d);
  assert.equal(logo.length, 2);
  for (const type of gateTypes) draw(type, 4);
  const named = canvases.filter((drawn) => drawn.includes("OpenTerminal"));
  assert.ok(named.length >= 6, `${named.length} carteles`);
  for (const drawn of named) for (const d of logo) assert.ok(drawn.includes(d), "sin logo");
});
