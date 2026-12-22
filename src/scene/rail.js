import * as T from "three";
import { t } from "../i18n/index.js";
import { driveCargo } from "../model/drive.ts";
import {
  along,
  crossovers,
  locoPose,
  railCargo,
  railCrane,
  roundPoint,
  sideTrack,
  trains,
  wagonPose,
  wagonX,
} from "../model/rail.ts";
import { crate, palettes } from "./containers.js";
import { portal } from "./gantry.js";
import { asphalt, concrete } from "./ground.js";
import { hoist } from "./hoist.js";
import {
  bake,
  beam,
  box,
  cylinder,
  dark,
  flush,
  orange,
  sign,
  steel,
  strip,
  tinted,
  white,
  yellow,
} from "./kit.js";
import { addLight } from "./light.js";
import { engines } from "./locos.js";
import { G } from "./plan.js";
import { lamps, scene } from "./stage.js";

const { rail } = G;
const gauge = 1.67 / 2,
  ballast = 0x6f6a63,
  sleeper = 0x9a968c;

// Ballast, rails and sleepers between two distances of a line given as a function.
function lay(point, from, to, step) {
  const n = Math.max(1, Math.ceil((to - from) / step));
  for (let i = 0; i < n; i++) {
    const p = point(from + ((to - from) * i) / n),
      q = point(from + ((to - from) * (i + 1)) / n),
      length = Math.hypot(p.x - q.x, p.z - q.z) + 0.05,
      x = (p.x + q.x) / 2,
      z = (p.z + q.z) / 2,
      angle = Math.atan2(-(q.z - p.z), q.x - p.x);
    const part = (off, y, h, w, c) => {
      box(x + off * Math.sin(angle), y, z + off * Math.cos(angle), length, h, w, c).rotation.y =
        angle;
    };
    part(0, 0.1, 0.2, 3.1, ballast);
    for (const e of [-gauge, gauge]) part(e, 0.36, 0.14, 0.12, steel);
    const ties = Math.max(1, Math.round(length / 1.6));
    for (let k = 0; k < ties; k++) {
      const f = (k + 0.5) / ties;
      box(p.x + (q.x - p.x) * f, 0.24, p.z + (q.z - p.z) * f, 0.32, 0.12, 2.5, sleeper).rotation.y =
        angle;
    }
  }
}
function tracks(r) {
  const S = G.shore,
    C = G.city,
    straight = Math.abs(r.curve.x - r.end);
  for (let k = 0; k < r.tracks; k++) {
    const arc = (r.radius[k] * Math.PI) / 2,
      line = (u) => along(r, k, u);
    lay(line, -2, straight, 1e9);
    lay(line, straight, straight + arc, 4);
    lay(line, straight + arc, straight + arc + r.curve.z - r.tunnel, 1e9);
    // Crossovers that the engine takes to run round its wagons
    const round = (u) => roundPoint(r, k, u),
      [near, far] = crossovers(r, k);
    lay(round, ...near, 2.5);
    lay(round, ...far, 2.5);
    if (r.spur) {
      const side = (u) => along(r, sideTrack(k), u);
      lay(side, near[1], straight, 1e9);
      lay(side, straight, far[0] - 4, 4);
      lay(side, far[0] - 4, far[0], 4);
    }
    for (const u of [near[0], far[1]]) {
      const p = round(u);
      // Turnout motor beside the rails
      const across = u === near[0] ? [0, 2.2] : [2.2, 0];
      box(p.x + across[0], 0.45, p.z + across[1], 0.8, 0.45, 0.8, yellow);
    }
    // Buffer stop
    const x = r.end - r.dir * 0.6,
      z = r.trackZ[k];
    for (const e of [-0.85, 0.85]) {
      box(x, 0.95, z + e, 0.35, 1.5, 0.3, 0xc8372d);
      beam([x, 1.4, z + e], [x - r.dir * 1.8, 0.2, z + e], 0.24, 0xc8372d);
    }
    box(x + r.dir * 0.2, 1.3, z, 0.3, 0.5, 2.5, white);
    // Level crossing with the frontage road
    box(r.lineX[k], 0.3, G.gate.fence - 86, 3.4, 0.16, 11, asphalt);
  }
  const x0 = Math.min(...r.lineX) - 3.4,
    x1 = Math.max(...r.lineX) + 3.4,
    cx = (x0 + x1) / 2,
    w = x1 - x0;
  // Viaduct and tunnel mouth on the mainland
  box(cx, -0.75, (S + C) / 2, w, 1.5, S - C + 6, concrete);
  for (const x of [x0, x1]) {
    box(x, 0.4, (S + C) / 2, 0.4, 0.9, S - C, white);
    box(x, 1.35, (S + C) / 2, 0.1, 0.1, S - C, steel);
    for (let z = S - 4; z > C; z -= 6) box(x, 1.05, z, 0.1, 0.7, 0.1, steel);
  }
  for (let z = S - 18; z > C + 8; z -= 30) {
    box(cx, -1.9, z, w + 1.2, 1, 2.6, concrete);
    for (const x of [x0 + 1.4, x1 - 1.4]) box(x, -4.5, z, 1.8, 5, 1.8, concrete, null, cylinder);
  }
  const deep = 15;
  for (const x of [x0 - 1.2, x1 + 1.2]) box(x, 4, C - 3 - deep / 2, 2.2, 8, deep, 0xa9b2b1);
  box(cx, 8.6, C - 3 - deep / 2, w + 5.4, 1.4, deep, 0xa9b2b1);
  box(cx, 9.5, C - 3 - deep / 2, w + 5, 0.5, deep - 0.4, 0x6d8a62);
  box(cx, 4, C - 2.6 - deep, w, 8, 0.6, 0x0b1216);
  // Crossing lights
  const road = G.gate.fence - 86;
  for (const d of [-1, 1]) {
    const x = d < 0 ? x0 - 1.4 : x1 + 1.4,
      z = road + d * 6.6;
    box(x, 1.7, z, 0.16, 3.4, 0.16, steel, null, cylinder);
    for (const a of [-0.75, 0.75]) box(x, 3.3, z, 0.1, 0.24, 1.9, 0xd63a2f).rotation.x = a;
    box(x, 2.3, z, 0.3, 0.45, 1.1, dark);
  }
}

