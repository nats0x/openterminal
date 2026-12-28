import assert from "node:assert/strict";
import test from "node:test";
import { baltic } from "../src/model/baltic.js";
import { portCalls } from "../src/model/calls.js";
import { problems } from "../src/model/drawing.js";
import { breakdown } from "../src/model/incidents/quay.js";
import { terminal, validate } from "../src/model/layout.js";
import { outskirts } from "../src/model/outskirts.js";
import { dispatch, stranded } from "../src/model/traffic.js";

const G = terminal(validate(baltic())),
  // From the plan, which has X = 0 in the middle, to the map that it follows
  onMap = (x) => x + G.half - 742;
test("La terminal de la demo se puede abrir y el editor no le ve ninguna falta", () => {
  assert.deepEqual(problems(G), []);
  assert.deepEqual(stranded(G), []);
});
test("Tiene los tres muelles, las grúas, los bloques y las vías de la real", () => {
  assert.deepEqual(
    G.quays.map((q) => q.length),
    [705, 638, 652],
  );
  const on = (name) => G.cranes.filter((c) => c.on && c.ship.quay === name).length;
  assert.deepEqual(
    G.quays.map((q) => on(q.name)),
    [7, 6, 8],
  );
  // The pier has twenty automatic cranes, and the dock four rows of eight blocks.
  const by = (letter) => G.blocks.filter((b) => b.name.startsWith(letter));
  assert.equal(by("A").length, 20);
  assert.ok(by("A").every((b) => b.mode === "auto"));
  assert.equal(by("B").length, 32);
  assert.equal(G.rail.tracks, 7);
  assert.ok(G.blocks.every((b) => b.open));
});
test("Las esquinas de los muelles y las calles caen donde en el mapa, con 20 m de margen", () => {
  const near = (a, b, what) => assert.ok(Math.abs(a - b) <= 20, `${what}: ${a} en lugar de ${b}`),
    corners = [
      [-742, 0],
      [-660, 0],
      [-660, -65],
      [-194, -65],
      [-194, -218],
      [121, -218],
      [121, -856],
      [178, -856],
      [812, -703],
      [882, -905],
      [-742, -703],
      [-232, -815],
      [-357, -1137],
    ];
  for (const [x, z] of corners)
    assert.ok(
      G.line.some(([u, w]) => Math.hypot(onMap(u) - x, w - z) <= 20),
      `${x}, ${z}`,
    );
  // The streets across the dock and the pier, and the one between both
  for (const z of [-381, -548, -706, -864, -1182])
    near(Math.max(...G.roadsZ.map((at) => (Math.abs(at - z) <= 20 ? at : -1e5))), z, "calle");
  near(
    onMap(G.roads.v.find((r) => Math.abs(onMap(r.at) + 205) < 20).at),
    -205,
    "calle del espigón",
  );
  const [b01, , , , , , , b08] = G.blocks.filter((b) => b.name.startsWith("B"));
  near(onMap(b01.cx - 16.6), -181, "primer bloque de la dársena");
  near(onMap(b08.cx + 16.6), 74, "último bloque de la dársena");
  near(onMap(G.rail.end), -623, "topes de las vías");
});
test("Los camiones de sus tres muelles y de la puerta tienen trabajo, y los barcos entran y salen", () => {
  const traffic = dispatch(G),
    { cranes, stations } = traffic;
  for (const [i, lane] of cranes.entries()) assert.ok(lane?.trucks > 0, `STS ${i + 1}`);
  assert.ok(stations.length >= 12, String(stations.length));
  assert.ok(portCalls(G, traffic).berths.length >= 6);
});
test("Fuera de la valla hay carretera, vía y árboles, y nada pisa el patio girado", () => {
  const { road, shore, woods } = outskirts(G);
  assert.ok(road.length > 5 && shore.length > 5 && woods.length > 100);
  for (const [x, z] of woods) assert.ok(x < G.wing[0] || z < G.wing[1]);
});

test("Se puede parar cualquiera de sus grúas de muelle, aunque sus camiones no quepan sin estorbar", () => {
  const port = portCalls(G, dispatch(G)),
    world = { G, port, traffic: port.traffic },
    now = Date.parse("2026-12-26T21:00:00Z") / 1000;
  for (const i of G.cranes.keys())
    if (G.cranes[i].on) assert.ok(breakdown.make(world, i, now), `STS ${i + 1}`);
  // And all those of a ship
  for (const ship of G.berths) {
    const ids = [...G.cranes.keys()].filter((i) => G.cranes[i].ship === ship);
    assert.ok(breakdown.make(world, ids[0], now, { ids }), ship.name);
  }
});
