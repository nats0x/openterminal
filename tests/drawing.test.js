import assert from "node:assert/strict";
import test from "node:test";
import { blockBox, boxOf, problems, surfaces } from "../src/model/drawing.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { bodies, craneTrucks, dispatch, stationTrucks, touching } from "../src/model/traffic.js";

// A terminal drawn by hand: a manual block, two turned automatic ones and a remote one.
const mixed = () => ({
  version: 4,
  quay: 640,
  road: 16,
  side: 0,
  gate: { x: 0, z: -420, lanes: 2 },
  rail: { tracks: 0, z: -320, dir: -1 },
  queue: 1,
  ships: [
    {
      name: "Buque 1",
      length: 300,
      x: -130,
      line: 0,
      cranes: [true, true].map(() => ({ on: true, loading: false })),
    },
    { name: "Buque 2", length: 200, x: 180, line: 4, cranes: [{ on: true, loading: true }] },
  ],
  roads: [
    { z: -300, from: -308, to: 308, width: 16 },
    { z: -90, from: 20, to: 308, width: 14 },
    { x: -308, from: -300, to: -26, width: 16 },
    { x: 20, from: -300, to: -26, width: 16 },
    { x: 308, from: -300, to: -26, width: 16 },
  ],
  blocks: [
    { name: "M1", x: -140, z: -56, w: 280, rows: 5, tiers: 4, dir: -1, turn: 0, mode: "manual" },
    { name: "R1", x: -140, z: -100, w: 280, rows: 7, tiers: 5, dir: 1, turn: 0, mode: "remote" },
    { name: "Q1", x: 70, z: -195, w: 170, rows: 8, tiers: 5, dir: -1, turn: 1, mode: "auto" },
    { name: "Q2", x: 130, z: -195, w: 170, rows: 8, tiers: 5, dir: 1, turn: 1, mode: "auto" },
  ],
  zones: [
    { name: "Taller", use: "building", x: -60, z: -230, w: 80, d: 40, h: 12 },
    { name: "Vacíos", use: "empties", x: -200, z: -200, w: 120, d: 60, h: 14 },
    { name: "Coches", use: "parking", x: 220, z: -240, w: 60, d: 40, h: 3 },
  ],
});

test("Un plano por medidas dibujado da la misma terminal", () => {
  const plan = preset(),
    drawn = draw(plan);
  assert.equal(drawn.version, 4);
  validate(structuredClone(drawn));
  const [a, b] = [terminal(plan), terminal(drawn)];
  assert.deepEqual(a.roadsZ, b.roadsZ);
  assert.deepEqual(
    a.cranes.map((c) => c.block?.name),
    b.cranes.map((c) => c.block?.name),
  );
  assert.deepEqual(problems(a), []);
});
test("Una terminal mixta es válida y todas sus grúas tienen trabajo", () => {
  const plan = mixed();
  assert.deepEqual(problems(terminal(plan)), []);
  validate(plan);
  const G = terminal(plan),
    { cranes, stations } = dispatch(G);
  assert.equal(cranes.filter(Boolean).length, 3);
  assert.equal(stations.length, 1);
  assert.ok([...G.cranes.map((c) => c.block), ...G.service].some((b) => b.turn));
});
test("Los camiones de la terminal mixta no se tocan ni salen de lo pavimentado", () => {
  const G = terminal(mixed()),
    { cranes, stations } = dispatch(G),
    solid = [...G.plan.blocks.map((b) => blockBox({ ...b })), ...G.plan.zones.map(boxOf)],
    lanes = G.blocks.map((b) => b);
  for (let t = 0; t < 1800; t += 1.5) {
    const all = [
      ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t).filter(Boolean)),
      ...stations.flatMap((s) => stationTrucks(s, t).map((o) => o.pose)),
    ];
    const shapes = all.map(bodies);
    for (const [i, a] of shapes.entries())
      for (const b of shapes.slice(i + 1))
        for (const p of a) for (const q of b) assert.ok(!touching(p, q), `Se tocan en ${t} s`);
    for (const [i, { x, z }] of all.entries())
      for (const [k, [x0, z0, x1, z1]] of solid.entries()) {
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
        const b = lanes[k];
        assert.ok(
          b && Math.abs((b.turn ? x : z) - b.lane) < 3,
          `Camión ${i} dentro de ${k} en ${t} s`,
        );
      }
  }
});
test("Avisa de la grúa que no tiene calles a los lados", () => {
  const plan = mixed();
  plan.roads[2].x = -280;
  assert.ok(problems(terminal(plan)).some((p) => p.kind === "ships" && !p.stop));
});
test("Las superficies suman lo que mide cada pieza", () => {
  const s = surfaces(terminal(mixed()));
  assert.equal(s.zones.building.area, 3200);
  assert.equal(s.blocks.auto.count, 2);
  assert.ok(Math.abs(s.blocks.manual.area - 280 * 33.3) < 1);
  assert.equal(s.blocks.manual.teu, 2 * 21 * 5 * 4);
  assert.equal(s.total, 640 * 482);
});
for (const [what, spoil, text] of [
  ["dos bloques encimados", (p) => (p.blocks[1].z = -60), /pisa/],
  [
    "una calle sobre un bloque",
    (p) => p.roads.push({ x: -140, from: -300, to: -26, width: 14 }),
    /pisa/,
  ],
  ["una pieza fuera del recinto", (p) => (p.zones[0].x = -400), /fuera de la terminal/i],
  ["dos nombres iguales", (p) => (p.zones[0].name = "m1"), /repetido/],
  ["un bloque de 30 alturas", (p) => (p.blocks[0].tiers = 30), /bloque no válido/],
  ["la puerta pegada a la calle", (p) => (p.gate.z = -340), /85 m/],
])
  test(`Rechaza ${what}`, () => {
    const plan = mixed();
    spoil(plan);
    assert.throws(() => validate(plan), text);
  });
