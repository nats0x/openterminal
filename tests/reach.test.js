import assert from "node:assert/strict";
import test from "node:test";
import { overlap, problems } from "../src/model/drawing.js";
import { draw, insetOf, preset, terminal, validate } from "../src/model/layout.js";
import { outskirts } from "../src/model/outskirts.js";
import { inside } from "../src/model/polygon.js";
import { mirror } from "../src/model/shapes.js";
import { shoreMap } from "../src/model/shore.js";

// The drawn preset with a yard on the right that goes 300 m further back than the fence of the gate: a
// street down to it with another one at each end of its blocks
function winged() {
  const plan = draw(preset()),
    fence = plan.gate.z - 62,
    x = plan.gate.x + 130,
    own = { w: 100, rows: 6, tiers: 5, dir: 1, turn: 0, mode: "remote" };
  plan.quay = 900;
  plan.rail.tracks = 0;
  plan.zones = [];
  const rear = Math.min(...plan.roads.flatMap((r) => r.z ?? []));
  plan.back = { x, z: fence - 300 };
  plan.roads.push(
    { x: x + 40, from: fence - 280, to: rear, width: 16 },
    { x: x + 190, from: fence - 280, to: rear, width: 16 },
    { z: rear, from: x - 40, to: x + 190, width: 16 },
  );
  plan.roads = plan.roads.filter((r) => r.z !== rear || r.to === x + 190);
  plan.roads.find((r) => r.z === rear).from = -298;
  for (const [i, z] of [fence - 60, fence - 160].entries())
    plan.blocks.push({ ...own, name: `W0${i + 1}`, x: x + 115, z });
  return { plan, fence, x };
}

test("Un lado del patio puede llegar más atrás que la valla de la puerta", () => {
  const { plan, fence, x } = winged();
  validate(plan);
  const G = terminal(plan);
  assert.deepEqual(
    problems(G).filter((p) => p.stop),
    [],
  );
  assert.ok(inside(G.land, x + 115, fence - 200), "ahí hay suelo");
  assert.ok(!inside(G.land, x - 60, fence - 200), "junto a la puerta la valla sigue en su sitio");
  assert.ok(G.blocks.find((b) => b.name === "W01").open);
  // The road of the port goes behind all of it.
  assert.ok(G.front < fence - 300 - 60);
  // Without it those blocks are out of the terminal.
  const { back, ...rest } = plan;
  assert.ok(problems(terminal(rest)).some((p) => p.stop && /W01/.test(p.text)));
});

test("Fuera de la valla nada pisa el patio que llega más atrás", () => {
  const { plan } = winged(),
    G = terminal(plan),
    around = outskirts(G);
  for (const list of [around.road, around.shore, around.belt])
    for (const p of list) assert.ok(!overlap(p.box, G.wing), p.kind);
  for (const box of around.staff.boxes) assert.ok(!overlap(box, G.wing));
  for (const [x, z] of around.woods) assert.ok(!inside(G.land, x, z));
  // The water does not begin behind the fence, neither there.
  const { x, z, step, cols, data } = shoreMap(G),
    at = (u, w) => data[Math.floor((w - z) / step) * cols + Math.floor((u - x) / step)];
  assert.equal(at(G.wing[0] - 10, G.wing[1] + 60), 255);
});

test("Al darle la vuelta al plano, ese lado cambia con él", () => {
  const { plan } = winged(),
    back = { ...plan.back };
  mirror(chained(plan));
  assert.deepEqual(plan.back, { x: -back.x, z: back.z });
  assert.deepEqual(
    problems(terminal(plan)).filter((p) => p.stop),
    [],
  );
});

test("Un fondo que no llega a la valla no cuenta, y sin medidas no vale", () => {
  const { plan, fence } = winged();
  assert.ok(!terminal({ ...plan, back: { x: 200, z: fence + 50 } }).wing);
  for (const back of [{ x: 200 }, { z: -900 }, 7]) {
    assert.throws(() => validate({ ...plan, back }));
  }
});

// The same preset with its tracks between two X, away from the gate and with the way out next to it
function tracked(tracks) {
  const plan = draw(preset());
  plan.quay = 1400;
  plan.gate.x = 480;
  plan.gate.z -= 120;
  for (const r of plan.roads)
    if (r.z !== undefined && r.z === Math.min(...plan.roads.flatMap((o) => o.z ?? []))) r.to = 520;
  plan.zones = [];
  const rear = Math.min(...plan.roads.flatMap((r) => r.z ?? []));
  plan.rail = { ...plan.rail, tracks, z: rear - 8 - insetOf(tracks), from: -420, to: 220 };
  return plan;
}
// The same quay as a chain, which is what turns round
function chained(plan) {
  plan.front = [{ length: plan.quay, dir: 0, berth: true, name: "Muelle 1" }];
  for (const s of plan.ships) s.quay = 0;
  return plan;
}

test("Las vías pueden empezar y acabar donde se diga, también hacia la puerta", () => {
  for (const tracks of [2, 7]) {
    const plan = tracked(tracks);
    validate(plan);
    const G = terminal(plan);
    assert.deepEqual(
      problems(G).filter((p) => p.stop),
      [],
      `${tracks} vías`,
    );
    assert.equal(G.rail.end, -420);
    assert.equal(G.rail.curve.x, 220);
    assert.equal(G.rail.dir, 1);
    assert.equal(G.rail.side, -1); // of the gate
    // The roads outside do not cross them.
    assert.ok(G.outside.from >= Math.max(...G.rail.lineX));
    const { road, shore, belt } = outskirts(G),
      track = [Math.min(...G.rail.lineX), G.front - 100, Math.max(...G.rail.lineX), G.gate.fence];
    for (const p of [...road, ...shore, ...belt]) assert.ok(!overlap(p.box, track), p.kind);
  }
});

test("Las vías con principio y final propios se dan la vuelta con el plano", () => {
  const plan = chained(tracked(7));
  mirror(plan);
  assert.deepEqual([plan.rail.from, plan.rail.to], [420, -220]);
  assert.equal(terminal(plan).rail.side, 1);
});

test("Unas vías con solo un extremo, o sin sitio para un tren, no valen", () => {
  const plan = tracked(7);
  assert.throws(() => validate({ ...plan, rail: { ...plan.rail, to: undefined } }));
  assert.throws(() => validate({ ...plan, rail: { ...plan.rail, to: -400 } }));
});
