import * as T from "three";
import { t } from "../i18n/index.js";
import { driveCargo } from "../model/drive.ts";
import { noise } from "../model/noise.js";
import {
  bodyPose,
  coldLines,
  consist,
  haulerOf,
  haulers,
  lanes,
  reach,
  ridePose,
  trackOf,
  yardCargo,
  yardEngine,
  yardKey,
  yardLoad,
  yardManual,
  yardPoint,
  yardPose,
  yardTrains,
  yardWork,
} from "../model/railyard.ts";
import { longOf } from "../model/sizes.js";
import { linksOf, trainTrucks, trucksCargo, trucksKey } from "../model/trainroad.js";
import { around } from "./around.js";
import { crate, palettes, reefers } from "./containers.js";
import { asphalt, concrete } from "./ground.js";
import { beam, box, cylinder, dark, flush, group, strip, tinted, white, yellow } from "./kit.js";
import { addLight } from "./light.js";
import { engines } from "./locos.js";
import { glass, handrail, hazard, iron, panel, pipe, stairs, zinc } from "./makers/parts.js";
import { G } from "./plan.js";
import { cableWay, gantries } from "./railgantry.js";
import { bogie, pantographs, tailLamps, tank, wagonBodies } from "./railstock.js";
import { ballast, bar, bufferStops, gauge, mainland, sleeper, slim } from "./railtrack.js";
import { label } from "./signage.js";
import { lamps, scene, V } from "./stage.js";

const access = G.rail?.yard && linksOf(G); // the slip roads of the truck lanes
const gravel = 0x86837b,
  grass = 0x8ba05e,
  rust = 0x6b5648,
  shine = 0xb4bec3,
  red = 0xc8372d;
const bank = bar(0.3);
const spacing = 1.25; // between sleepers

// Point at a share f of the way between two
const along = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, z: p.z + (q.z - p.z) * f });
const turnOf = (p, q) => Math.atan2(-(q.z - p.z), q.x - p.x);
// A piece from p to q: `off` metres to one side, its top at y, h tall and w wide
function piece(p, q, off, y, h, w, c, geo = slim) {
  const a = turnOf(p, q);
  box(
    (p.x + q.x) / 2 + off * Math.sin(a),
    y - h / 2,
    (p.z + q.z) / 2 + off * Math.cos(a),
    // The wide ones leave no gap on the outer side of a curve.
    Math.hypot(q.x - p.x, q.z - p.z) + 0.03 * (1 + w),
    h,
    w,
    c,
    null,
    geo,
  ).rotation.y = a;
}
// A sleeper across a line that goes at an angle a, `long` metres
const tie = (x, z, a, long = 2.6) => {
  box(x, 0.24, z, long, 0.1, 0.27, sleeper, null, slim).rotation.y = a + Math.PI / 2;
};
// Track along a function of the metres, in straight pieces of `step` at most. `skip` tells where it
// has no sleepers, because a turnout has its own.
function lay(point, from, to, step, skip = () => false) {
  if (to - from < 0.05) return;
  const n = Math.max(1, Math.ceil((to - from) / step));
  for (let i = 0; i < n; i++) {
    const p = point(from + ((to - from) * i) / n),
      q = point(from + ((to - from) * (i + 1)) / n);
    piece(p, q, 0, 0.21, 0.2, 4, ballast, bank);
    for (const e of [-gauge, gauge]) {
      piece(p, q, e, 0.4, 0.12, 0.15, rust);
      piece(p, q, e, 0.43, 0.04, 0.075, shine);
    }
  }
  const ties = Math.max(1, Math.round((to - from) / spacing));
  for (let k = 0; k < ties; k++) {
    const u = from + ((to - from) * (k + 0.5)) / ties;
    if (skip(u)) continue;
    const p = point(u);
    tie(p.x, p.z, turnOf(point(u - 0.5), point(u + 0.5)));
  }
}
// Turnout where a branch leaves a line. Both functions give the point s metres before the place
// where they meet. Long sleepers hold both tracks until they are 2.7 m apart.
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
function turnout(line, branch) {
  let s = 0.6;
  for (; s < 40; s += 0.8) {
    const [p, q] = [line(s), branch(s)],
      d = apart(p, q);
    if (d > 2.7) break;
    const m = along(p, q, 0.5);
    tie(m.x, m.z, turnOf(line(s + 1), line(s)), 2.6 + d);
  }
  // Frog, where the inner rails cross, and the check rails in front of it
  let f = 0;
  while (f < 40 && apart(line(f), branch(f)) < 2 * gauge) f += 0.2;
  const [p, q] = [line(f), branch(f)],
    m = along(p, q, 0.5),
    a = turnOf(line(f + 1), line(f));
  box(m.x, 0.44, m.z, 2.6, 0.05, 0.2, shine).rotation.y = a;
  // From the middle between both, out to each side
  const out = V(p.x - q.x, 0, p.z - q.z).normalize();
  for (const [to, d] of [
    [p, 1],
    [q, -1],
  ])
    box(
      to.x + out.x * d * (gauge - 0.14),
      0.43,
      to.z + out.z * d * (gauge - 0.14),
      3.4,
      0.07,
      0.06,
      shine,
    ).rotation.y = a;
  // Blades, their rod and the motor beside them, on the side of the line
  const t = line(2.5);
  for (const e of [-1, 1])
    box(
      t.x + out.x * e * (gauge - 0.1),
      0.42,
      t.z + out.z * e * (gauge - 0.1),
      5,
      0.06,
      0.07,
      shine,
    ).rotation.y = turnOf(line(4), line(1));
  const w = line(0.8);
  box(w.x + out.x * 1.1, 0.36, w.z + out.z * 1.1, 2.4, 0.05, 0.08, iron).rotation.y = Math.atan2(
    -out.z,
    out.x,
  );
  box(w.x + out.x * 2.1, 0.46, w.z + out.z * 2.1, 1.1, 0.42, 0.7, yellow).rotation.y = a;
  return s;
}

