// Quay cranes that take the containers of 20 ft one by one: the crane goes along its rails from one
// to the other, its truck waits for both, and the log has two moves.
import assert from "node:assert/strict";
import test from "node:test";
import { laneCargo, movesAt, portCalls, timesOf } from "../src/model/calls.js";
import { laneMate, laneUnit, movements } from "../src/model/history.ts";
import { draw, preset, terminal } from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import {
  clocks,
  code,
  cycleSeconds,
  jobAt,
  laneFeet,
  liftsOf,
  round,
  spanOf,
  splitAt,
  stsAt,
} from "../src/model/sim.js";
import { half, long } from "../src/model/sizes.js";
import { shipDesign, topOf } from "../src/model/stowage.js";
import { craneTrucks, dispatch, trailerOf } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const plan = (change) => {
    const p = draw(preset());
    change(p);
    return p;
  },
  sites = [
    ["camiones", plan(() => {})],
    ["shuttles", plan((p) => Object.assign(p, { carrier: { type: "shuttle" } }))],
    ["varios muelles", waterside()],
  ].map(([name, p]) => {
    const G = terminal(p),
      port = portCalls(G, dispatch(G)),
      // As the scene has them
      lanes = port.traffic.cranes.map((l, i) => l && { ...l, crane: G.cranes[i], index: i });
    return { name, G, port, lanes, loose: lanes.filter((l) => l?.loose !== undefined) };
  });
// A call that the crane of a lane works
const worked = ({ calls }) => {
  let call = 5000;
  while (!spanOf(call, calls)[1]) call++;
  return call;
};
// A round of a crane in the middle of the work of a ship, as the seconds at which it begins and
// ends
const during = (lane) => {
  const [first, count] = spanOf(worked(lane), lane.calls),
    from = first + round * Math.floor(count / round / 2);
  return [from * cycleSeconds - lane.phase, (from + round) * cycleSeconds - lane.phase];
};

test("Hay grúas que cogen de uno en uno los de 20 que llegan, y otras los que se van", () => {
  for (const { name, loose } of sites)
    for (const way of [0, 1])
      assert.ok(
        loose.some((l) => l.loose === way),
        `${name}: ${way}`,
      );
  for (const { lanes } of sites)
    for (const l of lanes.filter(Boolean))
      for (let cycle = 0; cycle < round; cycle++)
        assert.equal(
          splitAt(l, cycle),
          laneFeet(l, cycle) === 20 && l.loose === Number(jobAt(cycle).load),
        );
});

test("La grúa se corre sola y en vacío, y está quieta cuando coge y cuando suelta", () => {
  let moved = 0;
  for (const { name, loose } of sites)
    for (const lane of loose) {
      const [from, to] = during(lane),
        at = (t) => stsAt(clocks(t, lane).sts, lane.calls, lane);
      let a = at(from);
      for (let t = from; t < to; t += 0.1) {
        const m = at(t),
          when = `${name}, STS ${lane.index + 1} en ${(t - from).toFixed(1)}`,
          [dx, dz, dy] = ["dx", "crane", "hook"].map((k) => Math.abs(m[k] - a[k]));
        assert.ok(dx < 0.08 && dz < 0.35 && dy < 0.35, `${when}: salta ${dx}, ${dz}, ${dy}`);
        if (dx > 1e-9) assert.ok(!m.locked && !a.locked, `${when}: se corre con carga`);
        // Low, over the truck or inside the stacks, it never goes along the quay.
        if (dx > 0.02) assert.ok(m.hook > 7, `${when}: se corre con el gancho a ${m.hook}`);
        if (m.locked !== a.locked) assert.ok(dx + dz + dy < 0.01, `${when}: cambia en marcha`);
        moved = Math.max(moved, Math.abs(m.dx));
        a = m;
      }
    }
  assert.ok(Math.abs(moved - half) < 1e-9);
});

