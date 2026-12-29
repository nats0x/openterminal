// Terminals with more than one gate. All of them open on the same fence, each one with its avenue and
// its way into the yard.
import assert from "node:assert/strict";
import test from "node:test";
import { problems } from "../src/model/drawing.js";
import { exchange, exchanging } from "../src/model/exchange.js";
import { movements } from "../src/model/history.ts";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import {
  chained,
  compose,
  mirror,
  openGate,
  reshape,
  settle,
  shapes,
  spread,
} from "../src/model/shapes.js";
import {
  bodies,
  craneTrucks,
  dispatch,
  dispatching,
  stationTrucks,
  stranded,
  stranding,
  touching,
} from "../src/model/traffic.js";
import { angled, gated } from "./outlines.js";

for (const [name, make] of Object.entries(gated)) {
  const plan = make(),
    G = terminal(plan);
  test(`Varias puertas, ${name}: están en la valla y todas llegan a su calle`, () => {
    assert.deepEqual(problems(G), []);
    validate(structuredClone(plan));
    assert.equal(G.gates.length, 1 + plan.gates.length);
    assert.equal(G.gates[0], G.gate);
    for (const [i, g] of G.gates.entries()) {
      const own = i ? plan.gates[i - 1] : plan.gate;
      assert.deepEqual([g.x, g.lanes, g.type], [own.x, own.lanes, own.type]);
      assert.deepEqual([g.portal, g.fence], [G.gate.portal, G.gate.fence]);
      assert.ok(
        G.roads.h.some(
          (r) => r.at === g.rear && r.width === g.rearWidth && r.lo < g.x && r.hi > g.x,
        ),
      );
    }
  });
  test(`Varias puertas, ${name}: por todas entran y salen camiones, y no se tocan`, () => {
    const { cranes, stations } = dispatch(G);
    assert.deepEqual(new Set(stations.map((s) => s.gate)), new Set(G.gates.keys()));
    for (const s of stations) {
      const g = G.gates[s.gate];
      for (const [dir, at] of s.passes) {
        // The truck of the turn that goes through the booth in that moment, stopped at it
        const on = stationTrucks(s, at - 2 - s.phase).some(
          ({ pose }) =>
            Math.abs(pose.x - g.lane(dir, s.lane)) < 0.1 && Math.abs(pose.z - g.portal) < 7,
        );
        assert.ok(
          on,
          `${s.block.name}: nadie en la cabina ${s.lane + 1} de la puerta ${s.gate + 1}`,
        );
      }
    }
    for (let t = 0; t < 900; t += 3) {
      const all = [
          ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t).filter(Boolean)),
          ...stations.flatMap((s) => stationTrucks(s, t).map((o) => o.pose)),
        ],
        near = new Map();
      // Only those in the same square of 60 m, or in the next ones, can touch.
      for (const pose of all) {
        const [i, k] = [pose.x, pose.z].map((v) => Math.floor(v / 60));
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1])
            for (const other of near.get(`${i + a} ${k + b}`) ?? [])
              for (const p of bodies(pose))
                for (const q of bodies(other)) assert.ok(!touching(p, q), `Se tocan en ${t} s`);
        near.set(`${i} ${k}`, [...(near.get(`${i} ${k}`) ?? []), pose]);
      }
    }
  });
}
test("El reparto de los camiones, el intercambio y los avisos se buscan poco a poco y dan lo mismo", () => {
  const plan = gated["una con intercambio"]();
  plan.roads.find((r) => Math.round(r.x) === -738).flow = -1;
  // The result of some steps and how many there are
  const count = (steps) => {
    let n = 0,
      step = steps.next();
    for (; !step.done; step = steps.next()) n++;
    return [step.value, n];
  };
  const [G, site] = [terminal(plan), terminal(plan)],
    all = dispatch(G),
    [traffic, tries] = count(dispatching(site));
  // At least one for each crane and each block that has trucks
  assert.ok(tries >= all.cranes.length + all.stations.length, `${tries}`);
  const brief = ({ cranes, stations }) => [
    cranes.map((c) => c && [c.start, c.phase, c.trucks]),
    stations.map((s) => [s.block.name, s.gate, s.lane, s.start, s.phase]),
  ];
  assert.deepEqual(brief(traffic), brief(all));
  const own = exchange(G, all),
    [yard, looks] = count(exchanging(site, traffic)),
    starts = ({ trucks, shuttles }) => [...trucks, ...shuttles].map((v) => v.start);
  assert.ok(own.trucks.length && looks >= all.cranes.length + own.trucks.length, `${looks}`);
  assert.deepEqual(starts(yard), starts(own));
  const [warnings, pieces] = count(stranding(site));
  assert.ok(warnings.length && pieces >= site.service.length, `${pieces}`);
  assert.deepEqual(warnings, stranded(G));
});
test("Sin más puertas, la lista solo tiene la de siempre y sus camiones no cambian", () => {
  const G = terminal(preset());
  assert.deepEqual(G.gates, [G.gate]);
  assert.ok(dispatch(G).stations.every((s) => s.gate === 0));
});
test("Sin ninguna calle a lo largo, cada puerta sale al terreno libre y el plano se puede aplicar", () => {
  const plan = compose(angled["que se abre"]());
  openGate(plan);
  Object.assign(plan, { roads: [], blocks: [] });
  const G = terminal(plan);
  assert.equal(G.gates.length, 2);
  for (const g of G.gates) assert.equal(g.rear - g.rearWidth / 2, g.portal + 85);
  assert.deepEqual(
    problems(G).flatMap((o) => (/^La puerta/.test(o.text) ? [o.text] : o.stop ? [o] : [])),
    ["La puerta no llega a ninguna calle", "La puerta 2 no llega a ninguna calle"],
  );
  validate(structuredClone(plan));
  assert.deepEqual(dispatch(G).stations, []);
});
test("Las vías quedan por fuera de todas las puertas", () => {
  const plan = gated["una de cinco kilómetros con cuatro"](),
    G = terminal(plan),
    [first] = G.gates.toSorted((a, b) => a.x - b.x);
  assert.equal(G.rail.dir, -1);
  assert.ok(G.rail.end < first.x - first.width / 2);
  // With one more by the side of the terminal there is no room for them.
  plan.gates[0].x = -2400;
  assert.equal(terminal(plan).rail, null);
  assert.ok(problems(terminal(plan)).some((o) => o.kind === "rail" && o.stop));
});
for (const [what, spoil, text] of [
  ["dos puertas se pisan", (p) => (p.gates[0].x = 70), "Se pisan: la puerta 2 y la puerta"],
  [
    "una puerta más pisa las vías",
    (p) => {
      p.gates[0].x = -200;
      p.rail.dir = -1;
    },
    "Las vías no caben en ese lado de la puerta",
  ],
  ["una puerta más se sale", (p) => (p.gates[0].x = 300), "Fuera de la terminal: la puerta 2"],
  [
    "una puerta más no llega a ninguna calle",
    (p) => (p.gates[0].x = 300),
    "La puerta 2 no llega a ninguna calle",
  ],
])
  test(`Avisa si ${what}`, () => {
    const plan = gated["la de ejemplo"]();
    spoil(plan);
    const said = problems(terminal(plan)).map((o) => o.text);
    assert.ok(said.includes(text), said.join("; "));
  });