// Tracks of the yard, from the buffers to the tunnel. They wait for flush().
function tracks(r) {
  const { paths } = r.yard,
    far = (k) => Math.abs(paths[k].main - r.trackZ[k]),
    // Whether track k is the one that comes from furthest to its main line, which draws the ladder
    outer = (k) => paths.every((p, i) => p.main !== paths[k].main || far(i) <= far(k)),
    at = (k) => (u) => yardPoint(r, k, u),
    slant = Math.sin(Math.atan(1 / 6.5));
  for (const [k, { side, cuts, main }] of paths.entries()) {
    const line = at(k),
      ladder = paths.findIndex((p, i) => p.main === main && outer(i));
    // Zones without sleepers of its own, from u to u
    const bare = [],
      skip = (u) => bare.some(([a, b]) => u > a && u < b);
    if (k !== ladder && side) {
      // It joins the ladder where its arc ends.
      const meet = paths[ladder].cuts[1] + (far(ladder) - far(k)) / slant,
        long = turnout(
          (s) => at(ladder)(meet - s),
          (s) => line(cuts[1] - s),
        );
      bare.push([cuts[1] - long, cuts[1] + 1]);
    }
    if (!side && ladder !== k) {
      // The ladder of its half ends here.
      const own = paths[ladder].cuts[3],
        long = turnout(
          (s) => line(cuts[3] - s),
          (s) => at(ladder)(own - s),
        );
      bare.push([cuts[3] - long, cuts[3] + 1]);
    }
    if (k === ladder && side) {
      for (const [i, p] of paths.entries())
        if (p.main === main && i !== k) {
          const meet = p.side ? cuts[1] + (far(k) - far(i)) / slant : cuts[3];
          bare.push([meet - 21, meet + 0.5]);
        }
    }
    lay(line, -1.4, cuts[0], 1e9, skip);
    if (side) {
      lay(line, cuts[0], cuts[1], 3.4, skip);
      if (k === ladder) {
        lay(line, cuts[1], cuts[2], 1e9, skip);
        lay(line, cuts[2], cuts[3], 3.4, skip);
      }
    } else {
      lay(line, cuts[0], cuts[4], 1e9, skip);
      lay(line, cuts[4], cuts[5], 3);
      // Between the fence and the shore a crossover joins both main lines.
      lay(line, cuts[5], cuts[5] + r.curve.z - r.tunnel + 10, 1e9, (u) => {
        const z = r.curve.z - (u - cuts[5]);
        return paths.length > 1 && z < crossing[0] && z > crossing[1];
      });
    }
  }
  const [a, b] = r.lineX,
    [from, to] = crossing,
    // Metres from its beginning, with the way across eased at both ends
    over = (s) => {
      const f = Math.min(1, Math.max(0, s / (from - to)));
      return { x: a + (b - a) * f * f * (3 - 2 * f), z: from - s };
    };
  lay(over, 0, from - to, 2.6, () => true);
  for (let z = from - 0.6; z > to; z -= 1.25)
    tie((a + b) / 2, z, Math.PI / 2, 2.6 + Math.abs(a - b));
  // Level crossing with the frontage road, which may end before the tracks on the right
  if (r.side < 0 || around.turn > a)
    for (const x of r.lineX) box(x, 0.29, G.front, 3.4, 0.2, 11, asphalt);
}
const crossing = [G.gate.fence - 16, G.gate.fence - 62]; // Z of the crossover between the main lines

// Two wires over each main line, from X `from` to the tunnel, with their masts
function catenary(r) {
  const { paths } = r.yard,
    contact = 6.18,
    carrier = 7.7;
  for (const [i, z] of [...new Set(paths.map((p) => p.main))].entries()) {
    const k = r.trackZ.indexOf(z),
      { cuts } = paths[k],
      out = i ? -1 : 1, // the masts go on the outer side of each line
      last = cuts[5] + r.curve.z - r.tunnel + 6,
      start = cuts[4] - 8,
      stops = [start];
    for (let u = cuts[4]; u < cuts[5] - 4; u += (cuts[5] - cuts[4]) / 7) stops.push(u);
    for (let u = cuts[5]; u < last - 20; u += 42) {
      // The level crossing stays clear.
      const w = r.curve.z - (u - cuts[5]) - G.front;
      stops.push(Math.abs(w) < 9 ? u + (w > 0 ? w - 10 : 10 + w) : u);
    }
    stops.push(last);
    // Point of the wire and the way across it, out of both lines
    const at = (u) => {
      const p = yardPoint(r, k, u),
        q = yardPoint(r, k, u + 0.5),
        a = turnOf(p, q);
      return { ...p, a, nx: Math.sin(a) * out * r.dir, nz: Math.cos(a) * out * r.dir };
    };
    for (const [n, u] of stops.entries()) {
      const p = at(u);
      if (n === stops.length - 1) continue;
      const m = [p.x + p.nx * 2.95, p.z + p.nz * 2.95],
        mast = (x, y, w, h, d, c, e = 0) => {
          box(m[0] + p.nx * x, y, m[1] + p.nz * x, w, h, d, c).rotation.y = p.a + e;
        };
      // H-shaped mast on its footing
      mast(0, 0.3, 0.9, 0.6, 0.9, concrete);
      for (const e of [-0.13, 0.13]) mast(e, 4.7, 0.26, 8.6, 0.03, 0x8d989f);
      mast(0, 4.7, 0.03, 8.6, 0.26, 0x8d989f);
      // Cantilever with its insulators
      const tip = [p.x, contact + 0.35, p.z],
        foot = (y, f = 0) => [m[0] - p.nx * f, y, m[1] - p.nz * f];
      pipe(zinc, foot(7.95, 0.5), [p.x, carrier + 0.05, p.z], 0.035);
      pipe(zinc, foot(6.35, 0.5), [p.x, carrier, p.z], 0.035);
      pipe(zinc, [...foot(6.75, 1)], [p.x - p.nx * 0.5, contact + 0.35, p.z - p.nz * 0.5], 0.03);
      pipe(0x7a3b2c, foot(7.95), foot(7.95, 0.5), 0.07);
      pipe(0x7a3b2c, foot(6.35), foot(6.35, 0.5), 0.07);
      beam(tip, [p.x, contact, p.z], 0.03, zinc);
      if (n) continue;
      // Here the wires end: an anchor with its weights and the board for the drivers
      pipe(iron, foot(8, 0), [p.x, carrier, p.z], 0.02);
      beam([m[0], 8.4, m[1]], [m[0] - r.dir * 4.2, 0.3, m[1]], 0.07, zinc);
      box(m[0] - r.dir * 4.2, 0.3, m[1], 1, 0.6, 1, concrete);
      for (let y = 1.4; y < 3.4; y += 0.28)
        box(m[0] - r.dir * 0.4, y, m[1], 0.44, 0.24, 0.44, 0x59666d, null, cylinder);
      box(p.x + p.nx * 1.95, 6.1, p.z + p.nz * 1.95, 0.05, 0.8, 0.8, 0x1f5f9a).rotation.x =
        Math.PI / 4;
      box(p.x + p.nx * 1.95 - r.dir * 0.04, 6.1, p.z + p.nz * 1.95, 0.05, 0.1, 0.6, white);
    }
    // From one mast to the next: the contact wire, straight, and the carrier with its droppers
    for (let n = 1; n < stops.length; n++) {
      const [a, b] = [stops[n - 1], stops[n]].map(at),
        sag = Math.min(0.9, Math.hypot(a.x - b.x, a.z - b.z) / 45),
        parts = n > 1 && sag < 0.5 ? 2 : 4,
        up = (f) => carrier - 4 * sag * f * (1 - f);
      beam([a.x, contact, a.z], [b.x, contact, b.z], 0.035, iron);
      for (let i = 0; i < parts; i++) {
        const [f, g] = [i / parts, (i + 1) / parts],
          [p, q] = [along(a, b, f), along(a, b, g)];
        beam([p.x, up(f), p.z], [q.x, up(g), q.z], 0.03, iron);
        if (i) beam([p.x, up(f), p.z], [p.x, contact, p.z], 0.018, iron);
      }
    }
  }
}

