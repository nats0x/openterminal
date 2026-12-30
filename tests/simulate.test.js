// What can be chosen in the simulation: several cranes, how long they stop and ships that come late
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { callsBetween, crewOf, postponed, shipsAt, timesOf } from "../src/model/calls.js";
import { rammed } from "../src/model/incidents/bays.js";
import { lifts, spare } from "../src/model/incidents/common.js";
import { dropped } from "../src/model/incidents/drop.js";
import { impactAt, placesOf } from "../src/model/incidents/impact.js";
import { scenarios } from "../src/model/incidents/index.js";
import { roadAt } from "../src/model/incidents/jam.js";
import { late } from "../src/model/incidents/late.js";
import { toppled } from "../src/model/incidents/pile.js";
import { atWork, breakdown } from "../src/model/incidents/quay.js";
import { recover } from "../src/model/incidents/recover.js";
import { takeover } from "../src/model/incidents/twin.js";
import { readLayout } from "../src/model/layout.js";
import { still } from "../src/model/queues.js";
import { replan } from "../src/model/ripple.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { touching } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";
import { worldOf } from "../src/model/world.js";

const now = Date.parse("2026-12-26T21:00:00Z") / 1000,
  day = 24 * 3600;
// The terminal of several quays
const quays = (real) => worldOf(readLayout(waterside()), undefined, real),
  world = quays();
