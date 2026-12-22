import * as T from "three";
import { hinge, mast, onBoom, stayAt, stays, top } from "../model/boom.js";
import { boomAt } from "../model/calls.js";
import { place } from "../model/motion.js";
import { tag } from "../ui/tags.js";
import { asphalt, dashes, pieces } from "./ground.js";
import { hoist } from "./hoist.js";
import {
  bake,
  beam,
  box,
  cube,
  cylinder,
  dark,
  flush,
  group,
  hex,
  mat,
  orange,
  paint,
  steel,
  strip,
  tinted,
  white,
  yellow,
} from "./kit.js";
import { addLight } from "./light.js";
import { G, port, traffic } from "./plan.js";
import { craneLane, quayside } from "./quay.js";
import { lamps, r, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const lanes = [];
// The girder reaches from the yard to the hinge, and the boom from there over the water.
const back = -32.5,
  reach = 48.5;
const girder = (x, y, w, h, c) => box(x, y, (back + hinge.z) / 2, w, h, hinge.z - back - 0.2, c),
  arm = (x, y, w, h, c) => box(x, y, (reach + hinge.z) / 2, w, h, reach - hinge.z - 0.2, c);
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
    girder(u + side * 0.66, 34.68, 1.52, 0.17, steel);
    for (const y of [35.34, 35.9]) girder(u + side * 1.38, y, 0.08, 0.08, rail);
    for (let z = -32; z < hinge.z; z += 2.5)
      box(u + side * 1.38, 35.3, z, 0.074, 1.26, 0.074, rail);
    for (let z = -30; z < -6; z += 6) beam([u, 32.1, z], [u, 34, z + 6], 0.2, orange);
    for (const z of [-2, -17]) {
      const foot = x + side * 10.8;
      box(foot, 2.1, z, 5, 0.5, 1.6, orange);
    }
    for (const z of [-23, -4]) {
      box(u, 31.72, z, 0.97, 0.56, 1.76, steel);
      box(u, 31.4, z, 0.9, 0.13, 1.5, lamps);
    }
    box(u, 51.73, -3, 2.4, 0.28, 2.4, steel);
    box(u, 52.3, -3, 0.43, 0.92, 0.43, 0xff3d24, null, cylinder);
    for (const z of [-4.6, -1.45])
      box(u, 49.8, z, 1.22, 0.76, 1.22, dark, null, cylinder).rotation.z = Math.PI / 2;
    box(x + side * 7.09, 35.1, -24, 0.24, 2.65, 8.5, steel);
    for (let n = 0; n < 11; n++) box(x + side * 7.26, 35, -27.5 + n * 0.68, 0.16, 2.32, 0.19, navy);
  }
  box(x, 37.22, -24, 14.4, 0.28, 10.5, steel);
  for (const u of [-4, 0, 4]) {
    box(x + u, 37.74, -24, 3, 1, 4, white);
    box(x + u, 38.26, -24, 2.25, 0.12, 2.25, dark, null, cylinder);
  }
  for (let k = -5; k <= 5; k += 2) box(x + k, 35.18, -29.12, 1.68, 1.56, 0.14, navy);
  box(x, 33.9, -29.18, 13.4, 0.7, 0.16, orange);
  const number = plate(id);
  box(x, 35.2, -29.24, 6, 3, 0.12, number).rotation.y = Math.PI;
  return number;
}
const plate = (id) =>
  paint(256, 128, (g) => {
    g.fillStyle = "#e7eeed";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#17303f";
    g.font = "bold 112px Arial";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(id, 128, 68, 230);
  });
