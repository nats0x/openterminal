// The automatic yard cranes of the demo along their block, with the stacks that the scene
// builds under them and without a browser
import assert from "node:assert/strict";
import test from "node:test";
import { waterside } from "../src/model/waterside.js";
import { registerHooks } from "./hooks.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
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
  { clocks, idleRtg, laneRtg, stationRtg } = await import("../src/model/sim.js"),
  { still } = await import("../src/model/queues.js"),
  { dispatch, idleBlocks } = await import("../src/model/traffic.js");
await import("../src/scene/blocks.js");

const start = Date.parse("2026-12-28T00:00:00Z") / 1000,
  other = terminal(readLayout(waterside())),
  cranes = G.blocks.filter((b) => b.end),
  mate = (b) => G.blocks.find((p) => p.index === b.index && p !== b),
  free = idleBlocks(G, traffic),
  // What moves the crane of a block, as a function of the hour
  motion = (b) => {
    const i = G.cranes.findIndex((c, k) => c.block === b && traffic.cranes[k]),
      s = traffic.stations.find((p) => p.block === b);
    if (i >= 0) {
      const lane = traffic.cranes[i];
      return (t) => laneRtg(clocks(t, lane).rtg, b.stops, lane, b.reach, b.keep);
    }
    return s
      ? (t) => stationRtg(t + s.phase, s.period, b.stops, b.reach, s.places, b.keep)
      : (t) => idleRtg(t + free.get(b), b.stops, b.end > 0, b.keep);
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

dispatch(other); // which shares the blocks between their cranes
// The two cranes of each block of a terminal
const pairsOf = ({ blocks }) =>
  blocks
    .filter((b) => b.twin && b.end < 0)
    .map((b) => [b, blocks.find((p) => p.index === b.index && p !== b)]);

test("Las pilas de un bloque automático van seguidas, sin un hueco entre sus dos grúas", () => {
  for (const g of [G, other])
    for (const pair of pairsOf(g)) {
      const bays = pair.flatMap((b) => b.bays),
        steps = bays.slice(1).map((u, i) => u - bays[i]);
      // The racks of the reefers take some metres more. With only reefers, one more bay and its rack need
      // 27.4 m, and there may be a bit less.
      const most = pair[0].cargo === "reefer" ? 27.4 : pair.some((b) => b.racks) ? 16.5 : 14;
      assert.ok(
        Math.min(...steps) > 12.4 && Math.max(...steps) < most,
        `${pair[0].name}: ${steps}`,
      );
    }
});

test("En cada bloque sin reefers una grúa llega hasta donde está la otra", () => {
  for (const g of [G, other])
    for (const [a, b] of pairsOf(g)) {
      if (a.racks || b.racks) continue;
      const long = b.x - a.x,
        far = [a, b].map((p) => Math.max(...p.stops.map(Math.abs))),
        // The other one, by its vehicles or at the end of its two first bays
        rest = Math.min(...far, 75);
      // The bays go to one and the other by turns. That of a ship has time for some 250 m.
      assert.ok(
        Math.max(...far) > Math.min(long - rest - 21 - 28, 225),
        `${a.name}: ${far.map(Math.round)} de ${Math.round(long)}`,
      );
      for (const p of [a, b])
        for (const dx of p.stops)
          assert.ok(
            [...a.bays, ...b.bays].some((u) => Math.abs(u - p.x - dx) < 1e-6),
            p.name,
          );
    }
});

test("Dos grúas del mismo bloque nunca se tocan, vayan donde vayan", () => {
  let turns = 0;
  for (const [a, b] of pairsOf(G)) {
    if (free.has(a) && free.has(b)) {
      // They take turns to go far, so it depends on the hour.
      const [p, q] = [a, b].map(motion);
      turns++;
      for (let t = start; t < start + 14400; t += 1) {
        const between = b.x + q(t).dx - a.x - p(t).dx;
        assert.ok(between > 20.9, `${a.name}: ${between.toFixed(1)} m en ${t - start}`);
      }
    } else {
      // With vehicles an incident may delay only one of them, so not even then.
      const ends = (p) => [0, p.reach, ...p.stops].map((dx) => p.x + dx),
        between = Math.min(...ends(b)) - Math.max(...ends(a));
      assert.ok(between > 20.9, `${a.name}: ${between.toFixed(1)} m`);
    }
    // Nor do they have a container in the same place.
    const bays = [a, b].flatMap((p) => p.stops.map((dx) => Math.round(p.x + dx)));
    assert.equal(new Set(bays).size, bays.length, a.name);
  }
  assert.ok(turns > 5);
});

for (const [name, b] of kinds)
  test(`La grúa de ${b.name.trim()} (${name}) va a sus bahías a 4 m/s y sin saltos`, () => {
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
    // With a truck every 150 s there is no time for those that are more than 136 m away.
    const most = name.startsWith("camiones") ? 136 : Infinity,
      own = b.stops.filter((dx) => Math.abs(dx) < most);
    assert.equal(seen.size, own.length, "va a todas");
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
    const tops = [b, mate(b)].flatMap(topsOf),
      at = motion(b);
    assert.ok(tops.length > 40, name);
    over = Math.max(over, ...tops.map(([, , y]) => y));
    for (let t = start; t < start + 21600; t += 0.5) {
      const state = at(t),
        { away, height, moved } = state;
      // What it does with its vehicles has tests of its own.
      if (!away && height < 13) continue;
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
  const world = still({ G, port, traffic }, start + 32400),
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