// Nobody of the road touches somebody who waits, in all of an incident
function clear({ stops, delay, window, at }, step, where = world) {
  for (let t = window[0]; t < window[1]; t += step) {
    const road = roadAt(where, stops, delay, t),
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

// The hour of a milestone of an incident, from it on
const markOf = ({ marks, at }, words) => marks.find(([, w]) => w === words)[0] - at;

test("La ayuda llega y la avería se arregla en lo que se pide, y nadie choca mientras tanto", () => {
  const [{ ids }] = atWork(world, now, 9000);
  for (const [comes, mends] of [
    [300, 900],
    [600, 1800],
    [840, 420],
    [1800, 7200],
  ]) {
    const incident = breakdown.make(world, ids[0], now, { comes, mends }),
      { at, delay } = incident,
      fixed = comes + mends;
    assert.equal(markOf(incident, "Llega mantenimiento"), comes);
    assert.equal(markOf(incident, "Avería reparada"), fixed);
    // It is tried for two minutes and a half, and then it waits for its turn.
    assert.ok(delay >= fixed + 150 && delay < fixed + 450, `${delay} s para ${fixed}`);
    assert.equal(incident.effect(at + delay - 1)[0][0], 1);
    assert.equal(incident.effect(at + delay + 1)[0][0], 0);
    clear(incident, delay > 1800 ? 31 : 11);
  }
});

test("En el patio, en el muelle y en el intercambio también se eligen los tiempos", () => {
  const plan = automated(),
    gate = worldOf(readLayout({ ...plan, gate: { ...plan.gate, type: "exchange" } })),
    [comes, mends] = [1200, 1500];
  for (const [scenario, where, came, done] of [
    [takeover, world, "Llega mantenimiento", "Avería reparada"],
    [toppled, world, "Llega mantenimiento", "Grúa revisada"],
    [dropped, world, "Llegan los bomberos", "Grúa revisada"],
    [rammed, gate, "Llega mantenimiento", "El shuttle queda revisado"],
  ]) {
    const q = { key: scenario.key, ids: [], base: now },
      make = (times) =>
        placesOf(where, q)
          .values()
          .map((id) => scenario.make(where, id, now, times))
          .find(Boolean),
      [soon, later] = [{}, { comes, mends }].map(make);
    // Near a crane the vehicles may have to wait for the road to be free, at most as long as its rounds.
    assert.ok(
      Math.abs(markOf(later, came) - comes) < 90,
      `${scenario.key}: ${markOf(later, came)}`,
    );
    assert.ok(markOf(later, done) > comes + mends - 1, scenario.key);
    assert.ok(later.delay >= soon.delay + 900, scenario.key);
    const hours = later.marks.map(([h]) => h),
      begins = later.phases.map(([, h]) => h);
    for (const list of [hours, begins])
      assert.deepEqual(
        list,
        list.toSorted((a, b) => a - b),
        scenario.key,
      );
    if (scenario !== rammed) clear(later, 31, where);
  }
});

test("Pasa con el contenedor que se elige, que es el que lleva la grúa a esa hora", () => {
  for (const scenario of [breakdown, dropped]) {
    const id = placesOf(world, { key: scenario.key, ids: [], base: now }).find((i) =>
        scenario.make(world, i, now),
      ),
      list = scenario.loads(world, id, now);
    assert.ok(list.length > 6 && new Set(list.map((o) => o.unit)).size === list.length);
    for (const { at, from, unit, line, size } of [list[2], list.at(-2)]) {
      const incident = scenario.make(world, id, from);
      assert.ok(line && size);
      assert.equal(incident.unit, unit);
      assert.ok(Math.abs(incident.at - at) < 1);
      assert.ok(incident.marks[0][1].includes(unit), incident.marks[0][1]);
    }
  }
});

test("Lo que cuesta es lo que luego se ve, y los barcos que esperan son los del plan", () => {
  const ids = atWork(world, now, 9300)[0].ids.slice(0, 1),
    q = { key: "sts", ids, base: now, times: { comes: 1800, mends: 5400 } },
    found = impactAt(world, ids[0], q),
    incident = breakdown.make(world, ids[0], now, q.times),
    top = (i) => {
      let most = 0;
      for (let t = incident.window[0]; t <= incident.window[1]; t += 10)
        most = Math.max(most, incident.effect(t)[i][0]);
      return most;
    };
  assert.deepEqual([found.at, found.unit], [incident.at, incident.unit]);
  assert.equal(found.back, incident.phases.at(-1)[1] - incident.at);
  for (const [i, [n]] of found.figures.entries()) assert.ok(top(i) - n <= 1, `cifra ${i}`);
  // With a ship that comes late, those that have to wait at its berth
  const [{ id }] = late.places(world, now).list,
    [index, call] = id.split("/").map(Number),
    long = 12 * 3600;
  assert.deepEqual(
    impactAt(world, id, { key: "late", ids: [id], base: now, times: { long } }).ships.map(
      (s) => s.by,
    ),
    postponed(world.port.berths[index], call, long).slips.slice(1),
  );
  assert.ok(found.figures[3][0] * 60 <= incident.delay - spare + 60);
});

test("Si se para una grúa las demás cogen parte de lo suyo, y el barco sale antes que sin reparto", () => {
  // The five cranes of a ship of the demo, STS-04 to STS-08. The last three leave with their shift.
  const at = Date.parse("2026-12-29T17:20:00Z") / 1000,
    demo = still(worldOf(readLayout(rotterdam())), at),
    times = { comes: 900, mends: 3600 },
    stop = (ids) => {
      const incident = breakdown.make(demo, ids[0], at, { ids, ...times }),
        [ship] = recover(demo, incident.stops, incident.delay);
      return { incident, ship, last: incident.effect(incident.window[1])[3] };
    };
  const { incident, ship, last } = stop([4]),
    usual = Math.round((incident.delay - spare) / 60);
  assert.equal(Math.round(ship.alone), incident.delay);
  assert.ok(last[0] <= 0.55 * usual && last[1].includes(String(usual)), last.join(" "));
  assert.ok(ship.takes.length && ship.takes[0].from === 4);
  // Not while it is seen, with each crane at its bay
  assert.ok(ship.takes.every((o) => o.moves > 0 && o.at >= incident.window[1]));
  // The berth plan says the same delay.
  const calls = callsBetween(demo.port, at - day, at + 3 * day).map((c) => ({
      ...{ ...c, quay: 0, from: c.berth, to: c.berth + 0.5 },
    })),
    { slip } = replan(calls, { [incident.plan.id]: incident.plan.set }, at).get(incident.plan.id);
  assert.ok(Math.abs(slip / 60 - last[0]) < 1, `${slip / 60} y ${last[0]}`);
  // One that ends before its ship does not make it late, and with all of them stopped nobody can help.
  const early = stop([7]);
  assert.deepEqual([early.last[0], early.ship.takes, early.incident.plan], [0, [], false]);
  const all = stop([3, 4, 5, 6, 7]);
  assert.deepEqual([all.last, all.ship.takes], [[usual, "min de retraso"], []]);
});

test("Con una sola grúa el barco se retrasa lo que dura la parada, menos lo que tiene de margen", () => {
  let alone = 0;
  for (let d = 0; d < 5; d++)
    for (const { ids } of atWork(world, now + d * day)) {
      const incident = breakdown.make(world, ids[0], now + d * day),
        [ship] = recover(world, incident?.stops ?? new Map(), incident?.delay),
        berth = ship && world.port.berths[ship.berth];
      if (!ship || crewOf(world.port, berth, ship.call).length > 1) continue;
      alone++;
      const [n, words] = incident.effect(incident.window[1])[3];
      assert.deepEqual(
        [n, words, ship.takes],
        [...[Math.round((incident.delay - spare) / 60), "min de retraso", []]],
      );
    }
  assert.ok(alone > 0);
});

test("Se puede simular cualquier día, de un año atrás a un año adelante", () => {
  for (const d of [-365, -200, -31, 31, 90, 270, 365]) {
    const at = now + d * day;
    for (const s of [breakdown, takeover]) {
      const incident = placesOf(world, { key: s.key, ids: [], base: at })
        .values()
        .map((id) => s.make(world, id, at))
        .find(Boolean);
      assert.ok(incident.at >= at && incident.at < at + day, `${s.key} a ${d} días`);
    }
    assert.ok(late.places(world, at).list.length, `barcos a ${d} días`);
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
    for (const long of [1800, ...late.times[0].list]) {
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
  const real = quays(true);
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