// The boom is the same for every crane, drawn around x = 0 with the crane at the origin.
const parts = (() => {
  const rail = 0xffc333;
  for (const side of [-1, 1]) {
    const u = side * 8;
    arm(u, 33, 1.15, 2, orange);
    arm(u, 34.4, 0.95, 0.6, white);
    arm(u, 35.6, 0.12, 0.12, orange);
    arm(u + side * 0.66, 34.68, 1.52, 0.17, steel);
    for (const y of [35.34, 35.9]) arm(u + side * 1.38, y, 0.08, 0.08, rail);
    for (let z = 3; z <= 48; z += 2.5) box(u + side * 1.38, 35.3, z, 0.074, 1.26, 0.074, rail);
    for (let z = 5; z <= 48; z += 6) box(u, 35, z, 0.12, 1.3, 0.12, orange);
    for (let z = 2; z < 40; z += 6) beam([u, 32.1, z], [u, 34, z + 6], 0.2, orange);
    for (const z of [18, 44]) box(u, 31.72, z, 0.97, 0.56, 1.76, steel);
    box(u, 33, hinge.z, 1.7, 1.5, 1.5, dark, null, cylinder).rotation.z = Math.PI / 2;
  }
  for (let z = 5; z <= 48; z += 6) box(0, 33, z, 16, 0.47, 0.4, orange);
  for (const u of [-4.7, 4.7]) arm(u, 32, 0.5, 0.75, dark);
  box(0, 33, 48, 17, 0.8, 1.5, orange);
  const body = bake();
  for (const u of [-8, 8]) for (const z of [18, 44]) box(u, 31.4, z, 0.9, 0.13, 1.5, lamps);
  const lights = bake();
  // Terminal name along the boom, readable from the ship and from the yard
  for (const side of [-1, 1])
    box(side * 8.62, 33, 34, 15.5, 1.75, 0.08, lettering).rotation.y = (side * Math.PI) / 2;
  return [
    [body, tinted],
    [lights, lamps],
    [bake(), lettering],
  ];
})();
const booms = [];
// Under each leg, eight steel wheels on the rail. They go in pairs, and the balance beams
// share the weight between the pairs.
function bogies(x, z) {
  box(x, 1.68, z, 3.6, 0.36, 0.7, steel);
  for (const a of [-1.5, 1.5]) {
    box(x + a, 1.35, z, 2, 0.34, 0.6, steel);
    for (const b of [-0.75, 0.75]) {
      for (const e of [-0.3, 0.3]) box(x + a + b, 0.98, z + e, 1.36, 0.44, 0.12, dark);
      for (const c of [-0.36, 0.36])
        box(x + a + b + c, 0.5, z, 0.7, 0.4, 0.7, 0xa9b4b9, null, cylinder).rotation.x =
          Math.PI / 2;
    }
  }
  for (const d of [-1, 1]) {
    box(x + d * 3.08, 0.95, z, 0.2, 0.6, 0.76, yellow);
    box(x + d * 3.3, 0.95, z, 0.36, 0.3, 0.3, dark);
  }
}
function buildSTS(x, id, frame, berth) {
  for (const dx of [-8, 8]) {
    const u = x + dx,
      foot = x + Math.sign(dx) * 10.8;
    for (const z of [-17, -2]) {
      bogies(foot, z);
      beam([foot, 2, z], [u, 32.8, z === -2 ? -3 : -15], 1.45, orange);
      box(foot - Math.sign(dx) * 0.39, 6, z, 1.66, 1.1, 1.68, white);
      beam([u, 16, z], [u, 32.8, -9], 0.72, orange);
      if (dx > 0) box(x, 34, z, 17.5, 1.8, 1.3, orange);
    }
    box(u, 16, -9, 1.8, 1, 17, orange);
    girder(u, 33, 1.15, 2, orange);
    girder(u, 34.4, 0.95, 0.6, white);
    beam([u, 34, -13], [u, 51, -3], 1.14, orange);
    box(u, 42, -3, 1.2, 18, 1.2, orange);
    beam([u, 50, -3], [u, 34, -31], 0.26, steel);
    for (let z = -30; z < hinge.z; z += 6) box(u, 35, z, 0.12, 1.3, 0.12, orange);
    girder(u, 35.6, 0.12, 0.12, orange);
  }
  for (let z = -31; z < hinge.z; z += 6) box(x, 33, z, 16, 0.47, 0.4, orange);
  for (const u of [-4.7, 4.7]) girder(x + u, 32, 0.5, 0.75, dark);
  box(x, 51, -3, 17, 1.2, 1.4, orange);
  box(x, 34.6, -24, 14, 5, 10, white);
  box(x, 35, -24, 14.2, 1, 10.15, orange);
  booms.push({ frame: { ...place(frame, x, 0) }, berth, number: craneDetails(x, id), up: null });
}
const number = (i) => String(i + 1).padStart(2, "0");
// The cranes without work keep the boom up, out of the way of the ships.
const berthOf = (i) => port.berths[traffic.cranes[i]?.berth];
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
    links = G.side.links,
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
  for (const [i, c] of G.cranes.entries())
    if (c.ship.frame.angle) buildSTS(c.x, number(i), c.ship.frame, berthOf(i));
  // A quay too short for a ship has its cranes idle, without jobs.
  for (const [j, x] of cranes.entries()) {
    buildSTS(x, number(G.cranes.length + j), { x: ex, z: 0, angle: Math.PI / 2 });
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
// Along a chain of quays, each crane stands in the frame of its own.
for (const { frame, name } of G.stretches ?? []) {
  const own = [...G.cranes.entries()].filter(([, c]) => c.ship.quay === name);
  if (!name || !own.length) continue;
  const g = group();
  g.position.set(frame.x, 0, frame.z);
  g.rotation.y = frame.angle;
  for (const [i, c] of own) buildSTS(c.x, number(i), frame, berthOf(i));
  flush(g);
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
  if (!G.stretches && !frame.angle) buildSTS(c.x, id, frame, berthOf(i));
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
    sts,
    tag: tag(`STS-${id}`, top.x, 55, top.z),
  });
}
for (const b of G.blocks) b.tag = tag(b.name.trim(), b.cx, 21, b.cz, "block");
for (const z of G.zones) z.tag = tag(z.name.trim(), z.x, z.h + 3, z.z, "block");
flush();

