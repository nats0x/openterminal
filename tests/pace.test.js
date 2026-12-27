import assert from "node:assert/strict";
import test from "node:test";
import { pace } from "../src/model/pace.js";

// Ms between the frames of a screen of so many hertz, on a machine that takes cost(i) ms for each one
const run = (hertz, frames, cost, moves = () => true) => {
  const next = pace(),
    list = [];
  let wait = 24;
  for (let i = 0; i < frames; i++) {
    const ms = (Math.ceil((Math.max(wait, cost(i)) * hertz) / 1000 - 0.01) * 1000) / hertz;
    list.push(ms);
    wait = next(ms, moves(i));
  }
  return list;
};
const perSecond = (list) => Math.round((1000 * list.length) / list.reduce((a, b) => a + b, 0));

test("Con la cámara quieta se dibujan 30 imágenes por segundo, y 60 mientras se mueve", () => {
  assert.equal(
    perSecond(
      run(
        60,
        600,
        () => 9,
        () => false,
      ),
    ),
    30,
  );
  assert.equal(perSecond(run(60, 600, () => 9).slice(1)), 60);
  const stops = run(
    60,
    600,
    () => 9,
    (i) => i < 300,
  );
  assert.equal(perSecond(stops.slice(1, 300)), 60);
  assert.equal(perSecond(stops.slice(301)), 30);
});
test("En una pantalla rápida no se dibujan más de 100", () => {
  for (const hertz of [75, 90, 100, 120, 144, 165, 240]) {
    const n = perSecond(run(hertz, 600, () => 3).slice(1));
    assert.ok(n >= 60 && n <= 100, `${n} a ${hertz} Hz`);
  }
});
test("El equipo que no llega a 60 se queda en 30 seguidas, sin ir a saltos", () => {
  // Every third frame takes longer than what a screen of 60 Hz gives.
  const list = run(60, 1000, (i) => (i % 3 ? 14 : 19));
  assert.ok(new Set(list.slice(0, 100)).size > 1);
  assert.deepEqual(new Set(list.slice(200).map(Math.round)), new Set([33]));
});
test("Ni el arranque ni un tirón suelto le quitan las 60", () => {
  assert.equal(perSecond(run(60, 1000, (i) => (i < 90 ? 70 : 9)).slice(100)), 60);
  const list = run(60, 1000, (i) => (i % 50 ? 9 : 400));
  assert.ok(list.slice(-20).some((ms) => ms < 17));
});
