// What a train brings: that it is what the scene draws and what the cranes and the log do with it
import assert from "node:assert/strict";
import test from "node:test";
import { movements } from "../src/model/history.ts";
import { preset, terminal } from "../src/model/layout.js";
import { isLoading, railCargo, railUnit, trainPeriod } from "../src/model/rail.ts";
import { consist, yardCargo, yardUnit } from "../src/model/railyard.ts";
import { rotterdam } from "../src/model/rotterdam.js";
import { code } from "../src/model/sim.js";
import { trainLoad } from "../src/model/trainload.js";

test("En la demo, la carga de un tren es la de sus vagones, y cada contenedor se descarga a su hora", () => {
  const { rail } = terminal(rotterdam());
  for (let turn = 347000; turn < 347006; turn++) {
    const { places: load, long } = trainLoad(rail, turn),
      { loads } = consist(rail, turn),
      full = load.filter((s) => s.box);
    assert.equal(load.length, loads.length);
    assert.equal(full.length, loads.filter((l) => l.full).length);
    assert.ok(load.every((s, i) => !i || s.x > load[i - 1].x + 3));
    assert.ok(load.every((s) => s.wagon >= 1 && s.wagon <= rail.wagons));
    assert.ok(load[0].x > 3 && load.at(-1).x < long - 3);
    for (const { id, feet, box } of full.filter((_, i) => i % 7 === 0)) {
      assert.equal(box.n, yardUnit(turn, id));
      assert.ok(box.mass >= 9 && box.mass <= 30.48 && feet >= 20);
      const where = (t) => yardCargo(rail, t).find((u) => u.n === box.n);
      // On its wagon a while before, and hanging from a crane just before that hour
      assert.equal(where(box.at - 120).ride?.turn, turn);
      assert.equal(where(box.at - 5)?.crane ?? box.crane - 1, box.crane - 1);
      assert.equal(where(box.at + 5)?.ride, undefined);
    }
  }
});
test("En una terminal de pocas vías, el tren que viene a cargar no trae nada", () => {
  const { rail } = terminal(preset());
  for (let turn = 9000; turn < 9004; turn++) {
    const { places: load } = trainLoad(rail, turn);
    assert.equal(load.length, rail.wagons);
    assert.equal(load.filter((s) => s.box).length, isLoading(turn) ? 0 : rail.wagons);
    for (const { id, box } of load.filter((s) => s.box)) {
      assert.equal(box.n, railUnit(turn, id));
      const place = (t) => railCargo(rail, t).find((u) => u.n === box.n)?.place;
      assert.match(place(box.at - 80), /^Vía/);
      assert.equal(place(box.at - 30), "Grúa del tren");
      assert.equal(place(box.at + 17), "Pila del tren");
      assert.ok(box.at < (turn + 1) * trainPeriod(rail));
    }
  }
});
test("La hora de descarga es la misma que luego dice el historial", () => {
  const G = terminal(rotterdam()),
    boxes = trainLoad(G.rail, 347000).places.filter((s) => s.box),
    ats = boxes.map((s) => s.box.at),
    log = movements(G, { cranes: [], stations: [] }, Math.min(...ats) - 1, Math.max(...ats) + 1);
  for (const { box } of boxes.filter((_, i) => i % 9 === 0)) {
    const told = log.find((m) => m.kind === "Tren" && m.unit === code(box.n));
    assert.ok(told && Math.abs(told.t - box.at) < 1, code(box.n));
  }
});
