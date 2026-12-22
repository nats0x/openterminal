import { place } from "../model/motion.js";
import { tag } from "../ui/tags.js";
import { asphalt, dashes, pieces } from "./ground.js";
import { hoist } from "./hoist.js";
import {
  beam,
  box,
  cylinder,
  dark,
  flush,
  group,
  hex,
  orange,
  paint,
  steel,
  strip,
  white,
} from "./kit.js";
import { addLight } from "./light.js";
import { G, traffic } from "./plan.js";
import { craneLane, quayside } from "./quay.js";
import { lamps } from "./stage.js";
import { arrow } from "./surroundings.js";

const lanes = [];
const lettering = paint(1024, 128, (g) => {
  g.fillStyle = hex(orange);
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = "#ffffff";
  g.font = "bold 104px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.letterSpacing = "10px";
  g.fillText("OPENTERMINAL", 512, 68, 980);
});
function craneDetails(x, id) {
  const navy = 0x10354e,
    rail = 0xffc333;
  // Eight alternating flights on the landside leg, clear of the truck lane.
  for (const dx of [11, 14])
    for (const z of [-17.2, -12]) {
      box(x + dx, 17, z, 0.22, 34, 0.22, steel);
      box(x + dx, 1, z, 0.46, 2, 0.46, orange);
    }
  for (let f = 0; f <= 8; f++) {
    const y = 0.18 + f * 4.25,
      d = f % 2 ? -1 : 1,
      z = d === 1 ? -16.6 : -12.6;
    box(x + 12.5, y, z, 3.35, 0.17, 1.42, steel);
    for (const dx of [11, 12.5, 14]) box(x + dx, y + 0.58, z - d * 0.65, 0.06, 1.17, 0.06, rail);
    for (const h of [0.58, 1.15]) box(x + 12.5, y + h, z - d * 0.65, 3, 0.07, 0.07, rail);
    if (f === 8) break;
    const u = x + 12.5 - 0.72 * d;
    for (let k = 1; k <= 20; k++)
      box(u, y + k * 0.2125, z + d * (0.56 + k * 0.14), 1.22, 0.095, 0.31, 0xb7c5c6);
    for (const a of [-0.6, 0.6]) {
      for (const h of [0, 0.62, 1.19])
        beam(
          [u + a, y + h, z + d * 0.6],
          [u + a, y + 4.25 + h, z + d * 3.4],
          h ? 0.07 : 0.15,
          h ? rail : steel,
        );
      for (let k = 0; k <= 20; k += 5)
        box(u + a, y + 0.6 + k * 0.2125, z + d * (0.6 + k * 0.14), 0.07, 1.2, 0.07, rail);
    }
  }
  box(x + 10.1, 34.18, -16.6, 4, 0.2, 1.4, steel);
  for (const side of [-1, 1]) {
    const u = x + side * 8;
    box(u + side * 0.66, 34.68, 8, 1.52, 0.17, 81, steel);
    for (const y of [35.34, 35.9]) box(u + side * 1.38, y, 8, 0.08, 0.08, 81, rail);
    for (let z = -32; z <= 48; z += 2.5) box(u + side * 1.38, 35.3, z, 0.074, 1.26, 0.074, rail);
    for (let z = -30; z < 47; z += 6) beam([u, 32.1, z], [u, 34, z + 6], 0.2, orange);
    for (const z of [-2, -17]) {
      const foot = x + side * 10.8;
      box(foot, 2.1, z, 6.1, 0.38, 2.2, orange);
      for (const k of [-2, 0, 2])
        box(foot + k, 0.87, z, 0.87, 2.12, 0.87, 0x829298, null, cylinder).rotation.x = Math.PI / 2;
      for (let k = -2; k <= 2; k++)
        box(foot + k, 1.8, z + 1, 0.48, 0.46, 0.08, k % 2 ? dark : rail).rotation.z = 0.39;
    }
    for (const z of [-23, -4, 18, 44]) {
      box(u, 31.72, z, 0.97, 0.56, 1.76, steel);
      box(u, 31.4, z, 0.9, 0.13, 1.5, lamps);
    }
    box(u, 51.73, -3, 2.4, 0.28, 2.4, steel);
    box(u, 52.3, -3, 0.43, 0.92, 0.43, 0xff3d24, null, cylinder);
    for (const z of [-4.6, -1.45])
      box(u, 49.8, z, 1.22, 0.76, 1.22, dark, null, cylinder).rotation.z = Math.PI / 2;
    box(x + side * 7.09, 35.1, -24, 0.24, 2.65, 8.5, steel);
    for (let n = 0; n < 11; n++) box(x + side * 7.26, 35, -27.5 + n * 0.68, 0.16, 2.32, 0.19, navy);
    // Terminal name along the boom, readable from the ship and from the yard
    box(x + side * 8.62, 33, 34, 15.5, 1.75, 0.08, lettering).rotation.y = (side * Math.PI) / 2;
  }
  box(x, 37.22, -24, 14.4, 0.28, 10.5, steel);
  for (const u of [-4, 0, 4]) {
    box(x + u, 37.74, -24, 3, 1, 4, white);
    box(x + u, 38.26, -24, 2.25, 0.12, 2.25, dark, null, cylinder);
  }
  for (let k = -5; k <= 5; k += 2) box(x + k, 35.18, -29.12, 1.68, 1.56, 0.14, navy);
  box(x, 33.9, -29.18, 13.4, 0.7, 0.16, orange);
  const number = paint(256, 128, (g) => {
    g.fillStyle = "#e7eeed";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#17303f";
    g.font = "bold 112px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(id, 128, 68, 230);
  });
  box(x, 33.05, 48.8, 4.2, 2.1, 0.12, number);
  box(x, 35.2, -29.24, 6, 3, 0.12, number).rotation.y = Math.PI;
}
function buildSTS(x, id) {
  for (const dx of [-8, 8]) {
    const u = x + dx,
      foot = x + Math.sign(dx) * 10.8;
    for (const z of [-17, -2]) {
      box(foot, 1.47, z, 6, 1, 1.9, steel);
      for (let d = -2; d <= 2; d += 2)
        box(foot + d, 0.88, z, 1.6, 2, 1.6, dark, null, cylinder).rotation.x = Math.PI / 2;
      beam([foot, 2, z], [u, 32.8, z === -2 ? -3 : -15], 1.45, orange);
      box(foot - Math.sign(dx) * 0.39, 6, z, 1.66, 1.1, 1.68, white);
      beam([u, 16, z], [u, 32.8, -9], 0.72, orange);
      if (dx > 0) box(x, 34, z, 17.5, 1.8, 1.3, orange);
    }
    box(u, 16, -9, 1.8, 1, 17, orange);
    box(u, 33, 8, 1.15, 2, 81, orange);
    box(u, 34.4, 8, 0.95, 0.6, 81, white);
    beam([u, 34, -13], [u, 51, -3], 1.14, orange);
    box(u, 42, -3, 1.2, 18, 1.2, orange);
    for (const z of [-31, 19, 32, 47]) beam([u, 50, -3], [u, 34, z], 0.26, steel);
    for (let z = -30; z <= 48; z += 6) box(u, 35, z, 0.12, 1.3, 0.12, orange);
    box(u, 35.6, 8, 0.12, 0.12, 81, orange);
  }
  for (let z = -31; z <= 48; z += 6) box(x, 33, z, 16, 0.47, 0.4, orange);
  for (const _dx of [-4.7, 4.7]) box(x, 32, 8, 0.5, 0.75, 81, dark);
  box(x, 51, -3, 17, 1.2, 1.4, orange);
  box(x, 34.6, -24, 14, 5, 10, white);
  box(x, 35, -24, 14.2, 1, 10.15, orange);
  box(x, 33, 48, 17, 0.8, 1.5, orange);
  craneDetails(x, id);
}
const number = (i) => String(i + 1).padStart(2, "0");
// Side berth, perpendicular to Muelle 1.
if (G.side) {
  const east = group(),
    { length: len, x: ex, cranes } = G.side;
  east.position.x = ex;
  east.rotation.y = Math.PI / 2;
  // Local X runs inland and local Z towards the water.
  quayside(0, 1, len, { deck: 18, rails: 30, coping: 0.8, bollards: 5 });
  craneLane(29, len - 10);
  // Its road ends at the first and last links with the terminal grid.
  const { R, off } = G,
    links = G.roadsZ.map((z) => -z).filter((x) => x < len - 12),
    a = links[0] - R / 2,
    b = Math.max(links.at(-1) + R / 2, len - 24);
  box((a + b) / 2, 0.04, -28, b - a, 0.08, 13, asphalt);
  const inner = -45 - 4,
    outer = -34.5;
  for (const x of links) {
    box(x, 0.04, (inner + outer) / 2, R, 0.08, outer - inner + 1, asphalt);
    strip(x - off, outer - 1.4, R / 2 - 1.4, 0.5);
  }
  // Edge of the apron road, on to the corner
  strip(a + 0.4, (inner - R - 22) / 2, 0.16, R - 22 - inner);
  const gaps = links.map((x) => [x - R / 2 - 1, x + R / 2 + 1]);
  strip((a + b) / 2, -22, b - a - 2, 0.2);
  for (const [u, v] of pieces(a + 1, b - 1, gaps)) {
    strip((u + v) / 2, -34, v - u, 0.2);
    dashes(u + 3, v - 3, (x) => strip(x, -28, 4, 0.16));
    if (v - u > 30)
      for (const d of [-1, 1]) arrow((u + v) / 2 + d * 8, -28 + 3 * d, (d * Math.PI) / 2);
  }
  for (const [i, c] of G.cranes.entries()) if (c.ship.frame.angle) buildSTS(c.x, number(i));
  // A quay too short for a ship has its cranes idle, without jobs.
  for (const [j, x] of cranes.entries()) {
    buildSTS(x, number(G.cranes.length + j));
    hoist(31.3)(ex - 9, -x, 24, false, Math.PI / 2);
    addLight(ex - 10, -x, 36);
  }
  for (let u = 30; u < len; u += 50) {
    // Clear of the links
    const link = links.find((v) => Math.abs(v - u) < R / 2 + 2),
      x = link ? link + R / 2 + 3 : u;
    box(x, 9, -37.5, 0.3, 18, 0.3, steel, null, cylinder);
    box(x, 18, -37.5, 2.6, 0.3, 0.9, lamps);
    addLight(ex - 30, -x, 46);
  }
  flush(east);
}
// Cranes. The ones without a slot in the traffic plan stay idle.
for (const [i, c] of G.cranes.entries()) {
  const id = number(i),
    { frame } = c.ship,
    lift = hoist(31.3),
    // The trolley moves in the frame of its quay.
    sts = (x, v, y, locked) => {
      const p = place(frame, x, v);
      lift(p.x, p.z, y, locked, frame.angle);
    };
  if (!frame.angle) buildSTS(c.x, id);
  const plan = traffic.cranes[i];
  if (!plan) {
    sts(c.x, -9, 24, false);
    continue;
  }
  const top = place(frame, c.x, -3);
  lanes.push({
    ...plan,
    crane: c,
    ship: c.ship,
    block: c.block,
    x: c.x,
    index: i,
    id,
    loading: c.loading,
    sts,
    tag: tag(`STS-${id}${c.loading ? " ↑" : " ↓"}`, top.x, 55, top.z),
  });
}
for (const b of G.blocks)
  b.tag = tag(b.name.trim(), b.cx, b.use === "apron" ? 6 : 21, b.cz, "block");
flush();

export { lanes };
