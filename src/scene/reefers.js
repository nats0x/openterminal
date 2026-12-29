// Racks of the blocks and the zones of reefers. Each one stands between two bays, with a platform for
// every tier where somebody plugs them in and a lamp for every plug, which says whether it has power.
import * as T from "three";
import { within } from "../model/motion.js";
import { plug, plugAt, roofLamps, roofOf, rowsOf, visitAt, workerAt } from "../model/reefer.js";
import { gantries } from "./blocks.js";
import { crate } from "./containers.js";
import { bake, beam, box, cube, cylinder, tinted } from "./kit.js";
import { addLight } from "./light.js";
import { lamps, scene, skyLight } from "./stage.js";
import { coldZones } from "./zones.js";

const plate = 0xffffff, // takes the colour of the instance
  galva = 0xaab4b8,
  both = [-1, 1],
  tier = 2.64,
  // Floor of the platform of a tier
  floorAt = (k) => k * tier + 0.16,
  // Metres between two rows
  pitch = (b) => b.step ?? 3;
// What the lamp of each state of a plug looks like
const tones = [];
tones[plug.free] = 0x3d4a52;
tones[plug.on] = 0x18d27b;
tones[plug.off] = 0xff3326;
tones[plug.out] = 0xffb020;

// Everything below stands in the frame of a yard crane: the truck lane at z = 0, the rows towards -Z
// and the rack along them, centred on x = 0. Row 0 is 6.5 m from the lane.
const rowAt = (b, k) => -6.5 - pitch(b) * k,
  // Where the rack begins: the edge of the lane, or further out with rows of reefers in its place
  frontOf = (b) => -2.98 + pitch(b) * b.fore,
  stairsOf = (b) => frontOf(b) - 0.47, // middle of the flights, which climb towards +X
  landingOf = (b) => frontOf(b) - 1.52, // middle of the way from the stairs to the first row
  // The rows of a rack, from the stairs
  rowsIn = (b) => Array.from({ length: rowsOf(b) }, (_, i) => i - b.fore);