// Lamps of the signals: one for each track, at the end of its straight, and one for each main line.
// Returns how to light them, given the track of the train that moves, or -1.
function signals(r) {
  const { paths } = r.yard,
    spots = [];
  // Signal by the point p, with its post `h` metres tall, looking to d along X
  const post = (x, z, h, d, own) => {
    box(x, 0.2, z, 0.5, 0.4, 0.5, concrete);
    box(x, h / 2, z, 0.12, h, 0.12, zinc, null, cylinder);
    box(x, h + 0.42, z, 0.24, 1.2, 0.46, 0x12181c);
    box(x - d * 0.03, h + 0.42, z, 0.08, 1.36, 0.62, 0x12181c);
    for (const [i, y] of [0.76, 0.42, 0.08].entries()) {
      box(x + d * 0.2, h + y + 0.1, z, 0.22, 0.03, 0.24, 0x12181c);
      spots.push({ x: x + d * 0.13, y: h + y, z, own, i });
    }
    box(x, h - 0.45, z, 0.03, 0.36, 0.42, white);
  };
  for (const [k, { cuts }] of paths.entries()) {
    // Between this track and the one next to it, looking to the train that waits to leave
    const p = yardPoint(r, k, cuts[0] - 3);
    post(p.x, p.z - 2.4, 2.6, -r.dir, [k]);
  }
  for (const z of new Set(paths.map((p) => p.main))) {
    const k = r.trackZ.indexOf(z),
      own = paths.flatMap((p, i) => (p.main === z ? [i] : []));
    post(yardPoint(r, k, paths[k].cuts[4] - 14).x, z + (k ? -1 : 1) * 2.5, 4.6, r.dir, own);
  }
  const lit = new T.InstancedMesh(
    new T.CylinderGeometry(0.1, 0.1, 0.04, 12).rotateZ(Math.PI / 2),
    new T.MeshBasicMaterial({ fog: false }),
    spots.length,
  );
  const o = new T.Object3D(),
    off = new T.Color(0x1d2529),
    colors = [new T.Color(0x35ff8a), new T.Color(0xffc23a), new T.Color(0xff3b2f)];
  for (const [i, s] of spots.entries()) {
    o.position.set(s.x, s.y, s.z);
    o.updateMatrix();
    lit.setMatrixAt(i, o.matrix);
  }
  scene.add(lit);
  return (track) => {
    for (const [i, s] of spots.entries())
      lit.setColorAt(i, s.i === (s.own.includes(track) ? 0 : 2) ? colors[s.i] : off);
    lit.instanceColor.needsUpdate = true;
  };
}

// Portal over both main lines that takes pictures of the trains that come in, and the scale that
// weighs them, between the ladder and the curve
function inspection(r) {
  const x = r.curve.x - r.dir * 23,
    mains = [...new Set(r.yard.paths.map((p) => p.main))],
    [a, b] = [Math.max(...mains) + 3.1, Math.min(...mains) - 3.1],
    mid = (a + b) / 2,
    w = a - b;
  for (const e of [-1.1, 1.1]) {
    for (const z of [a, b]) box(x + e, 3.3, z, 0.34, 6.6, 0.34, panel);
    box(x + e, 6.75, mid, 0.36, 0.5, w + 0.34, panel);
  }
  for (const z of [a, b]) {
    box(x, 0.25, z, 3.4, 0.5, 1, concrete);
    for (const y of [2.2, 4.4]) box(x, y, z, 2.2, 0.16, 0.16, zinc);
    const s = z === a ? -1 : 1;
    // Cameras and lamps along the legs
    for (const y of [1.3, 2.7, 4.1]) {
      box(x - 0.5, y, z + s * 0.3, 0.4, 0.34, 0.4, iron);
      box(x + 0.4, y, z + s * 0.3, 0.7, 0.2, 0.16, lamps);
    }
  }
  box(x, 7.05, mid, 2.7, 0.1, w + 0.6, zinc);
  for (const e of [-1.3, 1.3])
    handrail(
      [
        [x + e, 7.1, b],
        [x + e, 7.1, a],
      ],
      zinc,
      { toe: false },
    );
  for (const z of mains) {
    box(x, 6.35, z, 0.5, 0.34, 0.5, iron);
    for (const e of [-1, 1]) box(x + 0.6, 6.42, z + e, 0.16, 0.2, 0.8, lamps);
    // Scale: a steel platform in the track, with its joints in yellow
    const u = x + r.dir * 11;
    box(u, 0.31, z, 8, 0.06, 2.9, 0x59666d);
    for (const e of [-4, 4]) box(u + e, 0.32, z, 0.18, 0.08, 3, yellow);
    for (const e of [-gauge, gauge]) box(u, 0.41, z + e, 8.2, 0.05, 0.075, shine);
  }
  box(x + r.dir * 11, 1.3, a + 0.5, 2.2, 2.2, 1.3, panel);
  box(x + r.dir * 11, 2.45, a + 0.5, 2.5, 0.12, 1.6, dark);
  addLight(x, mid, 16, false, 0.9, [x, 6.4, mid]);
}

