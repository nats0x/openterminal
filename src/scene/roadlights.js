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
// Mouths of the ways and the paths that come out to the roads, with their kerbs
const mouths = [...around.ways, ...around.staff.paths]
  .flatMap(wayBoxes)
  .map(([a, b, c, d]) => [a - 5, b - 5, c + 5, d + 5]);
for (const lamp of roadLamps(G)) {
  const { dx, dz } = lamp,
    turn = Math.atan2(-dz, dx);
  let { x, z } = lamp;
  // One that would stand on a mouth goes along the road to its side. None comes out to the road of a
  // quay at an angle.
  while (!(dx && dz) && mouths.some(([a, b, c, d]) => x > a && x < c && z > b && z < d))
    if (dx) z += 1;
    else x += 1;
  box(x, height / 2, z, 0.22, height, 0.22, steel, null, cylinder);
  box(x + (dx * arm) / 2, height, z + (dz * arm) / 2, arm, 0.14, 0.2, steel).rotation.y = turn;
  const head = [x + dx * arm, height - 0.14, z + dz * arm];
  box(...head, 1.1, 0.2, 0.5, lamps).rotation.y = turn;
  // The roads along the quay, whose lamps point more or less along Z, get more light: their
  // crossings, which have their own, are farther apart.
  const front = Math.abs(dz) > 0.7;
  addLight(x + dx * 5, z + dz * 5, front ? 32 : 28, true, front ? 1 : 0.8, head);
}
flush();
