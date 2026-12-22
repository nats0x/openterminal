import { place } from "../model/motion.js";
import { container, storage } from "./containers.js";
import { asphalt, R } from "./ground.js";
import { box, cylinder, dark, flush, group, random, steel, strip, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { G } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const gantries = G.blocks;
// Everything on the ground of a block goes in its own frame, so a turned one is drawn turned.
for (const turn of [0, 1]) {
  const blocks = G.blocks.filter((b) => b.turn === turn);
  if (!blocks.length) continue;
  for (const b of blocks) {
    const w = b.x1 - b.x0,
      u = (b.x0 + b.x1) / 2,
      span = w + 8,
      rows = 3 * b.rows,
      far = 6.6 + rows, // from the truck lane to the second row of legs
      auto = b.mode === "auto";
    box(u, 0.02, b.lane + b.dir * (5 + rows / 2), span, 0.05, rows + 0.6, 0x707c81);
    for (const z of [6, -far]) {
      box(u, 0.03, b.lane - b.dir * z, span, 0.06, 2.4, 0xb4bab5);
      if (auto) box(u, 0.12, b.lane - b.dir * z, span, 0.12, 0.16, dark);
    }
    // The lane reaches the street at both ends.
    const edge = (end, side) => (b.open ? end.u - side * (end.road.width / 2) : null),
      a0 = edge(b.lo, -1) ?? b.x0 - 8.5,
      a1 = edge(b.hi, 1) ?? b.x1 + 8.5;
    box((a0 + a1) / 2, 0.03, b.lane, a1 - a0, 0.06, 5.4, asphalt);
    for (const d of [-1, 1]) strip(u, b.lane + d * 2.3, span, 0.16, yellow);
    for (let x = b.x0 + 20; x < b.x1 - 10; x += 60)
      arrow(x, b.lane, (b.heading * Math.PI) / 2, yellow);
    for (const x of b.bays)
      for (const e of [-6.5, 6.5])
        strip(x + e, b.lane + b.dir * (5 + rows / 2), 0.1, rows, 0xcfd6d3);
    if (auto) {
      // Nobody walks into an automatic block: fence on three sides, open to the truck lane.
      const back = b.lane + b.dir * (far + 1.6),
        front = b.lane + b.dir * 3.4,
        n = Math.round(span / 6);
      const post = (x, z) => box(x, 1.1, z, 0.12, 2.2, 0.12, steel);
      for (let i = 0; i <= n; i++) post(b.x0 - 4 + (i * span) / n, back);
      for (const x of [b.x0 - 4, b.x1 + 4])
        for (let i = 0; i < 6; i++) post(x, front + ((back - front) * i) / 6);
      for (const y of [0.7, 1.4, 2.1]) {
        box(u, y, back, span, 0.06, 0.06, yellow);
        for (const x of [b.x0 - 4, b.x1 + 4])
          box(x, y, (front + back) / 2, 0.06, 0.06, Math.abs(back - front), yellow);
      }
    }
  }
  const frame = turn ? group() : scene;
  if (turn) frame.rotation.y = Math.PI / 2;
  flush(frame);
  // Stacks. Three full tiers under the working bay keep every move on solid support.
  for (const b of blocks)
    for (const [i, x] of b.bays.entries())
      for (let k = 0; k < b.rows; k++) {
        // The RTG handles the third tier of its working bay and of the first two rows it visits.
        const work =
            (i === b.rtgBay && k < 5) ||
            (k < 2 && b.stops.some((dx) => Math.abs(b.x + dx - x) < 1)),
          levels = work ? 2 : Math.max(1, Math.round(b.tiers * (0.35 + 0.65 * random()))),
          p = b.at(x, b.rowZ(k));
        for (let l = 0; l < levels; l++) {
          const m = container(p.x, 1.38 + l * 2.64, p.z, undefined, null, b.name.trim());
          m.rotation.y = p.angle;
          m.userData.cargo.angle = p.angle;
        }
      }
  flush(scene, storage);
}
// High masts stand on the strip between back-to-back blocks and along the apron.
function mast(x, z, h, radius) {
  box(x, h / 2, z, 0.36, h, 0.36, steel, null, cylinder);
  box(x, 0.5, z, 0.9, 1, 0.9, yellow, null, cylinder);
  box(x, h, z, 4.2, 0.36, 0.95, dark);
  for (const d of [-1, 1]) box(x + d * 1.15, h - 0.39, z, 1.7, 0.58, 1.14, lamps);
  addLight(x, z, radius, false, 1, [x, h - 0.6, z]);
}
// Two blocks back to back share theirs. The blocks on the quay get another line in front.
const masts = [];
function line(b, v, h, radius, inset = 0) {
  const a = b.x0 - 4 + inset,
    long = b.x1 - b.x0 + 8 - 2 * inset,
    n = Math.max(1, Math.round(long / 52));
  for (let i = 0; i <= n; i++) {
    const { x, z } = b.at(a + (long * i) / n, v);
    if (masts.some((m) => Math.hypot(m[0] - x, m[1] - z) < 14)) continue;
    masts.push([x, z]);
    mast(x, z, h, radius);
  }
}
for (const b of G.blocks) {
  const back = b.dir < 0 ? b.top : b.bottom,
    front = b.dir < 0 ? b.bottom : b.top;
  line(b, back, 30, 56);
  const quay = G.land?.find(([x0, , x1]) => b.cx >= x0 && b.cx <= x1)[3] ?? 0;
  if (!b.turn && front > quay + G.apronZ - R / 2 - 6) line(b, front - 0.6, 26, 44, 20);
}
// Crossings away from the masts get their own pool.
for (const r of G.roads.h) for (const c of r.cross) addLight(c.at, r.at, 40, false, 0.75);
for (const c of G.cranes) {
  const { x, z } = place(c.ship.frame, c.x, -10);
  addLight(x, z, 34, false, 1);
}
flush();

export { gantries };
