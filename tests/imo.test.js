import assert from "node:assert/strict";
import test from "node:test";
import { classAt, classes } from "../src/model/imo.js";
import { draw, preset, terminal } from "../src/model/layout.js";

// Segregation of the IMDG Code between the classes that a yard stacks: 0 without any, 1 «away
// from» and 2 «separated from», which between closed containers asks for some metres.
const apart = {
  2.1: { 2.1: 0, 2.2: 0, 3: 2, 4.1: 1, 5.1: 2, 6.1: 0, 8: 1, 9: 0 },
  2.2: { 2.1: 0, 2.2: 0, 3: 1, 4.1: 0, 5.1: 0, 6.1: 0, 8: 0, 9: 0 },
  3: { 2.1: 2, 2.2: 1, 3: 0, 4.1: 0, 5.1: 2, 6.1: 0, 8: 0, 9: 0 },
  4.1: { 2.1: 1, 2.2: 0, 3: 0, 4.1: 0, 5.1: 1, 6.1: 0, 8: 1, 9: 0 },
  5.1: { 2.1: 2, 2.2: 0, 3: 2, 4.1: 1, 5.1: 0, 6.1: 1, 8: 2, 9: 0 },
  6.1: { 2.1: 0, 2.2: 0, 3: 0, 4.1: 0, 5.1: 1, 6.1: 0, 8: 0, 9: 0 },
  8: { 2.1: 1, 2.2: 0, 3: 0, 4.1: 1, 5.1: 2, 6.1: 0, 8: 0, 9: 0 },
  9: { 2.1: 0, 2.2: 0, 3: 0, 4.1: 0, 5.1: 0, 6.1: 0, 8: 0, 9: 0 },
};

test("Dos clases que hay que separar no quedan en bahías vecinas", () => {
  const plan = draw(preset()),
    used = new Set();
  for (const b of plan.blocks) b.cargo = "imo";
  for (const b of terminal(plan).blocks)
    for (const i of b.bays.keys()) {
      const one = classAt(b, i);
      assert.ok(classes[one], one);
      used.add(one);
      if (i) assert.ok(apart[classAt(b, i - 1)][one] < 2, `${classAt(b, i - 1)} y ${one}`);
    }
  // All of them are somewhere, and those that go straight to the ship are not.
  assert.deepEqual([...used].sort(), Object.keys(apart).sort());
  assert.deepEqual(Object.keys(classes).sort(), Object.keys(apart).sort());
});
test("Cada bahía es siempre de la misma clase, y no todos los bloques empiezan por la misma", () => {
  const { blocks } = terminal(draw(preset()));
  assert.equal(classAt(blocks[0], 4), classAt(blocks[0], 4));
  assert.ok(new Set(blocks.map((b) => classAt(b, 0))).size > 3);
});
