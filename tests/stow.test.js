import assert from "node:assert/strict";
import test from "node:test";
import { callsBetween, portCalls } from "../src/model/calls.js";
import { preset, terminal } from "../src/model/layout.js";
import { craneAt, stateOf, stowPlan } from "../src/model/stow.js";
import { box, tier } from "../src/model/stowage.js";
import { dispatch } from "../src/model/traffic.js";

const G = terminal(preset()),
  port = portCalls(G, dispatch(G)),
  from = Date.parse("2026-12-22T06:00Z") / 1000,
  calls = callsBetween(port, from, from + 7 * 86400),
  plans = calls.map((c) => ({ c, ...stowPlan(c.ship, c.visit, c.moves.in, c.cranes) }));

test("Se mueven los contenedores que dice la escala y trabajan todas sus STS", () => {
  for (const { c, cells, cranes } of plans) {
    const worked = cells.filter((o) => o.off !== undefined);
    assert.equal(worked.length, c.moves.in, c.visit);
    assert.deepEqual(
      cranes.map((k) => k.id),
      c.cranes,
      c.visit,
    );
    assert.equal(
      cranes.reduce((n, k) => n + k.steps.length, 0),
      c.moves.in + c.moves.out,
    );
    assert.ok(worked.length < cells.length, "algo sigue a bordo");
  }
});

test("En casi todas las escalas se abre alguna bodega", () => {
  const open = plans.filter(({ cells }) => cells.some((o) => o.hold && o.off !== undefined));
  assert.ok(open.length > 0.8 * plans.length, `${open.length} de ${plans.length}`);
});

test("Ningún contenedor sale con otro encima ni se carga en el aire", () => {
  for (const { c, cells } of plans) {
    const stacks = Map.groupBy(cells, (o) => `${o.bay}/${o.row}`),
      bays = Map.groupBy(cells, (o) => o.bay);
    for (const stack of stacks.values()) {
      const up = stack.toSorted((a, b) => a.y - b.y);
      for (const [low, high] of up.slice(1).map((o, i) => [up[i], o])) {
        if (low.off === undefined) continue;
        assert.ok(high.off < low.off, `${c.visit} ${low.bay} ${low.row} ${low.tier}`);
        assert.ok(low.on < high.on && low.off < low.on);
      }
    }
    // The hatches open once the deck of the bay is clear, and close before loading it.
    for (const bay of bays.values()) {
      const hold = bay.filter((o) => o.hold && o.off !== undefined),
        deck = bay.filter((o) => !o.hold);
      if (!hold.length) continue;
      assert.ok(deck.every((o) => o.off < Math.min(...hold.map((h) => h.off))));
      assert.ok(deck.every((o) => o.on > Math.max(...hold.map((h) => h.on))));
    }
  }
});

test("Cada celda tiene su número y su sitio, y las bahías son las del histórico", () => {
  for (const { c, cells } of plans) {
    assert.equal(new Set(cells.map((o) => `${o.bay}${o.row}${o.tier}`)).size, cells.length);
    for (const o of cells) {
      assert.match(`${o.bay}${o.row}${o.tier}`, /^\d{6}$/, c.visit);
      assert.equal(o.hold, Number(o.tier) < 80);
    }
    const spots = new Set(cells.map((o) => o.bay));
    for (const id of c.cranes) {
      const { bay } = G.cranes[id - 1];
      assert.ok(spots.has(String(bay).padStart(2, "0")), `STS ${id}, bahía ${bay}`);
    }
    // Deck and hold do not touch.
    const low = Math.min(...cells.filter((o) => !o.hold).map((o) => o.y)),
      top = Math.max(...cells.filter((o) => o.hold).map((o) => o.y));
    assert.ok(low - top >= box.height && low - top < 2 * tier);
  }
});

test("Al atracar está todo por descargar y al zarpar, todo cargado", () => {
  const { c, cells, cranes } = plans[0],
    count = (u) => Object.groupBy(cells, (o) => stateOf(o, u));
  assert.equal(count(0).off.length, c.moves.in);
  assert.equal(count(1).on.length, c.moves.out);
  const half = count(0.5);
  assert.ok(half.off.length && half.on.length);
  for (const k of cranes) {
    assert.equal(craneAt(k, 0).done, 0);
    assert.equal(craneAt(k, 1).done, k.steps.length);
  }
});

test("Cada STS tiene su tramo del barco, va hacia proa y hace lo mismo que las demás", () => {
  for (const { c, cranes } of plans) {
    const work = cranes.map((k) => k.steps.length),
      bays = cranes.map((k) => [...new Set(k.steps.map((s) => s.cell.bay))]);
    assert.ok(Math.max(...work) - Math.min(...work) <= 2, `${c.visit}: ${work}`);
    assert.deepEqual(
      bays.flat(),
      bays.flat().toSorted((a, b) => b - a),
      c.visit,
    );
    assert.equal(new Set(bays.flat()).size, bays.flat().length);
  }
});