function apronOf(r) {
  const a = r.end - r.dir * 5,
    b = r.curve.x,
    cx = (a + b) / 2,
    w = Math.abs(a - b),
    [front, back] = r.legs;
  box(cx, 0.02, (front + 3 + back - 4) / 2, w, 0.06, front - back + 7, 0x8f9a9d);
  box(cx, 0.05, r.rows[1], w, 0.06, 10.4, 0x707c81);
  for (const z of r.legs) {
    box(cx, 0.08, z, w - 2, 0.1, 1.3, concrete);
    box(cx, 0.21, z, w - 2, 0.16, 0.16, steel);
    for (const x of [a + r.dir * 1.6, b - r.dir * 1.6]) box(x, 0.75, z, 0.9, 1.3, 1.1, yellow);
  }
  for (const z of [front + 1.5, back - 1.8]) strip(cx, z, w - 4, 0.16, yellow);
  for (let i = 0; i < r.wagons; i++)
    for (const e of [-6.6, 6.6]) strip(wagonX(r, i) + e, r.rows[1], 0.1, 9, 0xcfd6d3);
  const n = Math.max(2, Math.round(w / 55));
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * (0.04 + 0.92 * i)) / n + ((b - a) * 0.04 * i) / n,
      z = back - 3.4;
    box(x, 12, z, 0.34, 24, 0.34, steel, null, cylinder);
    box(x, 0.5, z, 0.8, 1, 0.8, yellow, null, cylinder);
    box(x, 24, z, 3.6, 0.34, 0.9, dark);
    for (const d of [-1, 1]) box(x + d, 23.65, z, 1.5, 0.4, 1.1, lamps);
    addLight(x, z + 9, 48, false, 1, [x, 23.6, z]);
  }
  sign(
    t("TERMINAL FERROVIARIA"),
    a + r.dir * 14,
    4.6,
    back - 3.2,
    15,
    1.7,
    0x17303f,
    white,
    Math.PI,
  );
  for (const e of [-6, 6]) box(a + r.dir * 14 + e, 2.6, back - 3.1, 0.2, 5.2, 0.2, steel);
}

