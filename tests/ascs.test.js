// The automatic yard cranes of the demo along their half of the block, with the stacks that the scene
// builds under them and without a browser
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { waterside } from "../src/model/waterside.js";

const stands = {
  "ui/live.js": "export const real = false, plan = undefined, fleet = null;",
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
globalThis.__DEMO__ = true;
globalThis.Path2D = class {
  addPath() {}
};
const data = new Uint8ClampedArray(2 ** 24),
  ink = new Proxy(
    {},
    { get: () => () => ({ width: 99, data, addColorStop() {} }), set: () => true },
  );
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { G, port, traffic } = await import("../src/scene/plan.js"),
  { storage } = await import("../src/scene/containers.js"),
  { takeover } = await import("../src/model/incidents/twin.js"),
  { readLayout, terminal } = await import("../src/model/layout.js"),
  { within } = await import("../src/model/motion.js"),
  { clocks, idleRtg, laneRtg, stationRtg } = await import("../src/model/sim.js");
await import("../src/scene/blocks.js");

const start = Date.parse("2026-12-28T00:00:00Z") / 1000,
  other = terminal(readLayout(waterside())),
  cranes = G.blocks.filter((b) => b.end),
  // What moves the crane of a block, as a function of the hour
  motion = (b) => {
    const i = G.cranes.findIndex((c, k) => c.block === b && traffic.cranes[k]),
      s = traffic.stations.find((p) => p.block === b);
    if (i >= 0) {
      const lane = traffic.cranes[i];
      return (t) => laneRtg(clocks(t, lane).rtg, b.stops, lane, b.reach);
    }
    return s
      ? (t) => stationRtg(t + s.phase, s.period, b.stops, b.reach, s.places)
      : (t) => idleRtg(t, b.stops);
  },
  // One of each kind, with a block of reefers at its ends among them
  kinds = [
    ...new Map(
      cranes.map((b) => {
        const job = G.cranes.some((c, k) => c.block === b && traffic.cranes[k])
          ? "barco"
          : traffic.stations.some((s) => s.block === b)
            ? "camiones"
            : "sin vehículos";
        return [`${job}, ${b.transfer}${b.racks ? ", con reefers" : ""}`, b];
      }),
    ),
  ];

test("Cada grúa automática tiene bahías a las que ir en toda su mitad del bloque", () => {
  for (const { blocks } of [G, other])
    for (const b of blocks.filter((p) => p.end)) {
      const far = b.stops.map(Math.abs).sort((p, q) => p - q),
        last = Math.max(...b.bays.map((u) => Math.abs(u - b.x))),
        // Somebody goes into the racks of a whole block of reefers.
        whole = b.cargo !== "reefer";
      if (whole) assert.ok(far.at(-1) > last - 13.5, `${b.name}: ${far.at(-1)} de ${last}`);
      if (whole)
        for (const [i, d] of far.entries())
          assert.ok(d - (far[i - 1] ?? 0) < 45, `${b.name}: ${far.map(Math.round)}`);
      for (const dx of b.stops)
        assert.ok(
          b.bays.some((u) => Math.abs(u - b.x - dx) < 1e-6),
          b.name,
        );
    }
});

test("Dos grúas del mismo bloque nunca se tocan, vayan donde vayan", () => {
  for (const { blocks } of [G, other])
    for (const b of blocks.filter((p) => p.twin && p.end < 0)) {
      const mate = blocks.find((p) => p.index === b.index && p !== b),
        ends = (p) => [0, p.reach, ...p.stops].map((dx) => p.x + dx),
        between = Math.min(...ends(mate)) - Math.max(...ends(b));
      // Each one is 20.2 m long at most.
      assert.ok(between > 20.9, `${b.name}: ${between.toFixed(1)} m`);
    }
});

for (const [name, b] of kinds)
  test(`La grúa de ${b.name.trim()} (${name}) recorre su mitad a 4 m/s y sin saltos`, () => {
    const at = motion(b),
      dt = 0.25,
      seen = new Set();
    let a = at(start);
    for (let t = start + dt; t < start + 86400; t += dt) {
      const m = at(t),
        v = Math.abs(m.dx - a.dx) / dt;
      assert.ok(v < 4.2, `${v} m/s en ${t - start}`);
      for (const [k, box] of m.moved.entries()) {
        const old = a.moved[k];
        assert.ok(
          Math.hypot(box.row - old.row, box.y - old.y) < 0.45,
          `el contenedor ${k} salta en ${t - start}`,
        );
        if (box.held) seen.add(k);
      }
      a = m;
    }
    const last = Math.max(...b.stops.map(Math.abs)),
      far = Math.max(...[...seen].map((k) => Math.abs(b.stops[k])));
    // With a truck every 150 s there is no time for the last bays.
    assert.ok(far >= (name.startsWith("camiones") ? 130 : last), `${far} de ${last} m`);
  });

// Height of the top of each stack of a block, by its place along and across it
const topsOf = (b) => {
  const tops = new Map();
  for (const { userData } of storage.children)
    for (const c of userData.inventory) {
      if (c.area !== b.name.trim() || c.vessel) continue;
      const { x: u, z: v } = within(b.frame, c.position),
        i = b.bays.findIndex((p) => Math.abs(p - u) < 6.5);
      if (i < 0) continue;
      const k = `${i} ${v.toFixed(1)}`,
        top = c.position.y + 1.31;
      if (!(tops.get(k)?.[2] > top)) tops.set(k, [b.bays[i], v, top]);
    }
  return [...tops.values()];
};
// That the hook of a crane, and what hangs from it, are over some stacks
function clears(b, tops, { dx, trolley, height, locked }, when) {
  const u = b.x + dx,
    v = b.lane + b.dir * trolley,
    low = height + (locked ? -1.31 : 1.31);
  for (const [p, q, y] of tops)
    if (Math.abs(p - u) < 12.1 && Math.abs(q - v) < 2.4)
      assert.ok(low > y - 0.03, `${when}: a ${low.toFixed(2)} y la pila a ${y.toFixed(2)}`);
}
test("El gancho y lo que lleva pasan por encima de las pilas, y lo que mueve se apoya", () => {
  let over = 0;
  for (const [name, b] of kinds) {
    const tops = topsOf(b),
      at = motion(b);
    assert.ok(tops.length > 40, name);
    over = Math.max(over, ...tops.map(([, , y]) => y));
    for (let t = start; t < start + 21600; t += 0.5) {
      const state = at(t),
        { away, moved } = state;
      // What it does with its vehicles has tests of its own.
      if (!away) continue;
      clears(b, tops, state, name);
      for (const m of moved)
        if (!m.held) {
          const below = tops.find(
            ([p, q]) => Math.abs(p - b.x - m.dx) < 1 && Math.abs(q - b.lane - b.dir * m.row) < 0.1,
          );
          assert.ok(Math.abs(below?.[2] - (m.y - 1.31)) < 0.06, `${name}: en el aire`);
        }
    }
  }
  assert.ok(over > 13, "alguna pila tiene cinco alturas");
});

test("La que sustituye a una averiada pasa por encima de las pilas de las dos mitades", () => {
  const world = { G, port, traffic },
    [id] = takeover.first(world, start + 32400),
    incident = takeover.make(world, id, start + 32400, {}),
    { block: b } = G.cranes[id],
    [{ block: mate, at }] = incident.cranes,
    tops = [b, mate].flatMap(topsOf);
  for (let t = incident.at; t < incident.window[1]; t += 0.25) {
    clears(mate, tops, at(t), "la otra");
    clears(b, tops, incident.lane(id, t).yard, "la averiada");
  }
});
