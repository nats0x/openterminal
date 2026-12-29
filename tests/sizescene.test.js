// Containers of 20, 40 and 45 ft as the scene has them, without a browser: nothing goes through
// anything else, all of it stands on something, and no unit changes its size.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { aboard } from "./outlines.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "ui/tags.js":
    "export const tag = () => ({ pos: {}, el: { classList: { toggle() {} } } }), untag = () => {}, tags = [], pins = [];",
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v), r = { capabilities: {}, shadowMap: {} },
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: new T.Vector3() } },
    shadeArea = () => {}, zone = "UTC";`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
// A canvas that takes everything and draws nothing
const pixels = new Uint8ClampedArray(9e6),
  pen = new Proxy(
    {},
    {
      get: () => () => ({ width: 1, data: pixels, addColorStop() {} }),
      set: () => true,
    },
  );
globalThis.Path2D = class {};
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { half, long } = await import("../src/model/sizes.js"),
  { cargoAt, laneFeet, round, cycleSeconds, splitAt } = await import("../src/model/sim.js"),
  { craneTrucks, trailerOf } = await import("../src/model/traffic.js"),
  { lanes } = await import("../src/scene/sts.js"),
  { place } = await import("../src/model/motion.js"),
  { scene } = await import("../src/scene/stage.js"),
  { storage } = await import("../src/scene/containers.js"),
  { updateLane } = await import("../src/scene/operations.js"),
  { pickables, stations } = await import("../src/scene/selection.js"),
  { updateShips, vessels } = await import("../src/scene/ships.js");

// A day on which most of the cranes are at work at that hour
const noon = Date.UTC(2027, 0, 9, 12) / 1000,
  tall = 2.62,
  wide = 2.44;
// Boxes with their ends in the scene. The ones of a turned block lie along Z.
function solid({ x, y, z }, metres, angle, more = {}) {
  const along = Math.abs(Math.sin(angle)) > 0.7,
    [w, d] = along ? [wide, metres] : [metres, wide];
  return { x0: x - w / 2, x1: x + w / 2, y, z0: z - d / 2, z1: z + d / 2, metres, along, ...more };
}
const resting = [];
function gather(group) {
  group.updateWorldMatrix(true, true);
  group.traverse((o) => {
    if (!o.isInstancedMesh) return;
    const m = new T.Matrix4(),
      [p, q, s] = [new T.Vector3(), new T.Quaternion(), new T.Vector3()];
    for (const [i, c] of (o.userData.inventory ?? []).entries()) {
      o.getMatrixAt(i, m);
      m.premultiply(o.matrixWorld).decompose(p, q, s);
      assert.ok(Math.abs(s.x - long[c.feet]) < 1e-3, `${c.feet} pies y ${s.x} m`);
      resting.push(solid(p, s.x, new T.Euler().setFromQuaternion(q).y, { feet: c.feet, n: c.n }));
    }
  });
}
gather(storage);
const yard = [...resting];
updateShips(noon);
for (const v of vessels) gather(v.cargo);
// Those near a point, found by squares of 20 m
const squares = new Map(),
  square = (x, z) => `${Math.floor(x / 20)}/${Math.floor(z / 20)}`;
for (const b of resting) {
  const key = square((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2);
  if (!squares.has(key)) squares.set(key, []);
  squares.get(key).push(b);
}
function* near(b) {
  const [x, z] = [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2];
  for (const dx of [-20, 0, 20])
    for (const dz of [-20, 0, 20]) yield* squares.get(square(x + dx, z + dz)) ?? [];
}
// Whether two touch. One of 45 ft goes past the ends of its place, so nobody may be at its height
// in the next bay either.
const clash = (a, b) => {
  const free = a.feet === 45 || b.feet === 45 ? 0.3 : -0.02,
    [dx, dz] = a.along ? [-0.02, free] : [free, -0.02];
  return (
    Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > -dx &&
    Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > -dz &&
    Math.abs(a.y - b.y) < tall - 0.02
  );
};
// Whether both ends of one, where its corners bear, lie on others that also end there. One of 45 ft
// bears where one of 40 does, and nothing of 20 goes on one of 40.
function borne(b, list) {
  const under = list.filter((o) => Math.abs(b.y - o.y - 2.64) < 0.03),
    [from, to, z0, z1] = b.along ? [b.z0, b.z1, b.x0, b.x1] : [b.x0, b.x1, b.z0, b.z1],
    inset = (to - from - Math.min(to - from, long[40])) / 2;
  return [from + inset, to - inset].every((at) =>
    under.some((o) => {
      const [a, c, d0, d1] = o.along ? [o.z0, o.z1, o.x0, o.x1] : [o.x0, o.x1, o.z0, o.z1],
        spare = (c - a - Math.min(c - a, long[40])) / 2;
      return (
        Math.min(Math.abs(at - a - spare), Math.abs(at - c + spare)) < 0.08 &&
        Math.abs(d0 - z0) < 0.05 &&
        Math.abs(d1 - z1) < 0.05
      );
    }),
  );
}
// Metres between the middles of two meshes, along the first one
const apart = (a, b) => {
  const { x, z } = a.position,
    { y: turn } = a.rotation;
  return Math.abs((b.position.x - x) * Math.cos(turn) - (b.position.z - z) * Math.sin(turn));
};
const say = (b) => `${b.feet} pies en ${[b.x0, b.y, b.z0].map((v) => v.toFixed(2))}`;

test("Los contenedores en reposo son de los tres tamaños, no se atraviesan y todos tienen apoyo", () => {
  const seen = new Map();
  for (const b of resting) {
    seen.set(b.feet, (seen.get(b.feet) ?? 0) + 1);
    const list = [...near(b)];
    for (const o of list) if (o !== b) assert.ok(!clash(b, o), `${say(b)} y ${say(o)}`);
    const ground = b.y < 1.5 || Math.abs(b.y - 7.65) < 0.1;
    assert.ok(ground || borne(b, list), `sin apoyo: ${say(b)}`);
  }
  for (const feet of [20, 40, 45]) assert.ok(seen.get(feet) > 5, `${feet}: ${seen.get(feet)}`);
  assert.equal(new Set(resting.map((b) => b.n)).size, resting.length, "números repetidos");
});

test("En los bloques, una pila de 20 pies puede ser más alta en una mitad que en la otra", () => {
  // Whether there is one of 20 ft in the other half of its place, `up` metres above it
  const beside = (b, up) =>
    [...near(b)].some((o) => {
      const [aside, along] = [o.x0 - b.x0, o.z0 - b.z0].map(Math.abs).sort((p, q) => p - q);
      return (
        o.feet === 20 &&
        Math.abs(o.y - b.y - up) < 0.03 &&
        aside < 0.05 &&
        Math.abs(along - 2 * half) < 0.05
      );
    });
  const higher = yard.filter((b) => b.feet === 20 && !beside(b, 0) && beside(b, -2.64));
  assert.ok(higher.length > 5, `${higher.length}`);
});

test("Durante una ronda ninguno cambia de tamaño, ni se mete en otro, ni se posa en el aire", () => {
  const landed = new Set(),
    doubles = new Set();
  for (const [i, l] of lanes.entries()) {
    // One crane of each pattern, and the rest of the time in long steps
    const step = i < 4 ? 3 : 41,
      size = new Map();
    for (let t = noon; t < noon + round * cycleSeconds; t += step) {
      updateLane(l, i, t, 0);
      const now = [...l.cargo].flatMap(([cycle, m]) => {
        const feet = laneFeet(l, cycle),
          pair = feet === 20 && !splitAt(l, cycle),
          metres = m.scale.x;
        assert.equal(m.userData.feet, feet);
        assert.ok(Math.abs(metres - long[pair ? 40 : feet]) < 1e-9, `${metres} con ${feet}`);
        assert.equal(size.get(cycle) ?? feet, feet, `el ciclo ${cycle} cambia`);
        size.set(cycle, feet);
        const still = !m.userData.skin;
        // It stays under its hook, and on the trailer that has it.
        const { x, y, z } = m.position,
          { y: turn } = m.rotation,
          hung = cargoAt(t, l, l.crane, cycle);
        if (l.boxes === 2 && hung.where === "truck") {
          const pose = aboard(hung, trailerOf(l, craneTrucks(l, t), cycle));
          assert.ok(Math.hypot(pose.x - x, pose.z - z) < 1e-6, `STS ${l.id}, ciclo ${cycle}`);
          doubles.add(`${cycle % 2 ? "detrás" : "delante"} ${feet}`);
        }
        // Two that go together are one mesh.
        return (pair ? [half, -half] : [0]).map((u) =>
          solid({ x: x + u * Math.cos(turn), y, z: z - u * Math.sin(turn) }, long[feet], turn, {
            feet,
            still,
            cycle,
          }),
        );
      });
      for (const [k, b] of now.entries()) {
        // On a trailer that turns, the box of its sides says nothing.
        const turned = Math.abs(Math.sin(2 * l.cargo.get(b.cycle).rotation.y)) > 0.01;
        if (turned) continue;
        for (const o of [...near(b), ...now.slice(k + 1)])
          assert.ok(!clash(b, o), `STS ${l.id} en ${t - noon}: ${say(b)} y ${say(o)}`);
        if (!b.still) continue;
        landed.add(b.feet);
        assert.ok(borne(b, [...near(b), ...now]), `STS ${l.id} en ${t - noon}, al aire: ${say(b)}`);
      }
    }
  }
  assert.deepEqual([...landed].sort(), [20, 40, 45]);
  if (globalThis.openterminalPlan)
    for (const feet of [20, 40, 45])
      for (const at of ["delante", "detrás"])
        assert.ok(doubles.has(`${at} ${feet}`), `${at} ${feet}`);
});

test("El spreader de cada grúa de muelle se ve abierto a la medida de lo que coge", () => {
  const spreaders = scene.children.filter((m) => m.userData.source),
    [m, at] = [new T.Matrix4(), new T.Vector3()],
    seen = new Set();
  for (const [i, l] of lanes.entries())
    for (let t = noon; t < noon + round * cycleSeconds; t += 19) {
      updateLane(l, i, t, 0);
      const p = place(l.ship.frame, l.x + l.m.dx, l.m.crane),
        hook = new T.Vector3(p.x, l.m.hook, p.z);
      for (const mesh of spreaders)
        for (let k = 0; k < mesh.count; k++) {
          mesh.getMatrixAt(k, m);
          if (at.setFromMatrixPosition(m).distanceTo(hook) > 1e-3) continue;
          const { grip } = mesh.geometry.attributes,
            open = long[40] + 2 * grip.getX(k);
          assert.ok(Math.abs(open - l.m.open) < 1e-3, `STS ${l.id}: ${open} y es ${l.m.open}`);
          assert.ok(Math.abs(grip.getY(k) - l.m.twin) < 1e-3, `STS ${l.id}: pestillos`);
          seen.add(l.m.locked && Math.round(l.m.open) + 10 * l.m.twin);
        }
    }
  // Two of 20 ft, one of them, one of 40 and one of 45
  for (const kind of [22, 6, 12, 14]) assert.ok(seen.has(kind), `${kind} de ${[...seen]}`);
});

test("Los de la puerta van con su tamaño en el camión, en la grúa y en el bloque", () => {
  const seen = new Map(),
    feet = new Set();
  const [together, waiting, where] = [new Set(), new Set(), new Map()];
  for (let t = noon; t < noon + 3600; t += 7) {
    for (const s of stations) s.update(t);
    const aboard = pickables.filter((m) => m.visible && m.userData.details?.truck);
    for (const m of pickables) {
      const d = m.userData.details;
      if (!d || !m.visible) continue;
      const twin = d.mate !== undefined;
      assert.ok(Math.abs(m.scale.x - long[twin ? 40 : d.feet]) < 1e-9);
      if (twin) together.add(d.n);
      // One of 20 ft on its own keeps its half of the bay: along the block it never moves again.
      if (d.feet === 20 && !twin && m.position.y > 3 && !d.area.startsWith("Camión")) {
        const u = Math.abs(Math.sin(m.rotation.y)) > 0.7 ? m.position.z : m.position.x;
        assert.ok(Math.abs((where.get(d.n) ?? u) - u) < 0.01, `${d.n} se corre en el bloque`);
        where.set(d.n, u);
        // With the other one still on the trailer, half a place away from it
        if (m.position.y > 6 && d.area.startsWith("RTG"))
          for (const o of aboard)
            if (o !== m && Math.abs(apart(o, m) - long[20]) < 0.1) waiting.add(d.n);
      }
      assert.equal(seen.get(d.n) ?? d.feet, d.feet, `${d.n}`);
      seen.set(d.n, d.feet);
      feet.add(d.feet);
      const b = solid(m.position, m.scale.x, m.rotation.y, d);
      if (Math.abs(m.position.y - 6.66) > 0.01) continue;
      const list = [...near(b)];
      for (const o of list) assert.ok(!clash(b, o), `${say(b)} y ${say(o)}`);
      if (d.area.startsWith("RTG") === false) assert.ok(borne(b, list), say(b));
    }
  }
  assert.ok(feet.has(20) && feet.has(40));
  assert.ok(together.size && waiting.size, `${together.size} juntos, ${waiting.size} sueltos`);
});
