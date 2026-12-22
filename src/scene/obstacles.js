import { boxIn } from "../model/motion.js";
import { gantries } from "./blocks.js";
import { chase } from "./camera.js";
import { storage } from "./containers.js";
import { G } from "./plan.js";
import { hulls } from "./ships.js";
import { cam, ctrl } from "./stage.js";

// Volumes the follow camera must not enter.
const solids = [];
for (const mesh of storage.children)
  for (const { position: p, angle } of mesh.userData.inventory)
    if (p.y > 3.5) {
      // Turned blocks have their containers along Z.
      const [w, d] = angle ? [1.3, 6.1] : [6.1, 1.3];
      solids.push([p.x - w, 0, p.z - d, p.x + w, p.y + 1.3, p.z + d]);
    }
for (const c of G.cranes) {
  const add = (b) => solids.push(boxIn(c.ship.frame, b));
  add([c.x - 7.5, 31, -30, c.x + 7.5, 38, -18]);
  for (const z of [-17, -2]) add([c.x - 8.7, 33.1, z - 0.7, c.x + 8.7, 34.9, z + 0.7]);
  for (const d of [-1, 1]) {
    add([c.x + d * 8 - 0.9, 15.5, -17.5, c.x + d * 8 + 0.9, 16.5, -0.5]);
    add([c.x + d * 8 - 0.7, 31.6, -32, c.x + d * 8 + 0.7, 35, 48]);
    for (const z of [-16.5, -2.5]) add([c.x + d * 9.4 - 2, 0, z - 1, c.x + d * 9.4 + 2, 33, z + 1]);
  }
}
for (const b of gantries) {
  const [z0, z1] = [b.lane - b.dir * 6, b.lane + b.dir * (6.6 + 3 * b.rows)].sort((a, c) => a - c);
  const add = (box) => solids.push(boxIn(b.frame, box));
  for (const d of [-7.8, 7.8]) add([b.x + d - 0.8, 15.6, z0, b.x + d + 0.8, 19.5, z1]);
  for (const z of [z0, z1]) add([b.x - 8, 15.6, z - 0.8, b.x + 8, 19.5, z + 0.8]);
}
{
  const { x, portal, width } = G.gate;
  solids.push([x - width / 2 - 1, 6.5, portal - 15, x + width / 2 + 1, 13.5, portal + 15]);
  for (const d of G.offices) {
    const u = x + d * (width / 2 + 38);
    solids.push([u - 22, 0, portal - 13, u + 22, 18, portal + 13]);
  }
}
for (const { use, x, z, w, d, h } of G.plan.zones)
  if (use === "building") solids.push([x - w / 2, 0, z - d / 2, x + w / 2, h + 1, z + d / 2]);
const camera = chase(cam, ctrl, [solids, hulls]);

export { camera };