function rack(b, tiers) {
  const { rows } = b,
    step = pitch(b),
    front = frontOf(b),
    stairs = stairsOf(b),
    landing = landingOf(b),
    edge = landing + 0.55,
    end = rowAt(b, rows - 0.5),
    mid = (edge + end) / 2,
    long = edge - end,
    top = roofOf({ tiers });
  box(0, 0.05, (end + front) / 2 + 0.04, 2.7, 0.1, front + 0.08 - end, 0xb4bab5);
  // Frames of two columns, one between each row and the next and one by the stairs
  for (const z of [edge - 0.08, ...Array.from({ length: rowsOf(b) }, (_, i) => end + step * i)]) {
    for (const d of both) box(d, top / 2, z, 0.14, top, 0.14, plate);
    for (let k = 1; k <= tiers; k++)
      box(0, k < tiers ? floorAt(k) - 0.14 : top - 0.08, z, 2, 0.16, 0.1, plate);
  }
  for (let k = 0; k < tiers; k++) {
    const y = floorAt(k),
      s = k % 2 ? 1 : -1;
    beam([-0.95 * s, y, end], [0.95 * s, Math.min(y + tier, top) - 0.2, end], 0.07, plate);
    for (const d of both)
      for (const h of [0.55, 1.1]) box(d * 0.97, y + h, mid, 0.05, 0.05, long, galva);
    if (!k) continue;
    box(0, y - 0.03, mid, 1.86, 0.06, long, galva);
    for (const d of both) box(d, y - 0.08, mid, 0.08, 0.2, long, plate);
    // Landing, with its rails, and the flight that comes up from the tier below
    box(0, y - 0.03, landing, 2.76, 0.06, 1.1, galva);
    for (const h of [0.55, 1.1]) {
      box(0, y + h, edge, 1.5, 0.05, 0.05, galva);
      for (const d of both) box(d * 1.36, y + h, (stairs + landing) / 2, 0.05, 0.05, 2, galva);
    }
    const from = y - tier;
    box(1.24, y - 0.03, stairs, 0.28, 0.06, 0.9, galva);
    for (const z of both) {
      beam([-1.2, from, stairs + z * 0.4], [1.1, y, stairs + z * 0.4], 0.1, plate);
      beam([-1.2, from + 1, stairs + z * 0.42], [1.1, y + 1, stairs + z * 0.42], 0.05, galva);
    }
    for (let i = 1; i < 10; i++)
      box(-1.2 + 0.23 * i, from + (tier * i) / 10, stairs, 0.25, 0.04, 0.76, galva);
  }
  const high = floorAt(tiers - 1) + 1.1;
  for (const d of both) box(d * 1.36, high / 2, front, 0.1, high, 0.1, plate);
  // Switchboard behind the last row
  box(0, 1.2, end - 0.34, 1.7, 2.1, 0.46, 0xdfe4e4);
  for (const x of [-0.28, 0.28]) box(x, 1.2, end - 0.575, 0.02, 2, 0.02, 0x59666d);
  box(0.56, 1.6, end - 0.575, 0.26, 0.26, 0.02, 0xf2b51d);
  for (const d of both) {
    // Tilted boards for the lamps, to be read from above
    box(
      d * 0.55,
      top + 0.12,
      rowAt(b, (rows - 1 - b.fore) / 2),
      1.1,
      0.07,
      step * rowsOf(b),
      0x26323a,
    ).rotation.z = -d * tilt;
    for (const r of rowsIn(b))
      for (let k = 0; k < tiers; k++) {
        const z = rowAt(b, r) + d * 1.1;
        box(d * 0.84, floorAt(k) + 1.2, z, 0.16, 0.42, 0.34, 0xe3e8e8);
        box(d * 0.84, floorAt(k) + 0.93, z, 0.12, 0.14, 0.12, 0xc4262b);
      }
  }
  return bake();
}
const tilt = 0.35;
// Lights under the platforms
function strips(b, tiers) {
  for (let k = 1; k <= tiers; k++)
    for (const r of rowsIn(b))
      box(0, Math.min(floorAt(k), roofOf({ tiers })) - 0.18, rowAt(b, r), 0.12, 0.05, 1.5, lamps);
  return bake();
}
// Cable from the machinery on +X to its socket, from the floor of a tier and the middle of a row.
// Half a turn gives the one of the other side.
function cable() {
  const from = [1.4, 0.72, -0.35],
    to = [0.84, 0.84, 1.1],
    // Point of the cable at a fraction u, which sags in the middle
    at = (u) =>
      from.map((v, i) => v + (to[i] - v) * u - (i === 1 ? Math.sin(u * Math.PI) * 0.5 : 0));
  for (let i = 0; i < 5; i++) beam(at(i / 5), at((i + 1) / 5), 0.07, 0x15191c);
  return bake();
}
// Somebody 1.78 m tall with a vest and a helmet, who looks to +Z
function person() {
  for (const e of both) {
    box(e * 0.11, 0.42, 0, 0.17, 0.84, 0.2, 0x26384d);
    box(e * 0.28, 1.12, 0.08, 0.12, 0.56, 0.15, 0xff7a1a);
  }
  box(0, 1.13, 0, 0.44, 0.6, 0.26, 0xff7a1a);
  box(0, 1.06, 0, 0.45, 0.07, 0.27, 0xe9f06a);
  box(0, 1.55, 0, 0.2, 0.22, 0.22, 0xc99474);
  box(0, 1.7, 0, 0.29, 0.15, 0.31, 0xf4f6f4, null, cylinder);
  return bake();
}

export const stores = [...gantries, ...coldZones].filter((b) => b.racks?.length),
  o = new T.Object3D(),
  color = new T.Color(),
  hidden = new T.Matrix4().makeScale(0, 0, 0);
// Mesh with as many copies of a geometry as places there are
function copies(geometry, material, places, shadow = true) {
  const m = new T.InstancedMesh(geometry, material, places.length);
  for (const [i, place] of places.entries()) m.setMatrixAt(i, place);
  m.castShadow = m.receiveShadow = shadow;
  m.frustumCulled = false;
  scene.add(m);
  return m;
}
// Point x, y, z of the frame of a rack, turned `spin` around Y and tilted, as a matrix of the scene
function spot(frame, x, y, z, spin = 0, lean = 0, size = [1, 1, 1]) {
  o.position.set(x, y, z);
  o.rotation.set(0, spin, lean);
  o.scale.set(...size);
  o.updateMatrix();
  return new T.Matrix4().multiplyMatrices(frame, o.matrix);
}
// One for each rack, with the place of its first plug among all of them
const towers = [],
  plugs = [];
