// What can be chosen in the simulation: several cranes, how long they stop and ships that come late
import assert from "node:assert/strict";
import test from "node:test";
import { callsBetween, portCalls, shipsAt, timesOf } from "../src/model/calls.js";
import { lifts } from "../src/model/incidents/common.js";
import { scenarios } from "../src/model/incidents/index.js";
import { roadAt } from "../src/model/incidents/jam.js";
import { late } from "../src/model/incidents/late.js";
import { atWork, breakdown } from "../src/model/incidents/quay.js";
import { readLayout, terminal } from "../src/model/layout.js";
import { dispatch, touching } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const now = Date.parse("2026-12-26T21:00:00Z") / 1000,
  day = 24 * 3600;
// The terminal of several quays, or the one of a plan with real ships, which has no simulated ones
function worldOf(real) {
  const G = terminal(readLayout(waterside()));
  if (real) for (const c of G.cranes) c.on = false;
  const port = portCalls(G, dispatch(G));
  if (real) port.berths = [];
  return { G, port, traffic: port.traffic };
}
const world = worldOf();
// Nobody of the road touches somebody who waits, in all of an incident
function clear({ stops, delay, window, at }, step) {
  for (let t = window[0]; t < window[1]; t += step) {
    const road = roadAt(world, stops, delay, t),
      list = road.filter(([id]) => stops.has(id));
    for (const [i, [a, p]] of list.entries())
      for (const [b, q] of road) {
        if (a === b || list.slice(0, i).some(([o]) => o === b)) continue;
        assert.ok(
          !p.some((u) => q.some((v) => touching(u, v))),
          `${a} toca ${b} a los ${t - at} s`,
        );
      }
  }
}

test("Se paran las grúas que se elijan, de uno o de varios barcos, y cuentan todas", () => {
  const ships = atWork(world, now);
  assert.ok(ships.length > 1 && ships.every((s) => s.name && s.ids.length));
  for (const ids of [ships[0].ids.slice(0, 2), ships.flatMap((s) => s.ids)]) {
    const incident = breakdown.make(world, ids[0], now, { ids });
    assert.ok(incident, `${ids.length} grúas`);
    // All of them are stopped five minutes after the first one.
    assert.equal(incident.effect(incident.at + 300)[0][0], ids.length);
    assert.equal(incident.effect(incident.window[1] - 1)[0][0], 0);
    assert.equal(incident.beacons.length, ids.length);
    const [without, within] = incident.rate(incident.at + 800);
    assert.ok(within < without);
    clear(incident, 7);
  }
});

test("Un parón dura lo que se pide y nadie choca mientras tanto", () => {
  const [{ ids }] = atWork(world, now, 7200 + 2100);
  for (const long of breakdown.lasts) {
    const incident = breakdown.make(world, ids[0], now, { long });
    assert.equal(incident.delay, long);
    assert.equal(incident.effect(incident.at + long - 1)[0][0], 1);
    assert.equal(incident.effect(incident.at + long + 1)[0][0], 0);
    clear(incident, long > 1800 ? 31 : 11);
  }
});

test("A la hora que se pide, de cualquier día de la semana, se para una grúa", () => {
  for (let d = -1; d < 7; d++) {
    const at = now + d * day,
      [ship] = atWork(world, at);
    if (!ship) continue;
    const incident = breakdown.make(world, ship.ids[0], at);
    assert.ok(incident.at >= at && incident.at < at + 1800, `día ${d}`);
  }
});

test("Un barco que llega tarde atraca y trabaja con ese retraso, y luego todo queda como estaba", () => {
  const { port, traffic } = world,
    before = JSON.stringify(port.berths.map((b) => [b.plan, b.calls]));
  for (const { id } of late.places(world, now).list)
    for (const long of late.lasts) {
      const [index, call] = id.split("/").map(Number),
        berth = port.berths[index],
        { etb, etd } = timesOf(berth, call),
        lane = traffic.cranes[berth.cranes[0] - 1],
        work = lifts(lane, etb, etd),
        incident = late.make(world, id, now, { long }),
        back = incident.starts();
      assert.deepEqual(timesOf(berth, call), { etb: etb + long, etd: etd + long });
      // There is no ship at the hour of the plan, nor does its crane work.
      const moored = (t) => shipsAt(port, berth, t).some((s) => s.state === "moored");
      assert.equal(moored(etb + 60), false);
      assert.equal(moored(etb + long + 60), true);
      assert.deepEqual(
        lifts(lane, etb + long, etd + long),
        work.map((t) => t + long),
      );
      assert.equal(lifts(lane, etb, etb + long).length, 0);
      // The ones that come next wait for their place.
      const own = callsBetween(port, etb, etb + 6 * day).filter((c) => c.berth === index);
      for (const [i, c] of own.entries())
        if (i) assert.ok(c.etb >= own[i - 1].etd + 1800, `${c.visit} no cabe`);
      back();
      assert.equal(JSON.stringify(port.berths.map((b) => [b.plan, b.calls])), before);
    }
});

test("Con barcos reales, cada incidente tiene dónde pasar o dice qué falta", () => {
  const real = worldOf(true);
  for (const s of scenarios) {
    const { list, why } = s.places(real, now);
    assert.ok(list.length ? !why : why, s.key);
    if (list.length)
      assert.ok(
        s.first(real, now).some((id) => s.make(real, id, now)),
        s.key,
      );
  }
});
