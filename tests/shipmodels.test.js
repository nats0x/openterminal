import assert from "node:assert/strict";
import test from "node:test";
import { portCalls } from "../src/model/calls.js";
import { coverFrom } from "../src/model/hull.js";
import { craneColumns, draw, maxCranes, preset, terminal, validate } from "../src/model/layout.js";
import { models } from "../src/model/shipmodels.js";
import { lines } from "../src/model/sim.js";
import { bay, box, shipDesign, workRows } from "../src/model/stowage.js";
import { dispatch } from "../src/model/traffic.js";

// One ship alone in a quay of 1,600 m, with n cranes
function planWith(ship, n = 1) {
  const plan = { ...preset(), quay: 1600, cols: [1, 1, 1, 1, 1, 1], blocks: [] };
  plan.ships = [{ name: "Prueba", x: 0, line: 0, ...ship }];
  plan.ships[0].cranes ??= Array.from({ length: n }, () => ({ on: true, loading: false }));
  for (let band = 0; band < plan.bands; band++)
    for (let col = 0; col < 6; col++)
      plan.blocks.push({ band, col, name: `B${band}${col}`, use: "stack", tiers: 4 });
  return plan;
}
// Every model with its shortest, its usual and its greatest length, and every number of cranes
const all = Object.entries(models).flatMap(([model, m]) =>
  m.length.flatMap((length) =>
    Array.from({ length: maxCranes(length, model) }, (_, i) => {
      const [ship] = terminal(validate(planWith({ length, model }, i + 1))).berths;
      return { m, ship, d: shipDesign(ship), name: `${model} de ${length} m con ${i + 1} STS` };
    }),
  ),
);

test("Hay modelos de todas las familias, del feeder al de 24.000 TEU, y cada uno dice su talla", () => {
  assert.ok(Object.keys(models).length >= 30);
  for (const house of ["aft", "single", "twin", "bow"])
    assert.ok(Object.values(models).some((m) => m.house === house, house));
  for (const [key, { name, teu, length }] of Object.entries(models)) {
    const [min, usual, max] = length;
    assert.ok(name && teu >= 500 && teu <= 25000, key);
    assert.ok(min >= 120 && min <= usual && usual <= max && max <= 400, key);
  }
  // In the catalogue they go by what they carry, which is what it says of each one.
  const sizes = Object.values(models).map((m) => m.teu);
  assert.deepEqual(
    sizes,
    sizes.toSorted((a, b) => a - b),
  );
});

test("Un modelo con el nombre de una naviera sale con los colores de esa naviera", () => {
  let named = 0;
  for (const [key, { name, line }] of Object.entries(models)) {
    const own = lines.findIndex((l) => name.toUpperCase().startsWith(`${l.toUpperCase()} `));
    if (own < 0) continue;
    named++;
    assert.equal(line, own, key);
  }
  assert.ok(named > 5);
});

test("Un modelo desconocido, o con una eslora que no es la suya, no se acepta", () => {
  validate(planWith({ length: 260, model: "panamax" }));
  validate(planWith({ length: 260 }));
  for (const model of ["constructor", "", 3, null, {}])
    assert.throws(() => validate(planWith({ length: 260, model })), /buques/, String(model));
  for (const length of [150, 390])
    assert.throws(() => validate(planWith({ length, model: "panamax" })), /eslora/);
  // The same once it is drawn
  const drawn = draw(planWith({ length: 260, model: "panamax" }));
  assert.equal(validate(structuredClone(drawn)).ships[0].model, "panamax");
  drawn.ships[0].model = "toString";
  assert.throws(() => validate(drawn), /buques/);
});

test("El puente y la chimenea de cada modelo quedan donde los lleva el barco de verdad", () => {
  for (const { m, d, name } of all) {
    if (m.house === "aft") continue;
    const length = d.bow - d.stern,
      off = (x, share) => Math.abs(x - d.stern - share * length);
    assert.equal(d.house, m.house, name);
    // At most a bay from there, plus half of one as they stand in the bays of the load
    assert.ok(off(d.bridge, m.at[0]) < 19.3, `${name}: ${off(d.bridge, m.at[0])}`);
    // With one tower the funnel is in the next bay.
    if (m.house !== "single")
      assert.ok(off(d.funnel, m.at[1]) < 19.3, `${name}: ${off(d.funnel, m.at[1])}`);
  }
});

