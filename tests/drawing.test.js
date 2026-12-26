import assert from "node:assert/strict";
import test from "node:test";
import {
  blockBox,
  boxOf,
  checkFront,
  drawLimits,
  problems,
  roadBox,
  surfaces,
} from "../src/model/drawing.js";
import { draw, openDrawing, preset, repair, terminal, validate } from "../src/model/layout.js";
import { compose } from "../src/model/shapes.js";
import { bodies, craneTrucks, dispatch, stationTrucks, touching } from "../src/model/traffic.js";
import { angled } from "./outlines.js";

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
// They do not stop the 3D view: the crane or the block without trucks stays idle.
for (const [what, spoil, texts] of [
  [
    "falta la calle de la izquierda",
    (p) => p.roads.splice(2, 1),
    [
      "M1 no tiene calle en los dos extremos",
      "R1 no tiene calle en los dos extremos",
      "1 STS sin bloque: faltan bloques con calle",
      "Buque 1 necesita una calle a cada lado de sus grúas",
    ],
  ],
  [
    "la puerta queda más allá de la calle",
    (p) => (p.gate.x = 315),
    ["La puerta no llega a ninguna calle"],
  ],
])
  test(`Avisa si ${what}, y deja seguir`, () => {
    const plan = mixed();
    spoil(plan);
    const said = problems(terminal(plan));
    for (const text of texts)
      assert.ok(
        said.some((p) => p.text === text && !p.stop),
        `${text}: ${said.map((p) => p.text)}`,
      );
  });
test("Un dibujo a medias se puede abrir para seguir, pero no aplicar", () => {
  const plan = mixed();
  plan.blocks[1].x += 40;
  plan.blocks[1].z = plan.blocks[0].z;
  assert.throws(() => validate(structuredClone(plan)), /Se pisan/);
  assert.deepEqual(openDrawing(structuredClone(plan)), plan);
  assert.throws(() => openDrawing({ ...plan, roads: "ninguna" }), /Formato de plano incorrecto/);
  assert.equal(openDrawing(preset()).version, 3);
});
test("Lo que lleve de más una calle de un fichero no la cambia", () => {
  const plan = compose(angled["en bisel"]()),
    more = structuredClone(plan);
  for (const r of more.roads) Object.assign(r, { way: true, ends: 3 });
  const [own, other] = [plan, more].map((p) => terminal(openDrawing(p)));
  assert.deepEqual(
    problems(other).map((o) => o.text),
    problems(own).map((o) => o.text),
  );
  for (const k of ["h", "v", "o"])
    assert.deepEqual(
      other.roads[k].map((r) => [r.index, r.from, r.to, r.cross.length]),
      own.roads[k].map((r) => [r.index, r.from, r.to, r.cross.length]),
    );
});
test("El tope de piezas y de tramos se dice con su número", () => {
  const plan = mixed(),
    zone = { name: "Z", use: "apron", x: 0, z: -230, w: 10, d: 10, h: 3 };
  plan.zones = Array.from({ length: 151 }, (_, i) => ({ ...zone, name: `Z${i}` }));
  assert.ok(problems(terminal(plan)).some((o) => o.stop && /Caben 150 piezas/.test(o.text)));
  assert.throws(() => openDrawing(plan), /Caben 150 piezas/);
  const front = Array.from({ length: 31 }, () => ({ length: 100, dir: 0, berth: true }));
  assert.throws(() => checkFront({ quay: 3100, side: 0, front }), /Caben 30 tramos/);
});
test("Las superficies suman lo que mide cada pieza", () => {
  const s = surfaces(terminal(mixed()));
  assert.equal(s.zones.building.area, 3200);
  assert.equal(s.blocks.auto.count, 2);
  assert.ok(Math.abs(s.blocks.manual.area - 280 * 33.3) < 1);
  assert.equal(s.blocks.manual.teu, 2 * 21 * 5 * 4);
  assert.equal(s.total, 640 * 482);
});
test("Las calles y los viales de los muelles en ángulo suman el suelo que tapan", () => {
  for (const name of ["en bisel", "que se abre"]) {
    const G = terminal(compose(angled[name]())),
      { h, v, o } = G.roads;
    let paved = 0;
    // A point for every square metre, away from the edges, which are in whole ones
    for (let x = -G.half + 0.37; x < G.half; x++)
      for (let z = G.rear - 20.41; z < 0; z++) {
        const on =
          [...h, ...v].some((r) => {
            const [a, b, c, d] = roadBox(r);
            return x > a && x < c && z > b && z < d;
          }) ||
          o.some(({ x: x0, z: z0, way: [dx, dz], lo, hi, width }) => {
            const u = (x - x0) * dx + (z - z0) * dz;
            return u > lo && u < hi && Math.abs((z - z0) * dx - (x - x0) * dz) < width / 2;
          });
        if (on) paved++;
      }
    const { roads } = surfaces(G);
    assert.ok(Math.abs(roads / paved - 1) < 0.01, `${name}: ${roads} por ${paved} m²`);
  }
});
test("El relleno del patio con muchas columnas se puede guardar", () => {
  for (const [quay, cols] of [
    [300, 3],
    [400, 4],
    [500, 5],
    [620, 6],
  ]) {
    const plan = repair({ ...preset(), quay, cols: Array(cols).fill(1) }),
      drawn = draw(plan);
    assert.deepEqual(
      problems(terminal(drawn)).filter((p) => p.stop),
      [],
      `${quay} m`,
    );
    validate(structuredClone(drawn));
    // The editor keeps to these limits when somebody pulls from a block.
    for (const { w } of drawn.blocks) assert.ok(w >= drawLimits.long[0], `${quay} m: ${w}`);
  }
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
  ["la puerta a cien kilómetros", (p) => (p.gate.x = 1e5), /Formato de plano incorrecto/],
  ["la puerta pegada a la calle", (p) => (p.gate.z = -340), /85 m/],
  ["un muelle de 50 m", (p) => (p.quay = 50), /El muelle debe medir/],
  ["un muelle lateral de cinco kilómetros", (p) => (p.side = 5000), /Formato de plano incorrecto/],
  ["un patio sin fondo", (p) => (p.gate.z = 0), /El fondo debe medir/],
  ["una cola de nueve camiones", (p) => (p.queue = 9), /Formato de plano incorrecto/],
  [
    "unas vías sin sentido de entrada",
    (p) => (p.rail = { tracks: 2, z: -350, dir: 0 }),
    /Formato de plano incorrecto/,
  ],
  [
    "unas vías que no caben junto a la puerta",
    (p) => {
      p.gate.x = 200;
      p.rail = { tracks: 1, z: -350, dir: 1 };
    },
    /Las vías no caben/,
  ],
  ["una calle de dos metros de ancho", (p) => (p.roads[0].width = 2), /calle no válida/],
  ["una zona sin uso conocido", (p) => (p.zones[0].use = "playa"), /zona no válida/],
  ["un buque sin nombre", (p) => (p.ships[0].name = " "), /nombre vacío/],
  [
    "un bloque sin sitio para girar en su extremo",
    (p) => {
      p.blocks[0].x = -142;
      p.blocks[0].w = 306;
    },
    /M1 necesita 9 m hasta la calle/,
  ],
])
  test(`Rechaza ${what}`, () => {
    const plan = mixed();
    spoil(plan);
    assert.throws(() => validate(plan), text);
  });
