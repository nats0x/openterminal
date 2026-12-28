import { boxIn } from "../model/motion.js";
import { gantries } from "./blocks.js";
import { chase } from "./camera.js";
import { storage } from "./containers.js";
import { quayCrane } from "./makers/quay.js";
import { craneOf } from "./makers/yard.js";
import { G } from "./plan.js";
import { rackTops } from "./reefers.js";
import { hulls } from "./ships.js";
import { cam, ctrl } from "./stage.js";
import "./zones.js"; // the piles of empty containers go to `storage` too

// Volumes the follow camera must not enter. A stack is only one, down from its top container, and
// one that has a single container does not count.
const solids = [],
  tops = new Map();
for (const mesh of storage.children)
  for (const c of mesh.userData.inventory) {
    const { x, y, z } = c.position,
      key = `${x} ${z}`;
    if (y > 3.5 && !(tops.get(key)?.position.y > y)) tops.set(key, c);
  }
for (const { position: p, angle } of tops.values()) {
  // Turned blocks have their containers along Z.
  const [w, d] = angle ? [1.3, 6.1] : [6.1, 1.3];
  solids.push([p.x - w, 0, p.z - d, p.x + w, p.y + 1.3, p.z + d]);
}
const made = G.plan.sts?.maker && quayCrane(G.plan.sts);
for (const c of G.cranes) {
  const { frame } = c.ship;
  // From the frame of its quay to the scene. The boom always counts as down. At an angle it goes in
  // pieces of 6 m or less, as the box around a whole one would take a lot of air.
  const add = ([x0, y0, z0, x1, y1, z1]) => {
    const n = Math.abs(Math.sin(2 * frame.angle)) < 1e-6 ? 1 : Math.ceil((z1 - z0) / 6);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((k) => z0 + ((z1 - z0) * k) / n);
      solids.push(boxIn(frame, [x0, y0, a, x1, y1, b]));
    }
  };
  add([c.x - 7.5, 31, -30, c.x + 7.5, 38, -18]);
  for (const z of [-17, -2]) add([c.x - 8.7, 33.1, z - 0.7, c.x + 8.7, 34.9, z + 0.7]);
  for (const d of [-1, 1]) {
    if (made) {
      const { x, low } = made.portal;
      add([c.x + d * x - 1.4, low, -17.5, c.x + d * x + 1.4, low + 2.6, -0.5]);
      add([c.x - made.half, 31.6, -32, c.x + made.half, 35, 48]);
    } else {
      add([c.x + d * 8 - 0.9, 15.5, -17.5, c.x + d * 8 + 0.9, 16.5, -0.5]);
      add([c.x + d * 8 - 0.7, 31.6, -32, c.x + d * 8 + 0.7, 35, 48]);
    }
    for (const z of [-16.5, -2.5]) add([c.x + d * 9.4 - 2, 0, z - 1, c.x + d * 9.4 + 2, 33, z + 1]);
  }
}
for (const b of gantries) {
  const [z0, z1] = [b.lane - b.dir * 6, b.lane + b.dir * (6.6 + 3 * b.rows)].sort((a, c) => a - c);
  // From the frame of its block. The crane counts as standing at its working bay.
  const add = (box) => solids.push(boxIn(b.frame, box));
  const leg = (craneOf(b)?.leg ?? 7.4) + 0.4;
  for (const d of [-leg, leg]) add([b.x + d - 0.8, 15.6, z0, b.x + d + 0.8, 19.5, z1]);
  for (const z of [z0, z1]) add([b.x - leg - 0.2, 15.6, z - 0.8, b.x + leg + 0.2, 19.5, z + 0.8]);
}
// The racks of the reefers stand a little higher than the stacks.
for (const [b, u, top] of rackTops) {
  const [z0, z1] = [b.lane + b.dir * 3, b.rowZ(b.rows - 0.4)].sort((a, c) => a - c);
  solids.push(boxIn(b.frame, [u - 1.4, 0, z0, u + 1.4, top, z1]));
}
for (const { x, portal, width, type } of G.gates) {
  // What is over the lanes: metres that it stands out at both sides, its height and where it goes
  // along them, from the middle of the gate
  const [out, low, high, from, to] = {
    canopy: [5, 7, 14, -20, 20],
    portal: [-1, 6, 8.5, -52, -36],
    exchange: [-1, 6, 8.5, -52, -36],
    arch: [-5.5, 7.5, 9.1, -13, 13],
    sails: [1, 7, 15, -17, 17],
    sawtooth: [-2.5, 6.3, 11, -14, 14],
    tiled: [-1.8, 6.5, 15.4, -13.5, 13.5],
    bridge: [-1, 7, 15.8, -6.5, 6.5],
    crates: [3, 6.3, 12.2, -7.7, 7.7],
  }[type] ?? [1, 6.5, 13.5, -15, 15];
  solids.push([x - width / 2 - out, low, portal + from, x + width / 2 + out, high, portal + to]);
}
{
  const { x, portal, width } = G.gate;
  for (const d of G.offices) {
    const u = x + d * (width / 2 + 38);
    solids.push(
      G.plan.offices
        ? [u - 29, 0, portal - 4, u + 29, 21, portal + 27]
        : [u - 22, 0, portal - 13, u + 22, 18, portal + 13],
    );
  }
}
for (const { use, x, z, w, d, h } of G.plan.zones)
  if (use === "building") solids.push([x - w / 2, 0, z - d / 2, x + w / 2, h + 1, z + d / 2]);
const camera = chase(cam, ctrl, [solids, hulls]);

export { camera };
