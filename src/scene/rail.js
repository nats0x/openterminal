import * as T from "three";
import { t } from "../i18n/index.js";
import { driveCargo } from "../model/drive.ts";
import {
  along,
  crossovers,
  deckY,
  inSight,
  isLoading,
  locoAhead,
  locoPose,
  railCargo,
  railCrane,
  railUnit,
  roundPoint,
  sideTrack,
  trains,
  visitorOf,
  visitors,
  wagonPitch,
  wagonPose,
  wagonX,
} from "../model/rail.ts";
import { longOf } from "../model/sizes.js";
import { around } from "./around.js";
import { crate, palettes } from "./containers.js";
import { portal } from "./gantry.js";
import { asphalt, concrete } from "./ground.js";
import { hoist } from "./hoist.js";
import { box, cylinder, dark, flush, sign, steel, strip, tinted, white, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { engines } from "./locos.js";
import { craneColour } from "./makers/colores.js";
import { G } from "./plan.js";
import { flatWagon, tailLamps } from "./railstock.js";
import { bufferStops, lay, mainland } from "./railtrack.js";
import { railYard } from "./railyard.js";
import { lamps, scene } from "./stage.js";

const { rail } = G;

// Tracks with crossovers and level crossing, and the mouth of the tunnel. It all waits for the
// flush() of build().
function tracks(r) {
  const straight = Math.abs(r.curve.x - r.end);
  for (let k = 0; k < r.tracks; k++) {
    const arc = (r.radius[k] * Math.PI) / 2,
      // Centre of the track, u metres from the buffers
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
      // The same on the spur, which only a terminal of one track has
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
    // Level crossing with the frontage road, which may end before the tracks on the right
    if (r.side < 0 || around.turn > r.lineX[k])
      box(r.lineX[k], 0.3, G.front, 3.4, 0.16, 11, asphalt);
  }
  mainland(r);
}

// Ground under the crane: its rails, the marks of the stack, the masts and the sign. Its lights
// have to be there before vehicles.js paints the light map.
function apronOf(r) {
  const a = r.end - r.dir * 5,
    b = r.curve.x,
    cx = (a + b) / 2,
    w = Math.abs(a - b),
    [front, back] = r.legs;
  box(cx, 0.02, (front + 3 + back - 4) / 2, w, 0.06, front - back + 7, 0x8f9a9d);
  box(cx, 0.05, r.rows[1], w - 0.04, 0.06, 10.4, 0x707c81);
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

// Adds a mesh with room for `count` instances and none in use. update() sets how many there are.
function instanced(geometry, material, count) {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.count = 0;
  scene.add(m);
  return m;
}
const o = new T.Object3D();
// Moves an instance to p, an { x, z, angle }, at height y. The caller marks instanceMatrix when it
// has finished.
function place(m, i, p, y = 0) {
  o.position.set(p.x, y, p.z);
  o.rotation.y = p.angle;
  o.updateMatrix();
  m.setMatrixAt(i, o.matrix);
}

// Builds the terminal, once and on load. What a click looks for is in `meshes`, the containers,
// and in `bodies`, the trains. `crane` and `cargo` are those of the last update().
function build(r) {
  tracks(r);
  apronOf(r);
  flush();
  const stops = bufferStops(r);
  const fleet = engines(visitors).map(({ body, map, wagons: colours }) => ({
      mesh: instanced(body, map, 3),
      colours,
    })),
    pullers = fleet.map(({ mesh }) => mesh),
    wagons = instanced(flatWagon(), tinted, 3 * r.wagons),
    tails = instanced(tailLamps(), tinted, 3),
    tone = new T.Color(),
    crates = crate.clone().scale(longOf(40), 2.62, 2.44),
    boxes = palettes.map((m) => instanced(crates, m, 6 * r.wagons + 20));
  const crane = new T.InstancedMesh(portal(r.legs, true), tinted, 1);
  crane.castShadow = crane.receiveShadow = true;
  crane.frustumCulled = false;
  crane.setColorAt(0, new T.Color(craneColour.rtg));
  scene.add(crane);
  const lift = hoist(15.6);
  const system = {
    site: r,
    held: null, // the copy of the site of a simulated incident, while it is open
    crane: railCrane(r, 0),
    cargo: [],
    meshes: boxes,
    bodies: [...pullers, wagons],
    // As in railyard.js. The ones that come to load bring nothing.
    stock(turn) {
      const { mesh, colours } = fleet[visitorOf(turn)],
        list = [
          [mesh, 0, 0, 0],
          [tails, -11.2 - wagonPitch * r.wagons + 0.45, 0, 0],
        ];
      for (let i = 0; i < r.wagons; i++) {
        const x = -11.2 - wagonPitch * (i + 0.5);
        list.push([wagons, x, 0, Math.PI, colours[Math.floor(i / 3) % 2]]);
        if (!isLoading(turn))
          list.push([boxes[railUnit(turn, i) % 8], x, deckY, Math.PI, undefined, i]);
      }
      return list;
    },
    // On every frame, with t in UTC seconds. Pass the state of the manual crane to draw it instead
    // of the schedule, with a train at rest on every track.
    update(t, manual) {
      const now = system.held ?? r,
        list = manual ? [] : trains(now, t);
      stops(t, now.held?.torn);
      const rows = manual
        ? r.trackZ.map((_, k) => ({ turn: k, track: k, shift: 0, loading: false, s: Infinity }))
        : list;
      for (const m of [...pullers, tails]) m.count = 0;
      rows.forEach((train, k) => {
        const pose = locoPose(r, train),
          { mesh, colours } = fleet[visitorOf(train.turn)];
        if (inSight(r, pose.z) && train.off === undefined) place(mesh, mesh.count++, pose);
        // The lamps go at the end away from the engine, and nowhere while it runs round the wagons.
        const ahead = locoAhead(r, train);
        if (train.off === undefined && (ahead || train.s < 0)) {
          const { x, z, angle } = wagonPose(r, train, ahead ? 0 : r.wagons - 1),
            d = ahead ? -r.dir : r.dir;
          if (inSight(r, z))
            place(tails, tails.count++, {
              x: x + 6.85 * d * Math.cos(angle),
              z: z - 6.85 * d * Math.sin(angle),
              angle: angle + (d > 0 ? Math.PI : 0),
            });
        }
        for (let i = 0; i < r.wagons; i++) {
          const at = wagonPose(r, train, i),
            seen = inSight(r, at.z) && i >= (train.off ?? 0);
          // The ones that are not seen go under the ground.
          place(wagons, k * r.wagons + i, at, seen ? 0 : -90);
          wagons.setColorAt(k * r.wagons + i, tone.setHex(colours[Math.floor(i / 3) % 2]));
        }
      });
      wagons.count = rows.length * r.wagons;
      // With one track there is a minute without any train, and no colours before the first one.
      if (rows.length) wagons.instanceColor.needsUpdate = true;
      system.cargo = manual ? driveCargo(manual) : railCargo(now, t);
      const counts = boxes.map(() => 0);
      for (const u of system.cargo) {
        const m = boxes[u.n % 8];
        m.userData.inventory ??= [];
        m.userData.inventory[counts[u.n % 8]] = u;
        place(m, counts[u.n % 8]++, u, u.y);
      }
      boxes.forEach((m, k) => {
        m.count = counts[k];
      });
      for (const m of [...pullers, tails, wagons, ...boxes]) {
        m.instanceMatrix.needsUpdate = true;
        m.boundingSphere = null; // three.js works it out again for the next click
      }
      const c = manual ? { ...manual, locked: manual.load !== null } : railCrane(now, t);
      system.crane = c;
      place(crane, 0, { x: c.x, z: 0, angle: 0 });
      crane.instanceMatrix.needsUpdate = true;
      lift(c.x, c.z, c.y, c.locked);
    },
  };
  return system;
}
export const railway = rail && (rail.yard ? railYard : build)(rail);
