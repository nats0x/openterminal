// The breakdown of an automatic yard crane: the other one of its block does its work and never touches it
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { portCalls } from "../src/model/calls.js";
import { workOf } from "../src/model/incidents/block.js";
import { discs } from "../src/model/incidents/crew.js";
import { roadAt } from "../src/model/incidents/jam.js";
import { takeover } from "../src/model/incidents/twin.js";
import { readLayout, terminal } from "../src/model/layout.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { idleRtg } from "../src/model/sim.js";
import { dispatch, idleBlocks } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const now = Date.parse("2026-12-28T09:00:00Z") / 1000,
  worldOf = (plan) => {
    const G = terminal(readLayout(plan)),
      port = portCalls(G, dispatch(G));
    return { G, port, traffic: port.traffic };
  },
  worlds = { demo: worldOf(rotterdam()), muelles: worldOf(waterside()) },
  known = new Map(),
  // The incident at a place of a plan, kept for all the tests
  sample = (name, id, mends) => {
    const key = `${name} ${id} ${mends}`;
    if (!known.has(key))
      known.set(key, takeover.make(worlds[name], id, now, { comes: 300, mends }));
    return known.get(key);
  },
  // Some places of each plan with their incident, their two blocks and what both cranes do at an hour
  all = Object.entries(worlds).flatMap(([name, world]) =>
    takeover
      .places(world, now)
      .list.slice(0, 3)
      .flatMap(({ id, name: place }) => {
        const incident = sample(name, id, 1350);
        if (!incident) return [];
        const { block: b } = world.G.cranes[id],
          [{ block: mate, at }] = incident.cranes;
        return [
          {
            ...{ name: `${place}, ${name}`, world, id, incident, b, mate },
            both: (t) => [incident.lane(id, t).yard, at(t)],
          },
        ];
      }),
  );

test("Se puede en los bloques con dos grúas, y si no los hay dice qué falta", () => {
  for (const [name, world] of Object.entries(worlds)) {
    const { list, why } = takeover.places(world, now);
    assert.ok(list.length > 2 && !why, name);
    for (const { id } of list) {
      const { block } = world.G.cranes[id];
      assert.ok(block.twin);
      // The other one has no trucks of its own.
      assert.ok(!world.traffic.stations.some((s) => s.block.index === block.index));
    }
    assert.ok(all.filter((a) => a.world === world).length > 1, `no sale en ${name}`);
  }
  for (const plan of [undefined, automated()]) {
    const { list, why } = takeover.places(worldOf(plan), now);
    assert.equal(list.length, 0);
    assert.match(why, /dos grúas/);
  }
});

test("Las dos grúas de un bloque nunca se tocan ni se cruzan mientras una está averiada", () => {
  for (const { name, incident, b, mate, both } of all) {
    let least = Infinity;
    for (let t = incident.window[0]; t < incident.window[1]; t += 0.5) {
      const [own, other] = both(t);
      least = Math.min(least, mate.x + other.dx - b.x - own.dx);
    }
    assert.ok(least > 20.9, `${name}: ${least.toFixed(1)} m`);
  }
});

test("La otra grúa llega a la última bahía del bloque, trabaja allí y vuelve a su sitio", () => {
  for (const { name, incident, b, mate, both } of all) {
    const visited = new Set(),
      first = Math.min(...b.bays.map((u) => Math.abs(u - b.x)));
    for (let t = incident.window[0]; t < incident.window[1]; t += 0.5) {
      const [own] = both(t);
      for (const [k, m] of own.moved.entries())
        if (m.held) visited.add(Math.abs(b.stops[k])).add(k);
    }
    assert.ok(visited.has(first), `${name}: no llega al final`);
    // Each bay is there twice: with its number and with its distance.
    assert.ok(visited.size >= 6, `${name}: pocas bahías`);
    // Before it all, and when the broken one works again, it only goes to its own bays.
    const most = Math.max(...mate.stops.map(Math.abs));
    for (const t of [incident.at - 60, incident.at, incident.at + incident.delay]) {
      const [, other] = both(t);
      assert.ok(Math.abs(other.dx) <= most, name);
    }
  }
});