test("No se abre un plano con las puertas mal escritas", () => {
  for (const gates of [
    "dos",
    [null],
    [{ x: 215 }],
    [{ x: "215", lanes: 2 }],
    [{ x: 215, lanes: 7 }],
    [{ x: 215, lanes: 2, type: "exchange" }],
    [{ x: 215, lanes: 2, type: "barrera" }],
    Array.from({ length: 4 }, (_, i) => ({ x: 150 * i - 250, lanes: 1 })),
  ])
    assert.throws(() => validate({ ...draw(preset()), gates }), JSON.stringify(gates));
});
test("El histórico dice por qué puerta pasa cada camión, solo si hay varias", () => {
  const from = 1_790_000_000,
    // Equipment of the gate movements of some minutes
    lanes = (G) => {
      const traffic = dispatch(G);
      return new Set(
        movements(G, { ...traffic, exchange: exchange(G, traffic) }, from, from + 1200)
          .filter((e) => e.kind === "Puerta")
          .map((e) => e.equipment),
      );
    };
  assert.ok([...lanes(terminal(preset()))].every((o) => /^Carril \d$/.test(o)));
  for (const name of ["la de ejemplo", "una con intercambio"]) {
    const both = [...lanes(terminal(gated[name]()))];
    assert.ok(
      both.every((o) => /^Puerta [12], carril \d$/.test(o)),
      both.join("; "),
    );
    for (const n of [1, 2]) assert.ok(both.some((o) => o.startsWith(`Puerta ${n}`)));
  }
});
test("Al cambiar el muelle, rehacer el patio o darle la vuelta, las puertas siguen", () => {
  const plan = chained(gated["una recta"]()),
    [{ x }] = plan.gates;
  reshape(plan, (front) => {
    front[0].length += 100;
  });
  // The yard gets wider by its right side, and the middle of the terminal moves with it.
  assert.equal(plan.gates[0].x, x - 50);
  mirror(plan);
  assert.equal(plan.gates[0].x, 50 - x);
  assert.ok(problems(terminal(plan)).every((o) => o.kind === "blocks" && !o.stop));
  // A block over the gate makes it lay the yard again.
  const before = structuredClone(plan);
  Object.assign(plan.blocks[0], { x: plan.gates[0].x, z: plan.gate.z });
  assert.ok(settle(plan, before));
  assert.equal(plan.gates.length, 1);
  assert.deepEqual(problems(terminal(plan)), []);
});
test("Una puerta que ya no cabe donde estaba se corre a un lado, y se va si no hay sitio", () => {
  // The example with other gates, once they have looked for their ground
  const at = (...gates) => {
      const plan = { ...gated["la de ejemplo"](), gates };
      spread(plan);
      assert.deepEqual(problems(terminal(plan)), []);
      return plan.gates?.map((g) => g.x);
    },
    two = { lanes: 2 };
  assert.deepEqual(at({ x: 215, ...two }), [215]);
  // Over the first one, past the side of the terminal and where the tracks would not fit
  for (const x of [20, 300, -200]) {
    const [found] = at({ x, ...two });
    assert.ok(found !== x && Math.abs(found - x) <= 110, `${x} va a ${found}`);
  }
  // There is room for three around the same place, and only for one with six lanes.
  assert.equal(at({ x: 215, ...two }, { x: 215, ...two }, { x: 215, ...two }).length, 3);
  assert.deepEqual(at({ x: 0, lanes: 6 }, { x: 0, lanes: 6 }), [130]);
});
test("Al girar un muelle, las otras puertas se apartan de su vial", () => {
  for (const [a, b] of [
    [700, 700],
    [600, 900],
    [500, 500],
  ])
    for (const [k, dir] of [
      [0, -1],
      [1, 1],
      [0, -22 / 90],
      [1, 22 / 90],
    ]) {
      const plan = compose([a, b].map((length) => ({ dir: 0, length, berth: true })));
      openGate(plan);
      const before = structuredClone(plan);
      reshape(plan, (front) => {
        front[k].dir = dir;
      });
      settle(plan, before);
      const name = `${a} y ${b} m, el ${k + 1} a ${dir * 90} grados`;
      assert.equal(plan.gates?.length, 1, name);
      assert.deepEqual(
        problems(terminal(plan)).filter((o) => /^gate/.test(o.kind)),
        [],
        name,
      );
    }
});
test("Al rehacer el patio la puerta sigue siendo de su tipo, y el intercambio solo se va si no cabe", () => {
  for (const [type, length, kept] of [
    ["portal", 700, "portal"],
    ["canopy", 700, "canopy"],
    ["exchange", 900, "exchange"],
    ["exchange", 200, undefined],
  ]) {
    const plan = compose(shapes.straight(), { tracks: 0 });
    plan.gate.type = type;
    validate(structuredClone(plan));
    reshape(plan, (front) => {
      front[0].length = length;
    });
    plan.ships = [];
    plan.blocks[0].x = 5000; // the yard is no longer in its place
    assert.equal(settle(plan), true);
    assert.equal(plan.gate.type, kept, `${type}, ${length} m`);
  }
});
test("Otra puerta se abre en el hueco más ancho de la valla, delante de una calle si puede", () => {
  const plan = compose(shapes.straight()),
    streets = plan.roads.flatMap((r) => r.x ?? []);
  for (let n = 1; n < 4; n++) {
    assert.equal(openGate(plan), true);
    assert.equal(plan.gates.length, n);
    assert.equal(streets.includes(plan.gates[n - 1].x), n < 2, `la ${n + 1}`);
    assert.deepEqual(problems(terminal(plan)), []);
    validate(structuredClone(plan));
  }
  // The first one is on the left, and the tracks on the right.
  assert.ok(plan.gates[0].x > plan.gate.x && plan.gates[0].x < terminal(plan).rail.curve.x);
  assert.equal(openGate(plan), false, "ya hay cuatro");
  // On empty ground too, and not where there is no room
  const empty = { ...compose(shapes.straight(), { tracks: 0 }), roads: [], blocks: [] };
  assert.equal(openGate(empty), true);
  assert.deepEqual(empty.gates, [{ x: 126, lanes: 2, type: "canopy" }]);
  assert.equal(openGate(compose([{ dir: 0, length: 200, berth: true }], { tracks: 0 })), false);
});
