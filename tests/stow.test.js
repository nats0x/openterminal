import assert from "node:assert/strict";
import test from "node:test";
import { callsBetween, portCalls } from "../src/model/calls.js";
import { preset, terminal } from "../src/model/layout.js";
import { breadthIn, craneAt, floorAt, hoistAt, stateOf, stowPlan } from "../src/model/stow.js";
import { box, firstTier, tier } from "../src/model/stowage.js";
import { dispatch } from "../src/model/traffic.js";

const G = terminal(preset()),
  port = portCalls(G, dispatch(G)),
  from = Date.parse("2026-12-22T06:00Z") / 1000,
  calls = callsBetween(port, from, from + 7 * 86400),
  plans = calls.map((c) => ({ c, ...stowPlan(c.ship, c.visit, c.places, c.crew) }));

test("Se mueven los contenedores que dice la escala y trabajan todas sus STS", () => {
  for (const { c, cells, cranes } of plans) {
    const worked = cells.filter((o) => o.off !== undefined);
    assert.equal(worked.length, c.places, c.visit);
    assert.deepEqual(
      cranes.map((k) => k.id),
      c.cranes,
      c.visit,
    );
    assert.equal(
      cranes.reduce((n, k) => n + k.steps.length, 0),
      2 * c.places,
    );
    // Two of 20 ft that go one by one are two moves in the same place.
    assert.ok(c.moves.in >= c.places && c.moves.out >= c.places, c.visit);
    assert.ok(worked.length < cells.length, "algo sigue a bordo");
  }
});

test("Un barco sin STS trabajando enseña su carga quieta", () => {
  const { c, cells } = plans[0],
    still = stowPlan(c.ship, c.visit, c.places, []);
  assert.deepEqual(still.cranes, []);
  assert.equal(still.cells.length, cells.length);
  assert.ok(still.cells.every((o) => stateOf(o, 0) === "stay" && stateOf(o, 1) === "stay"));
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

test("Las filas impares van a estribor, la cubierta empieza en 82 y la bodega en 02", () => {
  for (const { c, cells } of plans) {
    const { centre } = c.ship.design;
    // The bow is at +X, so starboard is at +Z.
    for (const o of cells) {
      if (o.row !== "00")
        assert.equal(Number(o.row) % 2 === 1, o.z > centre, `${c.visit} ${o.row}`);
      if (!o.hold) assert.equal(Number(o.tier), 82 + 2 * Math.round((o.y - firstTier) / tier));
      // A carrier of the eight, which is also the colour of the container
      for (const line of [o.line, o.next ?? 0]) assert.ok([0, 1, 2, 3, 4, 5, 6, 7].includes(line));
    }
    // In the hold the tiers go up two by two from the bottom, all along the ship.
    const hold = cells.filter((o) => o.hold),
      low = Math.min(...hold.map((o) => o.y));
    for (const o of hold) assert.equal(Number(o.tier), 2 + 2 * Math.round((o.y - low) / tier));
  }
});

test("Al atracar está todo por descargar y al zarpar, todo cargado", () => {
  const { c, cells, cranes } = plans[0],
    count = (u) => Object.groupBy(cells, (o) => stateOf(o, u));
  assert.equal(count(0).off.length, c.places);
  assert.equal(count(1).on.length, c.places);
  const half = count(0.5);
  assert.ok(half.off.length && half.on.length);
  for (const k of cranes) {
    assert.equal(craneAt(k, 0).done, 0);
    assert.equal(craneAt(k, 1).done, k.steps.length);
    for (const [i, { cell, on }] of k.steps.entries()) {
      const now = craneAt(k, k.from + ((k.to - k.from) * (i + 0.5)) / k.steps.length);
      assert.deepEqual([now.done, now.cell, now.loading], [i, cell, on]);
      // Between coming off and going on, its place is empty.
      if (on) assert.equal(stateOf(cell, (cell.off + cell.on) / 2), "due");
    }
  }
});

test("Cada STS tiene su tramo del barco, va hacia proa y hace lo que le toca por sus horas", () => {
  for (const { c, cranes } of plans) {
    const work = cranes.map((k) => k.steps.length / (k.to - k.from)),
      bays = cranes.map((k) => [...new Set(k.steps.map((s) => s.cell.bay))]);
    assert.ok(Math.max(...work) - Math.min(...work) <= 6, `${c.visit}: ${work}`);
    assert.deepEqual(
      bays.flat(),
      bays.flat().toSorted((a, b) => b - a),
      c.visit,
    );
    assert.equal(new Set(bays.flat()).size, bays.flat().length);
  }
});

test("Los contenedores de la bodega caben en el casco y dejan sitio al doble fondo", () => {
  for (const { c, cells } of plans) {
    const d = c.ship.design;
    for (const o of cells.filter((k) => k.hold))
      for (const x of [o.x - box.length / 2, o.x + box.length / 2]) {
        const foot = o.y - box.height / 2,
          id = `${c.visit} ${o.bay}${o.row}${o.tier}`;
        assert.ok(foot > floorAt(d, x) + 1.5, id);
        assert.ok(Math.abs(o.z - d.centre) + box.width / 2 < breadthIn(d, foot, x) - 1.5, id);
      }
  }
});

test("El carro de cada STS no da saltos y cambia de contenedor en el muelle o de bahía", () => {
  for (const { c, cranes } of plans.slice(0, 8))
    for (const k of cranes)
      for (const every of [1, 9]) {
        const n = Math.ceil((40 * k.steps.length) / every / (k.to - k.from));
        let before = hoistAt(k, 0, every);
        for (let i = 1; i <= n; i++) {
          const now = hoistAt(k, i / n, every);
          assert.ok(Math.abs(now.out - before.out) < 0.06, `${c.visit} STS ${k.id} ${i}/${n}`);
          if (now.cell !== before.cell && now.out < 0.9)
            assert.ok(before.on && !now.on && now.cell.bay !== before.cell.bay, `${c.visit} ${i}`);
          before = now;
        }
      }
});

test("Cada contenedor se deja en su celda en el momento en que queda cargado", () => {
  for (const { cranes } of plans.slice(0, 8))
    for (const k of cranes)
      for (const { cell, on } of k.steps) {
        const move = (k.to - k.from) / k.steps.length,
          at = hoistAt(k, (on ? cell.on : cell.off - move) + (on ? -1e-7 : 1e-7));
        assert.equal(at.cell, cell);
        assert.ok(at.full && at.out < 0.01);
      }
});
