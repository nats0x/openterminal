import assert from "node:assert/strict";
import test from "node:test";
import { preset, repair, terminal } from "../src/model/layout.js";
import { roadLamps } from "../src/model/lighting.ts";
import { bodyPoints, craneTrucks, dispatch, stationTrucks } from "../src/model/traffic.js";

const G = terminal(preset()),
  lamps = roadLamps(G),
  near = (x, z) => Math.min(...lamps.map((l) => Math.hypot(l.x - x, l.z - z)));

test("Ningún punto de las carreteras interiores queda lejos de una farola", () => {
  for (const z of G.roadsZ)
    for (let x = G.aisles[0]; x <= G.aisles.at(-1); x += 2)
      assert.ok(near(x, z) < 27, `carretera ${z.toFixed(0)}, x ${x.toFixed(0)}: ${near(x, z)}`);
  for (const x of G.aisles)
    for (let z = G.rear; z <= G.roadsZ[0]; z += 2)
      assert.ok(near(x, z) < 27, `calle ${x.toFixed(0)}, z ${z.toFixed(0)}: ${near(x, z)}`);
});

for (const road of [12, 14, 16])
  test(`Calle de ${road} m: ningún camión pasa por encima de una farola`, () => {
    const G = terminal(repair({ ...preset(), road })),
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
