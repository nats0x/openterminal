import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { misfits, terminal, validate } from "../src/model/layout.js";
import { dispatch } from "../src/model/traffic.js";

test("La terminal automática se puede abrir y no tiene nada fuera de su sitio", () => {
  const plan = automated();
  validate(structuredClone(plan));
  assert.deepEqual(misfits(plan), []);
});
test("Es un muelle de 2350 m con siete atraques y los bloques de cara a él", () => {
  const { quay, ships, blocks, zones } = automated();
  assert.equal(quay, 2350);
  assert.equal(ships.length, 7);
  assert.ok(blocks.length >= 50);
  assert.ok(blocks.every((b) => b.turn === 1 && b.mode === "auto"));
  assert.ok(["reefer", "imo"].every((c) => blocks.some((b) => b.cargo === c)));
  assert.ok(["empties", "building"].every((u) => zones.some((z) => z.use === u)));
});
test("Sus 26 grúas de muelle tienen bloque y AGV", () => {
  const { cranes } = dispatch(terminal(automated()));
  assert.equal(cranes.length, 26);
  assert.ok(cranes.every((l) => l?.trucks > 0));
});