// Control tower of the yard, its workshop for wagons and the cars of the staff, on the side of the
// stack beyond the end of the crane rails. Returns how far they get, in metres from the buffers.
function quarters(r) {
  const { runway, ladder } = r.yard,
    d = r.dir,
    z0 = r.trackZ[0],
    room = ladder - runway[1],
    x = r.end + d * (runway[1] + 15),
    z = z0 + 19;
  if (room < 60) return runway[1] + 6;
  // Tower: a shaft with two floors and the glass room over it, turned to the tracks
  box(x, 5.2, z, 7, 10.4, 7, 0xe9e6dc);
  for (const y of [2.6, 6, 9.2])
    for (const s of [-1, 1]) {
      box(x, y, z + s * 3.51, 4.6, 1.3, 0.05, glass);
      for (const e of [-1.5, 0, 1.5]) box(x + e, y, z + s * 3.54, 0.1, 1.3, 0.05, panel);
    }
  box(x + d * 3.52, 5.2, z, 0.06, 10.4, 1.6, 0x1f5f9a);
  box(x, 10.6, z, 10, 0.4, 10, 0xc7cfd0);
  box(x, 12.4, z, 8.4, 3.2, 8.4, glass);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box(x + a * 4.15, 12.4, z + b * 4.15, 0.3, 3.2, 0.3, panel);
  for (const e of [-1.4, 1.4])
    for (const s of [-1, 1]) {
      box(x + e, 12.4, z + s * 4.22, 0.12, 3.2, 0.08, panel);
      box(x + s * 4.22, 12.4, z + e, 0.08, 3.2, 0.12, panel);
    }
  box(x, 11, z, 8.6, 0.5, 8.6, panel);
  box(x, 14.2, z, 10.2, 0.45, 10.2, 0xe9eeee);
  box(x, 14.5, z, 9, 0.2, 9, 0x59666d);
  for (const s of [-1, 1])
    handrail(
      [
        [x - 4.8, 10.8, z + s * 4.8],
        [x + 4.8, 10.8, z + s * 4.8],
      ],
      zinc,
      { toe: false },
    );
  for (const s of [-1, 1])
    handrail(
      [
        [x + s * 4.8, 10.8, z - 4.8],
        [x + s * 4.8, 10.8, z + 4.8],
      ],
      zinc,
      { toe: false },
    );
  box(x - 2, 15.2, z, 1.8, 1.2, 1.4, panel);
  pipe(zinc, [x + 2, 14.5, z], [x + 2, 20, z], 0.06);
  for (const y of [17.6, 18.8]) box(x + 2, y, z, 1.6, 0.06, 0.06, zinc);
  // Stairs outside, on the far side of the tracks
  for (const [i, y] of [0.1, 3.6, 7.1].entries()) {
    const s = i % 2 ? -1 : 1;
    stairs([x - s * 2.4, y, z + 4.2], [x + s * 2.4, y + 3.5, z + 4.2], 0.9);
    box(x + s * 2.9, y + 3.46, z + 4.2, 1.1, 0.08, 1.2, zinc);
  }
  addLight(x, z - 9, 22, true, 0.8, [x, 10.3, z - 4.9]);
  // Workshop: a low hall with two doors and a saw-tooth roof
  const u = x + d * 27,
    long = Math.min(30, room - 58);
  if (long > 14) {
    const m = u + (d * (long - 14)) / 2;
    box(m, 3.4, z + 1, long, 6.8, 13, 0xcfd6d7);
    box(m, 0.6, z + 1, long + 0.1, 1.2, 13.1, 0x6b7278);
    for (let e = 2.5; e < long; e += 5) {
      const v = m - long / 2 + e;
      beam([v - 2.4, 6.9, z + 1], [v + 1.2, 8.6, z + 1], 0.02, panel);
      box(v - 0.6, 7.6, z + 1, 4.2, 0.18, 13.1, 0x8d989f).rotation.z = 0.42;
      box(v + 1.32, 7.6, z + 1, 0.12, 1.6, 12.8, glass);
      box(v, 4.4, z - 5.52, 2.8, 1.1, 0.06, glass);
      box(v, 4.4, z + 7.52, 2.8, 1.1, 0.06, glass);
    }
    box(m, 2.4, z - 5.53, 4.6, 4.6, 0.08, 0x1f5f9a);
    for (let y = 0.6; y < 4.6; y += 0.6) box(m, y, z - 5.58, 4.6, 0.05, 0.03, 0x16456f);
    addLight(m, z - 9, 20, true, 0.7, [m, 6.2, z - 5.7]);
  }
  // Cars and vans, between the tower and the lanes
  for (let i = 0; i < 6; i++) {
    const v = x - d * 9 + d * i * 3.1 + d * 14.5,
      c = [0xe9eeee, 0x2f3a42, 0xf0a81c, 0xe9eeee, 0x8a3b2f, 0x1f5f9a][i],
      h = i % 3 === 0 ? 1.1 : 0.75;
    if (i === 4) continue;
    strip(v - 1.5, z0 + 8.4, 0.12, 5.4);
    box(v, 0.72, z0 + 8.4, 1.85, 0.75, i % 3 ? 4.3 : 5, c);
    box(v, 0.95 + h * 0.6, z0 + 8.6, 1.65, h, i % 3 ? 2.3 : 3.6, dark);
    box(v, 0.98 + h * 1.1, z0 + 8.6, 1.6, 0.08, i % 3 ? 2 : 3.5, c);
    for (const a of [-0.8, 0.8])
      for (const b of [-1.35, 1.35])
        box(v + a, 0.36, z0 + 8.4 + b, 0.68, 0.24, 0.68, 0x14191d, null, cylinder).rotation.z =
          Math.PI / 2;
  }
  return runway[1] + (long > 14 ? 38 + long : 40);
}