test("Cada uno de 20 va a su mitad del camión y del bloque, sin saltos ni choques", () => {
  for (const { name, port, loose } of sites)
    for (const lane of loose) {
      const [from, to] = during(lane),
        last = new Map(),
        hands = new Map();
      for (let t = from; t < to; t += 0.1) {
        const poses = craneTrucks(lane, t),
          m = stsAt(clocks(t, lane).sts, lane.calls, lane),
          list = laneCargo(port, lane, t),
          when = `${name}, STS ${lane.index + 1} en ${(t - from).toFixed(1)}`,
          held = list.filter(([, p]) => p.where === "sts");
        assert.ok(held.length <= 1, `${when}: lleva ${held.length}`);
        assert.equal(held.length > 0, m.locked, `${when}: con carga`);
        for (const [key, p] of list) {
          const on = p.where === "truck" && trailerOf(lane, poses, key),
            angle = on ? (on.box ?? on.angle) : p.angle,
            at = on
              ? {
                  x: on.x + p.aside * Math.cos(angle),
                  z: on.z - p.aside * Math.sin(angle),
                  y: on.y ?? 2.76,
                }
              : p,
            before = last.get(key);
          if (before) {
            const far = Math.hypot(at.x - before.x, at.z - before.z);
            assert.ok(far < 1.4, `${when}: ${key} salta ${far.toFixed(2)} m en ${p.where}`);
            assert.ok(Math.abs(at.y - before.y) < 0.35, `${when}: ${key} de ${before.y} a ${at.y}`);
          }
          last.set(key, at);
          if (p.where === "sts") {
            // The hook is over it, open to its length.
            const { frame } = lane.crane.ship,
              hook = place(frame, lane.crane.x + m.dx, m.crane);
            assert.ok(
              Math.hypot(hook.x - at.x, hook.z - at.z) < 1e-6,
              `${when}: ${key} descolgado`,
            );
            const feet = laneFeet(lane, key),
              pair = feet === 20 && !splitAt(lane, key);
            assert.ok(Math.abs(m.open - long[pair ? 40 : feet]) < 1e-9, `${when}: ${m.open}`);
            assert.equal(m.twin, pair ? 1 : 0, when);
          }
          if (hands.get(key)?.at(-1) !== p.where)
            hands.set(key, [...(hands.get(key) ?? []), p.where]);
        }
        // Both ride together and never touch.
        for (const [key] of list) {
          if (key % 1) continue;
          const [a, b] = [
            last.get(key),
            list.some(([k]) => k === key + 0.5) && last.get(key + 0.5),
          ];
          if (b && Math.abs(a.y - b.y) < 2.5)
            assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > long[20], `${when}: ${key} toca al otro`);
        }
      }
      assert.ok(
        [...hands.keys()].some((k) => k % 1),
        `${name}: ninguno suelto`,
      );
    }
});

test("Lo que cuelga pasa por encima de las pilas del barco", () => {
  for (const { name, G, port, loose } of sites)
    for (const lane of loose) {
      const [from, to] = during(lane),
        c = G.cranes[lane.index],
        { stacks } = shipDesign(port.berths[lane.berth].ship),
        work = stacks.filter((s) => Math.abs(s.x - c.x) < 0.1);
      assert.ok(work.length > 8);
      for (let t = from; t < to; t += 0.25) {
        const m = stsAt(clocks(t, lane).sts, lane.calls, lane),
          low = m.hook + (m.locked ? -1.31 : 1.31);
        for (const s of work) {
          const [apart, own] = [Math.abs(m.crane - s.z), s.levels === 3];
          if (apart > 2.4 || (own && apart < 0.6)) continue;
          // The rows that the crane works on may have two more.
          const high = topOf(s.levels + (own ? 2 : 0));
          assert.ok(low > high + 0.4, `${name}, STS ${lane.index + 1}: a ${low} sobre ${high}`);
        }
      }
    }
});

test("El histórico y el plan de atraques cuentan los dos izados de cada pareja suelta", () => {
  const { G, port, lanes, loose } = sites[0];
  for (const lane of loose) {
    const berth = port.berths[lane.berth],
      call = worked(lane),
      { etb, etd } = timesOf(berth, call),
      own = movements(G, port.traffic, etb, etd, port).filter(
        (e) => e.equipment === `STS-${String(lane.index + 1).padStart(2, "0")}`,
      ),
      [, count] = spanOf(call, lane.calls);
    assert.equal(own.length, (count * liftsOf(lane)) / round);
    assert.ok(liftsOf(lane) > round);
    const singles = own.filter((e) => e.size === "20");
    assert.equal(singles.length, (2 * count * (liftsOf(lane) - round)) / round);
    // Each lift is in the hook just before or just after, with its own number.
    for (const e of own.slice(0, 40)) {
      const cycle = Math.floor((e.t + lane.phase) / cycleSeconds),
        units = splitAt(lane, cycle)
          ? [code(laneUnit(cycle, lane.index)), code(laneMate(cycle, lane.index))]
          : [e.unit];
      assert.ok(units.includes(e.unit), `${e.unit} no es de ${units}`);
      const [before, after] = [-0.5, 0.5].map(
        (d) => stsAt(clocks(e.t + d, lane).sts, lane.calls, lane).locked,
      );
      assert.ok(before && !after, `${e.unit} en ${e.t}`);
    }
    // The berth plan says the same as the log at any moment.
    for (const share of [0.1, 0.35, 0.5, 0.82, 1]) {
      const t = etb + share * (etd - etb),
        done = movements(G, port.traffic, etb, t, port).filter((e) =>
          berth.cranes.includes(Number(e.equipment.match(/^STS-(\d+)/)?.[1])),
        ),
        sum = (kind) => done.filter((e) => e.kind === kind).length;
      assert.deepEqual(movesAt(port, berth, call, t), { in: sum("Descarga"), out: sum("Carga") });
    }
  }
  assert.equal(liftsOf(lanes.find((l) => l?.loose === undefined)), round);
});
