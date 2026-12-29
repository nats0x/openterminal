// Drawing of a rail yard, without a browser: what the cranes and trains are made of and where it all
// ends up.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; const skins = Array.from({ length: 16 },
    () => new T.MeshBasicMaterial()); export const crate = new T.BoxGeometry(),
    palettes = skins.slice(0, 8), reefers = (i) => skins[8 + i];`,
  "scene/ground.js": "export const asphalt = 1, concrete = 2;",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
// A canvas that takes everything and draws nothing
const pen = new Proxy({}, { get: () => () => ({ width: 1 }), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
globalThis.Path2D = class {};
const { bestColumns, draw, preset, repair, terminal } = await import("../src/model/layout.js"),
  { inSight, locoPose, trainPeriod, trains } = await import("../src/model/rail.ts"),
  { haulers, reach, yardCargo, yardManual, yardTrains, yardWork } = await import(
    "../src/model/railyard.ts"
  ),
  { startDrive } = await import("../src/model/drive.ts"),
  { gantries, pits, reel } = await import("../src/scene/railgantry.js"),
  { dropOf } = await import("../src/scene/makers/reels.js"),
  { engines } = await import("../src/scene/locos.js"),
  { operators } = await import("../src/scene/operators.js"),
  { railYard } = await import("../src/scene/railyard.js"),
  { railway } = await import("../src/scene/rail.js"),
  { scene } = await import("../src/scene/stage.js");

const base = Object.assign(preset(), { quay: 2200, side: false, rail: 0, bands: 4 });
base.cols = Array(bestColumns(base)).fill(1);
const plan = draw(repair(base)),
  rear = Math.min(...plan.roads.filter((r) => r.z !== undefined).map((r) => r.z));
plan.rail = { tracks: 10, z: rear - 39, dir: 1, cranes: 4 };
const r = terminal(plan).rail,
  noon = Date.UTC(2026, 11, 24, 12) / 1000;
// Boxes of the triangles of a geometry
function* triangles({ index, attributes: { position: p } }) {
  const n = index ? index.count : p.count;
  for (let i = 0; i < n; i += 3) {
    const box = new T.Box3();
    for (let k = i; k < i + 3; k++)
      box.expandByPoint(new T.Vector3().fromBufferAttribute(p, index ? index.getX(k) : k));
    yield box;
  }
}

test("El pórtico no toca los trenes, la pila ni los camiones cuando pasa por encima", () => {
  const [body] = gantries(r).meshes,
    z0 = r.trackZ[0],
    // What stands under it, from Z to Z and so tall
    under = [
      ...r.trackZ.map((z) => [z - 1.6, z + 1.6, 4.9]),
      [z0 + 6.2, z0 + 17.7, 8.3],
      [z0 + 17.9, z0 + reach - 1, 5],
    ];
  for (const { min, max } of triangles(body.geometry)) {
    for (const [a, b, top] of under)
      assert.ok(max.z < a || min.z > b || min.y > top, `z ${min.z} a ${max.z}, y ${min.y}`);
    // The container goes at 12.6 between the legs, with its spreader and its ropes over it.
    const inside = Math.min(Math.abs(min.x), Math.abs(max.x)) < 6.6 || min.x * max.x < 0,
      way = max.z > r.trackZ.at(-1) - 1.4 && min.z < z0 + reach - 1.5;
    if (inside && way) assert.ok(max.y < 11.2 || min.y > 15.3, `x ${min.x} y ${min.y}`);
  }
  scene.clear();
});

test("El cable de cada grúa sale siempre de su arqueta y no llega al de la siguiente", () => {
  const outlets = pits(r),
    drop = dropOf(reel);
  // Behind the back rail: out of the tracks, before the service road and clear of the stairs
  const z = r.legs[1] + reel.z;
  assert.ok(z + 0.3 < r.trackZ.at(-1) - 2 && z - 0.3 >= r.trackZ.at(-1) - 7.2 - 0.01);
  for (let t = noon; t < noon + 9000; t += 5) {
    const ends = yardWork(r, t).map((c) => c.x + drop);
    for (const [j, x] of ends.entries()) {
      // Room for the bend and the mouth of the pit
      assert.ok(x - outlets[j] > 1.62, `grúa ${j + 1}, ${x} con la arqueta en ${outlets[j]}`);
      if (j + 1 < outlets.length) assert.ok(x < outlets[j + 1] - 1.2, `grúa ${j + 1}`);
    }
  }
});

test("La playa de vías se dibuja a cualquier hora, por el horario y a mano", () => {
  const yard = railYard(r),
    m = new T.Matrix4(),
    at = new T.Vector3();
  // Containers drawn, by number and place
  const drawn = () =>
    yard.meshes.flatMap((mesh) =>
      Array.from({ length: mesh.count }, (_, i) => {
        assert.ok(mesh.count <= mesh.instanceMatrix.count, "no caben");
        mesh.getMatrixAt(i, m);
        at.setFromMatrixPosition(m);
        return [mesh.userData.inventory[i].n, ...at.toArray()];
      }),
    );
  const right = (t) => {
    const sorted = (list) => list.sort((a, b) => a[0] - b[0] || a[1] - b[1]),
      list = sorted(drawn()),
      wanted = sorted(yardCargo(r, t).map((u) => [u.n, u.x, u.y, u.z]));
    assert.equal(list.length, wanted.length);
    for (const [i, unit] of wanted.entries())
      for (const [k, v] of unit.entries())
        assert.ok(Math.abs(list[i][k] - v) < 0.001, `segundo ${t - noon}: ${list[i]}, no ${unit}`);
  };
  // With trains that come and go: what is moved has to end up as if it had been drawn afresh.
  let moving = 0;
  for (let t = noon + 400; t < noon + 1400; t += 7) {
    yard.update(t);
    moving += yardTrains(r, t).some((n) => n.moving);
    right(t);
  }
  assert.ok(moving > 50, `${moving}`);
  // And the wagons fit in their meshes.
  for (const mesh of yard.bodies) assert.ok(mesh.count <= mesh.instanceMatrix.count);
  yard.update(noon, startDrive(r));
  assert.equal(yard.cranes.length, yardManual(r).parked.length);
  yard.update(noon);
  right(noon);
});

test("Cada locomotora mide lo que dice el modelo, pisa el carril y cabe bajo el cable", () => {
  const names = Object.keys(operators),
    fleet = engines(names),
    p = new T.Vector3();
  for (const [i, { body }] of fleet.entries()) {
    const { position, uv } = body.attributes,
      { min, max } = new T.Box3().setFromBufferAttribute(position),
      own = haulers.find(({ name }) => name === names[i]) ?? { long: 22, bogie: 6 },
      wheels = [];
    assert.ok(Math.abs(max.x - own.long / 2) < 0.05 && Math.abs(min.x + max.x) < 0.001, names[i]);
    assert.ok(Math.max(max.z, -min.z) < 1.65, `${names[i]}: ${max.z} m de ancho`);
    assert.ok(min.y > 0.3 && max.y < 5, `${names[i]}: de ${min.y} a ${max.y}`);
    for (let k = 0; k < position.count; k++) {
      p.fromBufferAttribute(position, k);
      if (Math.abs(p.y - 0.43) < 0.001) wheels.push(Math.abs(p.x));
      // The paint comes from its own row of the picture, and the rest from the white edge.
      const row = (1 - uv.getY(k)) * names.length - i;
      if (uv.getX(k) < 0.99) assert.ok(row > 0.015 && row < 0.985, `${names[i]}: fila ${row}`);
    }
    // The middle of the wheels of an end is where the model has the pivot.
    const middle = wheels.reduce((a, x) => a + x, 0) / wheels.length;
    assert.ok(Math.abs(middle - own.bogie) < 0.001, `${names[i]}: pivote en ${middle}`);
  }
});

test("En la estación, cada tren lleva una locomotora y todos sus vagones", () => {
  const { site } = railway,
    [wagons, ...pullers] = railway.bodies.toReversed(),
    period = trainPeriod(site),
    seen = new Set();
  for (let t = noon; t < noon + 6 * period; t += period / 40) {
    railway.update(t);
    const list = trains(site, t);
    assert.equal(wagons.count, list.length * site.wagons);
    assert.equal(
      pullers.reduce((a, m) => a + m.count, 0),
      list.filter((n) => inSight(site, locoPose(site, n).z)).length,
    );
    for (const m of pullers) if (m.count) seen.add(m);
  }
  assert.equal(seen.size, pullers.length, "todas las locomotoras vienen alguna vez");
});