// Flat polygon at height y, given as [x, z] corners
function polygon(points, y, color) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  box(0, y, 0, 1, 1, 1, color, null, new T.ShapeGeometry(shape).rotateX(-Math.PI / 2));
}
const foliage = new T.IcosahedronGeometry(0.5, 0);
// From 4 to 7 m tall
function tree(x, z) {
  const h = 4 + 3 * noise(x, z),
    c = [0x3c7259, 0x2f6a4f, 0x688249][Math.floor(3 * noise(z, x))];
  box(x, h * 0.25, z, 0.35, h * 0.5, 0.35, 0x665145, null, cylinder);
  box(x, h * 0.7, z, h * 0.62, h * 0.8, h * 0.62, c, null, foliage).rotation.y = h;
}

// Ground of the yard: the gravel under the tracks with its paths, the stack, the truck lanes and the
// service road, the crane rails and all the lamps
function ground(r) {
  const { runway, paths } = r.yard,
    d = r.dir,
    z0 = r.trackZ[0],
    back = r.trackZ.at(-1),
    X = (u) => r.end + d * u,
    // A slab from u0 to u1 along the tracks and between two Z
    slab = (u0, u1, za, zb, top, c) =>
      box(X((u0 + u1) / 2), top - 0.03, (za + zb) / 2, u1 - u0, 0.06, Math.abs(za - zb), c),
    end = Math.abs(r.curve.x - r.end),
    shut = Math.min(end, runway[1] + 6);
  // Gravel under the tracks, narrower along the ladder, and lawns on both sides of it
  const edge = (k, v, from = 0) => {
      const { cuts } = paths[k],
        list = [];
      for (let u = Math.max(cuts[0] - 4, from); u < cuts[4]; u += 8) {
        const p = yardPoint(r, k, u);
        list.push([p.x, p.z + v]);
      }
      return list;
    },
    front = edge(0, 5.4),
    rear = edge(r.tracks - 1, -5.6);
  polygon([[X(-6), z0 + 5.4], ...front, ...rear.toReversed(), [X(-6), back - 5.6]], 0.05, gravel);
  const lawn = quarters(r),
    side = front.filter(([x]) => (x - r.end) * d > lawn);
  polygon(
    [
      [X(lawn), side[0][1] + 1.2],
      ...side.map(([x, z]) => [x, z + 1.2]),
      [X(end), z0 + 30],
      [X(lawn), z0 + 30],
    ],
    0.07,
    grass,
  );
  const inner = rear.filter(([, z]) => z > r.bottom + 9);
  polygon(
    [
      ...inner.map(([x, z]) => [x, z - 1.2]),
      [X(end), r.bottom + 7.6],
      [inner[0][0], r.bottom + 7.6],
    ],
    0.07,
    grass,
  );
  // Trees, well away from the rails and from the masts
  for (let u = lawn + 6; u < end - 4; u += 9)
    for (const v of [6, 14, 22]) {
      const x = X(u + 6 * noise(u, v)),
        z = z0 + v + 5 * noise(v, u),
        last = side.findLast(([a]) => (a - x) * d < 0) ?? side[0];
      if (z > last[1] + 7 && noise(u, v, 3) < 0.8) tree(x, z);
    }
  slab(-6, shut, z0 + 5.4, z0 + 17.7, 0.07, 0x9aa3a5);
  slab(-6, shut + 8, z0 + 17.7, z0 + 30.2, 0.06, asphalt);
  slab(shut, lawn, z0 + 5.4, z0 + 17.7, 0.055, 0x7f898c);
  slab(shut + 8, lawn, z0 + 17.7, z0 + 30.2, 0.055, 0x7f898c);
  // Service road, with a place to turn round at its end
  slab(-6, end - 30, back - 7.2, back - 11.4, 0.07, asphalt);
  slab(end - 44, end - 30, back - 7.2, back + 1, 0.085, asphalt);
  slab(-6, -1.6, z0 + 5.4, back - 5.6, 0.09, 0x9aa3a5);
  // Paths between pairs of tracks, with a low lamp every 36 m on every other one
  for (let k = 1; k < r.tracks - 1; k += 2) {
    const z = (r.trackZ[k] + r.trackZ[k + 1]) / 2,
      long = Math.min(paths[k].cuts[0], paths[k + 1].cuts[0]) - 6;
    slab(-1.6, long, z - 0.75, z + 0.75, 0.13, 0xb4b9b6);
    if (k % 4 === 1)
      for (let u = 12; u < long; u += 36) {
        box(X(u), 2.9, z, 0.13, 5.8, 0.13, zinc, null, cylinder);
        box(X(u), 5.8, z, 0.3, 0.12, 1.9, zinc);
        for (const e of [-0.75, 0.75]) box(X(u), 5.72, z + e, 0.34, 0.1, 0.5, lamps);
        addLight(X(u), z, 21, false, 0.75, [X(u), 5.7, z]);
      }
  }
  // Rails of the cranes on their beam, with a stop at each end
  for (const z of r.legs) {
    slab(runway[0] - 1, runway[1] + 1, z - 0.8, z + 0.8, 0.14, concrete);
    box(X((runway[0] + runway[1]) / 2), 0.2, z, runway[1] - runway[0], 0.13, 0.17, rust);
    box(X((runway[0] + runway[1]) / 2), 0.265, z, runway[1] - runway[0], 0.02, 0.1, shine);
    for (const [u, e] of [
      [runway[0] - 0.4, 1],
      [runway[1] + 0.4, -1],
    ]) {
      box(X(u), 0.8, z, 0.7, 1.5, 1.1, red);
      box(X(u) + d * e * 0.5, 1.1, z, 0.4, 0.44, 0.44, iron);
      hazard(X(u) + d * e * 0.36, 0.5, z, 1.1, 0.5, (d * e * Math.PI) / 2, 0.04);
    }
  }
  cableWay(r);
  // Stack: the corners of each place
  const { bays, part, cranes, first } = r.yard;
  for (let j = 0; j < cranes; j++)
    for (let b = 0; b <= bays; b++) {
      const u = first + j * part + (b * part) / bays;
      if (b === bays && j < cranes - 1) continue;
      strip(X(u), z0 + 11.95, 0.12, 11.4, 0xe3e8e4).position.y = 0.08;
    }
  for (const row of [6.1, 9.05, 11.95, 14.85, 17.75])
    strip(X(first + (part * cranes) / 2), z0 + row, part * cranes, 0.1, 0xe3e8e4).position.y = 0.08;
  // Truck lanes: edges, dashes and arrows, all one way
  const [a, b] = lanes,
    mid = (a + b) / 2,
    line = (u0, u1, v, w, c) => {
      strip(X((u0 + u1) / 2), z0 + v, u1 - u0, w, c).position.y = 0.075;
    };
  for (const v of [a - 1.75, b + 2]) line(0, shut - 2, v, 0.16, yellow);
  for (let u = 4; u < shut - 6; u += 9) line(u, u + 4, mid, 0.14, white);
  for (let u = 30; u < shut - 20; u += 62)
    for (const v of lanes) {
      const x = X(u),
        z = z0 + v;
      box(x, 0.09, z, 3.6, 0.03, 0.26, white);
      for (const s of [-1, 1])
        beam([x - d * 2.2, 0.09, z], [x - d * 0.9, 0.09, z + s * 0.75], 0.2, white);
    }
  // Barrier between the lanes and the street, up to the slip roads
  const [near, far] = access
    ? [access.from, access.to].map((x) => Math.abs(x - r.end)).sort((m, n) => m - n)
    : [0, shut];
  for (let u = Math.max(14, near + 6); u < Math.min(shut - 14, far - 1); u += 3) {
    box(X(u), 0.42, z0 + 28.2, 2.85, 0.75, 0.32, concrete);
    box(X(u), 0.14, z0 + 28.2, 2.85, 0.2, 0.62, concrete);
  }
  // Tall masts on both sides, out of the way of the cranes, turned to the tracks
  const n = Math.max(2, Math.round((shut + 6) / 62));
  for (let i = 0; i <= n; i++)
    for (const [z, s] of [
      [z0 + reach + 2.1, -1],
      [r.bottom + 0.9, 1],
    ]) {
      const usual = -2 + ((shut + 2) * i) / n,
        // Those of the lanes, not on the slip roads
        at = X(s < 0 && access ? Math.min(far - 8, Math.max(near + 10, usual)) : usual),
        // Beside the way into a plot, not in it
        way =
          s > 0 &&
          around.ways.find(
            ({ points: [[u, v], to], wide }) =>
              Math.min(v, to[1]) < z + 1 &&
              Math.max(v, to[1]) > z - 1 &&
              Math.abs(u - at) < wide / 2 + 1.5,
          ),
        x = way ? way.points[0][0] + (at < way.points[0][0] ? -1 : 1) * (way.wide / 2 + 1.5) : at;
      box(x, 0.5, z, 1, 1, 1, concrete, null, cylinder);
      box(x, 13.5, z, 0.42, 27, 0.42, zinc, null, cylinder);
      box(x, 27, z, 5, 0.3, 0.3, zinc);
      box(x, 27.2, z, 2.2, 0.1, 1.2, zinc);
      for (const e of [-2, -0.7, 0.7, 2]) {
        box(x + e, 26.7, z + s * 0.4, 1, 0.5, 0.5, dark);
        box(x + e, 26.5, z + s * 0.55, 0.86, 0.12, 0.5, lamps);
      }
      addLight(x, z + s * 16, 46, false, 0.95, [x, 26.6, z + s * 0.5]);
    }
  for (let u = shut + 30; u < end; u += 44) {
    const x = X(u),
      z = r.bottom + 5;
    box(x, 9, z, 0.3, 18, 0.3, zinc, null, cylinder);
    box(x, 18, z, 2.6, 0.24, 0.6, lamps);
    addLight(x, z + 14, 42, false, 0.9, [x, 18, z]);
  }
}
// Slip roads between both ends of the truck lanes and the street that runs beside them, if there is any
function links() {
  if (!access) return;
  const { d, z, over, from, to, road } = access,
    half = 5.4, // of its asphalt, for the trucks of both lanes
    long = half * Math.SQRT2; // the same along the street
  for (const [x, e] of [
    [from, -1],
    [to, 1],
  ]) {
    // From the far edge of the lanes to the middle of the near half of the street
    const [a, b] = [lanes[1] - lanes[0] - 5.4, over - road.width / 4],
      at = (v, side) => [x + d * (e * v + side), z + v];
    polygon([at(a, -long), at(b, -long), at(b, long), at(a, long)], 0.135, asphalt);
    for (const side of [-1, 1])
      line(
        at(3, side * (long - 0.4)),
        at(over - road.width / 2 - 0.6, side * (long - 0.4)),
        yellow,
      );
    // Its arrow, and the line where the ones that leave give way
    const [u, w] = at(5.5, 0),
      h = [d * Math.SQRT1_2, e * Math.SQRT1_2];
    beam([u - 2 * h[0], 0.15, w - 2 * h[1]], [u + 1.6 * h[0], 0.15, w + 1.6 * h[1]], 0.22, white);
    for (const s of [-1, 1])
      beam(
        [u + 1.8 * h[0], 0.15, w + 1.8 * h[1]],
        [u + 0.5 * h[0] - 0.8 * s * h[1], 0.15, w + 0.5 * h[1] + 0.8 * s * h[0]],
        0.22,
        white,
      );
    if (e > 0) {
      const v = over - road.width / 2 - 0.9;
      line(at(v, 1 - long), at(v, long - 1), white, 0.45);
    }
  }
  // A line on the ground from a point to another one
  function line([x0, z0], [x1, z1], color, wide = 0.16) {
    const m = box(
      (x0 + x1) / 2,
      0.15,
      (z0 + z1) / 2,
      Math.hypot(x1 - x0, z1 - z0),
      0.02,
      wide,
      color,
    );
    m.rotation.y = Math.atan2(z0 - z1, x1 - x0);
  }
  // Over the way in, on the side of the yard
  const [u, w] = [from - d * (over - road.width / 2 + long + 3), road.at - road.width / 2 - 2.6];
  for (const s of [-3.4, 3.4]) box(u + s, 2.4, w, 0.16, 4.8, 0.16, zinc, null, cylinder);
  label(t("TERMINAL FERROVIARIA"), "box", u, 4.3, w, 7.6, 1.5, {
    back: 0x17355c,
    accent: 0xf2b632,
  });
}

