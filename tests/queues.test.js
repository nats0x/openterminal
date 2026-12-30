// The queues of the AGVs: nobody touches anybody nor jumps, they get to each crane in time, and the log and the
// simulated incidents go by the same hours as the scene.
import assert from "node:assert/strict";
import test from "node:test";
import { laneCargo } from "../src/model/calls.js";
import { movements } from "../src/model/history.ts";
import { breakdown } from "../src/model/incidents/quay.js";
import { roadOf, wider } from "../src/model/incidents/road.js";
import { still } from "../src/model/queues.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { clocks, jobAt, lateAt, stsAt } from "../src/model/sim.js";
import { bodies, craneTrucks, touching } from "../src/model/traffic.js";
import { worldOf } from "../src/model/world.js";

const world = worldOf(rotterdam(), "Europe/Amsterdam"),
  { G, port, traffic } = world,
  now = Date.UTC(2026, 11, 30, 11) / 1000,
  hour = 3600,
  // Each lane with its crane and the hour of the first job that it has from now on
  lanes = traffic.cranes.flatMap((lane, i) => {
    if (!lane?.queue) return [];
    let first = now;
    while (!jobAt(Math.floor((first + lane.phase) / 150), lane.calls)) first += 150;
    return [[{ ...lane, crane: G.cranes[i] }, i, first]];
  }),
  away = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);

test("La mitad de las grúas de la demo tienen cola, con cuatro AGV cada una", () => {
  assert.equal(lanes.length, 5);
  for (const [l] of lanes) assert.equal(l.trucks, 4);
});

test("Nadie se toca ni salta, y nadie más pasa por su camino", () => {
  const road = roadOf(traffic);
  for (const [l, i, first] of lanes) {
    let before = null;
    for (let t = first - 1200; t < first + 8 * hour; t++) {
      const all = craneTrucks(l, t);
      for (const [k, p] of all.entries()) {
        if (!p) continue;
        if (before?.[k]) assert.ok(away(p, before[k]) < 6.1, `STS ${i + 1}, AGV ${k}, ${t}`);
        const own = bodies(p)[0];
        for (const q of all.slice(0, k))
          assert.ok(!q || !touching(own, bodies(q)[0]), `STS ${i + 1}, AGV ${k}, ${t}`);
        if (t % 13) continue;
        assert.ok(
          !road.busy(wider([own], 0.6), (m) => m.group === `lane ${i}`),
          `STS ${i + 1}, ${t}`,
        );
      }
      before = all;
    }
  }
});

test("Cada AGV está quieto bajo su grúa mientras le ponen o le quitan el contenedor", () => {
  for (const [l, i, first] of lanes) {
    let seen = 0;
    for (let t = first; t < first + 8 * hour; t += 2) {
      const { sts, rtg } = clocks(t, l),
        [a, b] = [sts, rtg].map((v) => Math.floor(v / 150)),
        check = (k, at) => {
          const [p, q] = [t, t + 1].map((v) => craneTrucks(l, v)[((k % 4) + 4) % 4]);
          assert.ok(p && q && away(p, q) < 1e-6 && away(p, at) < 0.2, `STS ${i + 1}, ${t}`);
          seen++;
        };
      const s = sts - a * 150;
      if (jobAt(a, l.calls) && s > 57 && s < 73) check(a, l.at(0, 0));
      const r = rtg - b * 150,
        given = jobAt(b, l.calls) && b % 2 === 0,
        taken = jobAt(b + 4, l.calls) && b % 2 !== 0;
      if ((given || taken) && r > 96 && r < 109) check(b, l.at(100, 0));
    }
    assert.ok(seen > 1000, `STS ${i + 1}: ${seen}`);
  }
});