for (const b of stores)
  for (const [i, r] of b.racks.entries()) {
    const p = b.at(r.u, b.lane);
    o.position.set(p.x, 0, p.z);
    o.rotation.set(0, b.frame.angle + (b.dir < 0 ? 0 : Math.PI), 0);
    o.scale.set(1, 1, 1);
    o.updateMatrix();
    const frame = o.matrix.clone();
    towers.push({ b, rack: i, tiers: r.tiers, frame, first: plugs.length });
    for (const bay of r.bays) {
      // Side of the rack where the bay is, in its frame
      const d = (b.bays[bay] > r.u ? 1 : -1) * (b.dir < 0 ? 1 : -1);
      for (const row of rowsIn(b))
        for (let k = 0; k < r.tiers; k++)
          plugs.push({ b, tiers: r.tiers, frame, bay, row, tier: k, d });
    }
    const middle = b.at(r.u, b.rowZ((b.rows - 1 - b.fore) / 2));
    addLight(middle.x, middle.z, 9, false, 0.2);
  }
// Each kind of rack is one draw call, whatever blocks it stands in.
const kinds = Map.groupBy(towers, ({ b, tiers }) => `${b.rows} ${b.fore} ${tiers} ${pitch(b)}`);
for (const list of kinds.values()) {
  const [{ b, tiers }] = list,
    places = list.map((r) => r.frame),
    m = copies(rack(b, tiers), tinted, places);
  for (const i of places.keys()) m.setColorAt(i, color.setHex(0x3f7fb8));
  copies(strips(b, tiers), lamps, places, false);
}
// Lamps, unlit: one over each socket, one for each plug on the boards and one in front of each rack,
// which is red while there is somebody in it.
const bright = new T.MeshBasicMaterial({ fog: false, toneMapped: false });
// Place of the lamp next to each plug
const socketAt = ({ b, row, tier: k, d }) => [d * 0.84, floorAt(k) + 1.56, rowAt(b, row) + d * 1.1],
  // Place of its lamp on the board of the roof
  boardAt = ({ b, tiers, row, tier: k, d }) => [
    d * 0.56,
    roofOf({ tiers }) + 0.17,
    rowAt(b, row) + (k - (tiers - 1) / 2) * (2.6 / tiers),
  ],
  // Place of the lamp at the front of the rack
  frontAt = ({ b, tiers }) => [1.36, floorAt(tiers - 1) + 1.3, frontOf(b)];
const lights =
  plugs.length &&
  copies(
    cube,
    bright,
    [
      ...plugs.map((p) => spot(p.frame, ...socketAt(p), 0, 0, [0.2, 0.2, 0.34])),
      ...plugs.map((p) =>
        spot(p.frame, ...boardAt(p), 0, -p.d * tilt, [0.86, 0.06, 1.9 / p.tiers]),
      ),
      ...towers.map((r) => spot(r.frame, ...frontAt(r), 0, 0, [0.3, 0.42, 0.3])),
    ],
    false,
  );
