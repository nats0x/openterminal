import assert from "node:assert/strict";
import test from "node:test";
import { blockBox, boxOf, problems, roadBox } from "../src/model/drawing.js";
import { widthOf } from "../src/model/front.js";
import { draw, planLink, preset, sharedPlan, terminal, validate } from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import { chained, compose, crew, mirror, reshape, settle, shapes } from "../src/model/shapes.js";
import { bodies, craneTrucks, dispatch, stationTrucks } from "../src/model/traffic.js";

// Distance between the centre lines of two trucks, which are 2.5 m wide
function gap(a, b) {
  let least = Infinity;
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      least = Math.min(least, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]));
  return least;
}
const flip = (p) => {
    mirror(p);
    return p;
  },
  plans = {
    ...Object.fromEntries(Object.entries(shapes).map(([k, f]) => [k, () => compose(f())])),
    "corner a la izquierda": () => flip(compose(shapes.corner())),
    "mixed al revés": () => flip(compose(shapes.mixed())),
    "plantilla convertida": () => chained(draw(preset())),
  };
for (const [name, make] of Object.entries(plans)) {
  const plan = make(),
    G = terminal(plan),
    { half, line, land } = G,
    dry = ([a, , c, d]) => land.every(([x0, , x1, z]) => c <= x0 || a >= x1 || d <= z + 1e-6);
  const onLand = ({ x, z }) => land.some(([a, , b, d]) => x >= a && x <= b && z < d);
  test(`Muelle ${name}: el plano es válido y la tierra acaba en el muelle`, () => {
    assert.deepEqual(problems(G), []);
    assert.deepEqual(sharedPlan(planLink(plan)), validate(structuredClone(plan)));
    assert.equal(Math.max(...line.map((p) => p[1])), 0);
    assert.deepEqual([line[0][0], line.at(-1)[0]], [-half, half]);
    assert.equal(widthOf(plan.front), 2 * half);
    // Water before the wall and land behind it, all along every stretch
    for (const q of G.stretches)
      for (let u = 1; u < q.length; u += 7) {
        assert.ok(!onLand(place(q.frame, u, 0.5)), `${q.index}: tierra en el agua a ${u} m`);
        assert.ok(onLand(place(q.frame, u, -0.5)), `${q.index}: agua en tierra a ${u} m`);
      }
    for (const box of [
      ...plan.blocks.map(blockBox),
      ...plan.zones.map(boxOf),
      ...[...G.roads.h, ...G.roads.v].map(roadBox),
    ])
      assert.ok(dry(box), `sobre el agua: ${box}`);
  });
  test(`Muelle ${name}: cada uno tiene bolardos, barcos y grúas dentro de su largo`, () => {
    assert.ok(G.berths.length >= 2);
    for (const q of G.quays) {
      assert.deepEqual(q.bollards.map((b) => b.id).slice(0, 2), ["B01", "B02"]);
      for (const { x } of q.bollards) assert.ok(x >= 1.9 && x <= q.length - 1.9, `${x}`);
      const own = G.berths.filter((b) => b.quay === q.name);
      assert.ok(own.length, `${q.name} sin barco`);
      for (const s of own) assert.ok(s.from.x < s.stern && s.bow < s.to.x, s.name);
      for (const c of G.cranes.filter((c) => c.ship.quay === q.name))
        assert.ok(c.x > 14 && c.x < q.length - 14, `grúa a ${c.x} m`);
    }
  });
  test(`Muelle ${name}: los camiones llegan a todas las grúas, no se tocan ni van al agua`, () => {
    const { cranes, stations } = dispatch(G);
    assert.deepEqual(
      cranes.map(Boolean),
      G.cranes.map(() => true),
    );
    assert.ok(stations.length > 0);
    for (let t = 1000; t < 1600; t += 1.7) {
      const all = [
        ...cranes.flatMap((l) => craneTrucks(l, t)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      ].map(bodies);
      for (const [i, a] of all.entries()) {
        for (const p of a)
          for (let k = 0; k < p.length; k += 2) {
            const [x, z] = [p[k], p[k + 1]];
            if (z > G.gate.fence)
              for (const [u, w] of [
                [1.5, 0],
                [-1.5, 0],
                [0, 1.5],
              ])
                assert.ok(onLand({ x: x + u, z: z + w }), `camión en el agua: ${x}, ${z}`);
          }
        for (const b of all.slice(i + 1))
          for (const p of a) for (const q of b) assert.ok(gap(p, q) > 3.5, `se tocan en ${t}`);
      }
    }
  });
}

test("Los horarios de camión que no caben se descartan sin calcularlos enteros", () => {
  const G = terminal({ ...compose(shapes.mixed()), double: true, duo: true }),
    { cos } = Math;
  // Every pose that is tried takes at least two cosines. Computing each plan in full takes 4.2 million.
  let count = 0;
  Math.cos = (a) => {
    count++;
    return cos(a);
  };
  try {
    dispatch(G);
  } finally {
    Math.cos = cos;
  }
  assert.ok(count < 2.6e6, `${count} cosenos`);
});

test("El patio se reparte también en escaleras y en tramos seguidos", () => {
  const front = (list) => list.map(([dir, length]) => ({ dir, length, berth: true }));
  for (const list of [
    // A street of the yard falls where two stretches meet
    [
      [0, 120],
      [0, 310],
      [0, 430],
    ],
    // Steps, up and down
    [
      [0, 450],
      [1, 330],
      [0, 170],
      [1, 160],
    ],
    [
      [-1, 160],
      [0, 220],
      [-1, 180],
      [0, 370],
    ],
    [
      [0, 140],
      [-1, 220],
      [0, 380],
      [-1, 260],
      [0, 160],
      [1, 290],
    ],
  ])
    assert.deepEqual(
      problems(terminal(compose(front(list)))).filter((p) => p.stop),
      [],
      JSON.stringify(list),
    );
});
test("Cambiar la forma mueve el patio con el muelle y no pisa el agua", () => {
  const p = chained(draw(preset())),
    gate = p.gate.z;
  // A longer front keeps its streets at both ends.
  reshape(p, (front) => {
    front[0].length += 100;
  });
  assert.deepEqual(
    problems(terminal(p)).filter((o) => o.stop),
    [],
  );
  assert.equal(p.quay, 765);
  // A dock in the middle sends the yard inland and leaves the ships of the other quays.
  const q = compose(shapes.straight());
  reshape(q, ([one]) => [
    { ...one, length: 300 },
    { dir: 1, length: 300, berth: true },
    { dir: 0, length: 170, berth: false },
    { dir: -1, length: 300, berth: true },
    { ...one, length: 320 },
  ]);
  assert.equal(q.gate.z, compose(shapes.straight()).gate.z - 300);
  assert.equal(q.quay, 790);
  const G = terminal(q);
  assert.deepEqual(
    G.quays.map((o) => o.name),
    ["Muelle 1", "Muelle 2", "Muelle 3", "Muelle 4"],
  );
  for (const o of problems(G).filter((o) => o.stop)) assert.equal(o.kind, "ships", o.text);
  assert.ok(p.gate.z === gate);
});

const small = (front) => ({ ...compose(shapes.dock()), front, quay: widthOf(front), ships: [] }),
  E = (length, berth = true) => ({ length, dir: 0, berth }),
  N = (length, berth = true) => ({ length, dir: 1, berth }),
  S = (length, berth = true) => ({ length, dir: -1, berth }),
  ship = (name, quay, x, length = 220, cranes = 2) => ({
    name,
    quay,
    x,
    length,
    line: 0,
    cranes: Array.from({ length: cranes }, () => ({ on: true, loading: false })),
  });
for (const [what, front, text] of [
  ["un muelle que vuelve sobre sí mismo", [E(300), N(200), S(200), E(300)], /sobre sí mismo/],
  ["un muelle que se sale por un lado", [N(200), E(300)], /por los lados/],
  ["un tramo de 10 m", [E(300), N(10)], /entre 40 y 1600 m/],
  ["un plano sin sitio donde atracar", [E(300, false)], /al menos un tramo/],
  ["dos muelles con el mismo nombre", [{ ...E(300), name: "Muelle 2" }, N(300)], /mismo nombre/],
  ["un tramo que no es un tramo", [E(300), { ...E(300), dir: 2 }], /Formato/],
])
  test(`Rechaza ${what}`, () => assert.throws(() => validate(small(front)), text));

test("Avisa de lo que no cabe en el agua", () => {
  const said = (front, ships) =>
    problems(terminal({ ...compose(front), ships }))
      .filter((p) => p.kind === "ships" || p.kind === "front")
      .map((p) => p.text)
      .join(", ");
  const dock = (wide, bottom = false) => [
      E(300, false),
      N(320),
      E(wide, bottom),
      S(320),
      E(300, false),
    ],
    two = [ship("Uno", 1, 175), ship("Dos", 3, 145)];
  assert.equal(said(dock(170), two), "");
  assert.match(said(dock(110), two), /Dársena estrecha: a Uno le faltan \d+ m para maniobrar/);
  // One ship alone needs less room, and one at each side of a bottom, more.
  assert.equal(said(dock(110), two.slice(0, 1)), "");
  assert.match(said(dock(300, true), [...two, ship("Tres", 2, 150)]), /Dársena estrecha/);
  assert.match(said([E(620), N(150)], [ship("Uno", 1, 75)]), /Uno no cabe en Muelle 2/);
  assert.match(
    said([E(300), S(320), E(60, false), N(320), E(300)], [ship("Uno", 0, 170)]),
    /saliente necesita 80 m/,
  );
  const p = compose(dock(170));
  p.blocks[0].x = 0;
  p.blocks[0].z = -100;
  assert.ok(problems(terminal(p)).some((o) => o.stop && /Encima del agua: A01/.test(o.text)));
  // A dock as deep as the terminal, with the gate and the streets at its sides
  const deep = Object.assign(compose(dock(170)), {
    front: [E(300, false), N(640), E(170, false), S(640), E(300, false)],
    ships: two,
    blocks: [],
    zones: [],
    rail: { tracks: 0 },
    roads: [-385, 100].map((x) => ({ z: -500, from: x, to: x + 285, width: 16 })),
  });
  deep.gate.x = -300;
  assert.throws(() => validate(deep), /llega hasta la valla/);
  const dry = small([E(620), N(150, false)]);
  dry.ships = [ship("Uno", 1, 75, 120, 1)];
  assert.throws(() => validate(dry), /buque sin muelle/);
});

test("Al abrir una dársena el patio se rehace si estorba y los muelles nuevos tienen barco", () => {
  for (const start of [chained(draw(preset())), compose(shapes.straight())]) {
    const p = structuredClone(start);
    const fresh = reshape(p, ([one, ...rest]) => [
      { ...one, length: 250 },
      N(300),
      E(one.length - 500, false),
      S(300),
      { ...one, length: 250 },
      ...rest,
    ]);
    assert.deepEqual(fresh, [1, 2, 3, 4]);
    settle(p);
    crew(p, fresh);
    const G = terminal(validate(p));
    assert.deepEqual(problems(G), []);
    for (const q of G.quays)
      assert.ok(
        G.berths.some((b) => b.quay === q.name),
        q.name,
      );
  }
  // A change that leaves the yard in its place does not lay it again.
  const p = compose(shapes.straight()),
    { blocks } = structuredClone(p);
  reshape(p, (front) => {
    front[0].name = "Levante";
  });
  assert.equal(settle(p), false);
  assert.deepEqual(p.blocks, blocks);
  // Neither does one with a block that was already in the way.
  p.blocks[1] = { ...p.blocks[1], x: p.blocks[0].x + 10, z: p.blocks[0].z };
  const before = structuredClone(p);
  p.front[0].name = "Poniente";
  assert.equal(settle(p, before), false);
  assert.deepEqual(p.blocks, before.blocks);
  assert.equal(settle(p), true);
  // One that leaves a street in the way does, even if there was already another one.
  const near = compose([E(640)]);
  near.roads.push({ z: -20, from: -90, to: 250, width: 16 });
  const old = structuredClone(near);
  reshape(near, (front) => [S(300), ...front]);
  assert.equal(settle(near, old), true);
});