test("La grúa de muelle se retrasa y recupera, y solo espera con el gancho arriba y vacío", () => {
  let stopped = 0;
  for (const [l, i] of lanes) {
    let before = clocks(now - 1, l).sts;
    for (let t = now; t < now + 48 * hour; t++) {
      const { sts } = clocks(t, l),
        gone = sts - before;
      assert.ok(gone > 0 && gone < 9, `STS ${i + 1}, ${t}`);
      // Its clock and the hour of each second of it are the same thing
      assert.ok(Math.abs(sts + lateAt(l, sts) - t - l.phase) < 1e-6);
      if (Math.abs(gone - 1) > 1e-6) {
        const [p, q] = [before, sts].map((v) => stsAt(v, l.calls, l)),
          moved = Math.abs(p.hook - q.hook) + Math.abs(p.crane - q.crane);
        // From one second to the next it may have begun to move.
        assert.ok(moved < 2.6, `STS ${i + 1}, ${t}: ${moved}`);
      }
      if (gone < 0.6) stopped++;
      before = sts;
    }
  }
  assert.ok(stopped > hour, `${stopped} s`);
});

test("Se forman colas en el muelle y en los bloques", () => {
  const most = { quay: 0, block: 0 };
  for (const [l] of lanes)
    for (let t = now; t < now + 48 * hour; t += 20) {
      const [a, b] = [craneTrucks(l, t), craneTrucks(l, t + 1)],
        rest = a.filter((p, k) => p && b[k] && away(p, b[k]) < 1e-6),
        // Nearer to its crane than to its block
        quay = rest.filter((p) => away(p, l.at(0, 0)) < away(p, l.at(100, 0))).length;
      most.quay = Math.max(most.quay, quay);
      most.block = Math.max(most.block, rest.length - quay);
    }
  assert.ok(most.quay >= 3 && most.block >= 3, JSON.stringify(most));
});

test("El historial dice la hora a la que se ve", () => {
  const log = movements(G, traffic, now, now + 6 * hour, port);
  for (const [l, i] of lanes) {
    const id = `STS-${String(i + 1).padStart(2, "0")}`,
      own = log.filter((m) => m.equipment === id);
    for (const m of own) {
      // The crane lets go of it at that second: ashore it is on its AGV a bit later, and aboard on the ship.
      const [before, after] = [-2, 5].map((s) => laneCargo(port, l, m.t + s)),
        by = before.filter(([, p]) => p.where === "sts").map(([key]) => key),
        to = m.kind === "Descarga" ? "truck" : "ship";
      assert.ok(
        by.some((key) => after.find(([k]) => k === key)?.[1].where === to),
        `${id}, ${m.t}`,
      );
    }
  }
});

test("Al simular un incidente nada salta, y desde entonces las grúas llevan su hora", () => {
  for (let at = now; at < now + 6 * hour; at += 437) {
    const then = still(world, at);
    for (const [l, i] of lanes) {
      const own = then.traffic.cranes[i],
        [p, q] = [l, own].map((v) => craneTrucks(v, at));
      for (const k of p.keys()) {
        assert.equal(!p[k], !q[k]);
        if (p[k]) assert.ok(away(p[k], q[k]) < 1e-3, `STS ${i + 1}, AGV ${k}, ${at}`);
      }
      const [a, b] = [l, own].map((v) => stsAt(clocks(at, v).sts, v.calls, v));
      assert.ok(
        Math.abs(a.hook - b.hook) + Math.abs(a.crane - b.crane) < 1e-3,
        `STS ${i + 1}, ${at}`,
      );
      assert.ok(Math.abs(clocks(at, l).rtg - clocks(at, own).rtg) < 1e-6);
      for (const t of [at + 400, at + hour])
        assert.ok(Math.abs(clocks(t, own).sts - t - own.phase) < 1e-6);
    }
  }
});

test("Con las colas se puede parar cualquier grúa de muelle que tenga trabajo", () => {
  const demo = still(world, now),
    { list } = breakdown.places(demo, now);
  assert.ok(list.length > 7);
  for (const { id } of list)
    if (demo.traffic.cranes[id]) assert.ok(breakdown.make(demo, id, now), `STS ${id + 1}`);
});
