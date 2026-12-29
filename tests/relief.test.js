// The ground around the terminal, without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Matrix4 } from "three";
import { automated } from "../src/model/automated.js";
import { coastOf, roundabout, serviceOf, serviceRoad } from "../src/model/coast.js";
import { hillsOf } from "../src/model/hills.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import { cityOf } from "../src/model/outskirts.js";
import { tugBase } from "../src/model/tugs.js";
import { waterside } from "../src/model/waterside.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    skyLight = { day: { value: 1 }, warmth: { value: 0 } }, lamps = new T.MeshBasicMaterial(),
    V = (...v) => new T.Vector3(...v);`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
// The walls of the houses are painted on a canvas and read back.
const painted = { width: 99, data: new Uint8ClampedArray(4 * 512 * 512), addColorStop() {} },
  ink = new Proxy({}, { get: () => () => painted, set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { scene } = await import("../src/scene/stage.js"),
  { relief } = await import("../src/scene/relief.js"),
  { flush } = await import("../src/scene/kit.js"),
  { boulder } = await import("../src/scene/rocks.js");

const spot = new Matrix4();
// The hills of a terminal, as harbour.js asks for them, and the rocks of its shore
function hills(G) {
  const { cx, wide } = cityOf(G),
    F = G.gate.fence,
    left = -G.half - 14,
    x0 = cx - wide / 2,
    service = serviceOf(G, tugBase(G));
  scene.clear();
  relief({
    ...{ F, S: G.shore, C: G.city, left, west: G.west, x0, x1: x0 + wide, back: G.city - 430 },
    ...{ front: F - 86, service, lawn: [left, G.shore, G.half + 14, F] },
    mounds: [],
  });
  flush();
  const rocks = scene.children
    .filter((m) => m.isInstancedMesh && m.geometry.type === boulder.type)
    .flatMap((m) =>
      Array.from({ length: m.count }, (_, i) => {
        m.getMatrixAt(i, spot);
        return [spot.elements[12], spot.elements[14]];
      }),
    );
  return { service, rocks, ground: scene.children[0].geometry, bore: hillsOf(G).road };
}
// Highest ground over each point [x, z], or -99 where there is none
function heights(geometry, points) {
  const at = geometry.attributes.position.array,
    { array: index } = geometry.index,
    size = 20,
    cells = new Map(),
    out = points.map(() => -99),
    key = (x, z) => `${Math.floor(x / size)},${Math.floor(z / size)}`;
  for (const [i, p] of points.entries()) cells.set(key(...p), [...(cells.get(key(...p)) ?? []), i]);
  for (let k = 0; k < index.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => at.subarray(3 * index[k + n], 3 * index[k + n] + 3)),
      full = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    for (let x = Math.min(a[0], b[0], c[0]); ; x += size) {
      const right = Math.max(a[0], b[0], c[0]);
      for (let z = Math.min(a[2], b[2], c[2]); ; z += size) {
        const low = Math.max(a[2], b[2], c[2]);
        for (const i of cells.get(key(Math.min(x, right), Math.min(z, low))) ?? []) {
          const [px, pz] = points[i],
            v = ((px - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (pz - a[2])) / full,
            w = ((b[0] - a[0]) * (pz - a[2]) - (px - a[0]) * (b[2] - a[2])) / full;
          if (v < 0 || w < 0 || v + w > 1) continue;
          out[i] = Math.max(out[i], a[1] + v * (b[1] - a[1]) + w * (c[1] - a[1]));
        }
        if (z >= low) break;
      }
      if (x >= right) break;
    }
  }
  return out;
}

for (const [name, plan] of [
  ["la de ejemplo", preset()],
  ["la automática", automated()],
  ["la de varios muelles", waterside()],
]) {
  const G = terminal(validate(plan)),
    { service, rocks, ground, bore } = hills(G),
    { box, way } = service;

  test(`Alrededores, ${name}: el terreno no tapa la carretera de los remolcadores ni su patio`, () => {
    const points = [];
    for (let i = 1; i < way.length; i++) {
      const [[x0, z0], [x1, z1]] = [way[i - 1], way[i]],
        long = Math.hypot(x1 - x0, z1 - z0),
        [u, v] = [(x1 - x0) / long, (z1 - z0) / long];
      for (let s = 0; s < long; s += 2)
        for (let e = -1; e <= 1; e += 0.25) {
          const w = e * (serviceRoad + 1.2);
          points.push([x0 + u * s - v * w, z0 + v * s + u * w]);
        }
    }
    // The roundabout at its end
    for (let r = 0; r < roundabout + 1.2; r += 2)
      for (let a = 0; a < 6; a += 0.3)
        points.push([service.round[0] + r * Math.cos(a), service.round[1] + r * Math.sin(a)]);
    for (let x = box[0] + 1; x < box[2] - 1; x += 3)
      for (let z = box[1] + 1; z < box[3] - 1; z += 3) points.push([x, z]);
    const over = heights(ground, points)
      .map((y, i) => [y, ...points[i]])
      .filter(([y]) => y > 0.01)
      .sort((a, b) => b[0] - a[0]);
    assert.ok(points.length > 2000 && coastOf(G)(box[1]) > box[0]);
    assert.equal(
      over.length,
      0,
      `${over.length} puntos de ${points.length} tapados, el peor ${over[0]?.map(Math.round)}`,
    );
  });

  test(`Alrededores, ${name}: las rocas de la orilla no asoman en la base de remolcadores`, () => {
    assert.ok(rocks.length > 20);
    const { box, mole } = service,
      inside = rocks.filter(([x, z]) =>
        [box, mole].some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]),
      );
    assert.deepEqual(inside, []);
  });

  test(`Alrededores, ${name}: el monte no asoma dentro del túnel de la carretera`, () => {
    const points = [];
    for (let v = -1; v > -13; v--)
      for (let u = -6; u <= 6; u++) points.push([bore.x + v, bore.z + u]);
    assert.ok(Math.max(...heights(ground, points)) < 0.02);
  });
}
