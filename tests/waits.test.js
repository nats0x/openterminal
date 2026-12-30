// What the cranes wait for, the departures, the report of a call and the containers on top of another one: all of
// it has to say what the scene shows.
import assert from "node:assert/strict";
import test from "node:test";
import { callsBetween, movesAt, timesOf } from "../src/model/calls.js";
import { departures, shipFor } from "../src/model/departures.js";
import { preset } from "../src/model/layout.js";
import { median, reportOf } from "../src/model/report.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { clocks, lateAt, stsAt } from "../src/model/sim.js";
import { above } from "../src/model/stack.js";
import { craneTrucks, trailerOf } from "../src/model/traffic.js";
import { trainLoad } from "../src/model/trainload.js";
import { delayOf, simulatedTrains } from "../src/model/traintrip.js";
import { shifts, total, waitsOf } from "../src/model/waits.js";
import { worldOf } from "../src/model/world.js";

const world = worldOf(rotterdam(), "Europe/Amsterdam"),
  { G, port, traffic } = world,
  now = Date.UTC(2026, 11, 30, 15) / 1000,
  hour = 3600,
  day = 24 * hour,
  queued = traffic.cranes.flatMap((lane, i) => (lane?.queue ? [[lane, i]] : []));

test("Durante cada espera la grúa tiene el gancho vacío, y con AGV el siguiente no está debajo", () => {
  const seen = { agv: 0, crane: 0 };
  for (const [lane, i] of queued) {
    const l = { ...lane, crane: G.cranes[i] };
    for (const { from, to, agv } of waitsOf(lane, now - 3 * day, now)) {
      seen[agv ? "agv" : "crane"]++;
      const text = `STS ${i + 1}, ${from}`;
      for (let t = from + 1; t < to - 1; t += 5)
        assert.ok(!stsAt(clocks(t, l).sts, l.calls, l).locked, text);
      if (!agv) continue;
      // The load that it waits for, under the crane once the wait is over
      const m = 2 * Math.floor((to + lane.phase - lateAt(lane, to + lane.phase)) / 300) + 1,
        at = (t) => trailerOf(l, craneTrucks(l, t), m),
        under = at(to + 13);
      assert.ok(under, text);
      for (const t of [from + 2, (from + to) / 2, to - 12]) {
        const p = at(t);
        assert.ok(!p || Math.hypot(p.x - under.x, p.z - under.z) > 1, `${text}, ${t - from}`);
      }
    }
  }
  assert.ok(seen.agv > 30 && seen.crane > 30, JSON.stringify(seen));
});

test("Las grúas que van a su hora no esperan, y nadie espera sin barco", () => {
  for (const lane of traffic.cranes.filter(Boolean)) {
    const waits = waitsOf(lane, now - 3 * day, now),
      works = shifts(lane, now - 3 * day, now);
    if (!lane.queue) assert.deepEqual(waits, []);
    for (const w of waits) assert.ok(works.some((s) => w.to > s.from && w.to <= s.to + 300));
    assert.ok(total(waits) < 0.1 * total(works));
  }
});

test("Dos ventanas seguidas dan las mismas esperas que las dos juntas", () => {
  for (const [lane] of queued) {
    const cut = now - 17 * hour,
      parts = [waitsOf(lane, now - day, cut), waitsOf(lane, cut, now)].flat();
    assert.deepEqual(parts, waitsOf(lane, now - day, now));
  }
});

test("Las salidas van por orden, cuadran con las escalas y avisan de lo que llega justo", () => {
  let [risky, connections] = [0, 0];
  for (let t = now; t < now + 4 * day; t += 1700) {
    const rows = departures(world, t);
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    for (const [k, r] of rows.entries()) {
      const next = rows[k + 1];
      if (next?.risk === r.risk) assert.ok(r.leaves <= next.leaves);
      assert.ok(next ? r.risk >= next.risk : true);
      assert.ok(r.done <= r.total && r.leaves > t && r.ends < r.leaves, `${r.id}, ${t}`);
      if (r.done < r.total) assert.ok(r.ends > t, `${r.id}, ${t}`);
      if (r.kind === "train") continue;
      risky += r.risk;
      connections += r.missing.length;
      for (const o of r.missing) {
        assert.ok(o.comes < r.leaves + 4 * hour);
        assert.equal(o.risk, o.spare < hour);
      }
    }
  }
  assert.ok(risky > 0 && connections > 100, `${risky} en riesgo, ${connections}`);
});

