import assert from "node:assert/strict";
import test from "node:test";
import { preset, repair, terminal } from "../src/model/layout.js";
import { roadLamps } from "../src/model/lighting.ts";
import { compose } from "../src/model/shapes.js";
import { daylight } from "../src/model/sim.js";
import { bodyPoints, craneTrucks, dispatch, stationTrucks } from "../src/model/traffic.js";
import { angled, ashore, fenced, gated } from "./outlines.js";

const G = terminal(preset()),
  lamps = roadLamps(G),
  near = (x, z) => Math.min(...lamps.map((l) => Math.hypot(l.x - x, l.z - z)));

test("Amanece a las 7, se pone a las 19 y de noche no hay luz", () => {
  for (const hour of [7, 19]) {
    const { altitude, warmth } = daylight(hour);
    assert.ok(Math.abs(altitude) < 1e-9 && warmth > 0.999, `${hour} h: ${altitude}, ${warmth}`);
  }
  for (const hour of [0, 3, 5, 21, 23.99]) assert.equal(daylight(hour).day, 0, `${hour} h`);
  for (const hour of [9, 13, 17]) {
    assert.equal(daylight(hour).day, 1, `${hour} h`);
    assert.ok(daylight(hour).altitude <= daylight(13).altitude);
  }
  let last = daylight(0).day;
  for (let hour = 0; hour <= 24; hour += 0.01) {
    const { day } = daylight(hour);
    assert.ok(Math.abs(day - last) < 0.02, `salto a las ${hour}`);
    last = day;
  }
});

test("Ningún punto de las carreteras interiores queda lejos de una farola", () => {
  for (const z of G.roadsZ)
    for (let x = G.aisles[0]; x <= G.aisles.at(-1); x += 2)
      assert.ok(near(x, z) < 27, `carretera ${z.toFixed(0)}, x ${x.toFixed(0)}: ${near(x, z)}`);
  for (const x of G.aisles)
    for (let z = G.rear; z <= G.roadsZ[0]; z += 2)
      assert.ok(near(x, z) < 27, `calle ${x.toFixed(0)}, z ${z.toFixed(0)}: ${near(x, z)}`);
});

test("Los viales de los muelles en ángulo también tienen farolas, en su lado de tierra", () => {
  for (const name of ["en bisel", "en uve"]) {
    const G = terminal(compose(angled[name]())),
      lamps = roadLamps(G);
    assert.ok(G.roads.o.length);
    for (const { x, z, way, lo, hi, cross } of G.roads.o) {
      // The crossings have a light of their own.
      const lights = [...lamps, ...cross.map(({ point: [x, z] }) => ({ x, z }))];
      for (let u = lo + 5; u < hi - 5; u += 2) {
        if (cross.some((c) => Math.abs(c.at - u) < c.width / 2)) continue;
        const at = [x + u * way[0], z + u * way[1]],
          far = Math.min(...lights.map((l) => Math.hypot(l.x - at[0], l.z - at[1])));
        assert.ok(far < 27, `${name}, a ${u.toFixed(0)} m: ${far.toFixed(1)}`);
      }
    }
    // The arm points to the road, from the land.
    for (const l of lamps) assert.ok(ashore(G, l.x, l.z) < -20, `${name}: ${l.x}, ${l.z}`);
    for (const { dx, dz } of lamps) assert.ok(Math.abs(Math.hypot(dx, dz) - 1) < 1e-9);
  }
});

const roads = {
  ...Object.fromEntries(
    [12, 14, 16].map((road) => [`Calle de ${road} m`, () => repair({ ...preset(), road })]),
  ),
  "Muelle en bisel": () => compose(angled["en bisel"]()),
  "Muelle en uve": () => compose(angled["en uve"]()),
  "Dos lados hasta la valla": fenced["con los dos lados"],
  "Se abre hasta la valla": fenced["que se abre hacia tierra"],
  "Dos puertas": gated["la de ejemplo"],
  "Cada puerta en su calle": gated["una con cada puerta en su calle"],
};
for (const [name, make] of Object.entries(roads))
  test(`${name}: ningún camión pasa por encima de una farola`, () => {
    const G = terminal(make()),
      lamps = roadLamps(G),
      near = (x, z) => Math.min(...lamps.map((l) => Math.hypot(l.x - x, l.z - z)));
    const traffic = dispatch(G);
    for (let t = 0; t < 300; t += 1) {
      const poses = [
        ...traffic.cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t)),
        ...traffic.stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      ];
      for (const p of poses.map(bodyPoints))
        for (let i = 0; i < 8; i += 2)
          assert.ok(
            near(p[i], p[i + 1]) > 1.6,
            `t ${t}: ${p[i].toFixed(1)}, ${p[i + 1].toFixed(1)}`,
          );
    }
  });
