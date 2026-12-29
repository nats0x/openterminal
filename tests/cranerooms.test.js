// The rooms over the girder of the quay cranes: no bar of the crane goes through them, nor the stays
// or the ropes of the boom while it goes up.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Matrix4, Vector3 } from "three";
import { hinge, onBoom, stayAt, top } from "../src/model/boom.js";
import { makers } from "../src/model/makers.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "ui/tags.js": "export const tag = () => ({}), untag = () => {};",
  "scene/surroundings.js": "export const arrow = () => {};",
  "scene/ground.js":
    "export const asphalt = 0x3b444a, R = 16, dashes = () => {}, pieces = () => [];",
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    r = { shadowMap: {} }, lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
// A canvas where nothing is painted
const pen = new Proxy({}, { get: (_, key) => () => (key === "measureText" ? { width: 1 } : pen) });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { quayCrane } = await import("../src/scene/makers/quay.js"),
  { plainHouse, plainRooms } = await import("../src/scene/makers/sts-plain.js"),
  { bake } = await import("../src/scene/kit.js"),
  { bulk, roofAt, room } = await import("../src/scene/makers/sts-rooms.js"),
  { crane } = await import("../src/scene/sts.js");

const paint = { body: 0xf05222, second: 0x4a5358 };
// The triangles of a geometry, nine numbers each, moved by a matrix if there is one
function triangles(geometry, matrix) {
  const { position } = geometry.attributes,
    order = geometry.index.array,
    v = new Vector3(),
    out = [];
  for (let i = 0; i < order.length; i += 3)
    out.push(
      [0, 1, 2].flatMap((k) => {
        v.fromBufferAttribute(position, order[i + k]);
        return (matrix ? v.applyMatrix4(matrix) : v).toArray();
      }),
    );
  return out;
}
// Whether a triangle has something inside a box [x0, x1, y0, y1, z0, z1]: it is cut by its six planes
function inside(t, box) {
  let list = [t.slice(0, 3), t.slice(3, 6), t.slice(6, 9)];
  for (let axis = 0; axis < 3; axis++)
    for (const [side, limit] of [
      [1, box[2 * axis]],
      [-1, box[2 * axis + 1]],
    ]) {
      const depth = (p) => side * (p[axis] - limit),
        out = [];
      for (const [i, p] of list.entries()) {
        const q = list[(i + 1) % list.length],
          [a, b] = [depth(p), depth(q)];
        if (a > 1e-6) out.push(p);
        if (a > 1e-6 !== b > 1e-6) out.push(p.map((v, j) => v + ((q[j] - v) * a) / (a - b)));
      }
      list = out;
      if (list.length < 3) return false;
    }
  return true;
}
const text = (t) => t.map((v) => v.toFixed(3)).join();
// The triangles of a crane that are not of its rooms
function around(all, rooms) {
  for (const o of rooms) room(o);
  const own = new Set(triangles(bake()).map(text));
  return all.filter((t) => !own.has(text(t)));
}
// The inside of a room up to its roof, as eight boxes from the front to the back. The deck, the hoods of
// the ropes and the feet of the service crane only touch it from outside.
const shell = (o) =>
  Array.from({ length: 8 }, (_, i) => {
    const [a, b] = [i, i + 1].map((k) => (k / 8 - 0.5) * (o.d - 0.04));
    return [
      o.x - o.w / 2 + 0.02,
      o.x + o.w / 2 - 0.02,
      o.y + 0.02,
      o.y + Math.min(roofAt(o, a), roofAt(o, b)) - 0.02,
      o.z + a,
      o.z + b,
    ];
  });

for (const maker of [undefined, ...makers.sts]) {
  const made = quayCrane({ maker }),
    name = maker ?? "sin fabricante",
    rooms = maker ? made.rooms(paint) : plainRooms(paint);
  let all;
  if (maker) all = triangles(made.tower(paint));
  else {
    all = [];
    const { g, raise } = crane("01", 0);
    raise(0);
    g.updateMatrixWorld(true);
    // The crane stands still, and its boom hangs from the only group in it.
    const boom = g.children.find((o) => o.isGroup);
    for (const o of g.children) {
      if (o === boom || !o.geometry) continue;
      if (!o.isInstancedMesh) all.push(...triangles(o.geometry));
      else
        for (let i = 0; i < o.count; i++) {
          const m = new Matrix4();
          o.getMatrixAt(i, m);
          all.push(...triangles(o.geometry, m));
        }
    }
    assert.ok(all.length > triangles(plainHouse(paint)).length);
  }

  test(`Ninguna barra cruza la sala de máquinas ni la eléctrica: ${name}`, () => {
    assert.ok(rooms.length > 1);
    const rest = around(all, rooms);
    assert.ok(rest.length < all.length);
    for (const o of rooms) {
      const hit = rest.find((t) => shell(o).some((box) => inside(t, box)));
      assert.equal(hit?.map((v) => v.toFixed(1)).join(" "), undefined, `sala en z ${o.z}`);
    }
  });
  test(`Las dos salas están separadas y cada una tiene su puerta: ${name}`, () => {
    const [a, b] = rooms.map(bulk);
    assert.ok([0, 2, 4].some((i) => a[i + 1] < b[i] || b[i + 1] < a[i]));
    for (const o of rooms) assert.ok(o.fit.some((f) => f[2] === "door"));
  });
  test(`Los tirantes no tocan las salas mientras sube la pluma: ${name}`, () => {
    const bars = maker
      ? [...made.stays, { ...made.rope, straight: true }]
      : [19, 32, 47].map((z, i) => ({ z, upper: [13.36, 12.36, 11.75][i], from: 7.35, to: 7.35 }));
    // The cargo view stretches the boom of the cranes that serve the widest ships.
    for (const long of [1, 1.4])
      for (let k = 0; k <= 40; k++) {
        const a = (k / 40) * top;
        for (const s of bars) {
          const o = { ...s, z: hinge.z + (s.z - hinge.z) * long },
            { joint, end } = s.straight
              ? { joint: o.head, end: onBoom(o.y, o.z, a) }
              : stayAt({ ...o, upper: o.upper * long }, a),
            path = [o.head ?? { y: 50.6, z: -3 }, joint, end];
          for (const box of rooms.map(bulk))
            for (let i = 1; i < path.length; i++)
              for (let m = 0; m <= 60; m++) {
                const y = path[i - 1].y + ((path[i].y - path[i - 1].y) * m) / 60,
                  z = path[i - 1].z + ((path[i].z - path[i - 1].z) * m) / 60;
                assert.ok(
                  y > box[3] + 0.3 || y < box[2] - 0.3 || z > box[5] + 0.3 || z < box[4] - 0.3,
                  `${((a * 180) / Math.PI).toFixed(0)} grados: y ${y.toFixed(1)}, z ${z.toFixed(1)}`,
                );
              }
        }
      }
  });
}
