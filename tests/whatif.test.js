import assert from "node:assert/strict";
import test from "node:test";
import { run, status } from "../src/model/whatif.js";

const median = (options, value) =>
  Array.from({ length: 9 }, (_, i) => value(run({ ...options, seed: i + 1 }))).sort(
    (a, b) => a - b,
  )[4];
const end = (r) => r.end;

test("cada contenedor sale del barco una vez y la misma semilla repite el resultado", () => {
  for (const o of [{}, { extra: 15 }, { spread: true }, { repair: 0 }, { trucks: 1, boxes: 40 }]) {
    const r = run(o);
    assert.equal(r.done.length, r.options.boxes);
    assert.deepEqual(r.done, run(o).done);
  }
});
test("ningún camión está en dos sitios a la vez", () => {
  const last = new Map();
  for (const s of run({ extra: 15, spread: true, repair: 240 }).trips) {
    assert.ok(s.from >= (last.get(s.truck) ?? 0) - 1e-9);
    last.set(s.truck, s.to);
  }
});
test("sin averías y con camiones de sobra mandan las grúas de muelle", () => {
  const r = run({ repair: 0, gate: 0, trucks: 60, yards: 16 });
  assert.ok(Math.abs(r.end - (800 / 4) * 2.4) < 25, `${r.end}`);
});
test("la avería retrasa el barco y atrapa camiones en su bloque", () => {
  assert.ok(median({ repair: 240 }, end) > median({ repair: 0 }, end) + 60);
  assert.ok(status(run({ repair: 240 }), 299).stuck > 10);
});
test("con 30 camiones y 4 horas de avería, repartir gana a meter 15 más", () => {
  const o = { trucks: 30, repair: 240 };
  assert.ok(median({ ...o, spread: true }, end) < median({ ...o, extra: 15 }, end) - 60);
  assert.ok(median({ ...o, extra: 15 }, end) < median(o, end));
});
