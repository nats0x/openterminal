import assert from "node:assert/strict";
import test from "node:test";
import { bottomAt, breadthAt, deckY, funnelParts, railAt, stemAt } from "../src/model/hull.js";
import { craneColumns, maxCranes } from "../src/model/layout.js";
import { box, halfBreadth, shipDesign, water } from "../src/model/stowage.js";

const hulls = [];
for (const beam of [16, 22.5, 32.2, 48.2, 61.5])
  for (let length = 100; length <= 400; length += 25)
    if (length > beam * 4) hulls.push({ stern: -length / 2, bow: length / 2, beam });

test("El casco nunca se sale del contorno de la cubierta", () => {
  for (const d of hulls)
    for (let x = d.stern; x <= d.bow; x += 1.7)
      for (let y = water; y <= deckY; y += 0.7) {
        const b = breadthAt(d, y, x);
        assert.ok(b >= 0 && b <= halfBreadth(d, x) + 1e-9, `${d.beam} m, x ${x}, y ${y}: ${b}`);
      }
});

test("La proa se lanza, la popa sale del agua y el costado central es recto", () => {
  for (const d of hulls) {
    assert.equal(stemAt(d, deckY).x, d.bow);
    assert.ok(stemAt(d, water).x < d.bow - 5);
    assert.ok(bottomAt(d, d.stern) > water);
    assert.equal(breadthAt(d, water, d.stern), 0);
    assert.ok(breadthAt(d, water, d.stern + 0.45 * (d.bow - d.stern)) > d.beam * 0.49);
    assert.equal(railAt(d, d.stern), deckY);
    assert.ok(railAt(d, d.bow) > deckY + 2);
  }
});

// Every class with every carrier, and with few and many cranes.
function* designs() {
  for (let length = 120; length <= 400; length += 8)
    for (let line = 0; line < 8; line++)
      for (const n of new Set([1, maxCranes(length)])) {
        const columns = craneColumns(length, n),
          ship = { stern: -length / 2, bow: length / 2, x: 0, line, columns, vessel: "Prueba" };
        yield { d: shipDesign(ship), line, name: `${length} m, naviera ${line}, ${n} STS` };
      }
}

test("La chimenea se apoya en la cubierta y no toca el puente ni los contenedores", () => {
  const houses = new Set();
  let twins = 0;
  for (const { d, line, name } of designs()) {
    const [casing, ...stacks] = funnelParts(d, line === 4);
    houses.add(d.house);
    twins += stacks.length === 2;
    assert.equal(casing.from, deckY, name);
    for (const p of stacks) {
      assert.equal(p.from, casing.to, name);
      assert.ok(p.to > p.from + 8, name);
      // The stack stands within its casing
      assert.ok(Math.abs(p.x - casing.x) + p.long / 2 <= casing.long / 2, name);
      assert.ok(Math.abs(p.z - casing.z) + p.wide / 2 <= casing.wide / 2, name);
    }
    if (stacks.length === 2)
      assert.ok(stacks[1].z - stacks[0].z > (stacks[0].wide + stacks[1].wide) / 2, name);
    for (const s of [-1, 1]) {
      const x = casing.x + (s * casing.long) / 2;
      assert.ok(x > d.stern && x < d.bow, name);
      assert.ok(Math.abs(casing.z - d.centre) + casing.wide / 2 < halfBreadth(d, x), name);
    }
    // The accommodation block is 9 m long
    assert.ok(Math.abs(d.bridge - casing.x) > 4.5 + casing.long / 2, name);
    for (const c of d.stacks)
      assert.ok(Math.abs(c.x - casing.x) >= (box.length + casing.long) / 2, name);
  }
  assert.deepEqual([...houses].sort(), ["aft", "single", "twin"]);
  assert.ok(twins > 0);
});
