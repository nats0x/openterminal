import assert from "node:assert/strict";
import test from "node:test";
import { preset, terminal } from "../src/model/layout.js";
import { trains } from "../src/model/rail.ts";
import { yardTrains } from "../src/model/railyard.ts";
import { rotterdam } from "../src/model/rotterdam.js";
import { comesAt, delayOf, headAt, simulatedTrains, tripAt } from "../src/model/traintrip.js";

const start = Date.parse("2026-12-29T00:00:00Z") / 1000,
  sites = { "la demo": rotterdam(), "la terminal de ejemplo": preset() };
for (const [name, plan] of Object.entries(sites)) {
  const { rail } = terminal(plan),
    drawn = (t) =>
      (rail.yard ? yardTrains : trains)(rail, t).filter((n) => headAt(rail, n.turn, t));
  test(`En ${name}, la lista y el 3D dicen lo mismo durante un día`, () => {
    const seen = new Set();
    for (let t = start; t < start + 86400; t += 97) {
      const rows = simulatedTrains(rail, t),
        // The trains that are in sight, on the same track
        here = rows.filter((r) => ["En la terminal", "Entrando"].includes(r.state) && !r.far),
        going = rows.filter((r) => r.state === "Salió" && headAt(rail, r.turn, t)),
        scene = drawn(t);
      assert.deepEqual(
        [...here, ...going].map((r) => `${r.turn} en ${r.track}`).sort(),
        scene.map((n) => `${n.turn} en ${n.track + 1}`).sort(),
        new Date(t * 1000).toISOString(),
      );
      assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
      for (const n of scene) seen.add(n.turn);
    }
    assert.ok(seen.size >= 17, `${seen.size} trenes`);
  });
  test(`En ${name}, la posición acaba en la boca del túnel cuando el tren aparece`, () => {
    const first = Math.floor(start / (rail.yard?.period ?? 1000));
    for (let turn = first; turn < first + 30; turn++) {
      const t = comesAt(rail, turn);
      assert.equal(headAt(rail, turn, t - 1), null);
      assert.ok(headAt(rail, turn, t + 1));
      const before = simulatedTrains(rail, t - 1).find((r) => r.turn === turn),
        after = simulatedTrains(rail, t + 1).find((r) => r.turn === turn);
      assert.ok(before.far < 20, `${before.far} m`);
      assert.equal(before.state, "Entrando");
      assert.ok(["Entrando", "En la terminal"].includes(after.state));
      assert.ok(Math.abs(before.arrival - t) < 60);
    }
  });
}
test("El tren simulado va hacia la terminal, se para por el camino y no da saltos", () => {
  for (let turn = 0; turn < 40; turn++) {
    let last = tripAt(turn, 0),
      stops = 0;
    assert.equal(last.left, 0);
    for (let before = 30; ; before += 30) {
      const now = tripAt(turn, before);
      if (!now) break;
      assert.ok(now.left >= last.left && now.left - last.left < 850);
      if (!now.speed && last.speed) stops++;
      last = now;
    }
    assert.ok(stops >= 1 && last.left > 90000);
  }
});
test("Unos trenes llegan a su hora y otros tarde, siempre los mismos", () => {
  const late = Array.from({ length: 1000 }, (_, i) => delayOf(i) / 60);
  assert.ok(late.every((m) => m >= -4 && m <= 62));
  assert.ok(late.filter((m) => m < 7).length > 550);
  assert.ok(late.filter((m) => m > 28).length > 60);
  assert.equal(delayOf(12), delayOf(12));
});
test("La lista va a la hora que se ve, también hacia atrás", () => {
  const { rail } = terminal(rotterdam()),
    say = (t) => JSON.stringify(simulatedTrains(rail, t)),
    before = say(start);
  assert.notEqual(say(start - 7 * 86400), before);
  assert.equal(say(start), before);
});
