import assert from "node:assert/strict";
import test from "node:test";
import {
  admitted,
  clashes,
  crew,
  heir,
  listed,
  occupancy,
  planned,
  quaysOf,
} from "../src/model/berthing.js";
import { callsBetween, portCalls, teamAt } from "../src/model/calls.js";
import { preset, terminal } from "../src/model/layout.js";
import { dispatch } from "../src/model/traffic.js";

const G = terminal(preset()),
  port = portCalls(G, dispatch(G)),
  quays = quaysOf(G),
  from = Date.parse("2026-12-22T06:00Z") / 1000,
  day = 86400;

test("El plan de siete días cabe en cada muelle y ningún barco pisa a otro", () => {
  const calls = planned(callsBetween(port, from, from + 7 * day), quays);
  assert.deepEqual(
    quays.map((q) => [q.name, q.length, q.cranes.length]),
    [
      ["Muelle 1", 620, 5],
      ["Muelle 2", 390, 3],
    ],
  );
  assert.ok(calls.length > 10);
  assert.equal(new Set(calls.map((c) => c.id)).size, calls.length);
  assert.equal(clashes(calls).size, 0);
  for (const c of calls) {
    const q = quays[c.quay];
    assert.ok(c.from >= 0 && c.to <= q.length && c.to > c.from, c.visit);
    // Its cranes stand in front of the ship.
    for (const id of c.cranes) {
      const { at } = q.cranes.find((k) => k.id === id);
      assert.ok(at > c.from && at < c.to, `STS ${id}`);
    }
  }
  for (const i of [0, 1]) {
    const share = occupancy(calls, quays, i, from, from + 7 * day);
    assert.ok(share > 0.2 && share < 1, String(share));
  }
});

test("Una escala admite las STS que caben en su eslora, y las del modelo de su barco si lo lleva", () => {
  const plan = preset();
  plan.ships[1].model = "bangkokmax";
  const its = terminal(plan),
    calls = planned(
      callsBetween(portCalls(its, dispatch(its)), from, from + 7 * day),
      quaysOf(its),
    ),
    most = (model) => new Set(calls.filter((c) => c.ship.model === model).map(admitted));
  assert.deepEqual([...most("bangkokmax")], [2]);
  assert.deepEqual([...most(undefined)].sort(), [3, 4]);
  // One of a list of calls does not say which ship it is
  assert.equal(admitted({ from: 100, to: 272 }), 3);
});

test("Con un solo muelle, da igual cómo lo llame el listado", () => {
  const one = quaysOf(terminal({ ...preset(), side: false })),
    call = {
      id: "A",
      quay: "VD4",
      bollardFrom: "B02",
      bollardTo: "B12",
      eta: from,
      etd: from + day,
    };
  assert.equal(one.length, 1);
  assert.deepEqual(
    [one, quays].map((all) => Boolean(listed([call], all)[0].loose)),
    [false, true],
  );
});
test("En el plan de atraques, lo que ya ha pasado va antes que lo previsto", () => {
  const at = (hours) => from + hours * 3600,
    place = (more) => {
      // Its bollards, as some lists give them: the last one first
      const one = { id: "A", quay: "Muelle 1", bollardFrom: "B12", bollardTo: "B02" };
      return listed([{ ...one, eta: at(0), etd: at(20), ...more }], quays)[0];
    };
  for (const [more, etb, etd] of [
    [{}, 0, 20],
    [{ etb: at(2) }, 2, 20],
    [{ etb: at(2), ata: at(3) }, 3, 20],
    [{ etb: at(2), ata: at(3), atd: at(22) }, 3, 22],
  ]) {
    const call = place(more);
    assert.deepEqual([call.etb, call.etd], [at(etb), at(etd)], JSON.stringify(more));
    assert.deepEqual(call.asked, { etb: more.etb, etd: at(20) });
    assert.deepEqual([call.from, call.to], [20, 220]);
  }
});
test("Las escalas de un listado se colocan por sus bolardos y se avisa si se pisan", () => {
  const call = (id, bollardFrom, bollardTo, start, quay = "") => ({
    id,
    name: id,
    quay,
    bollardFrom,
    bollardTo,
    eta: from + start * 3600,
    etd: from + (start + 10) * 3600,
  });
  const calls = listed(
    [
      call("A", "B02", "B12", 0),
      call("B", "b10", "B20", 5),
      call("C", "B10", "B20", 15),
      call("D", "B02", "B12", 5, "muelle 2"),
      call("E", "", "", 0),
      { ...call("F", "B02", "B12", 0), etd: null },
      call("G", "B02", "B12", 0, "Muelle Adosado"),
    ],
    quays,
  );
  assert.deepEqual(
    calls.map((c) => [c.quay, Boolean(c.loose)]),
    [
      [0, false],
      [0, false],
      [0, false],
      [1, false],
      [0, true],
      [0, true],
      [0, true],
    ],
  );
  assert.equal(calls[0].to - calls[0].from, 200);
  assert.deepEqual([...clashes(calls)].sort(), ["A", "B"]);
  // One ends at the bollard where the other begins.
  const next = [call("A", "B02", "B12", 0), call("B", "B12", "B20", 0)];
  assert.equal(clashes(listed(next, quays)).size, 0);
  // Half of ten hours on 200 of the 620 metres.
  assert.ok(
    Math.abs(occupancy(calls.slice(0, 1), quays, 0, from, from + 20 * 3600) - 100 / 620) < 1e-9,
  );
});
test("Una escala que cambia de hora sigue siendo la misma, y si se anula no pasa a otra del barco", () => {
  // Hours of the calls of a ferry in a list, which also has a ship with a longer name
  const ids = (hours) => ["FERRY 2", "FERRY"].flatMap((s) => hours.map((h) => `${s}@${3600 * h}`));
  for (const [hours, id, next] of [
    [[0, 24, 48], 24, 24],
    [[0, 25, 48], 24, 25],
    [[1, 25, 49], 24, 25],
    [[0, 48], 24], // it has gone
    [[1, 48], 24], // and another one has changed on the same day
    [[0, 47], 24],
    [[0, 48, 60], 24], // the new one is more than a day later
  ])
    assert.equal(
      heir(`FERRY@${3600 * id}`, ids([0, 24, 48]), ids(hours)),
      next && `FERRY@${3600 * next}`,
      `${hours}`,
    );
});

test("Cada STS de una escala sale en su sitio del muelle y sus movimientos suman los de la escala", () => {
  const calls = planned(callsBetween(port, from, from + 7 * day), quays),
    add = (team, way) => team.reduce((sum, o) => sum + o[way], 0);
  for (const c of calls) {
    assert.deepEqual(
      crew(c, quays).map((k) => k.id),
      c.cranes,
    );
    const berth = port.berths[c.berth],
      all = teamAt(port, berth, c.call, c.etd),
      half = teamAt(port, berth, c.call, (c.etb + c.etd) / 2);
    assert.deepEqual(
      all.map((o) => o.id),
      c.cranes,
    );
    assert.deepEqual({ in: add(all, "in"), out: add(all, "out") }, c.moves);
    for (const [i, o] of half.entries()) assert.ok(o.in > 0 && o.in < all[i].in, c.visit);
  }
  // A list names its cranes, and one that is not in front of the ship has no place in the plan.
  const [first] = calls,
    named = { ...first, cranes: [...first.cranes.map((n) => `STS-0${n}`), "STS-99"] };
  assert.deepEqual(crew(named, quays), crew(first, quays));
  assert.deepEqual(crew({ ...first, cranes: undefined }, quays), []);
});
