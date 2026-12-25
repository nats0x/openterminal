import assert from "node:assert/strict";
import test from "node:test";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { plug, plugAt } from "../src/model/reefer.js";

// The example terminal with rows of reefers at the ends of its first block
const plan = (cold, more) => {
  const p = draw(preset());
  p.blocks[1] = { ...p.blocks[1], ...more, cold };
  return p;
};
const block = (cold, more) => terminal(validate(plan(cold, more))).blocks[1];

test("Las filas de reefer van en las cabeceras que se piden, con su rack, y lo demás es general", () => {
  const b = block({ lo: 2, hi: 3 }),
    n = b.bays.length,
    cold = b.bays.map((_, i) => b.face[i] !== undefined);
  assert.deepEqual(cold, [true, true, ...Array(n - 5).fill(false), true, true, true]);
  assert.equal(b.racks.length, 3);
  assert.deepEqual(
    b.racks.flatMap((r) => r.bays).sort((p, q) => p - q),
    [0, 1, n - 3, n - 2, n - 1],
  );
  for (const [i, u] of b.bays.entries()) {
    if (i) assert.ok(u - b.bays[i - 1] > 12.4, "las bahías no se pisan");
    assert.ok(u - 6.06 >= b.x0 - 1e-6 && u + 6.06 <= b.x1 + 1e-6);
  }
  // The machinery of each one looks to its rack.
  for (const r of b.racks)
    for (const i of r.bays) assert.equal(b.face[i], Math.sign(r.u - b.bays[i]));
});

test("Solo delante, o solo detrás, o ninguna", () => {
  assert.equal(block({ lo: 2 }).racks.length, 1);
  assert.equal(block({ hi: 4 }).racks.length, 2);
  for (const none of [undefined, {}, { lo: 0 }]) {
    const b = block(none);
    assert.equal(b.racks, undefined);
    assert.deepEqual(b.bays, terminal(draw(preset())).blocks[1].bays);
  }
});

test("Sus tomas dicen si tienen corriente", () => {
  const b = block({ lo: 2 });
  assert.ok(Object.values(plug).includes(plugAt(5000, b, 0, 0, 0, 0)));
});

test("No caben más filas de reefer que bahías, y un bloque entero de reefer no las lleva", () => {
  for (const cold of [{ lo: -1 }, { lo: 1.5 }, { hi: 40 }, { otra: 1 }, 3])
    assert.throws(() => validate(plan(cold)));
  assert.throws(() => validate(plan({ lo: 2 }, { cargo: "imo" })));
  assert.throws(() => validate(plan({ lo: 8, hi: 8 })), /filas de reefer/);
});
