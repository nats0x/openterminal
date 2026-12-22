import { rowsPerBlock } from "../model/layout.js";
import { place } from "../model/motion.js";
import { container, storage } from "./containers.js";
import { asphalt, R } from "./ground.js";
import { box, cylinder, dark, flush, random, steel, strip, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { G, layout } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const gantries = [],
  parked = [];
for (const b of G.blocks) {
  const w = b.x1 - b.x0,
    _seam = b.dir < 0 ? b.top : b.bottom;
  if (b.use === "apron") {
    // Open apron with truck bays on both sides of a drive aisle
    box(b.cx, 0.03, b.cz, w + 10, 0.07, 32, 0xc9d0cd);
    for (const d of [-1, 1]) {
      const n = Math.floor((w - 6) / 20);
      for (let i = 0; i <= n; i++) strip(b.cx + (i - n / 2) * 20, b.cz + d * 10, 0.2, 10, 0x2f4a5c);
      for (const e of [6, 10.6])
        for (let i = 0; i < n; i++)
          if ((i * 5 + d + e * 10) % 3 < 1.2)
            parked.push([b.cx + (i - n / 2 + 0.5) * 20, b.cz + d * (e + 1), d]);
      arrow(b.cx - d * 20, b.cz + d * 2, (d * Math.PI) / 2, 0x2f4a5c);
    }
    addLight(b.cx, b.cz, 44);
    continue;
  }
  const span = w + 8;
  box(b.cx, 0.02, b.lane + b.dir * 12.5, span, 0.05, 15.6, 0x707c81);
  for (const z of [6, -21.6]) box(b.cx, 0.03, b.lane - b.dir * z, span, 0.06, 2.4, 0xb4bab5);
  box(b.cx, 0.03, b.lane, w + 17, 0.06, 5.4, asphalt);
  for (const d of [-1, 1]) strip(b.cx, b.lane + d * 2.3, span, 0.16, yellow);
  for (let x = b.x0 + 20; x < b.x1 - 10; x += 60)
    arrow(x, b.lane, (b.heading * Math.PI) / 2, yellow);
  for (const x of b.bays)
    for (const e of [-6.5, 6.5]) strip(x + e, b.lane + b.dir * 12.5, 0.1, 15, 0xcfd6d3);
  gantries.push(b);
  // Stacks. Three full tiers under the working bay keep every move on solid support.
  for (const [i, x] of b.bays.entries())
    for (let k = 0; k < rowsPerBlock; k++) {
      // The RTG handles the third tier of its working bay and of the first two rows it visits.
      const work = i === b.rtgBay || (k < 2 && b.stops.some((dx) => Math.abs(b.x + dx - x) < 1)),
        levels = work ? 2 : Math.max(1, Math.round(b.tiers * (0.35 + 0.65 * random())));
      for (let l = 0; l < levels; l++)
        container(x, 1.38 + l * 2.64, b.rowZ(k), undefined, null, b.name.trim());
    }
}
flush(scene, storage);
// High masts stand on the strip between back-to-back blocks and along the apron.
function mast(x, z, h, radius) {
  box(x, h / 2, z, 0.36, h, 0.36, steel, null, cylinder);
  box(x, 0.5, z, 0.9, 1, 0.9, yellow, null, cylinder);
  box(x, h, z, 4.2, 0.36, 0.95, dark);
  for (const d of [-1, 1]) box(x + d * 1.15, h - 0.39, z, 1.7, 0.58, 1.14, lamps);
  addLight(x, z, radius, false, 1, h);
}
for (let c = 0; c < layout.cols.length; c++) {
  const a = G.aisles[c] + R / 2 + 5,
    b = G.aisles[c + 1] - R / 2 - 5,
    n = Math.max(1, Math.round((b - a) / 52));
  for (const [k, row] of G.rows.entries()) {
    const last = k === G.rows.length - 1;
    if (k % 2 && !last) continue;
    if (k % 2 && last) continue;
    // An unpaired last row takes its masts on the inland edge.
    const inset = last ? 5 : 0;
    for (let i = 0; i <= n; i++)
      mast(a + inset + ((b - a - 2 * inset) * i) / n, row.top + (last ? 0.6 : 0), 30, 56);
  }
  for (let i = 0; i < n; i++) mast(a + ((b - a) * (i + 0.5)) / n, G.rows[0].bottom - 0.6, 26, 44);
}
// Crossings away from the masts get their own pool.
for (const x of G.aisles) for (const z of G.roadsZ) addLight(x, z, 40, false, 0.75);
for (const c of G.cranes) {
  const { x, z } = place(c.ship.frame, c.x, -10);
  addLight(x, z, 34, false, 1);
}
flush();

export { gantries, parked };