// Halo of each lamp, in the same order. It is faint by day.
const halos = new T.BufferGeometry();
const glow = new T.Points(
  halos,
  new T.ShaderMaterial({
    uniforms: { day: skyLight.day },
    vertexShader: `attribute vec3 tone;varying vec3 vTone;
void main(){vTone=tone;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
gl_PointSize=clamp(2600./-p.z,5.,90.);}`,
    fragmentShader: `uniform float day;varying vec3 vTone;
void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
gl_FragColor=vec4(vTone*pow(1.-d,2.)*mix(1.,.25,day),1.);}`,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
if (plugs.length) {
  const points = [
    ...plugs.map((p) => [p.frame, socketAt(p)]),
    ...plugs.map((p) => [p.frame, boardAt(p)]),
    ...towers.map((r) => [r.frame, frontAt(r)]),
  ].flatMap(([frame, at]) => new T.Vector3(...at).applyMatrix4(frame).toArray());
  halos.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  halos.setAttribute("tone", new T.Float32BufferAttribute(new Float32Array(points.length), 3));
  glow.frustumCulled = false;
  scene.add(glow);
}
// Lights lamp i with a colour. A dark one has no halo.
function shine(i, tone, halo = true) {
  lights.setColorAt(i, color.setHex(tone));
  lights.instanceColor.needsUpdate = true;
  halos.attributes.tone.setXYZ(i, ...(halo ? color.toArray() : [0, 0, 0]));
  halos.attributes.tone.needsUpdate = true;
}
const cords =
    plugs.length &&
    copies(
      cable(),
      tinted,
      plugs.map(() => hidden),
      false,
    ),
  // Place of the cable of a plug
  cordAt = ({ frame, b, row, tier: k, d }) =>
    spot(frame, 0, floorAt(k), rowAt(b, row), d < 0 ? Math.PI : 0),
  people =
    plugs.length &&
    copies(
      person(),
      tinted,
      stores.map(() => hidden),
    );

// Number of a row of a bay among all of a block
const cellOf = (b, bay, row) => bay * rowsOf(b) + row + b.fore;
// Third containers that the cranes have left in a block or are about to take, by block, as the bay and
// the row in one number. Nobody plugs them in while the crane works over them.
const loose = new Map();
// Looks for those containers again.
function look() {
  for (const b of stores) loose.set(b, new Set());
  for (const m of scene.children) {
    if (m.geometry !== crate || !m.visible || Math.abs(m.position.y - 6.66) > 0.01) continue;
    for (const b of gantries) {
      if (!loose.has(b)) continue;
      const { x, z } = within(b.frame, m.position),
        bay = b.bays.findIndex((u) => Math.abs(u - x) < 1),
        row = ((z - b.lane) * b.dir - 6.5) / 3;
      if (bay >= 0 && Math.abs(row - Math.round(row)) < 0.1)
        loose.get(b).add(cellOf(b, bay, Math.round(row)));
    }
  }
}
// What a plug says at second t. `levels` counts the containers at rest in each row of a bay.
function stateOf({ b, bay, row, tier: k }, rack, t) {
  const i = cellOf(b, bay, row);
  if (k < b.levels[i]) return plugAt(t, b, rack, bay, row, k);
  return k === 2 && loose.get(b).has(i) ? plug.out : plug.free;
}
// What each plug says now, and after them whether there is somebody in each rack
const states = new Uint8Array(plugs.length + towers.length).fill(255);
// Writes the lamps and the cables of a rack that have changed
function refresh({ b, rack, tiers, first }, i, t) {
  const n = b.racks[rack].bays.length * rowsOf(b) * tiers;
  for (let j = first; j < first + n; j++) {
    const s = stateOf(plugs[j], rack, t);
    if (s === states[j]) continue;
    states[j] = s;
    for (const lamp of [j, plugs.length + j]) shine(lamp, tones[s], s !== plug.free);
    cords.setMatrixAt(j, s === plug.on || s === plug.off ? cordAt(plugs[j]) : hidden);
    cords.instanceMatrix.needsUpdate = true;
  }
  const busy = visitAt(t, b)?.rack === rack;
  if (Number(busy) === states[plugs.length + i]) return;
  states[plugs.length + i] = busy;
  shine(2 * plugs.length + i, busy ? tones[plug.off] : tones[plug.free], busy);
}
// Place of whoever plugs in on the rack where they are, as a matrix
function standing({ side, row, tier: k }, { b, rack, frame }) {
  const { bays, u } = b.racks[rack],
    [stairs, landing] = [stairsOf(b), landingOf(b)],
    d = (b.bays[bays[side] ?? bays[0]] > u ? 1 : -1) * (b.dir < 0 ? 1 : -1),
    on = Math.floor(k),
    up = k - on; // of the flight that they are climbing
  if (up) {
    // From the landing to the foot of the flight, up it and out to the next landing
    const go = Math.min(1, Math.max(0, (up - 0.2) / 0.6)),
      near = Math.min(1, 5 * Math.min(up, 1 - up));
    return spot(
      frame,
      (2.4 * go - 1.2) * near,
      floorAt(on + go),
      landing + (stairs - landing) * near,
      side ? -Math.PI / 2 : Math.PI / 2,
    );
  }
  // They look where they go, to the last row and back, and turn to each container on the way.
  const close = Math.max(0, 1 - 3 * Math.abs(row - Math.round(row)));
  return spot(
    frame,
    0,
    floorAt(on),
    row < -b.fore ? landing + (rowAt(b, -b.fore) - landing) * (row + b.fore + 1) : rowAt(b, row),
    side ? (d * close * Math.PI) / 2 : Math.PI - (d * close * Math.PI) / 2,
  );
}
let next = 0,
  before = Number.NEGATIVE_INFINITY;
// Runs on every frame, with t in UTC seconds. It goes over one rack each time, or over all of them
// when the clock jumps.
export function updateReefers(t) {
  if (!towers.length) return;
  const jump = Math.abs(t - before) > 5;
  before = t;
  if (jump || !next) look();
  for (const [i, r] of towers.entries()) if (jump || i === next) refresh(r, i, t);
  next = (next + 1) % towers.length;
  for (const [i, b] of stores.entries()) {
    const w = workerAt(t, b);
    people.setMatrixAt(
      i,
      w
        ? standing(
            w,
            towers.find((r) => r.b === b && r.rack === w.rack),
          )
        : hidden,
    );
  }
  people.instanceMatrix.needsUpdate = true;
}
// Racks as [b, u, height], for the camera that follows a machine
export const rackTops = towers.map((r) => [r.b, r.b.racks[r.rack].u, roofOf(r) + roofLamps]);
