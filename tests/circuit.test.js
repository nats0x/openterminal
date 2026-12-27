// The way of the road trucks outside the fence: pre-gates anywhere, several in a row or one for two
// gates, and the road that goes through them.
import assert from "node:assert/strict";
import test from "node:test";
import { checks, groundOf, movePregate } from "../src/model/circuit.js";
import { problems } from "../src/model/drawing.js";
import { exchange, truckAt } from "../src/model/exchange.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { outskirts } from "../src/model/outskirts.js";
import { common, cornersOf } from "../src/model/polygon.js";
import { chained, mirror, reshape } from "../src/model/shapes.js";
import { bodies, craneTrucks, dispatch, stationTrucks, touching } from "../src/model/traffic.js";
import { gated, checked as plans, with_ } from "./outlines.js";

const sample = () => draw(preset());
// Metres from a point to a line of points
const off = (line, x, z) =>
  Math.min(
    ...line.slice(1).map((q, i) => {
      const p = line[i],
        [dx, dz] = [q.x - p.x, q.z - p.z],
        long = dx * dx + dz * dz,
        k = long ? Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / long)) : 0;
      return Math.hypot(x - p.x - k * dx, z - p.z - k * dz);
    }),
  );
// Middle of the whole road of a gate outside, from the city to its lanes
const middle = (G, g) => [
  { x: g.bridge, z: G.city - 100 },
  ...(g.way ?? []).flat(),
  { x: g.x, z: g.portal - 124 },
];
// Places where a truck of a station stands for 2 s or more, up to its booth
function halts(s) {
  const out = [];
  let since = 0;
  const booth = s.passes[0][1] - s.start;
  for (let t = 0.5; t <= booth; t += 0.5) {
    const [a, b] = [s.at(t - 0.5), s.at(t)];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 0.001) since = t;
    else if (t - since === 2) out.push(b);
  }
  return out;
}
for (const [name, plan] of Object.entries(plans)) {
  const G = terminal(validate(structuredClone(plan))),
    traffic = dispatch(G),
    { cranes, stations } = traffic;
  test(`Circuito, ${name}: los camiones paran en cada pre-gate, por su orden, y luego en la cabina`, () => {
    assert.ok(stations.length >= 4, `solo ${stations.length} bloques con camiones de calle`);
    for (const s of stations) {
      const g = G.gates[s.gate],
        own = [plan.gate, ...(plan.gates ?? [])][s.gate].via ?? [],
        places = checks(g, s.lane),
        seen = halts(s);
      assert.equal(places.length, own.length + 1);
      for (const [k, i] of own.entries()) {
        const { x, out } = plan.pregates[i];
        assert.ok(
          Math.hypot(places[k][0] - x, places[k][1] - (g.fence - out)) < 7.2,
          `el control ${k + 1} no está en su pre-gate`,
        );
      }
      assert.equal(seen.length, places.length, `${s.block.name} para ${seen.length} veces`);
      for (const [k, [x, z]] of places.entries())
        assert.ok(
          Math.hypot(seen[k].x - x, seen[k].z - z) < 0.3,
          `${s.block.name}, control ${k + 1}`,
        );
    }
  });
  test(`Circuito, ${name}: nadie se sale de la carretera ni se toca`, () => {
    for (const s of stations) {
      const g = G.gates[s.gate],
        line = middle(G, g);
      for (let t = 0; t < s.total; t += 0.5) {
        const p = s.at(t);
        for (const o of bodies(p))
          for (let i = 0; i < 8; i += 2)
            if (o[i + 1] < g.portal - 126 && o[i + 1] > G.city) {
              const far = off(line, o[i], o[i + 1]);
              assert.ok(far < 9.2, `${s.block.name}, a ${far.toFixed(1)} m del centro`);
            }
      }
    }
    const yard = exchange(G, traffic);
    if (G.exchange) assert.ok(yard.trucks.length > 0, "el intercambio se queda sin camiones");
    const own = G.exchange ? yard.trucks : [];
    for (let t = 0; t < 900; t += 2) {
      const all = [
        ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t).filter(Boolean)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((o) => o.pose)),
        ...own.map((v) => truckAt(v, t)).filter(Boolean),
      ].map(bodies);
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1))
          assert.ok(!a.some((p) => b.some((q) => touching(p, q))), `Se tocan en ${t} s`);
    }
  });
  test(`Circuito, ${name}: la carretera va por tierra, sin curvas cerradas ni parcelas encima`, () => {
    const half = plan.quay / 2,
      around = outskirts(G),
      plots = [...around.road, ...around.shore];
    assert.ok(G.front <= G.gate.fence - 86 && G.shore === G.front - 64 && G.city === G.shore - 270);
    for (const [i, g] of G.gates.entries()) {
      assert.ok(G.bridges.includes(g.bridge), `la puerta ${i + 1} no tiene puente`);
      const line = middle(G, g);
      for (const leg of g.way ?? [])
        for (const { x, z } of leg) {
          assert.ok(Math.abs(x) < half - 10, `se sale por un lado, en ${x}`);
          assert.ok(
            z > G.front + 8.5 && z < g.fence - 10,
            `se sale por delante o por detrás, en ${z}`,
          );
        }
      for (const { box, kind } of plots) {
        for (let k = 0; k <= 10; k++)
          for (let j = 0; j <= 10; j++) {
            const [x, z] = [
              box[0] + ((box[2] - box[0]) * k) / 10,
              box[1] + ((box[3] - box[1]) * j) / 10,
            ];
            assert.ok(
              off(line, x, z) > 10,
              `${kind} está sobre la carretera de la puerta ${i + 1}`,
            );
          }
      }
    }
    for (const [i, x] of G.bridges.entries())
      for (const u of G.bridges.slice(i + 1))
        assert.ok(Math.abs(x - u) >= 55, "dos puentes juntos");
  });
}
test("Junto a cada pre-gate esperan camiones, sin pisar carreteras, puertas ni parcelas", () => {
  let many = 0;
  for (const [name, plan] of Object.entries(plans)) {
    const G = terminal(plan),
      { waits, road, shore } = outskirts(G),
      grounds = G.gates.flatMap((g) => [
        ...groundOf(g, 10),
        cornersOf([g.x - g.width / 2, g.portal - 60, g.x + g.width / 2, g.fence]),
      ]);
    many += waits.length;
    for (const [i, w] of waits.entries()) {
      const next = G.pregates.map((p) => Math.hypot(p.x - w.x, p.z - w.z));
      assert.ok(Math.min(...next) < 65, `${name}: lejos de su pre-gate`);
      const others = [
        ...grounds,
        ...[...road, ...shore].map((p) => cornersOf(p.box)),
        ...waits.slice(i + 1).map((o) => o.shape),
      ];
      assert.ok(!others.some((o) => common(o, w.shape).length > 2), `${name}: pisa algo`);
      assert.ok(w.shape.every(([x, z]) => Math.abs(x) < G.half && z < G.gate.fence && z > G.front));
    }
  }
  assert.ok(many >= 8, `solo ${many} aparcamientos`);
});
test("Al alejar un pre-gate unos metros, los árboles que no están junto a su carretera no se mueven", () => {
  const plan = draw(preset()),
    { x } = terminal(plan).gate,
    woods = (out) =>
      outskirts(
        terminal({ ...plan, gate: { ...plan.gate, via: [0] }, pregates: [{ x, out, turn: 0 }] }),
      ).woods,
    [near, far] = [420, 423].map(woods),
    still = new Set(far.map(String)),
    away = near.filter((p) => Math.abs(p[0] - x) > 150);
  assert.ok(away.length > 200, `solo ${away.length} árboles`);
  assert.deepEqual(
    away.filter((p) => !still.has(String(p))),
    [],
  );
});
test("Dos puertas con el mismo pre-gate comparten puente y carretera hasta él", () => {
  const { bridges, gates } = terminal(plans["uno para dos puertas"]);
  assert.equal(bridges.length, 1);
  assert.deepEqual(gates[0].way[0], gates[1].way[0]);
  assert.notDeepEqual(gates[0].way.at(-1), gates[1].way.at(-1));
});
test("Sin pre-gates todo lo de fuera sigue en su sitio", () => {
  for (const make of [sample, gated["la de ejemplo"], gated["una con intercambio"]]) {
    const G = terminal(make());
    assert.equal(G.front, G.gate.fence - 86);
    assert.equal(G.shore, G.gate.fence - 150);
    assert.deepEqual(
      G.bridges,
      G.gates.map((g) => g.x),
    );
    assert.ok(G.gates.every((g) => !g.way && g.stops.length === 0));
  }
});
test("Un pre-gate por el que no pasa nadie no mueve la carretera de ninguna puerta", () => {
  const G = terminal(with_(sample(), [[-140, 130, 1]]));
  assert.equal(G.gate.way, null);
  assert.equal(G.pregates.length, 1);
  assert.deepEqual(G.pregates[0].gates, []);
});
// Two pre-gates that look at each other, so that no truck can go from one to the other
const facing = [
  [-140, 200, 1],
  [-60, 200, -1],
];
test("Si la carretera no puede llegar a un pre-gate, la puerta conserva su avenida recta", () => {
  const G = terminal(validate(with_(sample(), facing, [0, 1])));
  assert.equal(G.gate.way, null);
  assert.deepEqual(G.gate.blocked, [0, 1]);
  assert.ok(dispatch(G).stations.length >= 4);
});
test("La carretera de un pre-gate no se arrima a las vías del tren", () => {
  let many = 0;
  for (const turn of [0, 1, -1])
    for (let x = -285; x <= -150; x += 15) {
      const G = terminal(with_(sample(), [[x, 200, turn]], [0])),
        tracks = cornersOf([
          Math.min(...G.rail.lineX) - 5,
          -9999,
          Math.max(...G.rail.lineX) + 5,
          0,
        ]);
      if (G.gate.blocked || problems(G).some((p) => p.stop)) continue;
      many++;
      assert.ok(
        !groundOf(G.gate, 10).some((shape) => common(shape, tracks).length > 2),
        `en ${x} con giro ${turn}`,
      );
      assert.ok(
        G.bridges.every((u) => u - 10 > tracks[1][0]),
        `el puente, en ${x}`,
      );
    }
  assert.ok(many > 12, `solo ${many} posiciones`);
});
test("El diseñador dice qué falla en los pre-gates y en sus carreteras", () => {
  const said = (list, ...vias) =>
      problems(terminal(with_(gated["la de ejemplo"](), list, ...vias))).map((p) =>
        [p.kind, p.index ?? "", p.stop ? "impide" : "avisa", p.text].join(" "),
      ),
    // The second gate of that plan
    { x } = terminal(gated["la de ejemplo"]()).gates[1];
  assert.deepEqual(said([[-140, 200]], [0]), []);
  assert.deepEqual(said([[-140, 200]]), ["pregates 0 avisa Ninguna puerta usa el pre-gate 1"]);
  assert.deepEqual(said(facing, [0, 1]), [
    "gate  avisa Los camiones no tienen sitio para girar entre el pre-gate 1 y el pre-gate 2",
  ]);
  for (const [list, vias, text] of [
    [[...facing.slice(0, 1), [-130, 210]], [[0]], "Se pisan: el pre-gate 2 y el pre-gate 1"],
    [[[60, 30, -1]], [[0]], "Se pisan: el pre-gate 1 y la puerta 1"],
    [[[-280, 200]], [[0]], "Se pisan: el pre-gate 1 y las vías"],
    [[[305, 200]], [[0]], "Fuera de la terminal: el pre-gate 1"],
    // The straight avenue of the other gate goes over it.
    [[[x, 200]], [[0]], "La carretera de la puerta 2 pisa el pre-gate 1"],
  ]) {
    const all = said(list, ...vias);
    assert.ok(
      all.some((s) => /^pregates \d impide /.test(s) && s.endsWith(text)),
      `${text}: ${all}`,
    );
  }
});
test("Una carretera que vuelve por encima de sus propios pre-gates lleva un aviso, y el plano se abre", () => {
  // The second one is beside the first and looks aside: the road goes right round to get through both.
  const plan = with_(
    sample(),
    [
      [0, 130],
      [-70, 130, 1],
    ],
    [0, 1],
  );
  assert.deepEqual(
    problems(terminal(validate(plan))).map((p) => [p.kind, p.index, p.stop, p.text]),
    [["pregates", 0, false, "La carretera de la puerta pisa el pre-gate 1"]],
  );
  for (const [name, good] of Object.entries(plans))
    assert.deepEqual(problems(terminal(good)), [], name);
});
test("Un pre-gate se pone a 75 m de la valla como poco, y uno guardado más cerca se abre", () => {
  const { outside, gate } = terminal(sample()),
    piece = {};
  movePregate(piece, outside, -140, gate.fence - 20);
  assert.deepEqual(piece, { x: -140, out: 75 });
  assert.ok(validate(with_(sample(), [[-140, 14, 1]], [0])));
});
test("Sin sitio para girar, el único aviso dice entre qué dos puntos, e impide el plano si se pisa algo", () => {
  const said = (list, via, change) => {
      const plan = with_(sample(), list, via);
      change?.(plan);
      return problems(terminal(plan)).map((p) => [p.kind, p.stop, p.text]);
    },
    // Two in a row at one X, the nearest to the fence first
    row = (x) => [160, 240].map((out) => [x, out]);
  for (const [list, via, stop, from, to, change] of [
    // In front of the gate and turned aside, or with the gate a little to one side
    [[[0, 130, 1]], [0], true, "el pre-gate 1", "la puerta"],
    [[[0, 130]], [0], true, "el pre-gate 1", "la puerta", (p) => (p.gate.x = 8)],
    // In the wrong order, in front of the gate and to one side
    [row(0), [0, 1], true, "el pre-gate 1", "el pre-gate 2"],
    [row(-140), [0, 1], false, "el pre-gate 1", "el pre-gate 2"],
  ])
    assert.deepEqual(said(list, via, change), [
      ["gate", stop, `Los camiones no tienen sitio para girar entre ${from} y ${to}`],
    ]);
  // With more gates, each one has its number.
  const { x } = terminal(gated["la de ejemplo"]()).gates[1];
  assert.deepEqual(
    problems(terminal(with_(gated["la de ejemplo"](), [[x, 130, -1]], [], [0]))).map((p) => [
      p.kind,
      p.index,
      p.text,
    ]),
    [["gates", 0, "Los camiones no tienen sitio para girar entre el pre-gate 1 y la puerta 2"]],
  );
});
test("Una carretera que pasa por delante de los carriles de otra puerta lleva un aviso", () => {
  const plan = with_(gated["una recta"](), [], [0, 1]);
  plan.pregates = [
    { x: -311, out: 219 },
    { x: -479, out: 97 },
  ];
  assert.deepEqual(
    problems(terminal(validate(plan))).map((p) => [p.kind, p.stop, p.text]),
    [["gate", false, "La carretera de la puerta 1 pisa la puerta 2"]],
  );
});
test("La carretera del puerto deja sitio también a un pre-gate que todavía no usa nadie", () => {
  for (const turn of [0, 1, -1]) {
    const G = terminal(with_(sample(), [[-140, 400, turn]])),
      [{ z }] = G.pregates;
    assert.ok(z - (turn ? 11 : 30) > G.front + 10, `con giro ${turn}`);
  }
});
test("Una puerta que sale por el puente de otra para también en el pre-gate de ese puente", () => {
  const plan = with_(gated["la de ejemplo"](), [[45, 240]], [], [0]);
  plan.gate.pregate = true;
  const G = terminal(plan),
    [first, second] = G.gates;
  assert.equal(second.bridge, first.bridge);
  assert.equal(checks(second, 0).length, 3);
  assert.deepEqual(checks(second, 0)[0], checks(first, 0)[0]);
  for (const s of dispatch(G).stations) assert.equal(halts(s).length, s.gate ? 3 : 2, s.block.name);
});
test("Los pre-gates cambian de lado con el plano", () => {
  const plan = chained(plans["dos seguidos"]),
    other = structuredClone(plan);
  mirror(other);
  assert.deepEqual(
    other.pregates.map((p) => [p.x + 0, p.out, p.turn + 0]),
    plan.pregates.map((p) => [0 - p.x, p.out, 0 - p.turn]),
  );
  assert.deepEqual(other.gate.via, plan.gate.via);
  assert.ok(terminal(other).gate.way);
});
test("Al alargar o acortar el muelle, un pre-gate sigue a la misma distancia de su puerta, dentro del terreno", () => {
  // The gate is left of the middle, and the pre-gate, to its right.
  const plan = with_(chained(gated["una recta"]()), [[60, 220]], [0]),
    { x } = plan.gate;
  for (const [more, apart] of [
    [400, 60 - x],
    [-300, 60 - x],
    [-900, null],
  ]) {
    const p = structuredClone(plan);
    reshape(p, (front) => {
      front[0].length += more;
    });
    const { from, to } = terminal(p).outside;
    if (apart !== null) assert.equal(p.pregates[0].x - p.gate.x, apart, `${more} m`);
    assert.ok(p.pregates[0].x > from && p.pregates[0].x < to, `${more} m, en ${p.pregates[0].x}`);
  }
});
test("No se abre un plano con los pre-gates mal escritos", () => {
  const good = () => with_(sample(), [[0, 112]], [0]);
  assert.ok(validate(good()));
  for (const [what, spoil] of Object.entries({
    "no es una lista": (p) => (p.pregates = {}),
    "sin distancia": (p) => delete p.pregates[0].out,
    "una distancia enorme": (p) => (p.pregates[0].out = 5000),
    "dentro de la terminal": (p) => (p.pregates[0].out = -40),
    "un giro que no existe": (p) => (p.pregates[0].turn = 0.5),
    demasiados: (p) => (p.pregates = Array(40).fill({ x: 0, out: 112 })),
    "un paso que no está": (p) => (p.gate.via = [1]),
    "un paso repetido": (p) => (p.gate.via = [0, 0]),
    "un paso que no es un número": (p) => (p.gate.via = ["0"]),
    "pasos sin lista": (p) => (p.gate.via = 0),
  })) {
    const plan = good();
    spoil(plan);
    assert.throws(() => validate(plan), what);
  }
});