function wheels(x, list, size) {
  for (const w of list)
    for (const z of [-gauge, gauge])
      box(x + w, 0.43 + size / 2, z, size, 0.14, size, 0x3a444a, null, cylinder).rotation.x =
        Math.PI / 2;
}
function wagon() {
  for (const z of [-1.05, 1.05]) box(0, 1.02, z, 13.6, 0.36, 0.24, 0xffffff);
  for (const x of [-6.1, -3, 0, 3, 6.1]) box(x, 1, 0, 0.5, 0.3, 2.3, 0xffffff);
  for (const x of [-6.75, 6.75]) box(x, 1, 0, 0.2, 0.5, 2.5, dark);
  for (const x of [-5.9, 5.9]) for (const z of [-1, 1]) box(x, 1.17, z, 0.3, 0.06, 0.3, yellow);
  box(7.15, 0.95, 0, 0.7, 0.2, 0.25, dark);
  for (const x of [-4.7, 4.7]) {
    box(x, 0.8, 0, 2.6, 0.3, 1.9, 0x2a353b);
    wheels(x, [-0.9, 0.9], 0.8);
  }
  return bake();
}

function instanced(geometry, material, count) {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
  return m;
}
const o = new T.Object3D();
function place(m, i, p, y = 0) {
  o.position.set(p.x, y, p.z);
  o.rotation.y = p.angle;
  o.updateMatrix();
  m.setMatrixAt(i, o.matrix);
}

function build(r) {
  tracks(r);
  apronOf(r);
  flush();
  // Two draws per model: the painted body and its livery. Trains take turns with them.
  const locos = engines((x, list, size) => wheels(x, list, size)).map((e) => [
      instanced(e.body, tinted, 3),
      instanced(e.livery, e.map, 3),
    ]),
    wagons = instanced(wagon(), tinted, 3 * r.wagons),
    crates = crate.clone().scale(12.12, 2.62, 2.44),
    boxes = palettes.map((m) => instanced(crates, m, 6 * r.wagons + 20));
  const engineMeshes = locos.flat();
  for (let i = 0; i < 3 * r.wagons; i++)
    wagons.setColorAt(i, new T.Color([0x8a4a35, 0x4e626d][Math.floor(i / 3) % 2]));
  const crane = new T.InstancedMesh(portal(r.legs, true), tinted, 1);
  crane.castShadow = crane.receiveShadow = true;
  crane.frustumCulled = false;
  crane.setColorAt(0, new T.Color(orange));
  scene.add(crane);
  const lift = hoist(15.6);
  const system = {
    site: r,
    crane: railCrane(r, 0),
    cargo: [],
    meshes: boxes,
    bodies: [...engineMeshes, wagons],
    // Pass the state of the manual crane to draw it instead of the schedule.
    update(t, manual) {
      const list = manual ? [] : trains(r, t);
      const rows = manual
        ? r.trackZ.map((_, k) => ({ turn: k, track: k, shift: 0, loading: false, s: Infinity }))
        : list;
      for (const m of engineMeshes) m.count = 0;
      rows.forEach((train, k) => {
        const pose = locoPose(r, train);
        for (const m of locos[Math.abs(train.turn) % locos.length]) place(m, m.count++, pose);
        for (let i = 0; i < r.wagons; i++) place(wagons, k * r.wagons + i, wagonPose(r, train, i));
      });
      wagons.count = rows.length * r.wagons;
      system.cargo = manual ? driveCargo(manual) : railCargo(r, t);
      const counts = boxes.map(() => 0);
      for (const u of system.cargo) {
        const m = boxes[u.n % 8];
        m.userData.inventory ??= [];
        m.userData.inventory[counts[u.n % 8]] = u;
        place(m, counts[u.n % 8]++, u, u.y);
      }
      boxes.forEach((m, k) => {
        m.count = counts[k];
        m.boundingSphere = null;
      });
      for (const m of [...engineMeshes, wagons, ...boxes]) m.instanceMatrix.needsUpdate = true;
      const c = manual ? { ...manual, locked: manual.load !== null } : railCrane(r, t);
      system.crane = c;
      place(crane, 0, { x: c.x, z: 0, angle: 0 });
      crane.instanceMatrix.needsUpdate = true;
      lift(c.x, c.z, c.y, c.locked);
    },
  };
  return system;
}
export const railway = rail && build(rail);