const o = new T.Object3D();
// Sets instance i of a mesh at a pose, at height y and turned `turn` more
function place(m, i, p, y = 0, turn = 0) {
  o.position.set(p.x, y, p.z);
  o.rotation.y = p.angle + turn;
  o.updateMatrix();
  m.setMatrixAt(i, o.matrix);
}
// Adds a mesh with room for `count` instances and none in use
function layer(geometry, material, count, shadow = true) {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = shadow;
  m.receiveShadow = true;
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.count = 0;
  scene.add(m);
  return m;
}
// Tells the graphics card what has changed, and three.js to work out again where to look for it
function commit(m) {
  m.instanceMatrix.clearUpdateRanges();
  m.instanceMatrix.addUpdateRange(0, 16 * m.count);
  m.instanceMatrix.needsUpdate = true;
  m.boundingSphere = null;
}
// One of 20 ft, with the side that its size has in the picture
const short = () =>
  crate.clone().setAttribute("uv", crate.attributes.uv20).scale(longOf(20), 2.62, 2.44);

// Builds the yard, once and on load, and returns the same as build() in rail.js
export function railYard(r) {
  const flat = group();
  ground(r);
  tracks(r);
  links();
  flush(flat);
  // It lies on the ground, so its shadow would not be seen.
  for (const m of flat.children) m.castShadow = false;
  mainland(r);
  catenary(r);
  inspection(r);
  const light = signals(r);
  flush();
  const stops = bufferStops(r);
  const { count, cranes } = r.yard,
    trains = r.tracks + 1,
    seats = trains * count * cranes,
    total = seats + r.yard.bays * cranes * 12,
    kinds = wagonBodies.map((build) => layer(build(), tinted, trains * r.wagons * 2, false)),
    bogies = layer(bogie(), tinted, trains * r.wagons * 3, false),
    fleet = engines(haulers.map(({ name }) => name)).map(({ body, map, ...more }) => ({
      mesh: layer(body, map, trains),
      ...more,
    })),
    { up, down } = pantographs(),
    raised = layer(up, tinted, trains),
    folded = layer(down, tinted, trains),
    tails = layer(tailLamps(), tinted, trains, false),
    pullers = [...fleet.map(({ mesh }) => mesh), raised, folded, tails],
    // Containers: of 40 ft and of 20 for each carrier, reefers and tanks
    room = Math.ceil(total / 3),
    boxes = [
      [crate.clone().scale(longOf(40), 2.62, 2.44), palettes],
      [short(), palettes],
    ].flatMap(([g, skins]) => skins.map((skin) => layer(g, skin, room))),
    cold = new Map(coldLines.map((i) => [i, layer(boxes[0].geometry, reefers(i), room)])),
    tanks = layer(tank(), tinted, room),
    stores = [...boxes, ...cold.values(), tanks],
    lifts = gantries(r),
    tone = new T.Color();
  const tankPaints = [0xe3e8e8, 0xc3cacc, 0x2f5d8a, 0xe9e6dc, 0x8a3b2f],
    tankPaint = ({ n }) => tankPaints[(n >> 3) % tankPaints.length];
  // The mesh that draws a container
  const meshOf = ({ n, feet, cargo }) =>
    cargo === "tank"
      ? tanks
      : cargo === "reefer"
        ? cold.get(n % 8)
        : boxes[(n % 8) + (feet === 20 ? 8 : 0)];
  const back = r.dir < 0 ? Math.PI : 0;
  // What moves until the next change: containers as [mesh, instance, unit], and parts of wagons as
  // [mesh, instance, part, turn]
  let known = "",
    loose = [],
    rolling = [];
  const touched = new Set();

  // Puts all the containers of `list` in their meshes. `moving` has the turns of the trains that go.
  function load(list, moving) {
    for (const m of stores) m.count = 0;
    loose = [];
    for (const u of list) {
      const m = meshOf(u),
        i = m.count++;
      m.userData.inventory ??= [];
      m.userData.inventory[i] = u;
      place(m, i, u, u.y);
      if (m === tanks) m.setColorAt(i, tone.setHex(tankPaint(u)));
      if (u.crane !== undefined || u.truck !== undefined || moving.has(u.ride?.turn))
        loose.push([m, i, u]);
    }
    for (const m of stores) commit(m);
    if (tanks.instanceColor) tanks.instanceColor.needsUpdate = true;
  }
  // Puts one part of a wagon and the bogies that go with it
  function part(refs, train, b, i) {
    const { kind, u, pivot, look, wagon } = b,
      p = bodyPose(r, train, b);
    if (!p) return;
    const m = kinds[kind],
      turn = back + (look < 0 ? Math.PI : 0);
    place(m, refs[0], p, 0, turn);
    if (i) m.setColorAt(refs[0], tone.setHex(paintOf(train.turn, wagon)));
    if (!kind) return;
    // The bogie at the end that looks out, and the one that both halves share
    const at = u + train.shift;
    place(bogies, refs[1], yardPose(r, train.track, at - look * pivot, 0.9));
    if (look > 0) place(bogies, refs[2], yardPose(r, train.track, at + pivot, 0.9));
  }
  // Wagons have the two colours of the company that brings them, in groups.
  const paintOf = (turn, wagon) => fleet[haulerOf(turn)].wagons[Math.floor(wagon / 5) % 2];
  function couple(list) {
    for (const m of [...kinds, bogies]) m.count = 0;
    rolling = [];
    for (const train of list)
      for (const b of consist(r, train.turn).bodies) {
        if (b.wagon < (train.off ?? 0) || !bodyPose(r, train, b)) continue;
        const refs = [
          kinds[b.kind].count++,
          b.kind ? bogies.count++ : 0,
          b.kind && b.look > 0 ? bogies.count++ : 0,
        ];
        part(refs, train, b, true);
        if (train.moving) rolling.push([refs, b, train.turn]);
      }
    for (const m of [...kinds, bogies]) commit(m);
    for (const m of kinds) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }
  // Engines of all the trains, and the lamps at the other end. The pantograph goes up where there is a wire.
  function haul(list) {
    for (const m of pullers) m.count = 0;
    const wire = Math.abs(r.curve.x - r.end);
    for (const n of list) {
      if (n.off) continue;
      const e = yardEngine(r, n),
        [b] = consist(r, n.turn).bodies,
        p = bodyPose(r, n, b);
      if (e) {
        const own = fleet[haulerOf(n.turn)],
          out = (e.x - r.end) * r.dir > wire || e.z < r.curve.z,
          top = out ? raised : folded;
        place(own.mesh, own.mesh.count++, e);
        if (own.wire) place(top, top.count++, e);
      }
      if (p) {
        const d = r.dir * (r.yard.first + 0.45 - b.u),
          end = { x: p.x + d * Math.cos(p.angle), z: p.z - d * Math.sin(p.angle), angle: p.angle };
        place(tails, tails.count++, end, 0, back);
      }
    }
    for (const m of pullers) commit(m);
  }
  const parked = yardManual(r);
  let last = r;
  const system = {
    site: r,
    held: null, // the copy of the site of a simulated incident, while it is open
    crane: null,
    cranes: [],
    trucks: [], // those of trainTrucks() at this time
    cargo: [],
    meshes: stores,
    bodies: [...kinds, ...pullers, ...lifts.meshes],
    // The train of a turn on the open line, with the middle of its engine at X 0 and the wagons behind it,
    // as [mesh that draws the piece, X, height, angle, colour]
    stock(turn) {
      const { bodies, loads } = consist(r, turn),
        own = fleet[haulerOf(turn)],
        { first, part, cranes: parts } = r.yard,
        at = (u) => first - haulers[haulerOf(turn)].long / 2 - 0.1 - u,
        list = [
          [own.mesh, 0, 0, 0],
          [tails, at(first + part * parts - 0.45), 0, 0],
        ];
      if (own.wire) list.push([raised, 0, 0, 0]);
      for (const { kind, u, pivot, look, wagon } of bodies) {
        list.push([kinds[kind], at(u), 0, look < 0 ? 0 : Math.PI, paintOf(turn, wagon)]);
        if (!kind) continue;
        list.push([bogies, at(u - look * pivot), 0, 0]);
        if (look > 0) list.push([bogies, at(u + pivot), 0, 0]);
      }
      for (const [id, { full, u, y }] of loads.entries()) {
        const unit = yardLoad(r, turn, id),
          m = meshOf(unit);
        if (full)
          list.push([m, at(u), y, Math.PI, m === tanks ? tankPaint(unit) : undefined, id]);
      }
      return list;
    },
    // On every frame, with t in UTC seconds, or with the state of the crane that goes by hand: then
    // there is a train at rest on every track and the other cranes wait at the ends.
    update(t, manual) {
      const now = system.held ?? r,
        key = manual ? "manual" : `${yardKey(now, t)} ${trucksKey(now, t)}`;
      system.trucks = manual ? [] : trainTrucks(now, t);
      if (now !== last) known = "";
      last = now;
      stops(t, now.held?.torn);
      if (manual) {
        if (known !== key) {
          const list = r.trackZ.map((_, turn) => ({
            ...{ turn, shift: 0, moving: false },
            track: trackOf(r, turn),
          }));
          couple(list);
          haul(list);
          light(-1);
        }
        system.cargo = driveCargo(manual);
        load(system.cargo, touched);
        system.crane = { ...manual, locked: manual.load !== null };
        system.cranes = parked.parked.map((x) =>
          x === null ? system.crane : { x, z: r.trackZ[0], y: 12.6, locked: false },
        );
      } else {
        system.cranes = yardWork(now, t);
        system.crane = system.cranes[parked.own];
        const list = key === known && !rolling.length ? null : yardTrains(now, t);
        if (key !== known) {
          const moving = list.filter((n) => n.moving);
          system.cargo = [...yardCargo(now, t), ...trucksCargo(now, t)];
          load(system.cargo, new Set(moving.map((n) => n.turn)));
          couple(list);
          haul(list);
          light(moving[0]?.track ?? -1);
        } else {
          touched.clear();
          for (const [m, i, u] of loose) {
            const c = system.cranes[u.crane],
              truck = system.trucks.find((o) => o.rig === u.truck)?.pose;
            Object.assign(
              u,
              c
                ? { x: c.x, y: c.y, z: c.z }
                : truck
                  ? { x: truck.x, z: truck.z, angle: truck.angle }
                  : ridePose(
                      r,
                      list.find((n) => n.turn === u.ride.turn),
                      u.ride.id,
                    ),
            );
            place(m, i, u, u.y);
            touched.add(m);
          }
          if (list) {
            for (const [refs, b, turn] of rolling)
              part(
                refs,
                list.find((n) => n.turn === turn),
                b,
              );
            for (const m of kinds) touched.add(m);
            touched.add(bogies);
            haul(list);
          }
          for (const m of touched) commit(m);
          touched.clear();
        }
      }
      known = key;
      for (const [j, c] of system.cranes.entries()) lifts.set(j, c.x, c.z, c.y, c.locked, c.open);
      lifts.commit();
    },
  };
  system.cranes = yardWork(r, 0);
  system.crane = system.cranes[parked.own];
  return system;
}
