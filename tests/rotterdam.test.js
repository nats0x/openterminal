// The terminal of the demo against the map that it is drawn over
import assert from "node:assert/strict";
import test from "node:test";
import { blockBox, problems } from "../src/model/drawing.js";
import { terminal, validate } from "../src/model/layout.js";
import { rotterdam } from "../src/model/rotterdam.js";
import {
  bodies,
  craneTrucks,
  dispatch,
  stationTrucks,
  stranded,
  touching,
} from "../src/model/traffic.js";

// Metres of the map from the corner of the two quays: along the long one, and inland
const map = {
  // Rails of the blocks on their left, those of the last one on its right, and their two ends
  rails: [
    ...[81, 112, 146, 177, 210, 241, 274, 305, 339, 370, 403, 434, 467, 498, 532, 563, 596, 627],
    ...[660, 691, 725, 770, 803, 834, 867, 898, 932],
  ],
  // The quay side is 117 there, with cranes twice as wide as these ones.
  ends: [67, 468],
  cranes: [60, 317, 411, 513, 565, 612, 866, 964],
  side: [294, 131],
  gate: [44, 677],
};
const G = terminal(validate(rotterdam())),
  [short, long] = G.stretches.filter((q) => q.berth),
  corner = long.frame.x,
  near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a} en vez de ${b}`);
const traffic = dispatch(G);

test("Tiene sus dos muelles en L, con sus grúas repartidas como en el mapa", () => {
  assert.deepEqual([short.length, long.length], [498, 995]);
  const on = (q) => G.cranes.filter((c) => c.ship.quay === q.name);
  assert.equal(on(long).length, map.cranes.length);
  for (const [i, c] of on(long).entries())
    near(c.x, map.cranes[i], 125, `STS del muelle largo ${i + 1}`);
  assert.equal(on(short).length, map.side.length);
  for (const [i, c] of on(short).entries())
    near(short.length - c.x, map.side[i], 10, `STS del muelle corto ${i + 1}`);
});

test("Tiene sus veintisiete bloques donde los tiene el mapa, con una grúa en cada extremo", () => {
  const { blocks } = G.plan;
  assert.equal(blocks.length, map.rails.length);
  assert.equal(G.blocks.length, 2 * blocks.length);
  for (const [i, b] of blocks.entries()) {
    const [left, inner, , outer] = blockBox(b);
    near(left - corner, map.rails[i], 25, `${b.name}, a lo largo`);
    near(-outer, map.ends[0], 1, `${b.name}, lado del muelle`);
    near(-inner, map.ends[1], 1, `${b.name}, lado de tierra`);
  }
});

test("Tiene cuatro vías detrás de los bloques, y la puerta en su sitio", () => {
  assert.equal(G.plan.rail.tracks, 4);
  assert.ok(G.plan.rail.z < -map.ends[1]);
  near(G.gate.x - corner, map.gate[0], 1, "la puerta");
  near(-G.gate.portal, map.gate[1], 1, "la puerta, tierra adentro");
});

test("El plano no da avisos, y todas sus grúas trabajan con AGV de punta en su bloque", () => {
  assert.deepEqual(problems(G), []);
  assert.deepEqual(stranded(G), []);
  for (const [i, lane] of traffic.cranes.entries()) {
    assert.equal(lane?.carrier, "agv", `STS ${i + 1}`);
    assert.equal(G.cranes[i].block.transfer, "shuttle");
  }
  assert.ok(traffic.stations.length >= 9);
});

test("Nadie se toca en diez minutos", () => {
  for (let t = 0; t < 600; t += 0.5) {
    const all = [
      ...traffic.cranes.flatMap((lane) => craneTrucks(lane, t)),
      ...traffic.stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
    ].flatMap((p) => (p ? bodies(p).slice(0, 1) : []));
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) assert.ok(!touching(a, b), `${t} s: ${a} con ${b}`);
  }
});

test("Es otro objeto cada vez, para que el editor pueda cambiarlo", () => {
  const [a, b] = [rotterdam(), rotterdam()];
  a.front[1].length = 1;
  a.blocks[0].transfer.lo = "trucks";
  assert.equal(b.front[1].length, 498);
  assert.equal(b.blocks[0].transfer.lo, "shuttle");
});
