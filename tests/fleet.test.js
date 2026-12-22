import assert from "node:assert/strict";
import test from "node:test";
import { codeOf, fleets, pick, voyage } from "../src/model/fleet.js";

test("Los números IMO son válidos y no se repite ningún buque", () => {
  const all = fleets.flat();
  for (const { name, imo } of all) {
    const sum = [...String(imo)].slice(0, 6).reduce((n, d, i) => n + d * (7 - i), 0);
    assert.equal(sum % 10, imo % 10, name);
  }
  assert.equal(fleets.length, 8);
  assert.equal(new Set(all.map((s) => s.imo)).size, all.length);
  assert.equal(new Set(all.map((s) => s.name)).size, all.length);
});

test("Cada buque tiene un código corto y distinto", () => {
  for (const [name, code] of [
    ["CMA CGM Tage", "TAGE"],
    ["Emma Maersk", "EMMA"],
    ["Maersk Namsos", "NAMS"],
    ["Barcelona Express", "BARC"],
    ["ever ace", "EVAC"],
  ])
    assert.equal(codeOf(name), code);
  assert.equal(codeOf("Berlin Express", new Set(["BERL"])), "EXBE");
  const taken = new Set();
  for (const { name } of fleets.flat()) {
    const code = codeOf(name, taken);
    assert.match(code, /^[A-Z0-9]{4}$/, name);
    assert.ok(!taken.has(code), code);
    taken.add(code);
  }
  for (const odd of ["", "Ñu", "A", "Barco 2", "¡!"])
    assert.match(codeOf(odd), /^[A-Z0-9]{4}$/, odd);
});

test("El nombre va con la eslora del atraque y el viaje tiene tres cifras", () => {
  const taken = new Set();
  assert.equal(pick(5, 298, taken), "CMA CGM Loire");
  taken.add("CMA CGM LOIRE");
  assert.notEqual(pick(5, 298, taken), "CMA CGM Loire");
  for (const n of [-1, 0, 899, 900, 5e6]) assert.match(voyage(n), /^\d{3}E$/);
});