const instanced = (geometry, material, count) => {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
};
const arms = parts.map(([geometry, material]) => instanced(geometry, material, booms.length)),
  links = instanced(cube, mat(steel), booms.length * 14),
  plates = booms.map((b) => {
    const m = new T.Mesh(cube, b.number);
    m.matrixAutoUpdate = false;
    scene.add(m);
    return m;
  });
const up = new T.Vector3(0, 1, 0),
  one = new T.Vector3(1, 1, 1),
  base = new T.Matrix4(),
  turn = new T.Matrix4(),
  local = new T.Matrix4(),
  pivot = new T.Matrix4(),
  q = new T.Quaternion(),
  [p, v, size] = Array.from({ length: 3 }, () => new T.Vector3());
function link(index, x, a, b, width = 0.26) {
  v.set(0, b.y - a.y, b.z - a.z);
  size.set(width, v.length(), width);
  p.set(x, (a.y + b.y) / 2, (a.z + b.z) / 2);
  local.compose(p, q.setFromUnitVectors(up, v.normalize()), size);
  links.setMatrixAt(index, local.premultiply(base));
}
export function updateBooms(t) {
  let moved = false;
  for (const [i, b] of booms.entries()) {
    const raised = b.berth ? boomAt(b.berth, t) : 1;
    if (raised === b.up) continue;
    b.up = raised;
    moved = true;
    const a = raised * top;
    base.compose(p.set(b.frame.x, 0, b.frame.z), q.setFromAxisAngle(up, b.frame.angle), one);
    turn
      .makeTranslation(0, hinge.y, hinge.z)
      .multiply(pivot.makeRotationX(-a))
      .multiply(pivot.makeTranslation(0, -hinge.y, -hinge.z))
      .premultiply(base);
    for (const m of arms) m.setMatrixAt(i, turn);
    plates[i].matrix
      .copy(turn)
      .multiply(local.makeTranslation(0, 33.05, 48.8))
      .multiply(local.makeScale(4.2, 2.1, 0.12));
    // Along the inner side of the chords, clear of the handrails
    for (const [s, x] of [-7.35, 7.35].entries()) {
      for (const [k, stay] of stays.entries()) {
        const { joint, end } = stayAt(stay, a);
        link(i * 14 + k * 4 + s * 2, x, mast, joint);
        link(i * 14 + k * 4 + s * 2 + 1, x, joint, end);
      }
      // The hoist rope is the one that holds the boom while it is up.
      link(i * 14 + 12 + s, x * 0.93, mast, onBoom(33.2, 41, a), 0.12);
    }
  }
  if (!moved) return;
  for (const m of [...arms, links]) m.instanceMatrix.needsUpdate = true;
  r.shadowMap.needsUpdate = true;
}
updateBooms(0);

export { lanes };
