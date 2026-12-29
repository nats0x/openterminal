// The roundabout between a pre-gate and its gate, as in the demo: where there is one, and that every truck
// goes round it with the island on the left, on the asphalt and without touching another one.
import assert from "node:assert/strict";
import test from "node:test";
import {
  besides,
  checks,
  edgesOf,
  farFrom,
  groundOf,
  plazaOf,
  ring,
} from "../src/model/circuit.js";
import { problems } from "../src/model/drawing.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { outskirts } from "../src/model/outskirts.js";
import { common, cornersOf, inside } from "../src/model/polygon.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { mirror } from "../src/model/shapes.js";
import { bodies, dispatch, stationTrucks, touching } from "../src/model/traffic.js";

const truck = 1.3, // half the width of one
  road = 10.8; // and of the asphalt of these roads
const flipped = () => {
  const p = rotterdam();
  mirror(p);
  return p;
};
// With how many blocks its road trucks work, at the least,
// and in how many places they wait
for (const [name, make, least, places] of [
  ["la demo", rotterdam, 9, 1],
  // Without a pre-gate it has five as well. Between that road and the one of the port nobody can wait.
  ["la demo al revés", flipped, 5, 0],
]) {
  const G = terminal(validate(make())),
    { gate } = G,
    { stations } = dispatch(G),
    side = Math.sign(gate.x - G.pregates[0].x),
    ground = edgesOf(gate.ring, road).flat();
  test(`Rotonda, ${name}: está entre el pre-gate y la puerta, en la línea de la puerta`, () => {
    assert.deepEqual(problems(G), []);
    assert.equal(gate.ring.x, gate.x);
    assert.equal(gate.ring.z, G.pregates[0].z);
    assert.equal(gate.ring.arms.length, 2);
    assert.ok(gate.ring.z + ring.edge < plazaOf(gate)[0][1]);
    assert.ok(gate.ring.z - ring.edge > G.front + 12);
  });
  test(`Rotonda, ${name}: los camiones paran en el pre-gate y luego en la cabina`, () => {
    assert.ok(stations.length >= least, `solo ${stations.length} bloques con camiones de calle`);
    for (const s of stations) {
      const [first] = checks(gate, s.lane),
        still = Array.from({ length: 2 * Math.ceil(s.passes[0][1] - s.start) }, (_, k) => {
          const [a, b] = [s.at(k / 2), s.at(k / 2 + 0.4)];
          return Math.hypot(a.x - b.x, a.z - b.z) < 0.001 ? a : null;
        }).filter((p) => p && Math.hypot(p.x - first[0], p.z - first[1]) < 0.4);
      assert.ok(still.length >= 5, `${s.block.name} no para en el pre-gate`);
    }
  });
  test(`Rotonda, ${name}: nadie pisa la isleta ni se sale del asfalto`, () => {
    const line = gate.way.flat(),
      noses = gate.ring.arms.map(({ h }) =>
        ring.nose.map(([u, v]) => besides({ ...gate.ring, h }, v, u)),
      );
    for (const s of stations) {
      let round = 0,
        last = null;
      for (let t = 0; t < s.total; t += 0.25) {
        const p = s.at(t);
        if (p.z > gate.fence - 76 || p.z < G.front) {
          last = null;
          continue;
        }
        for (const o of bodies(p))
          for (let i = 0; i < 8; i += 2) {
            const [x, z] = [o[i], o[i + 1]],
              far = Math.hypot(x - gate.ring.x, z - gate.ring.z);
            assert.ok(far > ring.paving + truck - 0.05, `${s.block.name} pisa la isleta: ${far} m`);
            // The four sides of the truck there
            const corners = [-truck, truck].flatMap((v) => [
              [x + v, z],
              [x, z + v],
            ]);
            for (const nose of noses)
              assert.ok(
                corners.every((c) => !inside(nose, ...c)),
                `${s.block.name} pisa el bordillo en ${x}, ${z}`,
              );
            if (far < ring.reach - 3)
              assert.ok(
                corners.every((c) => inside(ground, ...c)),
                `${s.block.name} se sale en ${x}, ${z}`,
              );
            else if (z > G.front + 19 && z < gate.fence - 82)
              assert.ok(
                farFrom(line, x, z) < road - truck,
                `${s.block.name} se sale en ${x}, ${z}`,
              );
          }
        // How much it has gone round the middle since the last time, to the left when it is under 0
        const a = Math.atan2(p.z - gate.ring.z, p.x - gate.ring.x);
        if (last !== null && Math.hypot(p.x - gate.ring.x, p.z - gate.ring.z) < ring.edge)
          round += Math.atan2(Math.sin(a - last), Math.cos(a - last));
        last = a;
      }
      assert.ok(round < 0, `${s.block.name} da la vuelta por el lado malo: ${round}`);
    }
  });
  test(`Rotonda, ${name}: no se tocan`, () => {
    for (let t = 0; t < 900; t += 1) {
      const all = stations
        .flatMap((s) => stationTrucks(s, t).map((o) => o.pose))
        .filter((p) => p.z < gate.portal)
        .map(bodies);
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1))
          assert.ok(!a.some((p) => b.some((q) => touching(p, q))), `se tocan en ${t} s`);
    }
  });
  test(`Rotonda, ${name}: ninguna parcela ni aparcamiento la pisa, y se espera junto al pre-gate`, () => {
    const { road: plots, shore, waits, onWay } = outskirts(G),
      shapes = [...plots, ...shore].map((p) => cornersOf(p.box)).concat(waits.map((w) => w.shape));
    for (const part of groundOf(gate, 10))
      for (const shape of shapes) assert.ok(common(part, shape).length < 3);
    assert.equal(waits.length, places);
    assert.ok(onWay(gate.x + side * (ring.edge - 1), gate.ring.z));
  });
}
// The example with a pre-gate on its left that looks at the line of its gate
const asked = (change = () => {}) => {
  const p = draw(preset());
  p.pregates = [{ x: p.gate.x - 75, out: 130, turn: 1, round: true }];
  p.gate.via = [0];
  change(p);
  return p;
};
test("Solo hay rotonda si se pide, si el pre-gate mira de lado y si queda sitio", () => {
  assert.ok(terminal(validate(asked())).gate.ring);
  for (const [what, change] of Object.entries({
    "sin pedirla": (p) => delete p.pregates[0].round,
    "de frente": (p) => delete p.pregates[0].turn,
    "muy cerca de la puerta": (p) => (p.pregates[0].x += 12),
    "muy cerca de la valla": (p) => (p.pregates[0].out = 105),
  })) {
    const { gate } = terminal(validate(asked(change)));
    assert.equal(gate.ring, undefined, what);
  }
});
test("No se abre un plano con la rotonda mal escrita", () => {
  for (const round of ["sí", 1, null, {}])
    assert.throws(
      () => validate(asked((p) => (p.pregates[0].round = round))),
      JSON.stringify(round),
    );
});
