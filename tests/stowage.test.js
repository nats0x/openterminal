import assert from "node:assert/strict";
import test from "node:test";
import {
  craneColumns,
  maxCranes,
  preset,
  repair,
  terminal,
  validate,
} from "../src/model/layout.js";
import { deck, source } from "../src/model/sim.js";
import {
  blindLimit,
  box,
  firstTier,
  halfBreadth,
  shipDesign,
  tier,
  topOf,
  water,
  workRows,
} from "../src/model/stowage.js";

// Every length with every number of cranes that the editor allows.
function* berths() {
  for (let length = 120; length <= 400; length += 7)
    for (let n = 1; n <= maxCranes(length); n++) {
      const plan = preset();
      plan.quay = 1600;
      plan.cols = [1, 1, 1, 1, 1, 1];
      plan.ships = [
        {
          name: `Prueba ${length}`,
          length,
          x: 0,
          line: (length + n) % 8,
          cranes: Array.from({ length: n }, () => ({ on: true, loading: false })),
        },
      ];
      const [ship] = terminal(validate(repair(plan))).berths;
      assert.equal(ship.columns.length, n);
      assert.deepEqual(ship.columns, craneColumns(length, n));
      yield ship;
    }
}
const all = [...berths()].map((ship) => ({ ship, d: shipDesign(ship) }));
const name = (s) => `${s.length} m con ${s.columns.length} STS`;

test("El plano de carga no deja contenedores flotando ni repetidos", () => {
  for (const { ship, d } of all) {
    const cells = new Set(
      d.load.map((c) => `${c.x}|${c.z}|${Math.round((c.y - firstTier) / tier)}`),
    );
    assert.equal(cells.size, d.load.length, name(ship));
    for (const c of d.load) {
      const k = Math.round((c.y - firstTier) / tier);
      assert.ok(Math.abs(c.y - firstTier - k * tier) < 1e-9);
      assert.ok(k === 0 || cells.has(`${c.x}|${c.z}|${k - 1}`), name(ship));
      assert.ok(Number.isInteger(c.line) && c.line >= 0 && c.line < 8, name(ship));
    }
  }
});

test("La carga cabe en la cubierta y el buque no toca el muelle", () => {
  for (const { ship, d } of all) {
    assert.ok(d.centre - d.beam / 2 >= 3.5, name(ship));
    for (const c of d.load)
      for (const e of [-1, 1])
        assert.ok(
          Math.abs(c.z - d.centre) + box.width / 2 <=
            halfBreadth(d, c.x + (e * box.length) / 2) + 1e-9,
          name(ship),
        );
  }
});

test("Las celdas de las STS están libres, dentro del buque y sobre tres alturas", () => {
  for (const { ship, d } of all)
    for (const col of ship.columns) {
      const x = ship.x + col * 12.8;
      for (const z of workRows) {
        assert.ok([0, 2, 4].some((k) => source(k) === z));
        const stack = d.load.filter((c) => Math.abs(c.x - x) < 0.01 && Math.abs(c.z - z) < 0.01);
        assert.equal(stack.length, 3, name(ship));
        assert.ok(Math.abs(Math.max(...stack.map((c) => c.y)) + tier - deck) < 1e-9);
      }
      // A box hangs 1.3 m below the hook, which crosses the deck at 23 m.
      for (const c of d.load.filter((c) => Math.abs(c.x - x) < 0.01))
        assert.ok(c.y + box.height / 2 < 21.6, name(ship));
      for (const h of d.house === "aft" ? [] : [d.bridge]) assert.ok(Math.abs(h - x) > 25);
    }
});

test("Ningún contenedor ocupa el puente ni la chimenea y desde el puente se ve el mar", () => {
  for (const { ship, d } of all) {
    const reach = d.bow - d.bridge + blindLimit(d.bow - d.stern);
    for (const s of d.stacks) {
      assert.ok(Math.abs(s.x - d.bridge) > box.length / 2 + 5, name(ship));
      assert.ok(Math.abs(s.x - d.funnel) > box.length / 2 + 3, name(ship));
      if (s.x < d.bridge) continue;
      // Working bays also count the two tiers that the STS adds or removes.
      const levels = s.work && workRows.some((z) => Math.abs(z - s.z) < 0.01) ? 5 : s.levels,
        far = s.x + box.length / 2 - d.bridge,
        ray = d.eye + ((water - d.eye) * far) / reach;
      assert.ok(topOf(levels) <= ray + 1e-9, `${name(ship)}: ${topOf(levels)} > ${ray}`);
    }
  }
});

test("La eslora y la naviera eligen la clase, y el mismo plano da siempre la misma carga", () => {
  const names = new Set(all.map(({ d }) => d.class));
  assert.ok(names.size >= 10, [...names].join(", "));
  const { ship, d } = all.at(-1);
  assert.deepEqual(shipDesign(ship), d);
  assert.equal(d.house, "twin");
});
