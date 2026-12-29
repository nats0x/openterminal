// Faces of different colours on the same plane. The graphics card cannot tell which one is in front,
// and they flicker as the camera moves.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { sizeOf, styles } from "../src/model/buildings.js";
import { makers } from "../src/model/makers.js";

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
globalThis.Path2D = class {
  addPath() {}
};
const ink = new Proxy({}, { get: () => () => ({ width: 99, addColorStop() {} }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const from = (file) => import(`../src/scene/${file}.js`),
  { scene } = await from("stage"),
  { flush } = await from("kit"),
  { building, finish } = await from("buildings/index"),
  { quayCrane } = await from("makers/quay"),
  { craneOf } = await from("makers/yard"),
  { carrierOf } = await from("makers/carriers"),
  { carrierSpreader } = await from("makers/carrier-parts"),
  { reachStacker, topHandler } = await from("makers/lifts"),
  { portal, trolley } = await from("gantry"),
  { hoist } = await from("hoist"),
  stock = await from("railstock"),
  { engines } = await from("locos"),
  { operators } = await from("operators"),
  { tractors } = await from("tractors"),
  { cabs } = await from("cabs"),
  { carts, dolly, semis, short } = await from("trailers");

const spot = new T.Vector3();
// Triangles of a geometry, each one with its colour: `own` or that of its corners
function facets(geometry, matrix = new T.Matrix4(), own = null) {
  const { position, color } = geometry.attributes,
    order = geometry.index?.array ?? Array.from({ length: position.count }, (_, i) => i),
    out = [];
  for (let i = 0; i < order.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) =>
        new T.Vector3().fromBufferAttribute(position, order[i + k]).applyMatrix4(matrix),
      ),
      way = b.clone().sub(a).cross(spot.copy(c).sub(a));
    if (way.length() < 1e-4) continue;
    way.normalize();
    const paint = (own ?? new T.Color().fromBufferAttribute(color, order[i])).getHex();
    out.push({ corners: [a, b, c], way, at: way.dot(a), paint });
  }
  return out;
}
// Whether a ray of 90 m meets a triangle, which are sorted in boxes of 2 m
function sight(list) {
  const size = 2,
    boxes = new Map(),
    ray = new T.Ray(),
    lines = [0, 1, 2],
    cell = (v) => Math.floor(v / size);
  for (const f of list) {
    const [low, high] = [Math.min, Math.max].map((end) =>
      lines.map((k) => cell(end(...f.corners.map((p) => p.getComponent(k))))),
    );
    for (let x = low[0]; x <= high[0]; x++)
      for (let y = low[1]; y <= high[1]; y++)
        for (let z = low[2]; z <= high[2]; z++) {
          const key = `${x},${y},${z}`;
          if (!boxes.has(key)) boxes.set(key, []);
          boxes.get(key).push(f.corners);
        }
  }
  return (origin, way) => {
    ray.set(origin, way);
    const [o, d] = [origin.toArray(), way.toArray()],
      at = o.map(cell),
      // Metres up to the next box along each axis
      next = d.map((v, k) => (v ? ((at[k] + (v > 0 ? 1 : 0)) * size - o[k]) / v : Infinity));
    for (;;) {
      if (boxes.get(`${at}`)?.some((t) => ray.intersectTriangle(...t, false, spot))) return true;
      const k = next.indexOf(Math.min(...next));
      if (next[k] > 90) return false;
      at[k] += Math.sign(d[k]);
      next[k] += size / Math.abs(d[k]);
    }
  };
}
// Two colours that nobody tells apart
const alike = (a, b) => [16, 8, 0].every((k) => Math.abs(((a >> k) & 255) - ((b >> k) & 255)) < 14);
// Ways to look at a face: straight and aslant to eight sides
const views = [
  [0, 0],
  ...[1, -1].flatMap((s) => [
    [s, 0],
    [0, s],
    [s, s],
    [s, -s],
  ]),
];
// Square metres in which two faces of different colours, 3 mm apart at most, can be seen
function flicker(list) {
  const planes = new Map(),
    meets = sight(list);
  let area = 0;
  for (const f of list) {
    const key = `${f.way.toArray().map((v) => Math.round(v * 300))}`;
    if (!planes.has(key)) planes.set(key, []);
    planes.get(key).push(f);
  }
  for (const faces of planes.values()) {
    const { way } = faces[0],
      sizes = way.toArray().map(Math.abs),
      axis = sizes.indexOf(Math.max(...sizes)),
      flat = [(axis + 1) % 3, (axis + 2) % 3],
      side = new T.Vector3(...(axis === 1 ? [1, 0, 0] : [0, 1, 0])).cross(way).normalize(),
      up = way.clone().cross(side),
      span = (f) => (f.span ??= flat.map((k) => f.corners.map((p) => p.getComponent(k))));
    // Nobody looks at the machines and the buildings from below.
    if (way.y < -0.6) continue;
    faces.sort((p, q) => p.at - q.at);
    for (const [i, p] of faces.entries())
      for (let j = i + 1; j < faces.length && faces[j].at - p.at < 0.0035; j++) {
        const q = faces[j];
        if (alike(p.paint, q.paint)) continue;
        const [a, b] = [Math.max, Math.min].map((inner, e) =>
            [0, 1].map((k) => inner(...[p, q].map((f) => [Math.min, Math.max][e](...span(f)[k])))),
          ),
          n = a.map((v, k) => Math.min(30, Math.max(5, Math.ceil((b[k] - v) / 0.04))));
        if (a.some((v, k) => b[k] - v < 2e-3)) continue;
        // Points that fall on both, and how many of them are seen
        const both = [];
        for (let u = 0.5; u < n[0]; u++)
          for (let v = 0.5; v < n[1]; v++) {
            const point = new T.Vector3(),
              [x, y] = [u, v].map((t, k) => a[k] + ((b[k] - a[k]) * t) / n[k]);
            point.setComponent(flat[0], x).setComponent(flat[1], y);
            const rest = q.at - way.getComponent(flat[0]) * x - way.getComponent(flat[1]) * y;
            point.setComponent(axis, rest / way.getComponent(axis));
            if ([p, q].every((f) => T.Triangle.containsPoint(point, ...f.corners)))
              both.push(point);
          }
        const some = both.filter((_, k) => k % Math.ceil(both.length / 14) === 0),
          seen = some.filter((point) => {
            const eye = point.addScaledVector(way, 0.006);
            return views.some(([s, t]) => {
              const look = way
                .clone()
                .addScaledVector(side, 1.3 * s)
                .addScaledVector(up, 1.3 * t);
              return !meets(eye, look.normalize());
            });
          });
        if (seen.length)
          area +=
            (((b[0] - a[0]) * (b[1] - a[1]) * both.length) / (n[0] * n[1]) / sizes[axis]) *
            (seen.length / some.length);
      }
  }
  return area;
}
const steady = (what, list) => {
  const area = flicker(list);
  assert.ok(area < 0.05, `${what}: ${area.toFixed(2)} m2`);
};

const paint = { body: 0xf05222, second: 0x4a5358, hook: 0xf2b51d },
  // Rows of the block and the side of the lane of a yard crane
  sides = [5, -21.6],
  own = new T.Group();
for (const height of [10, 30]) hoist(height, true, own);
const pieces = {
  "las grúas de muelle": makers.sts.flatMap((maker) =>
    [false, true].flatMap((remote) => {
      const crane = quayCrane({ maker, remote });
      return ["tower", "boom", "trolley"].map((part) => [
        `${maker}, ${part}`,
        crane[part](paint, !remote),
      ]);
    }),
  ),
  "las grúas de patio": [
    ...makers.rtg.map((maker) => ({ mode: "manual", maker })),
    ...makers.asc.map((maker) => ({ mode: "auto", maker })),
  ].flatMap((b) => [
    [`${b.mode} ${b.maker}`, craneOf(b).tower(sides, paint)],
    [`carro ${b.mode} ${b.maker}`, craneOf(b).trolley(paint, true)],
  ]),
  "las grúas sin fabricante": [
    ["pórtico", portal(sides)],
    ["pórtico automático", portal(sides, true)],
    ["carro", trolley()],
    ...own.children.map((m) => [`pieza ${m.id}`, m.userData.source ?? m.geometry]),
  ],
  "los shuttles y los AGV": ["shuttle", "agv"].flatMap((type) =>
    makers[type].flatMap((maker) => {
      const machine = carrierOf({ type, maker });
      return [
        [`${type} ${maker}`, machine.body(paint)],
        ...(type === "shuttle"
          ? [[`spreader ${maker}`, carrierSpreader(paint.hook, machine)]]
          : []),
      ];
    }),
  ),
  "los camiones y las reach stackers": [
    ...tractors.map((t, i) => [`tractora ${i}`, t.body]),
    ...cabs.map((c) => [c.name, c.body]),
    ...[...carts, ...semis].map((t, i) => [`plataforma ${i}`, t.geometry]),
    ["plataforma corta", short],
    ["dolly", dolly],
    ["reach stacker", reachStacker.body(paint)],
    ["cargadora", topHandler.body(paint)],
  ],
  "los trenes": [
    ...stock.wagonBodies.map((build, i) => [`vagón ${i}`, build()]),
    ["bogie", stock.bogie()],
    ["cisterna", stock.tank()],
    ["locomotora diésel", stock.dieselEngine()],
    ...engines(Object.keys(operators)).map((e, i) => [Object.keys(operators)[i], e.body]),
  ],
};
for (const [group, list] of Object.entries(pieces))
  test(`No hay caras de distinto color en el mismo plano en ${group}`, () => {
    for (const [name, geometry] of list) steady(name, facets(geometry));
  });

const place = new T.Matrix4(),
  tone = new T.Color();
// Triangles of all that `draw` puts in the scene
function drawn(draw) {
  const list = [];
  scene.clear();
  draw();
  flush();
  finish();
  for (const m of scene.children) {
    if (!m.isMesh) continue;
    const plain = m.material.color && !m.geometry.attributes.color;
    for (let i = 0; i < (m.count ?? 1); i++) {
      if (m.isInstancedMesh) m.getMatrixAt(i, place);
      else place.identity();
      if (m.instanceColor) m.getColorAt(i, tone);
      else tone.set(0xffffff);
      list.push(
        ...facets(m.geometry, place, plain ? tone.clone().multiply(m.material.color) : null),
      );
    }
  }
  return list;
}
for (const style of styles)
  test(`No hay caras de distinto color en el mismo plano en un edificio «${style}»`, () => {
    const [w, d, h] = sizeOf(style);
    steady(
      style,
      drawn(() => building(style, { name: "Edificio", x: 0, z: 0, w, d, h })),
    );
  });
const lane = (d, k) => -d * (10 + 10 * k);
for (const type of ["arch", "sails", "sawtooth", "tiled", "bridge", "crates"])
  test(`No hay caras de distinto color en el mismo plano en la puerta «${type}»`, async () => {
    const { [type]: gate } = await from(`gates/${type}`),
      skip = () => {};
    steady(
      type,
      drawn(() =>
        gate({
          gate: { x: 0, portal: 0, width: 60, lanes: 2, lane },
          arrow: skip,
          stop: new T.MeshBasicMaterial(),
        }),
      ),
    );
  });