test("Las STS de un modelo trabajan a 51 m o más unas de otras y fuera de la caseta", () => {
  for (const { ship, d, name } of all) {
    for (const [i, c] of ship.columns.entries()) {
      if (i) assert.ok(c - ship.columns[i - 1] >= 4, name);
      assert.ok(
        d.stacks.some((s) => s.col === c),
        `${name}: sin carga en ${c}`,
      );
    }
    assert.ok(ship.columns[0] * 12.8 + ship.x - d.stern >= 27, name);
    assert.ok(d.bow - ship.columns.at(-1) * 12.8 - ship.x >= 37.99, name);
  }
  // Without a model they stay where they were.
  assert.deepEqual(craneColumns(228, 3), [-6, 0, 6]);
  assert.equal(maxCranes(400), 7);
  // The editor asks for them at each of the hundreds of places that it tries, so they are kept.
  assert.equal(craneColumns(400, 5, "gulsun"), craneColumns(400, 5, "gulsun"));
});

test("Las grúas de a bordo no tocan la carga, la caseta ni lo que mueven las STS", () => {
  assert.ok(all.filter(({ d }) => d.gear.length).length > 20);
  for (const { m, ship, d, name } of all) {
    assert.equal(d.gear.length, m.gear?.length ?? 0, name);
    for (const [i, { x, z, tip }] of d.gear.entries()) {
      // At most a bay and a half from its place, more or less as the deckhouse
      assert.ok(Math.abs(x - d.stern - m.gear[i] * (d.bow - d.stern)) < 20.5, `${name}: grúa ${i}`);
      assert.ok(z + 2 <= d.centre + d.beam / 2 + 0.3, name);
      for (const s of d.stacks)
        assert.ok(
          Math.abs(s.x - x) >= box.length / 2 + 2 || Math.abs(s.z - z) >= box.width / 2 + 2,
          `${name}: pie sobre la pila ${s.col}`,
        );
      // Its jib lies along the ship, over the containers and clear of the house.
      const [a, b] = [Math.min(x, tip), Math.max(x, tip)];
      for (const h of d.house === "aft" ? [d.bridge] : [d.bridge, d.funnel])
        assert.ok(h + 4.5 < a || h - 4.5 > b, `${name}: pluma contra la caseta`);
      for (const c of ship.columns) {
        const at = ship.x + c * bay;
        assert.ok(Math.abs(at - x) > 8, name);
        // Nor over a cell where an STS lowers its boxes, which would go through it
        if (at + box.length / 2 > a && at - box.length / 2 < b)
          for (const w of workRows)
            assert.ok(Math.abs(w - z) > box.width / 2 + 0.75 + 0.3, `${name}: pluma en ${c}`);
      }
      assert.ok(a > d.stern && b < d.bow, name);
    }
    // The jib of one ends before the next crane.
    const spans = d.gear.map(({ x, tip }) => [Math.min(x, tip) - 1.8, Math.max(x, tip) + 1.8]);
    for (const [i, [a, b]] of spans.entries())
      for (const [o, p] of spans.slice(i + 1)) assert.ok(b < o || a > p, `${name}: plumas juntas`);
  }
});

test("Con el puente en la proa, toda la carga va detrás", () => {
  // Metre by metre, because the bays fall in another place of each length
  const ones = Object.entries(models).flatMap(
    ([
      model,
      {
        house,
        length: [min, , max],
      },
    ]) =>
      Array.from({ length: house === "bow" ? max - min + 1 : 0 }, (_, i) => {
        const [ship] = terminal(validate(planWith({ length: min + i, model }, 1))).berths;
        return { d: shipDesign(ship), name: `${model} de ${min + i} m` };
      }),
  );
  assert.ok(ones.length > 20);
  for (const { d, name } of ones) {
    const wall = coverFrom(d) ?? d.bridge - 4.5,
      end = Math.max(...d.stacks.map((s) => s.x)) + box.length / 2;
    assert.ok(end < wall - 0.5, name);
    // Another bay would not fit between them.
    assert.ok(wall - end < bay + 2, `${name}: ${wall - end}`);
    assert.ok(d.bow - d.bridge < 40, name);
  }
});

test("Los barcos de otras navieras que pasan por un atraque llevan un modelo de la suya", () => {
  const callsOf = (ship) => {
    const G = terminal(validate(planWith(ship, 4)));
    return portCalls(G, dispatch(G)).berths[0].ships;
  };
  // One that any carrier has stays for all of them.
  for (const s of callsOf({ length: 366, model: "neoPanamax" }))
    assert.equal(s.model, "neoPanamax");
  const mixed = callsOf({ length: 400, model: "gulsun", line: 1 });
  assert.ok(new Set(mixed.map((s) => s.line)).size > 2);
  for (const s of mixed) {
    const own = models[s.model]?.line;
    assert.ok(own === undefined || own === s.line, `${s.vessel} con ${s.model}`);
    assert.doesNotThrow(() => s.design);
  }
  // Without a model in the plan, none of them has one.
  for (const s of callsOf({ length: 400, line: 1 })) assert.equal(s.model, undefined);
});
