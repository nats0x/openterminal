// Whole terminals without a browser. The page and what draws give way to the little that the scene
// asks of them.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { automated } from "../src/model/automated.js";
import { boomAt } from "../src/model/calls.js";
import { pointOn, turnsIn, wayOf, wideTurn } from "../src/model/drawing.js";
import { classAt } from "../src/model/imo.js";
import {
  bestColumns,
  draw,
  terminal as drawn,
  preset,
  repair,
  validate,
} from "../src/model/layout.js";
import { makers } from "../src/model/makers.js";
import { place, within } from "../src/model/motion.js";
import { beltEntries } from "../src/model/outskirts.js";
import { cornersOf, frameOf, inside } from "../src/model/polygon.js";
import { along } from "../src/model/rail.ts";
import { plug, plugAt, visitAt, workerAt } from "../src/model/reefer.js";
import { compose, shapes } from "../src/model/shapes.js";
import { waterside } from "../src/model/waterside.js";
import { wayBoxes } from "../src/model/ways.js";
import { angled, ashore, fenced, gated } from "./outlines.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    V = (...v) => new T.Vector3(...v), cam = new T.PerspectiveCamera(), r = { shadowMap: {} },
    ctrl = { target: V(0, 0, 0) }, lamps = new T.MeshBasicMaterial(),
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: V(0, 1, 0) } };`,
};
registerHooks({
  // What a module of a terminal imports is of the same terminal: it takes the end of its address.
  resolve(name, context, next) {
    const found = next(name, context),
      own = context.parentURL?.match(/\/src\/.*(\?.*)/)?.[1];
    return own && found.url.includes("/src/") ? { ...found, url: found.url + own } : found;
  },
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]?.split("?")[0]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
globalThis.Path2D = class {
  addPath() {}
};
// A canvas where nothing is painted
const pen = new Proxy({}, { get: (_, key) => () => (key === "measureText" ? { width: 1 } : pen) });
globalThis.document = {
  createElement: () => ({ getContext: () => pen, remove() {} }),
  querySelector: () => ({ append() {} }),
  querySelectorAll: () => [],
};
let built = 0;
// Modules of src/scene of a terminal with that plan, all in one object
async function terminal(plan, ...names) {
  globalThis.openterminalPlan = plan;
  const own = `?${built++}`,
    list = [];
  for (const name of names) list.push(await import(`../src/scene/${name}.js${own}`));
  return Object.assign({}, ...list);
}

// The example terminal, drawn, with a zone in the place of block C01
function zoned(use, size) {
  const plan = draw(preset()),
    [{ x, z, w }] = plan.blocks.splice(
      plan.blocks.findIndex((b) => b.name === "C01"),
      1,
    );
  plan.zones.push({ name: "Zona", use, x, z, w, d: 33, h: 16, ...size });
  return plan;
}

// Box of each piece that stands still
function* boxes(scene) {
  const meshes = [],
    m = new T.Matrix4();
  scene.traverse((o) => o.isInstancedMesh && meshes.push(o));
  for (const { count, geometry, instanceMatrix } of meshes) {
    geometry.computeBoundingBox();
    for (let i = 0; i < count; i++)
      yield geometry.boundingBox.clone().applyMatrix4(m.fromArray(instanceMatrix.array, 16 * i));
  }
}

const ray = new T.Raycaster(),
  // Looks straight down from 80 m over a point
  above = (x, z) => ray.set(new T.Vector3(x, 80, z), new T.Vector3(0, -1, 0));

test("el ratón encuentra el tren donde está, y no donde estaba la primera vez", async () => {
  const { railway, targetAt } = await terminal(preset(), "rtg", "rail", "targets"),
    m = new T.Matrix4();
  let pieces = 0;
  for (let t = 0; t < 3600; t += 120) {
    railway.update(t);
    for (const mesh of railway.bodies)
      for (let i = 0; i < mesh.count; i++) {
        mesh.getMatrixAt(i, m);
        above(m.elements[12], m.elements[14]);
        assert.equal(targetAt(ray)?.kind, "rail", `${mesh.count} piezas a los ${t} s`);
        pieces++;
      }
  }
  assert.ok(pieces > 300, `${pieces}`);
});

test("la cámara sube también por encima de las pilas de contenedores vacíos", async () => {
  const plan = zoned("empties"),
    { x, z, d } = plan.zones.at(-1),
    { camera } = await terminal(plan, "obstacles");
  // Something on the ground behind the piles, looked at from the other side of them and from low
  assert.ok(camera.blocked(new T.Vector3(x, 1.4, z - d / 2 - 6), 60, 0, 1.5));
});

test("una STS con la pluma levantada se pulsa en la pluma, y no en el aire donde baja", async () => {
  const names = ["plan", "rtg", "sts", "targets"],
    { G, port, targetAt, updateBooms } = await terminal(preset(), ...names),
    x = G.cranes[0].x + 8,
    V = (...v) => new T.Vector3(...v);
  for (const up of [0, 1]) {
    let t = 0;
    while (boomAt(port.berths[0], t, port.traffic.cranes[0].calls) !== up) t += 600;
    updateBooms(t);
    // From the sky over the water, where the boom comes down, and from the water at 60 m of height
    ray.set(V(x, 80, 44), V(0, -1, 0));
    assert.equal(targetAt(ray)?.index, up ? undefined : 0);
    ray.set(V(x, 60, 200), V(0, 0, -1));
    assert.equal(targetAt(ray)?.index, up ? 0 : undefined);
  }
});

test("en un muelle en ángulo cada STS se pulsa y estorba donde está, y no en el aire de al lado", async () => {
  const names = ["plan", "rtg", "sts", "targets", "obstacles"],
    { G, port, camera, targetAt, updateBooms } = await terminal(
      compose(angled["en bisel"]()),
      ...names,
    ),
    cranes = G.cranes.filter((c) => c.ship.frame.angle),
    // Whether all of them have their boom down
    down = (t) =>
      cranes.every((c) => {
        const { berth, calls } = port.traffic.cranes[G.cranes.indexOf(c)];
        return boomAt(port.berths[berth], t, calls) === 0;
      });
  let t = 0;
  while (!down(t)) t += 600;
  updateBooms(t);
  assert.equal(cranes.length, 3);
  for (const c of cranes) {
    // Under the end of its boom, and beside it, where only the box around the crane gets
    for (const [u, v, on] of [
      [8, 30, true],
      [36, 12, false],
      [-36, 12, false],
    ]) {
      const { x, z } = place(c.ship.frame, c.x + u, v);
      above(x, z);
      assert.equal(targetAt(ray)?.kind === "sts", on, `${c.x} ${u}, ${v}`);
      // Looked at from right above
      assert.equal(camera.blocked(new T.Vector3(x, 1.4, z), 70, 0, 0.02), on, `${c.x} ${u}, ${v}`);
    }
  }
});

for (const [name, make] of [
  ...["en bisel", "en uve", "con los lados abiertos", "que vuelve hacia atrás"].map((k) => [
    k,
    () => compose(angled[k]()),
  ]),
  ["que llega a la valla", fenced["con un lado en ángulo"]],
  ["que se abre hasta la valla", fenced["que se abre hacia tierra"]],
])
  test(`el suelo de un muelle ${name} tiene asfalto en cada vial y acaba en el agua`, async () => {
    const { G, scene, asphalt, tugs, boats } = await terminal(
        make(),
        ...["plan", "stage", "ground", "tugs"],
      ),
      { h, v, o } = G.roads,
      paved = [], // shapes of asphalt on the ground
      [m, c, p] = [new T.Matrix4(), new T.Color(), new T.Vector3()];
    scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      // Those afloat get their places with the hour.
      if (!o.isMesh || o === tugs || o === boats) return;
      const { index, attributes } = o.geometry;
      if (!o.isInstancedMesh) {
        // The crossings that are not square, as triangles
        if (o.material.color?.getHex() !== asphalt) return;
        for (let i = 0; i < index.count; i += 3)
          paved.push(
            [0, 1, 2].map((k) => {
              p.fromBufferAttribute(attributes.position, index.getX(i + k));
              p.applyMatrix4(o.matrixWorld);
              return [p.x, p.z];
            }),
          );
        return;
      }
      o.geometry.computeBoundingBox();
      const { min, max } = o.geometry.boundingBox;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        m.premultiply(o.matrixWorld);
        assert.ok(m.elements.every(Number.isFinite), `${o.name} ${i}`);
        // Its footprint, and how high it gets
        const list = cornersOf([min.x, min.z, max.x, max.z]).map(([x, z]) =>
            new T.Vector3(x, max.y, z).applyMatrix4(m),
          ),
          middle = p.addVectors(list[0], list[2]).multiplyScalar(0.5);
        // Fenders and ladders hang from the edge. Around the terminal are the port and its breakwater.
        const own = middle.z > G.gate.fence && middle.z < 60 && Math.abs(middle.x) < G.half;
        if (own && middle.y > -0.5)
          assert.ok(ashore(G, middle.x, middle.z) < 3, `en el agua: ${middle.toArray()}`);
        if (attributes.position.count !== 24 || !o.instanceColor) continue;
        o.getColorAt(i, c);
        if (c.getHex() === asphalt) paved.push(list.map(({ x, z }) => [x, z]));
      }
    });
    const boxed = paved.map((points) => ({ points, box: frameOf(points) })),
      // Where a street only turns its outer corner is round.
      bends = turnsIn(G).map(({ r, c, sx, sz }) => [
        c.at + sx * (c.width / 2 - wideTurn),
        r.at + sz * (r.width / 2 - wideTurn),
        ...[sx, sz],
      ]),
      beyond = (x, z) =>
        bends.some(([a, b, sx, sz]) => {
          const [e, f] = [(x - a) * sx, (z - b) * sz];
          return e > 0 && f > 0 && Math.hypot(e, f) > wideTurn - 0.5;
        });
    for (const r of [...h, ...v, ...o])
      for (let u = r.lo + 1; u < r.hi - 1; u += 2.7)
        for (const w of [0.55 - r.width / 2, 0, r.width / 2 - 0.55]) {
          const [x0, z0] = pointOn(r, u),
            [dx, dz] = wayOf(r),
            [x, z] = [x0 - w * dz, z0 + w * dx];
          assert.ok(
            beyond(x, z) ||
              boxed.some(
                ({ points, box: [a, b, c, d] }) =>
                  x > a && x < c && z > b && z < d && inside(points, x, z),
              ),
            `${r.axis}${r.index} sin asfalto a ${u.toFixed(0)} m, a ${w.toFixed(1)} del centro`,
          );
        }
  });
test("con más barcos atracados de los que caben, el agua se oscurece junto a los que se miran", async () => {
  const { ctrl, updateWake, water } = await terminal(preset(), "stage", "water"),
    hulls = water.material.uniforms.hulls.value,
    design = { stern: -60, bow: 60, beam: 20, centre: 0 },
    // Some are out of sight
    ships = Array.from({ length: 2 * hulls.length }, (_, i) =>
      i % 3 ? { pose: { x: 140 * i, z: 14, angle: 0 }, ship: { design } } : { ship: { design } },
    ),
    seen = ships.filter((s) => s.pose).map((s) => s.pose.x);
  assert.ok(seen.length > hulls.length);
  for (const x of [seen[0], seen.at(-1)]) {
    ctrl.target.set(x, 0, 0);
    updateWake(ships);
    const near = seen.sort((a, b) => Math.abs(a - x) - Math.abs(b - x)).slice(0, hulls.length);
    assert.deepEqual(new Set(hulls.map((h) => h.x)), new Set(near));
  }
  updateWake(ships.slice(0, 2));
  assert.deepEqual(
    hulls.map((h) => h.x).filter((v) => v < 1e5),
    [140],
  );
});

test("ningún árbol crece por donde pasa la locomotora", async () => {
  // With one track, the engine goes back to the other end of its train by a spur
  const one = { ...preset(), rail: 1 },
    two = repair({ ...preset(), quay: 740, side: false, gate: { x: -252, lanes: 3 } }),
    m = new T.Matrix4();
  for (const plan of [one, two]) {
    const { G, scene } = await terminal(plan, "plan", "stage", "surroundings"),
      { rail } = G,
      lines = rail.tracks + (rail.spur ? 1 : 0),
      // Metre by metre, from the buffers to the tunnel, which has bushes on top
      line = Array.from({ length: 700 * lines }, (_, i) =>
        along(rail, i % lines, i / lines),
      ).filter((p) => p.z > rail.tunnel);
    let trees = 0;
    const kinds = ["round", "pine", "cypress", "fir", "bush", "palm"],
      planted = [];
    scene.traverse((o) => o.isInstancedMesh && kinds.includes(o.name) && planted.push(o));
    for (const crowns of planted) {
      crowns.geometry.computeBoundingBox();
      const { min, max } = crowns.geometry.boundingBox,
        broad = Math.max(-min.x, -min.z, max.x, max.z);
      for (let i = 0; i < crowns.count; i++) {
        crowns.getMatrixAt(i, m);
        const { elements: e } = m,
          reach = broad * Math.hypot(e[0], e[1], e[2]);
        trees++;
        const near = line.some((p) => Math.hypot(e[12] - p.x, e[14] - p.z) < reach + 1.5);
        assert.ok(!near, `con ${rail.tracks} vías, un árbol en ${e[12]}, ${e[14]}`);
      }
    }
    assert.ok(trees > 1000, `${trees}`);
  }
});

test("las naves de junto a la valla no se meten en lo que se dibuja cerca de ella", async () => {
  const plan = draw({ ...preset(), rail: 0 }),
    z = drawn(plan).gate.fence + 60;
  for (const x of [-190, 190])
    plan.zones.push({ name: `Zona ${x}`, use: "parking", x, z, w: 200, d: 40, h: 3 });
  const { scene } = await terminal(validate(plan), "stage", "surroundings");
  for (const { min, max } of boxes(scene))
    for (const x of [-190, 190])
      if (max.x > x - 100 && min.x < x + 100 && max.z > z - 20 && min.z < z + 20)
        assert.fail(`algo de ${(max.x - min.x).toFixed(1)} m en ${min.x}, ${min.z}`);
});

test("una zona pequeña enseña lo que es, y sin salirse de su suelo", async () => {
  const plan = draw(preset()),
    small = [
      ["parking", 60, 6],
      ["parking", 40, 17],
      ["empties", 13, 6],
      ["empties", 40, 20],
      ["apron", 22, 6],
      ["apron", 40, 30],
    ];
  // Each one in the place of a block
  for (const [use, w, d] of small) {
    const { name, x, z } = plan.blocks.shift();
    plan.zones.push({ name: `Zona ${name}`, use, x, z, w, d, h: 12 });
  }
  const { parked, scene, around } = await terminal(validate(plan), "stage", "zones", "around"),
    // The ways out of the zones are not theirs, with their kerbs, and nor is the fence of the staff.
    ways = [...around.ways, ...around.staff.paths].flatMap(wayBoxes),
    fence = ({ min, max }) =>
      around.staff.fences.some(
        ([a, b, c, d]) => min.x > a - 0.1 && min.z > b - 0.1 && max.x < c + 0.1 && max.z < d + 0.1,
      ),
    way = ({ min, max }) =>
      ways.some(([a, b, c, d]) => min.x > a - 5 && min.z > b - 5 && max.x < c + 5 && max.z < d + 5),
    V = (...v) => new T.Vector3(...v),
    trucks = parked.map(([x, z]) => new T.Box3(V(x - 10, 0, z - 1.3), V(x + 10, 4, z + 1.3))),
    pieces = [...boxes(scene), ...trucks];
  for (const { use, x, z, w, d } of plan.zones.slice(-small.length)) {
    const name = `${use} de ${w} x ${d} m`,
      // Whole pieces that stand less than 45 m to the sides and 15 m to the front and the back
      own = pieces.filter(
        ({ min, max }) => min.x > x - 45 && max.x < x + 45 && min.z > z - 15.5 && max.z < z + 15.5,
      );
    assert.ok(own.length > 1, `nada en ${name}`);
    for (const { min, max } of own)
      assert.ok(
        way({ min, max }) ||
          fence({ min, max }) ||
          (Math.max(x - min.x, max.x - x) < w / 2 + 0.01 &&
            Math.max(z - min.z, max.z - z) < d / 2 + 0.01),
        `algo fuera de ${name}: ${min.x - x}, ${min.z - z}`,
      );
  }
  assert.ok(trucks.length);
});

test("los camiones aparcados en una explanada miran hacia donde va el carril que tienen al lado", async () => {
  const { G, parked, trucks } = await terminal(zoned("apron"), "plan", "zones", "vehicles"),
    middle = G.zones.find((z) => z.use === "apron").z,
    sides = new Set();
  for (const i of parked.keys()) {
    const { z, angle } = trucks.poseOf(i),
      side = Math.sign(z - middle);
    // On the right, as in every street: the lane on the side of +Z goes to +X. At 0 the cab looks
    // to -X.
    assert.equal(-Math.cos(angle), side, `el camión ${i}, en ${z}`);
    sides.add(side);
  }
  assert.equal(sides.size, 2);
});

// What stands on each piece of road, from 0.45 to 4.2 m over the ground, one line for each. `open` has
// them as { kind, box }, with the box as [x0, z0, x1, z1].
function blocked(scene, open) {
  // By triangles, since many plots are one mesh
  const t = new T.Triangle(),
    at = new T.Matrix4(),
    size = new T.Box3(),
    hit = new Map(),
    ways = open.map((g) => ({
      ...g,
      box: new T.Box3(
        new T.Vector3(g.box[0] + 0.3, 0.45, g.box[1] + 0.3),
        new T.Vector3(g.box[2] - 0.3, 4.2, g.box[3] - 0.3),
      ),
    }));
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!o.isMesh || o.name === "sky") return;
    const { position } = o.geometry.attributes,
      { index } = o.geometry;
    o.geometry.computeBoundingBox();
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, at);
      else at.identity();
      at.premultiply(o.matrixWorld);
      size.copy(o.geometry.boundingBox).applyMatrix4(at);
      const near = ways.filter((g) => g.box.intersectsBox(size));
      for (let i = 0; near.length && i < (index ?? position).count; i += 3) {
        for (const [j, v] of [t.a, t.b, t.c].entries())
          v.fromBufferAttribute(position, index ? index.getX(i + j) : i + j).applyMatrix4(at);
        for (const g of near)
          if (g.box.intersectsTriangle(t))
            hit.set(g, `${g.kind}: ${t.a.toArray().map((v) => v.toFixed(1))}`);
      }
    }
  });
  return [...hit.values()];
}
// Ways into a plot whose front is at Z = line, looking towards `s`, 1 for +Z or -1
const mouths = ({ kind, gates }, line, s) =>
  gates.map(({ x, wide, deep }) => {
    const [from, to] = [line - s * deep, line].sort((a, b) => a - b);
    return { kind: `${kind} en ${Math.round(x)}`, box: [x - wide / 2, from, x + wide / 2, to] };
  });

test("en las entradas de las parcelas y en los viales no hay nada en medio", async () => {
  for (const plan of [draw(preset()), waterside(), automated(), compose(shapes.dock())]) {
    const names = ["plan", "stage", "surroundings", "vehicles", "rail", "zones", "around"],
      { G, scene, around } = await terminal(validate(plan), ...names),
      front = G.gate.fence - 86,
      open = [
        ...around.belt.flatMap((p) => mouths(p, p.b, 1)),
        ...around.road.flatMap((p) => mouths(p, p.box[1], -1)),
        ...around.shore.flatMap((p) => mouths(p, p.box[3], 1)),
        ...around.ways.flatMap((w) => wayBoxes(w).map((box) => ({ kind: `vial de ${w.of}`, box }))),
        // The road of a rail yard was there before.
        ...around.lanes
          .filter((l) => !l.made)
          .map(({ z, from, to, wide }) => ({
            kind: "vial del cinturón",
            box: [Math.min(from, to), z - wide / 2, Math.max(from, to), z + wide / 2],
          })),
        { kind: "carretera", box: [G.gate.x + 16, front - 5, around.turn - 14, front + 5] },
        // The streets of the staff, but for the barrier before the fence
        ...around.staff.streets.flatMap((w) =>
          wayBoxes(w).flatMap(([a, b, c, d]) =>
            [
              [b, Math.min(d, G.gate.fence - 7)],
              [Math.max(b, G.gate.fence + 2), d],
            ]
              .filter(([from, to]) => to - from > 1)
              .map(([from, to]) => ({ kind: `calle de ${w.of}`, box: [a, from, c, to] })),
          ),
        ),
      ];
    assert.ok(open.length > 10);
    assert.deepEqual(blocked(scene, open), []);
  }
});

for (const [name, make] of [
  ...Object.entries(gated).map(([k, f]) => [`varias puertas, ${k}`, f]),
  ...["con los dos lados", "con un lado en ángulo", "de un espigón estrecho"].map((k) => [
    `muelle hasta la valla, ${k}`,
    fenced[k],
  ]),
])
  test(`${name}: por cada una se llega de la ciudad al patio sin nada en medio`, async () => {
    const names = ["plan", "stage", "surroundings", "vehicles", "rail", "zones", "rtg", "targets"],
      { G, scene, around, machines, railway, targetAt } = await terminal(
        make(),
        ...names,
        "around",
      ),
      front = G.gate.fence - 86,
      paved = [...boxes(scene)].filter(({ min, max }) => max.y > 0 && max.y < 0.1 && min.y > -0.2),
      // Whether one piece of asphalt takes all that ground
      road = (x0, z0, x1, z1) =>
        paved.some(
          ({ min, max }) => min.x < x0 && max.x > x1 && min.z < z0 + 0.1 && max.z > z1 - 0.1,
        );
    // Each crane at its place
    railway?.update(0);
    for (const set of machines.values())
      set({ dx: 0, trolley: 9, height: 20, locked: false, moved: [] });
    for (const [i, g] of G.gates.entries()) {
      const { x, portal: P, lanes, rear, rearWidth } = g,
        kind = `puerta ${i + 1}`,
        open = [
          { kind: `${kind}, ciudad`, box: [x - 7, G.city - 60, x + 7, G.city] },
          { kind: `${kind}, avenida`, box: [x - 9, G.city, x + 9, P - 126] },
          { kind: `${kind}, patio`, box: [x - G.R + 1, P + 64, x + G.R - 1, rear - rearWidth / 2] },
          ...[-1, 1].flatMap((d) =>
            Array.from({ length: lanes }, (_, k) => g.lane(d, k)).flatMap((u) => [
              { kind: `${kind}, carril`, box: [u - 1.7, P - 66, u + 1.7, P - 46] },
              { kind: `${kind}, carril`, box: [u - 1.7, P + 16, u + 1.7, P + 28] },
            ]),
          ),
          // The road in front of the port, from this avenue to the next one or to its end
          {
            kind: `${kind}, carretera`,
            box: [
              x + 16,
              front - 5,
              Math.min(around.turn - 14, ...G.gates.map((o) => o.x - 16).filter((u) => u > x)),
              front + 5,
            ],
          },
        ];
      assert.deepEqual(blocked(scene, open), []);
      assert.ok(road(x - 9.8, G.shore, x + 9.8, P - 124), `${kind} sin avenida`);
      assert.ok(road(x - 9.8, G.city, x + 9.8, G.shore), `${kind} sin puente`);
      above(x, P);
      assert.deepEqual([targetAt(ray)?.kind, targetAt(ray)?.index], ["gate", i], kind);
    }
  });

test("en el pre-gate quedan libres los carriles, y al aparcamiento de espera se entra", async () => {
  const plan = gated["la de ejemplo"]();
  for (const g of [plan.gate, ...plan.gates]) g.pregate = true;
  const { G, scene, around } = await terminal(
      validate(plan),
      "plan",
      "stage",
      "surroundings",
      "vehicles",
      "around",
    ),
    waiting = around.shore.filter((p) => p.kind === "waiting"),
    open = waiting.flatMap((p) => mouths(p, p.box[3], 1));
  assert.ok(open.length);
  for (const [i, { x, portal: P, pregate: at }] of G.gates.entries()) {
    const kind = `pre-gate ${i + 1}`,
      // A lane on both sides of its bar, which is 15 m past the middle of a truck that waits
      lane = (u) => [
        { kind: `${kind}, a ${u}`, box: [x + u - 1.5, G.city, x + u + 1.5, at + 14] },
        { kind: `${kind}, a ${u}`, box: [x + u - 1.5, at + 17, x + u + 1.5, P - 126] },
      ];
    open.push(...lane(-2.5), ...lane(-7.1));
    open.push({ kind: `${kind}, salida`, box: [x + 1, G.city, x + 9, P - 126] });
    // On the side of each driver, a kiosk
    for (const u of [0, -4.8]) {
      const box = [x + u - 0.6, at + 6, x + u + 0.6, at + 10];
      assert.equal(blocked(scene, [{ kind: "kiosco", box }]).length, 1, `${kind}, kiosco en ${u}`);
    }
  }
  assert.deepEqual(blocked(scene, open), []);
});

test("las parcelas del cinturón dejan libre su entrada con poco y con mucho fondo", async () => {
  const names = ["stage", "precinct", "plots", "kit"],
    { scene, plot, works, green, flush } = await terminal(preset(), ...names),
    open = [];
  let x = 0;
  for (const deep of [62.5, 93, 133])
    for (const [kind, entries] of Object.entries(beltEntries)) {
      const p = { kind, x, a: 0, b: deep };
      p.gates = entries(deep).map(([u, wide, deep]) => ({ x: x + u, wide, deep }));
      plot(p);
      open.push(...mouths({ ...p, kind: `${kind}, ${deep} m` }, deep, 1));
      x += 100;
    }
  works.close();
  green.close();
  flush();
  assert.deepEqual(blocked(scene, open), []);
});

test("en la carretera de fachada se para en el carril por el que se llega", async () => {
  const { G, scene } = await terminal(preset(), "plan", "stage", "rail"),
    road = G.gate.fence - 86,
    tracks = (Math.min(...G.rail.lineX) + Math.max(...G.rail.lineX)) / 2,
    size = (a, b) => (b - a).toFixed(1),
    found = [];
  for (const { min, max } of boxes(scene)) {
    const x = (min.x + max.x) / 2,
      z = (min.z + max.z) / 2 - road,
      // By their size on the ground
      is = { "0.5 4.6": "línea", "0.3 1.1": "luz" }[`${size(min.x, max.x)} ${size(min.z, max.z)}`];
    if (!is || Math.abs(z) > 8) continue;
    // By the right: whoever goes to +X, towards the avenue or the tracks, keeps to +Z.
    const at = Math.abs(x - G.gate.x) < 20 ? G.gate.x : tracks;
    assert.equal(Math.sign(z), Math.sign(at - x), `${is} en ${x}, a ${z} m del eje`);
    found.push(is);
  }
  assert.deepEqual(found.sort(), ["luz", "luz", "línea", "línea", "línea", "línea"]);
});

test("los carteles iguales se pintan una sola vez", async () => {
  const { sign } = await terminal(preset(), "stage", "kit"),
    board = (text, w, bg) => sign(text, 0, 0, 0, w, 1, bg).material;
  assert.equal(board("A01", 5), board("A01", 5));
  // Another text, another shape and another colour
  for (const other of [board("A02", 5), board("A01", 6), board("A01", 5, 0x1767a8)])
    assert.notEqual(other, board("A01", 5));
});

test("los nombres de las RTG se dibujan a la vez, cada grúa con el suyo en los dos extremos", async () => {
  const { scene, machines } = await terminal(preset(), "stage", "rtg"),
    boards = scene.children.filter((o) => o.geometry?.attributes.cell),
    list = [...machines.keys()];
  assert.equal(boards.length, 1);
  const [{ geometry, instanceMatrix, count, castShadow }] = boards,
    { cell } = geometry.attributes;
  assert.equal(list.length, 17);
  assert.equal(count, 34);
  assert.ok(!castShadow);
  const cells = Array.from({ length: count }, (_, i) => `${cell.getX(i)} ${cell.getY(i)}`);
  assert.equal(new Set(cells).size, 17);
  for (const [i, b] of list.entries()) {
    assert.equal(cells[2 * i], cells[2 * i + 1]);
    const state = { trolley: 0, height: 9, locked: false, moved: [], open: 1 };
    for (const dx of [0, 12.5]) {
      machines.get(b)({ ...state, dx });
      const own = b.at(b.x + dx, 0);
      for (const k of [2 * i, 2 * i + 1]) {
        const [x, , z] = instanceMatrix.array.slice(16 * k + 12, 16 * k + 15);
        // Along the block, both go with the crane.
        const u = (x - own.x) * Math.cos(own.angle) - (z - own.z) * Math.sin(own.angle);
        assert.ok(Math.abs(u) < 0.01, `${b.name} con ${dx}: a ${u} m`);
      }
    }
  }
});

test("el cielo se pinta el último, y nada de lo que lo tapa se queda sin contar", async () => {
  const names = ["stage", "sts", "rtg", "rail", "zones", "vehicles", "ships", "water"],
    { scene } = await terminal(preset(), ...names),
    sky = scene.getObjectByName("sky");
  let pieces = 0;
  scene.traverse(({ material, name, renderOrder }) => {
    if (!material || material.transparent || name === "sky") return;
    assert.ok(renderOrder < sky.renderOrder);
    // The sky would come out over what does not write its depth.
    assert.ok(material.depthWrite);
    pieces++;
  });
  assert.ok(pieces > 100, `${pieces}`);
});

test("en una terminal grande los barcos aparecen y se van donde la bruma ya los tapa", async () => {
  const plan = { ...preset(), quay: 1600 };
  plan.cols = Array(bestColumns(plan)).fill(1);
  const { G, port, scale } = await terminal(repair(plan), "plan");
  // From 1540 m on, times the scale of the scene, the haze hides the water. Seen from the end of
  // the quay, a ship is `half` nearer.
  assert.ok(scale > 1.7 && port.far - G.half > 1540 * scale, `${port.far} m`);
});

// A terminal whose blocks hold a cargo, with their rows to each side of the lane and one of them
// across the quay, and a zone of the same
const special = (cargo) => ({
  version: 4,
  quay: 640,
  road: 16,
  side: 0,
  gate: { x: 0, z: -420, lanes: 2 },
  rail: { tracks: 0, z: -320, dir: -1 },
  queue: 1,
  ships: [{ name: "Uno", length: 300, x: -130, line: 0, cranes: [{ on: true, loading: false }] }],
  roads: [
    { z: -300, from: -308, to: 308, width: 16 },
    { z: -90, from: 20, to: 308, width: 14 },
    { x: -308, from: -300, to: -26, width: 16 },
    { x: 20, from: -300, to: -26, width: 16 },
    { x: 308, from: -300, to: -26, width: 16 },
  ],
  blocks: [
    { name: "M1", x: -140, z: -56, w: 280, rows: 5, tiers: 4, dir: -1, turn: 0, mode: "manual" },
    { name: "R1", x: -140, z: -100, w: 280, rows: 7, tiers: 5, dir: 1, turn: 0, mode: "remote" },
    { name: "Q1", x: 70, z: -195, w: 170, rows: 8, tiers: 5, dir: -1, turn: 1, mode: "auto" },
  ].map((b) => ({ ...b, cargo })),
  zones: [{ name: "Z1", use: cargo, x: -200, z: -200, w: 120, d: 60, h: 9 }],
});
const start = 1_790_000_000,
  matrixOf = (mesh, i, m = new T.Matrix4()) => {
    mesh.getMatrixAt(i, m);
    return m;
  };
// Every container at rest of a terminal, as [what the card reads, its matrix]
const resting = (storage) =>
  storage.children.flatMap((mesh) =>
    mesh.userData.inventory.map((item, i) => [item, matrixOf(mesh, i)]),
  );

test("Cada reefer mira con la máquina a su toma, y su luz y su cable dicen si tiene corriente", async () => {
  const { scene, storage, stores, updateReefers } = await terminal(
      special("reefer"),
      "stage",
      "containers",
      "blocks",
      "zones",
      "reefers",
    ),
    tones = { [plug.on]: 0x18d27b, [plug.off]: 0xff3326, [plug.out]: 0xffb020 },
    list = resting(storage).filter(([item]) => item.plug),
    at = new T.Vector3(),
    color = new T.Color(),
    lights = scene.children.find((m) => m.isInstancedMesh && m.material.toneMapped === false),
    racks = stores.reduce((sum, b) => sum + b.racks.length, 0),
    n = (lights.count - racks) / 2;
  assert.equal(stores.length, 4);
  assert.ok(list.length > 500, `${list.length}`);
  const cords = scene.children.find((m) => m.isInstancedMesh && m.count === n);
  for (const t of [start, start + 3000]) {
    updateReefers(t);
    const lamps = Array.from({ length: n }, (_, i) =>
        at.setFromMatrixPosition(matrixOf(lights, i)).clone(),
      ),
      seen = new Set();
    for (const [
      {
        plug: [b, ...place],
      },
      m,
    ] of list) {
      const end = new T.Vector3(-0.5, 0, 0).applyMatrix4(m),
        near = lamps.reduce(
          (best, p, i) => (p.distanceTo(end) < lamps[best].distanceTo(end) ? i : best),
          0,
        ),
        says = plugAt(t, b, ...place);
      assert.ok(lamps[near].distanceTo(end) < 1.8, `${b.name} ${lamps[near].distanceTo(end)}`);
      seen.add(near);
      for (const i of [near, n + near]) {
        lights.getColorAt(i, color);
        assert.equal(color.getHex(), tones[says], `${b.name} ${place}`);
      }
      assert.equal(matrixOf(cords, near).determinant() !== 0, says !== plug.out);
    }
    // One lamp for each container, and the rest stay dark.
    assert.equal(seen.size, list.length);
    for (const i of lamps.keys()) {
      if (seen.has(i)) continue;
      lights.getColorAt(i, color);
      assert.equal(color.getHex(), 0x3d4a52);
    }
  }
});

test("Quien enchufa se ve en el rack cerrado y solo mientras dura la visita", async () => {
  const { scene, stores, updateReefers } = await terminal(special("reefer"), "stage", "reefers"),
    people = scene.children.findLast((m) => m.isInstancedMesh && m.count === stores.length),
    at = new T.Vector3();
  let seen = 0;
  for (let t = start; t < start + 3000; t += 20) {
    updateReefers(t);
    for (const [i, b] of stores.entries()) {
      const m = matrixOf(people, i),
        w = workerAt(t, b);
      assert.equal(m.determinant() !== 0, Boolean(visitAt(t, b)));
      if (!w) continue;
      seen++;
      at.setFromMatrixPosition(m);
      const p = b.at(b.racks[w.rack].u, b.lane),
        away = Math.hypot(at.x - p.x, at.z - p.z);
      // From the stairs, 3.4 m from the middle of the lane, to the last row
      assert.ok(away > 3 && away < Math.abs(b.rowZ(b.rows - 1) - b.lane) + 0.1, `${away}`);
      assert.ok(Math.abs(at.y - 0.16 - w.tier * 2.64) < 0.7, `${at.y} ${w.tier}`);
    }
  }
  assert.ok(seen > 100, `${seen}`);
});

test("Cada contenedor de mercancías peligrosas lleva el rombo de su clase en sus cuatro caras", async () => {
  const plan = special("imo"),
    { G, storage } = await terminal(plan, "plan", "containers", "blocks", "zones"),
    list = resting(storage).filter(([item]) => item.imo),
    // Middle of each diamond and place of its class in the sheet
    diamonds = storage.children
      .filter((m) => !m.isInstancedMesh)
      .flatMap(({ geometry: { attributes: a } }) =>
        Array.from({ length: a.position.count / 4 }, (_, k) => {
          const mean = (get) => [0, 1, 2, 3].reduce((sum, j) => sum + get(4 * k + j) / 4, 0);
          return {
            at: new T.Vector3(...["X", "Y", "Z"].map((c) => mean((j) => a.position[`get${c}`](j)))),
            cell: `${Math.floor(4 * mean((j) => a.uv.getX(j)))} ${Math.floor(2 * mean((j) => a.uv.getY(j)))}`,
          };
        }),
      ),
    cells = new Map();
  assert.ok(list.length > 500, `${list.length}`);
  for (const [item, m] of list) {
    const inside = m.clone().invert(),
      size = new T.Vector3().setFromMatrixScale(m),
      own = diamonds.filter((d) => {
        // The one of the other of a pair is 2.5 cm away.
        const { x, y, z } = d.at.clone().applyMatrix4(inside),
          out = [x, y, z].map((v, i) => (Math.abs(v) - 0.5) * size.getComponent(i));
        return Math.max(...out) < 0.02;
      });
    // On its two sides and its two ends
    const faces = own.map((d) => {
      const { x, z } = d.at.clone().applyMatrix4(inside);
      return Math.abs(z) > 0.5 ? `z${Math.sign(z)}` : `x${Math.sign(x)}`;
    });
    assert.deepEqual(new Set(faces), new Set(["x1", "x-1", "z1", "z-1"]));
    assert.equal(own.length, 4);
    if (!cells.has(item.imo)) cells.set(item.imo, own[0].cell);
    for (const d of own) assert.equal(d.cell, cells.get(item.imo));
  }
  // Each class has its own drawing, and in a block it is the one of the bay.
  assert.equal(new Set(cells.values()).size, cells.size);
  const block = G.blocks[0];
  for (const [item, m] of list.filter(([item]) => item.area === block.name.trim())) {
    const { x } = new T.Vector3().setFromMatrixPosition(m),
      bay = block.bays.findIndex((u) => Math.abs(block.at(u, 0).x - x) < 3.1);
    assert.equal(item.imo, classAt(block, bay));
  }
});

test("Los límites rodean todo lo que hay en cada bloque y cierran el rack donde alguien enchufa", async () => {
  const names = ["plan", "containers", "blocks", "zones", "reefers", "limits"],
    { G, limits, storage, stores, updateLimits } = await terminal(special("reefer"), ...names),
    [still, closed] = limits.children,
    // Corners of a mesh in the frame of a block, with their colour
    corners = ({ geometry: { attributes: a } }, b) =>
      Array.from({ length: a.position?.count ?? 0 }, (_, i) => {
        const p = within(b.frame, { x: a.position.getX(i), z: a.position.getZ(i) });
        return [p.x, p.z, new T.Color().fromBufferAttribute(a.ink, i).getHex()];
      }),
    span = (list, k) => [Math.min(...list.map((c) => c[k])), Math.max(...list.map((c) => c[k]))];
  assert.equal(limits.visible, false);
  limits.visible = true;
  for (const [item, m] of resting(storage)) {
    const at = new T.Vector3().setFromMatrixPosition(m),
      b = stores.find((b) => b.name.trim() === item.area);
    if (!b) continue;
    // Some line passes on each side of it, less than a block away
    const { x, z } = within(b.frame, at),
      near = corners(still, b).filter((c) => c[2] === 0x2f8fff);
    assert.ok(near.some((c) => c[0] < x - 6) && near.some((c) => c[0] > x + 6));
    assert.ok(near.some((c) => c[1] < z - 1.2) && near.some((c) => c[1] > z + 1.2));
  }
  let open = 0;
  const shut = new Set();
  for (let t = start; t < start + 6000; t += 240) {
    updateLimits(t);
    for (const b of stores) {
      const visit = visitAt(t, b),
        // What is drawn over the bays of this block
        own = corners(closed, b).filter(
          ([x, z, tone]) =>
            tone === 0xff2f22 &&
            x > b.bays[0] - 9 &&
            x < b.bays.at(-1) + 9 &&
            z * b.dir > b.lane * b.dir - 1 &&
            z * b.dir < b.rowZ(b.rows) * b.dir,
        );
      if (!visit) {
        assert.equal(own.length, 0, b.name);
        open++;
        continue;
      }
      shut.add(b.name);
      const [from, to] = span(own, 0),
        { bays, u } = b.racks[visit.rack],
        // The bays whose containers are inside
        inside = b.bays.flatMap((v, i) => (v - 6.06 > from && v + 6.06 < to ? [i] : []));
      assert.deepEqual(inside, bays);
      assert.ok(from < u && u < to);
    }
  }
  assert.ok(open > 5, `${open}`);
  assert.equal(shut.size, stores.length);
  assert.equal(G.zones.length, 1);
});

for (const maker of [undefined, ...makers.sts])
  test(`Sin gruista, el semáforo del carril se pone en rojo mientras baja una caja: ${maker ?? "la de siempre"}`, async () => {
    const plan = draw(preset());
    plan.sts = { ...(maker && { maker }), remote: true };
    const { G, crane, lanes, scene } = await terminal(plan, "plan", "stage", "sts"),
      // The only instances in twos with a colour each: the lights
      lights = scene.children.find(
        (m) => m.isInstancedMesh && m.count === 2 * G.cranes.length && m.instanceColor,
      ),
      c = new T.Color(),
      red = () =>
        Array.from({ length: lights.count }, (_, i) => {
          lights.getColorAt(i, c);
          return c.r > c.g;
        }).filter(Boolean).length,
      [a] = lanes;
    a.sts(a.x, -10, 23, false); // waiting for a truck
    assert.equal(red(), 0);
    a.sts(a.x, -10, 12, false);
    assert.equal(red(), 2); // one on each side
    a.sts(a.x, 20, 12, true);
    assert.equal(red(), 0);
    // On its own, with a boom for a wider ship, it goes up without a joint out of place
    const { g, raise } = crane("07", 62);
    for (const share of [0, 0.5, 1]) raise(share);
    g.updateMatrixWorld(true);
    const box = new T.Box3().setFromObject(g);
    for (const v of [...box.min, ...box.max]) assert.ok(Number.isFinite(v));
    assert.ok(box.max.y > 80 && box.max.y < 130, `${box.max.y}`);
  });