test("Lo que un tren da a un camión para un barco es lo mismo en su ficha y en las salidas", () => {
  const ships = departures(world, now).filter((r) => r.kind === "ship" && r.missing.length);
  assert.ok(ships.length);
  for (const r of ships)
    for (const { n, train } of r.missing) {
      const { box } = trainLoad(G.rail, train.turn).places.find((p) => p.box?.n === n);
      assert.ok(box.road);
      assert.equal(shipFor(port, train.turn, { n, at: box.at }).ship.vessel, r.name);
    }
});

test("Un tren que llega a su hora deja a sus contenedores hora y media hasta el último movimiento", () => {
  for (const { turn, over } of simulatedTrains(G.rail, now)) {
    if (over) continue;
    for (const { box } of trainLoad(G.rail, turn).places.filter((p) => p.box?.road)) {
      const call = shipFor(port, turn, { n: box.n, at: box.at });
      assert.ok(call.etd - 900 >= box.at - delayOf(turn) + 1.5 * hour);
    }
  }
});

test("El informe de una escala cuadra con sus movimientos y se compara con las anteriores", () => {
  for (const { berth: b, call } of callsBetween(port, now - 2 * day, now)) {
    const berth = port.berths[b],
      { etb, etd } = timesOf(berth, call),
      report = reportOf(port, berth, call, etd),
      moves = movesAt(port, berth, call, etd);
    assert.equal(reportOf(port, berth, call, etb), null);
    assert.ok(Math.abs((report.rate * report.worked) / hour - moves.in - moves.out) < 0.5);
    for (const k of ["in", "out"])
      assert.ok(report[k] > 100 && report[k] < 1200, `${k} ${report[k]}`);
    assert.ok(report.idle >= 0 && report.idle < 0.15);
    for (const k of ["rate", "in", "out", "idle"]) assert.ok(report.usual[k] !== null);
  }
  assert.equal(median([]), null);
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 2, 3]), 2.5);
});

test("Sin tren solo salen barcos", () => {
  const plan = preset();
  delete plan.rail;
  const own = worldOf({ ...plan, rail: null }, "Europe/Madrid"),
    rows = departures(own, now);
  if (!own.G.rail) assert.ok(rows.every((r) => r.kind === "ship" && !r.missing.length));
});

test("Encima de un contenedor solo cuentan los que se apoyan en su pila", () => {
  const at = (x, tier, feet = 40, z = 0) => ({ x, y: 1.38 + tier * 2.64, z, angle: 0, feet }),
    base = at(0, 0);
  assert.equal(above(base, [base]), 0);
  assert.equal(above(base, [base, at(0, 1), at(0, 2)]), 2);
  assert.equal(above(at(0, 1), [base, at(0, 1), at(0, 2)]), 1);
  assert.equal(above(base, [at(0, 1), at(0, 5)]), 1, "el que cuelga de la grúa no cuenta");
  assert.equal(
    above(base, [at(0, 1, 40, 2.8), at(12.6, 1)]),
    0,
    "ni el de la fila o la bahía de al lado",
  );
  assert.equal(
    above(at(-3, 0, 20), [at(3, 1, 20), at(0, 2)]),
    0,
    "ni el que está sobre el otro de 20",
  );
  assert.equal(above(at(-3, 0, 20), [at(-3, 1, 20), at(3, 1, 20), at(0, 2)]), 2);
  // The same with the block turned
  const turn = (o, a) => ({
    ...o,
    x: o.x * Math.cos(a) + o.z * Math.sin(a),
    z: -o.x * Math.sin(a) + o.z * Math.cos(a),
    angle: a,
  });
  const pile = [at(-3, 0, 20), at(-3, 1, 20), at(3, 1, 20), at(0, 2)].map((o) => turn(o, 1.1));
  assert.equal(above(pile[0], pile), 2);
});
