import assert from "node:assert/strict";
import test from "node:test";
import { sharpness } from "../src/model/sharpness.js";

// Ratios after so many frames of ms(ratio) each
const run = (most, frames, ms) => {
  const next = sharpness(most),
    list = [];
  let ratio = most;
  for (let i = 0; i < frames; i++) {
    ratio = next(ms(ratio, i));
    list.push(ratio);
  }
  return list;
};

test("Un equipo que va bien conserva toda la nitidez", () => {
  assert.deepEqual(new Set(run(1.6, 2000, () => 33)), new Set([1.6]));
});
test("Al que le cuestan los píxeles se le bajan por pasos hasta que va bien, y no menos de 0,8", () => {
  const fits = run(1.6, 2000, (ratio) => 30 * ratio * ratio);
  assert.ok(fits.at(-1) < 1.6 && 30 * fits.at(-1) ** 2 <= 50, `${fits.at(-1)}`);
  assert.equal(run(1.6, 4000, (ratio) => 300 * ratio * ratio).at(-1), 0.8);
});
test("Si con menos píxeles va igual de lento vuelve a la nitidez de antes y no lo intenta más", () => {
  const list = run(1.6, 3000, () => 90);
  assert.ok(list.some((v) => v < 1.6));
  assert.equal(list.at(-1), 1.6);
  assert.equal(list.filter((v, i) => i && v !== list[i - 1]).length, 2);
});
test("Ni el arranque ni la vuelta de una pestaña oculta cuentan", () => {
  assert.equal(run(1.6, 60, () => 300).at(-1), 1.6);
  assert.equal(run(1.6, 1000, (_, i) => (i % 30 ? 33 : 5000)).at(-1), 1.6);
});
