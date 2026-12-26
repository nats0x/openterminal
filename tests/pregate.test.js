// The pre-gate: a control on the avenue of a gate, before the road of the port, where the trucks that
// come stop first.
import assert from "node:assert/strict";
import test from "node:test";
import { exchange } from "../src/model/exchange.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { outskirts, roadHalf } from "../src/model/outskirts.js";
import { compose, mirror, reshape, settle, shapes } from "../src/model/shapes.js";
import { bodies, craneTrucks, dispatch, stationTrucks, touching } from "../src/model/traffic.js";
import { gated } from "./outlines.js";

// A plan with a pre-gate at some of its gates, by their place in G.gates
const early = (plan, ...which) => {
  for (const [i, g] of [plan.gate, ...(plan.gates ?? [])].entries())
    if (!which.length || which.includes(i)) g.pregate = true;
  return plan;
};
// The gates of a plan that ask for one, by their place in G.gates
const asked = (plan) =>
  [plan.gate, ...(plan.gates ?? [])].flatMap((g, i) => (g.pregate ? [i] : []));
const plans = {
  "la de ejemplo": early(draw(preset())),
  "con dúo tráiler": early({ ...draw(preset()), duo: true }),
  "con dos puertas y un pre-gate": early(gated["la de ejemplo"](), 1),
  "con intercambio y dos pre-gates": early(gated["una con intercambio"]()),
};
for (const [name, plan] of Object.entries(plans)) {
  const G = terminal(validate(structuredClone(plan)));
  test(`Pre-gate, ${name}: está en la avenida, entre el agua y la carretera del puerto`, () => {
    const front = G.gate.fence - 86;
    for (const [i, g] of G.gates.entries()) {
      assert.equal(Boolean(g.pregate), asked(plan).includes(i));
      // A truck with two trailers takes 24 m behind the middle of its first load, and 14 before it.
      if (g.pregate)
        assert.ok(g.pregate - 24 > G.shore && g.pregate + 14 < front - roadHalf, `puerta ${i + 1}`);
    }
  });
  test(`Pre-gate, ${name}: el que entra para allí antes de la cabina, y nadie se toca`, () => {
    const traffic = dispatch(G),
      { cranes, stations } = traffic;
    assert.ok(stations.length >= 4, `solo ${stations.length} bloques con camiones de calle`);
    for (const s of stations) {
      const g = G.gates[s.gate],
        [x] = g.avenue(1, s.lane),
        [, booth] = s.passes[0],
        // Seconds that a truck stands on its lane of the avenue, in the 90 s before the booth
        still = Array.from({ length: 180 }, (_, k) => booth - 90 + k / 2).filter((at) => {
          const [a, b] = [at, at + 0.4].map((t) =>
            stationTrucks(s, t - s.phase).map((o) => o.pose),
          );
          return a.some(
            (p) =>
              Math.abs(p.x - x) < 0.1 &&
              Math.abs(p.z - (g.pregate ?? g.portal - 180)) < 0.5 &&
              b.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.01),
          );
        });
      if (asked(plan).includes(s.gate))
        assert.ok(still.length >= 5, `${s.block.name}: ${still.length / 2} s`);
      else assert.equal(still.length, 0);
    }
    const yard = exchange(G, traffic);
    if (G.exchange) assert.ok(yard.trucks.length > 0, "el intercambio se queda sin camiones");
    for (let t = 0; t < 900; t += 2) {
      const all = [
        ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t).filter(Boolean)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((o) => o.pose)),
      ].map(bodies);
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1))
          assert.ok(!a.some((p) => b.some((q) => touching(p, q))), `Se tocan en ${t} s`);
    }
  });
}
test("Sin pre-gate los camiones hacen lo de siempre", () => {
  const G = terminal(preset());
  assert.ok(!G.gate.pregate);
  const plain = { ...draw(preset()) };
  plain.gate.pregate = false;
  const both = [preset(), plain].map((p) => dispatch(terminal(p)).stations.map((s) => s.start));
  assert.deepEqual(...both);
});
test("No se abre un plano con el pre-gate mal escrito", () => {
  for (const pregate of ["sí", 2, null, {}]) {
    const one = draw(preset());
    one.gate.pregate = pregate;
    assert.throws(() => validate(one), JSON.stringify(pregate));
    const plan = gated["la de ejemplo"]();
    plan.gates[0].pregate = pregate;
    assert.throws(() => validate(plan), JSON.stringify(pregate));
  }
});
test("El pre-gate sigue en su puerta al dar la vuelta al plano y al rehacer el patio", () => {
  const plan = early(compose(shapes.straight()));
  mirror(plan);
  assert.equal(plan.gate.pregate, true);
  reshape(plan, (front) => {
    front[0].length = 900;
  });
  plan.blocks[0].x = 5000; // the yard is no longer in its place
  assert.equal(settle(plan), true);
  assert.equal(plan.gate.pregate, true);
});
test("Al lado de cada pre-gate hay un aparcamiento de espera, por donde entran los camiones", () => {
  const waiting = (plan) => outskirts(terminal(plan)).shore.filter((p) => p.kind === "waiting");
  assert.equal(waiting(draw(preset())).length, 0);
  for (const plan of Object.values(plans)) {
    const G = terminal(plan),
      list = waiting(plan),
      own = asked(plan).map((i) => G.gates[i]);
    for (const g of own)
      assert.ok(
        list.some((p) => g.x - p.x > 30 && g.x - p.x < 110),
        `en ${g.x}: ${list.map((p) => p.x)}`,
      );
    assert.ok(list.length <= own.length);
  }
});
