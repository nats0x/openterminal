import { roadLamps } from "../model/lighting.ts";
import { box, cylinder, flush, steel } from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps } from "./stage.js";

const height = 10,
  arm = 2.6;
for (const { x, z, dx, dz } of roadLamps(G)) {
  const long = (w) => [dx ? w : 0.2, dz ? w : 0.2];
  const [w, d] = long(arm);
  box(x, height / 2, z, 0.22, height, 0.22, steel, null, cylinder);
  box(x + (dx * arm) / 2, height, z + (dz * arm) / 2, w, 0.14, d, steel);
  const head = [x + dx * arm, height - 0.14, z + dz * arm];
  box(...head, dx ? 1.1 : 0.5, 0.2, dz ? 1.1 : 0.5, lamps);
  // The long roads have no crossings to add to their light.
  addLight(x + dx * 5, z + dz * 5, dz ? 32 : 28, true, dz ? 1 : 0.8, head);
}
flush();