test("Ninguna de las dos da un salto, ni los contenedores que mueven", () => {
  const step = 0.2;
  for (const { name, incident, both } of all) {
    let last = both(incident.window[0]);
    for (let t = incident.window[0] + step; t < incident.window[1]; t += step) {
      const next = both(t);
      for (const [i, m] of next.entries()) {
        const o = last[i],
          when = `${name}, grúa ${i} a los ${(t - incident.at).toFixed(1)} s`;
        assert.ok(Math.abs(m.dx - o.dx) < 4.2 * step, when);
        assert.ok(Math.abs(m.trolley - o.trolley) < 2.2 * step, when);
        assert.ok(Math.abs(m.height - o.height) < 1.9 * step, when);
        // It travels far with its hook over the stacks.
        if (i && Math.abs(m.dx - o.dx) > 3 * step)
          assert.ok(m.height > 12 || o.height < 11.1, when);
        for (const [k, box] of m.moved.entries()) {
          const was = o.moved[k];
          assert.ok(Math.hypot(box.row - was.row, box.y - was.y) < 2.4 * step, `${when}, caja`);
          assert.ok(Math.abs(box.dx - was.dx) < 0.01, `${when}, caja a lo largo`);
        }
      }
      last = next;
    }
  }
});

test("La que se avería se aparta a su extremo, y nadie toca sus patas", () => {
  for (const { name, world, incident, b, both } of all) {
    const work = workOf(b),
      van = incident.vehicles[0];
    let still = 0;
    for (let t = incident.at; t < incident.window[1]; t += 1) {
      const [{ dx }] = both(t),
        u = dx * b.heading;
      if (u < -4) still++;
      const near = roadAt(world, incident.stops, incident.delay, t);
      if (van.at(t)) near.push(["furgoneta", [discs("van", van.at(t))]]);
      for (const [id, list] of near)
        for (const d of list)
          for (const i of [0, 2, 4, 6]) {
            const [p, q] = work.from({ x: d[i], z: d[i + 1] }),
              // From there to the nearest of its legs, 3 m long and 1.4 m wide
              far = Math.min(
                ...[-7.8, 7.8].flatMap((e) =>
                  [-6, 6.6 + 3 * b.rows].map((w) =>
                    Math.hypot(
                      Math.max(0, Math.abs(p - u - e) - 1.5),
                      Math.max(0, Math.abs(q - w) - 0.7),
                    ),
                  ),
                ),
              );
            assert.ok(far > 1.3, `${name}: ${id} toca una pata a los ${t - incident.at} s`);
          }
    }
    assert.ok(still > incident.delay / 2, name);
  }
});

test("Cuesta movimientos, y la avería dura lo que se pide", () => {
  const { id } = all[0];
  for (const mends of takeover.times.find((o) => o.key === "mends").list) {
    const incident = sample("demo", id, mends),
      { delay } = incident;
    // The arrival, the repair and what it takes to leave, in whole beats
    assert.ok(delay >= 450 + mends && delay < 750 + mends && delay % 300 === 0, `${delay} s`);
    const [cranes, vehicles, moves] = incident.effect(incident.at + delay - 60).map(([n]) => n);
    assert.ok(cranes >= 1 && vehicles >= 1 && moves > 5, `${cranes} ${vehicles} ${moves}`);
    const [without, within] = incident.rate(incident.at + delay - 60);
    assert.ok(within < without);
    assert.equal(incident.effect(incident.at - 1)[0][0], 0);
  }
});

test("Antes de la avería la otra grúa hace lo de siempre", () => {
  for (const { world, incident, mate, both } of all) {
    const ahead = idleBlocks(world.G, world.traffic).get(mate);
    for (let t = incident.window[0]; t < incident.at; t += 7)
      assert.deepEqual(both(t)[1], idleRtg(t + ahead, mate.stops, mate.end > 0, mate.keep));
  }
});
