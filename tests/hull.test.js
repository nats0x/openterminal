import assert from "node:assert/strict";
import test from "node:test";
import {
  bottomAt,
  breadthAt,
  coverAt,
  deckY,
  funnelParts,
  gearParts,
  houseBox,
  hullForm,
  railAt,
  stemAt,
} from "../src/model/hull.js";
import { craneColumns, maxCranes } from "../src/model/layout.js";
import { models } from "../src/model/shipmodels.js";
import { box, halfBreadth, shipDesign, topOf, water } from "../src/model/stowage.js";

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

// Every class with every carrier and every model, and with few and many cranes.
function* designs() {
  for (const [model, m] of Object.entries(models))
    for (const length of new Set(m.length))
      for (const n of new Set([1, maxCranes(length, model)])) {
        const columns = craneColumns(length, n, model),
          ship = { stern: -length / 2, bow: length / 2, x: 0, line: 0, columns, vessel: "Prueba" };
        yield { d: shipDesign({ ...ship, model }), name: `${model}, ${length} m, ${n} STS` };
      }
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
  for (const { d, name } of designs()) {
    const [casing, ...stacks] = funnelParts(d);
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
  assert.deepEqual([...houses].sort(), ["aft", "bow", "single", "twin"]);
  assert.ok(twins > 0);
});

test("La caseta cabe en la cubierta, también en la proa, donde se estrecha", () => {
  for (const { d, name } of designs()) {
    const h = houseBox(d);
    assert.equal(h.x, d.bridge, name);
    assert.ok(h.to <= d.eye && h.to > topOf(3), name);
    for (const s of [-1, 1])
      assert.ok(h.wide / 2 <= halfBreadth(d, h.x + (s * h.long) / 2) + 1e-9, name);
    for (const c of d.stacks) assert.ok(Math.abs(c.x - h.x) >= (box.length + h.long) / 2, name);
  }
});

test("La proa recta cae a plomo y no lleva bulbo", () => {
  const of = (model) => {
    const [, length] = models[model].length;
    return shipDesign({
      ...{ stern: -length / 2, bow: length / 2, x: 0, line: 0, columns: [0] },
      ...{ vessel: "Prueba", model },
    });
  };
  const [straight, raked] = [of("saade"), of("evergreenG")];
  assert.ok(straight.bow - stemAt(straight, water).x < 3);
  assert.ok(raked.bow - stemAt(raked, water).x > 6);
  assert.equal(hullForm(of("bowFeeder")).bulb, false);
  assert.equal(hullForm(of("panamax")).bulb, true);
});

test("El deflector y la caseta de proa cierran la proa por encima de la borda y dejan sitio a la carga", () => {
  let covers = 0;
  for (const { d, name } of designs()) {
    const from = coverAt(d, d.stern + 5),
      tall = coverAt(d, d.bow - 12);
    assert.equal(from, 0, name);
    if (!d.shield && d.house !== "bow") {
      assert.equal(tall, 0, name);
      continue;
    }
    covers++;
    assert.ok(tall > railAt(d, d.bow - 12) + 4, `${name}: ${tall}`);
    for (let x = d.stern; x <= d.bow; x += 1.3) {
      const y = coverAt(d, x);
      assert.ok(y === 0 || y >= railAt(d, x), name);
      // The deckhouse takes the whole breadth, so nothing is stowed there.
      if (y && d.house === "bow")
        assert.ok(
          d.stacks.every((s) => s.x + box.length / 2 < x),
          name,
        );
    }
  }
  assert.ok(covers > 10);
});

test("Las grúas de a bordo pasan por encima de la carga y por debajo de las STS", () => {
  let cranes = 0;
  for (const { d, name } of designs())
    for (const [i, { x, tip }] of d.gear.entries()) {
      const [foot, cab, arm] = gearParts(d).slice(3 * i, 3 * i + 3);
      cranes++;
      assert.equal(foot.from, deckY, name);
      assert.equal(cab.from, foot.to, name);
      // The boom of the STS and what hangs from it stay over 30 m.
      assert.ok(Math.max(cab.to, arm.to) < 30, name);
      const reach = [arm.x - arm.long / 2, arm.x + arm.long / 2];
      for (const end of [x, tip])
        assert.ok(
          reach.some((e) => Math.abs(e - end) < 1e-6),
          name,
        );
      for (const s of d.stacks)
        if (s.x + box.length / 2 > reach[0] && s.x - box.length / 2 < reach[1])
          assert.ok(topOf(s.levels) < arm.from, `${name}: ${topOf(s.levels)}`);
    }
  assert.ok(cranes > 40);
});
