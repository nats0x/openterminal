import assert from "node:assert/strict";
import { test } from "node:test";
import { draw, preset, terminal } from "../src/model/layout.js";
import { within } from "../src/model/motion.js";
import {
  between,
  good,
  headingOf,
  laneSignal,
  levelOf,
  lost,
  low,
  trail,
} from "../src/model/signal.js";
import { craneTrucks, dispatch } from "../src/model/traffic.js";

const terminalWith = (carrier) => {
  const plan = draw(preset());
  if (carrier) plan.carrier = carrier;
  const G = terminal(plan);
  return { G, cranes: dispatch(G).cranes };
};
for (const [name, carrier] of [
  ["camiones", undefined],
  ["shuttles", { type: "shuttle", maker: "kalmar" }],
  ["AGV", { type: "agv", maker: "zpmc" }],
])
  test(`La señal de los ${name} se pierde un rato debajo de la grúa de muelle y luego vuelve`, () => {
    const { G, cranes } = terminalWith(carrier),
      i = cranes.findIndex(Boolean),
      lane = cranes[i],
      crane = G.cranes[i],
      seen = new Set();
    let gone = 0,
      longest = 0,
      before;
    for (let t = 1e6; t < 1e6 + 900; t++) {
      const [s] = laneSignal(lane, crane, t),
        p = craneTrucks(lane, t)[0];
      assert.equal(Boolean(s), Boolean(p));
      if (!s) {
        before = undefined;
        continue;
      }
      seen.add(s.level);
      const far = Math.hypot(s.x - p.x, s.z - p.z);
      if (s.level === lost) {
        gone++;
        assert.ok(s.since > 0);
        // It stays where it was heard the last time, under the crane.
        const q = within(crane.ship.frame, s);
        assert.ok(Math.abs(q.x - crane.x) < 12 && q.z > -20 && q.z < 0);
        if (before?.level === lost) assert.deepEqual([s.x, s.z], [before.x, before.z]);
        else assert.equal(before?.level ?? low, low, "se pierde de golpe");
      } else {
        assert.equal(s.since, 0);
        assert.ok(far < 1e-9);
        gone = 0;
      }
      longest = Math.max(longest, gone);
      assert.ok(s.trail.length <= trail + 1);
      for (const [k, a] of s.trail.slice(1).entries())
        assert.ok(Math.hypot(a.x - s.trail[k].x, a.z - s.trail[k].z) < 12);
      // The same hour gives the same signal, whatever came before
      assert.deepEqual(laneSignal(lane, crane, t)[0].level, s.level);
      before = s;
    }
    assert.deepEqual([...seen].sort(), [good, low, lost]);
    assert.ok(longest >= 5 && longest <= 30, `${longest} s sin señal`);
  });
test("La calidad NMEA se lee como buena, baja o sin señal", () => {
  assert.deepEqual([undefined, 4, 1, 2, 3, 5, 6, 0].map(levelOf), [
    good,
    good,
    low,
    low,
    low,
    low,
    low,
    lost,
  ]);
});
test("Los grados se cuentan desde el norte del plano, como los de una brújula", () => {
  // A machine with heading a goes to (-cos a, sin a). The land is at -Z and the water at +Z.
  for (const [degrees, x, z] of [
    [0, 0, -1],
    [90, 1, 0],
    [180, 0, 1],
    [270, -1, 0],
  ]) {
    const a = headingOf(degrees);
    assert.ok(Math.hypot(-Math.cos(a) - x, Math.sin(a) - z) < 1e-9, `${degrees}`);
  }
});
test("Entre dos posiciones de fuera se mueve sin saltos y gira por el lado corto", () => {
  const a = { x: 0, z: 0, angle: 3 },
    b = { x: 10, z: -4, angle: -3 };
  assert.deepEqual(between(a, b, 0), a);
  assert.deepEqual(between(a, b, 1), b);
  assert.deepEqual(between(a, b, 7), b);
  const half = between(a, b, 0.5);
  assert.deepEqual([half.x, half.z], [5, -2]);
  assert.ok(Math.abs(Math.abs(half.angle) - Math.PI) < 1e-9, `${half.angle}`);
});
