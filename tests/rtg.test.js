import assert from "node:assert/strict";
import test from "node:test";
import { gateUnit } from "../src/model/history.ts";
import { preset, terminal } from "../src/model/layout.js";
import {
  cycleSeconds,
  idleRtg,
  laneRtg,
  stacked,
  stationRtg,
  takes,
  yardAt,
} from "../src/model/sim.js";

const G = terminal(preset()),
  blocks = G.blocks.filter((b) => b.use === "stack"),
  stops = [26, -26];
const cases = {
  "grúa de muelle": (t) => laneRtg(t, stops, { trucks: 2, boxes: 1 }),
  "grúa de muelle, doble remolque": (t) => laneRtg(t, stops, { trucks: 2, boxes: 2 }),
  "puerta cada 150 s": (t) => stationRtg(t, 150, stops),
  "puerta cada 300 s": (t) => stationRtg(t, 300, stops),
  "sin órdenes": (t) => idleRtg(t, stops),
};

test("Cada RTG tiene otra bahía a la que ir dentro de su bloque", () => {
  for (const b of blocks) {
    assert.ok(b.stops.length > 0, b.name);
    for (const dx of b.stops) assert.ok(dx && b.bays.some((x) => Math.abs(x - b.x - dx) < 1e-6));
  }
});

for (const [name, at] of Object.entries(cases))
  test(`RTG, ${name}: recorre el bloque sin saltos ni exceso de velocidad`, () => {
    const dt = 0.05,
      seen = new Set();
    let a = at(-700);
    for (let t = -700 + dt; t < 2000; t += dt) {
      const b = at(t);
      seen.add(Math.round(b.dx));
      assert.ok(Math.abs(b.dx - a.dx) / dt < 2.6, `pórtico en ${t.toFixed(1)}`);
      assert.ok(Math.abs(b.trolley - a.trolley) / dt < 2, `carro en ${t.toFixed(1)}`);
      assert.ok(Math.abs(b.height - a.height) / dt < 1.2, `gancho en ${t.toFixed(1)}`);
      // It only travels with the spreader up over the truck lane.
      if (Math.abs(b.dx - a.dx) > 1e-9)
        assert.ok(Math.abs(b.trolley) < 1e-6 && b.height > 10.4, `traslado en ${t.toFixed(1)}`);
      b.moved.forEach((m, i) => {
        const o = a.moved[i];
        assert.ok(Math.hypot(m.row - o.row, m.y - o.y) < 0.2, `carga en ${t.toFixed(1)}`);
        if (!m.held) assert.ok(m.y === stacked && [6.5, 9.5].includes(m.row));
      });
      a = b;
    }
    assert.ok(seen.has(26) && seen.has(-26));
  });

test("La RTG está en su sitio mientras atiende a un camión", () => {
  for (let t = 0; t < 10 * cycleSeconds; t += 0.25) {
    const s = t % cycleSeconds,
      u = t % (2 * cycleSeconds);
    // One truck to unload and one to load, every two cycles
    if (u >= 89 && u <= 270) assert.equal(laneRtg(t, stops, { trucks: 2, boxes: 1 }).dx, 0);
    // From the road, five bring one and the next five take it away.
    const turn = Math.floor(t / cycleSeconds),
      busy = takes(turn) ? s <= 35 : s <= 87;
    if (busy || (takes(turn + 1) && s >= 98)) assert.equal(stationRtg(t, 150, stops).dx, 0);
  }
});

test("Los cinco camiones siguientes se llevan los cinco contenedores que han dejado los de antes", () => {
  for (const period of [150, 300])
    for (let turn = -10; turn < 10; turn += 10) {
      const rows = new Map();
      for (let k = turn; k < turn + 10; k++) {
        const { slot, take } = yardAt(k * period, period),
          n = gateUnit(k, 3);
        assert.equal(take, k >= turn + 5);
        if (take) assert.equal(rows.get(slot), n, "se lleva otro");
        else assert.ok(!rows.has(slot), "la fila está ocupada");
        if (take) rows.delete(slot);
        else rows.set(slot, n);
      }
      assert.equal(rows.size, 0);
    }
});

test("La RTG de la puerta coge el contenedor de su fila y lo deja en el remolque", () => {
  const about = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} y no ${b}`);
  for (const period of [150, 300])
    for (let turn = 5; turn < 10; turn++) {
      const at = (s) => yardAt(turn * period + s, period),
        { slot } = at(0);
      // It gets ready before the truck comes: the row, and the container on the two that never move
      for (const s of [-26, -22]) {
        about(at(s).height, stacked, "altura al cogerlo");
        for (const b of G.service)
          about(b.lane + b.dir * at(s).trolley, b.rowZ(4 - slot), "fila al cogerlo");
      }
      assert.deepEqual(
        [-22.1, -22, 0, 23.9, 24, 35].map((s) => at(s).locked),
        [false, true, true, true, false, false],
      );
      for (const s of [20, 24]) {
        about(at(s).height, 2.76, "altura al soltarlo");
        about(at(s).trolley, 0, "carro al soltarlo");
      }
      // Up again when the truck sets off
      about(at(35).height, 11, "altura al irse");
      for (const s of [-51.9, 0, 35]) assert.equal(at(s).cycle, turn);
    }
});

test("La RTG de la puerta coge el contenedor del remolque y lo deja encima de su fila", () => {
  const about = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a} y no ${b}`);
  for (const period of [150, 300])
    for (const turn of [-10, -9, -8, -7, -6, 0, 1, 2, 3, 4]) {
      const at = (s) => yardAt(turn * period + s, period),
        { slot } = at(0);
      // Down on the trailer, whose container has its centre at 2.76 m
      for (const s of [11, 15]) {
        about(at(s).height, 2.76, "altura al cogerlo");
        about(at(s).trolley, 0, "carro al cogerlo");
      }
      assert.deepEqual(
        [14.9, 15, 40, 60.9, 61, 100].map((s) => at(s).locked),
        [false, true, true, true, false, false],
      );
      // and on the two that never move, in the row where the next turns will see it
      for (const s of [57, 61]) {
        about(at(s).height, stacked, "altura al soltarlo");
        for (const b of G.service)
          about(b.lane + b.dir * at(s).trolley, b.rowZ(4 - slot), "fila al soltarlo");
      }
      about(at(87).trolley, 0, "carro al volver");
    }
});
