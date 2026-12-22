import assert from "node:assert/strict";
import test from "node:test";
import { clashes, listed, occupancy, planned, quaysOf } from "../src/model/berthing.js";
import { callsBetween, portCalls } from "../src/model/calls.js";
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
    ],
  );
  assert.equal(calls[0].to - calls[0].from, 200);
  assert.deepEqual([...clashes(calls)].sort(), ["A", "B"]);
  // Half of ten hours on 200 of the 620 metres.
  assert.ok(
    Math.abs(occupancy(calls.slice(0, 1), quays, 0, from, from + 20 * 3600) - 100 / 620) < 1e-9,
  );
});
