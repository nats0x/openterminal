import { roadLamps } from "../model/lighting.ts";
import { wayBoxes } from "../model/ways.js";
import { around } from "./around.js";
import { box, cylinder, flush, steel } from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps } from "./stage.js";

// A shuttle carrier goes under the arms, and it is 10.7 m high.
const height = G.plan.carrier?.type === "shuttle" || G.exchange?.doors.length ? 12 : 10,
  arm = 2.6;
// Mouths of the ways that come out to the roads, with their kerbs
const mouths = around.ways.flatMap(wayBoxes).map(([a, b, c, d]) => [a - 5, b - 5, c + 5, d + 5]);
for (const lamp of roadLamps(G)) {
  const { dx, dz } = lamp;
  let { x, z } = lamp;
  // One that would stand on a mouth goes along the road to its side.
  while (mouths.some(([a, b, c, d]) => x > a && x < c && z > b && z < d))
    if (dx) z += 1;
    else x += 1;
  // Size in X and Z of a piece that goes w metres towards the road
  const long = (w) => [dx ? w : 0.2, dz ? w : 0.2];
  const [w, d] = long(arm);
  box(x, height / 2, z, 0.22, height, 0.22, steel, null, cylinder);
  box(x + (dx * arm) / 2, height, z + (dz * arm) / 2, w, 0.14, d, steel);
  const head = [x + dx * arm, height - 0.14, z + dz * arm];
  box(...head, dx ? 1.1 : 0.5, 0.2, dz ? 1.1 : 0.5, lamps);
  // The roads along the quay, whose lamps point along Z, get more light: their crossings, which
  // have their own, are farther apart.
  addLight(x + dx * 5, z + dz * 5, dz ? 32 : 28, true, dz ? 1 : 0.8, head);
}
flush();
