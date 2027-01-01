import assert from "node:assert/strict";
import test from "node:test";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { plug, plugAt, roofLamps, roofOf } from "../src/model/reefer.js";
import { laneRtg, stationRtg } from "../src/model/sim.js";
import { dispatch } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

// The example terminal with rows of reefers at the ends of its first block
const plan = (cold, more) => {
  const p = draw(preset());
  p.blocks[1] = { ...p.blocks[1], ...more, cold };
  return p;
};
const block = (cold, more) => terminal(validate(plan(cold, more))).blocks[1];

test("Las filas de reefer van en las cabeceras que se piden, con su rack, y lo demás es general", () => {
  const b = block({ lo: 2, hi: 3 }),
    n = b.bays.length,
    cold = b.bays.map((_, i) => b.face[i] !== undefined);
  assert.deepEqual(cold, [true, true, ...Array(n - 5).fill(false), true, true, true]);
  assert.equal(b.racks.length, 3);
  assert.deepEqual(
    b.racks.flatMap((r) => r.bays).sort((p, q) => p - q),
    [0, 1, n - 3, n - 2, n - 1],
  );
  for (const [i, u] of b.bays.entries()) {
    if (i) assert.ok(u - b.bays[i - 1] > 12.4, "las bahías no se pisan");
    assert.ok(u - 6.06 >= b.x0 - 1e-6 && u + 6.06 <= b.x1 + 1e-6);
  }
  // The machinery of each one looks to its rack.
  for (const r of b.racks)
    for (const i of r.bays) assert.equal(b.face[i], Math.sign(r.u - b.bays[i]));
});

test("Solo delante, o solo detrás, o ninguna", () => {
  assert.equal(block({ lo: 2 }).racks.length, 1);
  assert.equal(block({ hi: 4 }).racks.length, 2);
  for (const none of [undefined, {}, { lo: 0 }]) {
    const b = block(none);
    assert.equal(b.racks, undefined);
    assert.deepEqual(b.bays, terminal(draw(preset())).blocks[1].bays);
  }
});

test("Sus tomas dicen si tienen corriente", () => {
  const b = block({ lo: 2 });
  assert.ok(Object.values(plug).includes(plugAt(5000, b, 0, 0, 0, 0)));
});

test("No caben más filas de reefer que bahías, y un bloque entero de reefer no las lleva", () => {
  for (const cold of [{ lo: -1 }, { lo: 1.5 }, { hi: 40 }, { otra: 1 }, 3])
    assert.throws(() => validate(plan(cold)));
  assert.throws(() => validate(plan({ lo: 2 }, { cargo: "imo" })));
  assert.throws(() => validate(plan({ lo: 8, hi: 8 })), /filas de reefer/);
});

test("Ninguna grúa de patio pasa su contenedor por dentro de un rack de reefer", () => {
  const G = terminal(validate(waterside())),
    { cranes, stations } = dispatch(G),
    // What moves the crane of each block, as a function of the hour
    moves = [
      ...cranes.flatMap((lane, i) => {
        const b = G.cranes[i].block;
        return lane ? [[b, (t) => laneRtg(t, b.stops, lane, b.reach, b.keep)]] : [];
      }),
      ...stations.map(({ block: b, period, places }) => [
        b,
        (t) => stationRtg(t, period, b.stops, b.reach, places, b.keep),
      ]),
    ].filter(([b]) => b.racks);
  assert.ok(moves.length > 5 && moves.some(([b]) => b.fore));
  for (const [b, at] of moves)
    for (let t = 0; t < 3600; t += 0.25) {
      const { dx, trolley, height, locked } = at(t);
      // The racks begin 2.9 m from the lane, or as many rows further out as they have in its place, and
      // a container is 2.44 m wide and 12.19 m long.
      if (!locked || trolley < 1.68 - 3 * b.fore) continue;
      for (const r of b.racks)
        if (Math.abs(b.x + dx - r.u) < 6.1 + 1)
          assert.ok(
            height - 1.3 > roofOf(r) + roofLamps + 0.2,
            `${b.name}: contenedor a ${(height - 1.3).toFixed(1)} m y rack de ${roofOf(r).toFixed(1)} m`,
          );
    }
});
