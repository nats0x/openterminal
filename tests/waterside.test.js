import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { problems } from "../src/model/drawing.js";
import { fleets } from "../src/model/fleet.js";
import { quayEnds, quayRoads } from "../src/model/front.js";
import { terminal, validate } from "../src/model/layout.js";
import { dispatch } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";

const G = terminal(validate(waterside()));
test("La terminal de varios muelles se puede abrir y el editor no le ve ninguna falta", () => {
  assert.deepEqual(problems(G), []);
});
test("Tiene cuatro muelles en tres orientaciones y diez vías de tren con cuatro grúas", () => {
  assert.equal(G.quays.length, 4);
  assert.equal(new Set(G.quays.map((q) => q.frame.angle)).size, 3);
  assert.equal(G.rail.tracks, 10);
  assert.equal(G.plan.rail.cranes, 4);
  assert.ok(G.exchange);
});
test("Todas sus grúas de muelle descargan en una zona de transferencia, y la puerta usa las de tierra", () => {
  const { cranes, stations } = dispatch(G);
  assert.equal(cranes.length, 19);
  for (const [i, lane] of cranes.entries()) {
    assert.ok(lane?.trucks > 0, `STS ${i + 1}`);
    assert.equal(G.cranes[i].block.transfer, "shuttle");
  }
  assert.ok(stations.length >= 12, String(stations.length));
  assert.ok(stations.some((s) => s.block.transfer === "trucks"));
});
test("El muelle de cada lado acaba donde la carretera", () => {
  const ends = quayEnds(G.plan.front, G.line, G.R);
  for (const [i, x] of [-724, 724].entries()) {
    const along = [...quayRoads(G.plan.front, G.R), ...G.plan.roads].filter((r) => r.x === x);
    assert.ok(along.length, `${x}`);
    assert.equal(ends[i], Math.min(...along.map((r) => r.from)) - G.R / 2);
  }
});
test("Un frente que empieza tierra adentro no tiene lateral que alargar", () => {
  assert.deepEqual(
    quayEnds(
      [{ dir: 0 }, { dir: -1 }, { dir: 0 }],
      [
        [-9, -50],
        [9, 0],
      ],
      16,
    ),
    [-50, 0],
  );
  assert.deepEqual(
    quayEnds(
      undefined,
      [
        [-9, 0],
        [9, 0],
      ],
      16,
    ),
    [0, 0],
  );
});
test("Los barcos de los planos de ejemplo son buques de su naviera y de su tamaño", () => {
  for (const { ships } of [waterside(), automated()])
    for (const { name, line, length } of ships) {
      const known = fleets[line].find((s) => s.name === name);
      assert.ok(known, name);
      assert.ok(Math.abs(known.length - length) <= 16, `${name}, ${length} m`);
    }
});
