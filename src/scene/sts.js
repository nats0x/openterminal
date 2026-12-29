import * as T from "three";
import { hinge, mast, onBoom, stay, stayAt, stays, top } from "../model/boom.js";
import { cablePits, reelTurn } from "../model/cable.js";
import { boomAt } from "../model/calls.js";
import { inkOn } from "../model/colours.js";
import { makerNames } from "../model/makers.js";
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
  paint,
  polished,
  steel,
  strip,
  tinted,
  white,
  yellow,
} from "./kit.js";
import { addLight } from "./light.js";
import { craneColour, painted } from "./makers/colores.js";
import { quayCrane, remoteKit, remoteLamps, signals } from "./makers/quay.js";
import * as reels from "./makers/reels.js";
import { plainHouse, plainPlate, plainReel, plainRooms } from "./makers/sts-plain.js";
import { roomLamps } from "./makers/sts-rooms.js";
import { G, port, traffic } from "./plan.js";
import { craneLane, quayside } from "./quay.js";
import { lamps, r, scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const lanes = [],
  // As the plan wants them: undefined for the ones of OpenTerminal, with their driver
  made = quayCrane(G.plan.sts),
  rails = made?.rails ?? 31.3, // height of the trolley
  reel = made?.reel ?? plainReel,
  drop = reels.dropOf(reel), // X where its cable comes down
  tint = craneColour.sts,
  // Of the number at the end of the boom: Y, Z, width and height
  tip = made?.tip ?? [33.05, 48.8, 4.2, 2.1];
// The girder reaches from the yard to the hinge, and the boom from there over the water.
const back = -32.5,
  reach = 48.5;
// Beam of the fixed part, from the yard to the hinge, centred at x, y, w wide and h tall
const girder = (x, y, w, h, c) => box(x, y, (back + hinge.z) / 2, w, h, hinge.z - back - 0.2, c),
  // The same along the boom, from the hinge to its tip
  arm = (x, y, w, h, c) => box(x, y, (reach + hinge.z) / 2, w, h, reach - hinge.z - 0.2, c);
// Name of the terminal, one texture for both sides of every boom
const lettering = paint(1024, 128, (g) => {
  g.fillStyle = hex(tint);
  g.fillRect(0, 0, 1024, 128);
  g.fillStyle = inkOn(hex(tint));
  g.font = "bold 104px Arial";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.letterSpacing = "10px";
  g.fillText("OPENTERMINAL", 512, 68, 980);
});
// Stairs, walkways and motors of a crane around x = 0
function craneDetails() {
  const rail = 0xffc333;
  // Eight alternating flights on the landside leg, clear of the truck lane.
  for (const dx of [11, 14])
    for (const z of [-17.2, -12]) {
      box(dx, 17, z, 0.22, 34, 0.22, steel);
      box(dx, 1, z, 0.46, 2, 0.46, tint);
    }
  for (let f = 0; f <= 8; f++) {
    const y = 0.18 + f * 4.25,
      d = f % 2 ? -1 : 1,
      z = d === 1 ? -16.6 : -12.6;
    box(12.5, y, z, 3.35, 0.17, 1.42, steel);
    for (const dx of [11, 12.5, 14]) box(dx, y + 0.58, z - d * 0.65, 0.06, 1.17, 0.06, rail);
    for (const h of [0.58, 1.15]) box(12.5, y + h, z - d * 0.65, 3, 0.07, 0.07, rail);
    if (f === 8) break;
    const u = 12.5 - 0.72 * d;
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
  box(10.1, 34.18, -16.6, 4, 0.2, 1.4, steel);
  for (const side of [-1, 1]) {
    const u = side * 8;
    girder(u + side * 0.66, 34.68, 1.52, 0.17, steel).scale.z -= 0.1;
    for (const y of [35.34, 35.9]) girder(u + side * 1.37, y, 0.08, 0.08, rail);
    for (let z = -32; z < hinge.z; z += 2.5)
      box(u + side * 1.37, 35.3, z, 0.074, 1.26, 0.074, rail);
    for (let z = -30; z < -6; z += 6) beam([u, 32.1, z], [u, 34, z + 6], 0.2, tint);
    for (const z of [-2, -17]) {
      const foot = side * 10.8;
      box(foot, 2.1, z, 5, 0.5, 1.6, tint);
    }
    for (const z of [-23, -4]) box(u, 31.72, z, 0.97, 0.56, 1.76, steel);
    box(u, 51.73, -3, 2.4, 0.28, 2.4, steel);
    box(u, 52.3, -3, 0.43, 0.92, 0.43, 0xff3d24, null, cylinder);
    for (const z of [-4.6, -1.45])
      box(u, 49.8, z, 1.22, 0.76, 1.22, dark, null, cylinder).rotation.z = Math.PI / 2;
  }
}
// Number of a crane in a texture of its own, for its machinery house and the tip of its boom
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
// One piece of the maker of the cranes, in the colours that the settings ask for
const own = (name, build) => painted(made.kind, made.maker, name, build);
// Boards with the name of the terminal and that of who made the crane, for the beams of the portal
const boards =
  made?.maker &&
  paint(1024, 162, (g) => {
    g.fillStyle = hex(white);
    g.fillRect(0, 0, 1024, 162);
    g.fillStyle = hex(dark);
    g.textBaseline = "middle";
    g.font = "bold 84px Arial";
    g.fillText("OPENTERMINAL", 30, 84, 660);
    g.fillStyle = "#c4262b";
    g.font = "bold 54px Arial";
    g.textAlign = "right";
    g.fillText(makerNames[made.maker], 994, 86, 280);
  });
// Flat boxes of a maker, as [x, y, z, wide, high, quarter turns], in one geometry
function plaques(list, material) {
  for (const [x, y, z, w, h, turn] of list)
    box(x, y, z, w, h, 0.08, material).rotation.y = (turn * Math.PI) / 2;
  return bake();
}
// The trolley of these cranes, with its spreader and ropes, in `parent`. Returns how to move them.
export function trolley(parent = scene) {
  return hoist(rails, !made?.remote, parent, made);
}
// The glass of the lamps at those places, floodlights unless their size comes with them
function floodlights(list) {
  for (const [x, y, z, w = 0.9, h = 0.2, d = 1.2] of list) box(x, y, z, w, h, d, lamps);
  return bake();
}
// The boom is the same for every crane, drawn around x = 0 with the crane at the origin.
const parts = (() => {
  if (made?.maker)
    return [
      [own("boom", made.boom), tinted],
      [floodlights(made.lamps.boom), lamps],
    ];
  const rail = 0xffc333;
  for (const side of [-1, 1]) {
    const u = side * 8;
    arm(u, 33, 1.15, 2, tint);
    arm(u, 34.4, 0.95, 0.6, white);
    arm(u, 35.6, 0.12, 0.12, tint);
    arm(u + side * 0.66, 34.68, 1.52, 0.17, steel).scale.z -= 0.1;
    for (const y of [35.34, 35.9]) arm(u + side * 1.37, y, 0.08, 0.08, rail);
    for (let z = 3; z <= 48; z += 2.5) box(u + side * 1.37, 35.3, z, 0.074, 1.26, 0.074, rail);
    for (let z = 5; z <= 48; z += 6) box(u, 35, z, 0.12, 1.3, 0.12, tint);
    for (let z = 2; z < 40; z += 6) beam([u, 32.1, z], [u, 34, z + 6], 0.2, tint);
    for (const z of [18, 44]) box(u, 31.72, z, 0.97, 0.56, 1.76, steel);
    box(u, 33, hinge.z, 1.7, 1.5, 1.5, dark, null, cylinder).rotation.z = Math.PI / 2;
  }
  for (let z = 5; z <= 48; z += 6) box(0, 33, z, 16, 0.47, 0.4, tint);
  for (const u of [-4.7, 4.7]) arm(u, 32, 0.5, 0.75, dark);
  box(0, 33, 48, 17, 0.8, 1.5, tint);
  const body = bake();
  for (const u of [-8, 8]) for (const z of [18, 44]) box(u, 31.4, z, 0.9, 0.13, 1.5, lamps);
  const lights = bake();
  // Terminal name on both outer sides of the boom, to be read from along the quay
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
      for (const c of [-0.36, 0.36]) {
        box(x + a + b + c, 0.5, z, 0.7, 0.5, 0.7, polished, null, cylinder).rotation.x =
          Math.PI / 2;
        box(x + a + b + c, 0.5, z, 0.26, 0.58, 0.26, yellow, null, cylinder).rotation.x =
          Math.PI / 2;
      }
    }
  }
  for (const d of [-1, 1]) {
    box(x + d * 3.08, 0.95, z, 0.2, 0.6, 0.76, yellow);
    box(x + d * 3.3, 0.95, z, 0.36, 0.3, 0.3, dark);
  }
}
// All of a crane around x = 0 but its boom, its rooms, its lamps and its number, as one geometry
function tower() {
  for (const u of [-8, 8]) {
    const foot = Math.sign(u) * 10.8;
    for (const z of [-17, -2]) {
      bogies(foot, z);
      beam([foot, 2, z], [u, 32.8, z === -2 ? -3 : -15], 1.45, tint);
      box(foot - Math.sign(u) * 0.39, 6, z, 1.66, 1.1, 1.68, white);
      beam([u, 16, z], [u, 32.8, -9], 0.72, tint);
      if (u > 0) box(0, 34, z, 17.5, 1.8, 1.3, tint);
    }
    box(u, 16, -9, 1.8, 1, 17, tint);
    girder(u, 33, 1.15, 2, tint);
    girder(u, 34.4, 0.95, 0.6, white);
    beam([u, 34, -13], [u, 51, -3], 1.14, tint);
    box(u, 42, -3, 1.2, 18, 1.2, tint);
    beam([u, 50, -3], [u, 34, -31], 0.26, steel);
    for (let z = -30; z < hinge.z; z += 6) box(u, 35, z, 0.12, 1.3, 0.12, tint);
    girder(u, 35.6, 0.12, 0.12, tint);
  }
  for (let z = -31; z < hinge.z; z += 6) box(0, 33, z, 16, 0.47, 0.4, tint);
  for (const u of [-4.7, 4.7]) girder(u, 32, 0.5, 0.75, dark);
  box(0, 51, -3, 17, 1.2, 1.4, tint);
  craneDetails();
  return bake();
}
// What stands on the rails and is the same for every crane: the tower with its lamps, and the rooms
// or the boards, and the equipment of the ones without a driver
const standing = [];
if (made?.maker)
  standing.push(
    [own("tower", made.tower), tinted],
    [floodlights(made.lamps.tower), lamps],
    [plaques(made.boards, boards), boards],
  );
else
  standing.push(
    [tower(), tinted],
    [plainHouse({ body: tint }), tinted],
    [
      floodlights([
        ...roomLamps(plainRooms({ body: tint })),
        ...[-8, 8].flatMap((x) => [-23, -4].map((z) => [x, 31.4, z, 0.9, 0.13, 1.5])),
      ]),
      lamps,
    ],
  );
if (made?.remote) standing.push([remoteKit(made), tinted], [remoteLamps(made, lamps), lamps]);
// Where a crane has its number, besides the end of the boom
const numbers = plaques(made?.maker ? made.plates : [[...plainPlate, 2]], white);
// What turns of the cable reel, one metre of cable on the ground, and the cable that hangs, which bends
// towards +X
const drum = made?.maker
    ? own("reel", (paint) => reels.wheel(reel, paint))
    : reels.wheel(reel, { second: steel }),
  metre = reels.metre(),
  hanging = (() => {
    reels.fall({ ...reel, z: 0 }, 1, -drop);
    return bake();
  })();
// Where the cable of each crane at `xs` comes out of a quay `length` long from `start`
const pitsOf = (xs, start, length) => cablePits(xs, drop, start + 4, start + length - 4),
  pits = new Map(
    G.quays.flatMap(({ name, start, length }) => {
      const own = G.cranes.filter((c) => c.ship.quay === name),
        at = pitsOf(
          own.map((c) => c.x),
          start,
          length,
        );
      return own.map((c, i) => [c, at[i]]);
    }),
  );
// Puts a crane in `booms`, at x along its quay, which has to be complete before the instances below
// are made. The `pit` of its cable goes to the batch, and that to a group placed at `frame`.
// Without a berth the boom stays up.
function buildSTS(x, id, frame, berth, pit) {
  reels.pit(pit, reel.z, -reels.laid(x + drop, pit).d);
  booms.push({ id, x, frame, berth, pit, number: plate(id), up: null });
}
// What a crane has painted, from its place in G.cranes: 01 for the first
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
  craneLane(29, len - 10, G.plan.carrier?.type === "shuttle");
  // Its road goes from the first link with the terminal grid to the last one, or to 24 m from the
  // end of the quay if that is further.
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
    if (c.ship.frame.angle) buildSTS(c.x, number(i), c.ship.frame, berthOf(i), pits.get(c));
  // A quay too short for a ship has its cranes idle, without jobs.
  const outlets = pitsOf(cranes, 0, len);
  for (const [j, x] of cranes.entries()) {
    const frame = { x: ex, z: 0, angle: Math.PI / 2 };
    buildSTS(x, number(G.cranes.length + j), frame, undefined, outlets[j]);
    trolley()(ex - 9, -x, 24, false, Math.PI / 2);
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
  for (const [i, c] of own) buildSTS(c.x, number(i), frame, berthOf(i), pits.get(c));
  flush(g);
}
// Whether a spreader v metres over the water and at that height keeps the trucks out of the lane: with
// a container over it, or below the height at which it waits for the next truck
const laneTaken = (v, y, locked) => Math.abs(v + 10) < 4 && (locked || y < 22.9);
// Cranes. The ones without a slot in the traffic plan stay idle.
for (const [i, c] of G.cranes.entries()) {
  const id = number(i),
    { frame } = c.ship,
    lift = trolley();
  if (!G.stretches && !frame.angle) buildSTS(c.x, id, frame, berthOf(i), pits.get(c));
  const slot = booms.findIndex((b) => b.id === id),
    // The crane goes to x along its quay, and its trolley to `v` over the water.
    move = (x, v, y, locked, grip) => {
      const p = place(frame, x, v);
      lift(p.x, p.z, y, locked, frame.angle, grip);
      travel(slot, x);
    },
    sts = made?.remote
      ? (x, v, y, locked, grip) => {
          move(x, v, y, locked, grip);
          signal(slot, laneTaken(v, y, locked));
        }
      : move;
  const plan = traffic.cranes[i];
  if (!plan) {
    move(c.x, -9, 24, false);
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
    tag: tag(`STS-${id}`, top.x, made?.tall ?? 55, top.z),
  });
}
// The two halves of a block with two cranes share theirs.
for (const [i, b] of G.blocks.entries())
  b.tag =
    b.index === G.blocks[i - 1]?.index
      ? G.blocks[i - 1].tag
      : tag(b.name.trim(), b.cx, 21, b.cz, "block");
for (const z of G.zones) z.tag = tag(z.name.trim(), z.x, z.h + 3, z.z, "block");
flush();

// Adds instances to the terminal, never culled
const instanced = (geometry, material, count) => {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  scene.add(m);
  return m;
};
// Mesh of its own that only moves when somebody writes its matrix
const plain = (geometry, material) => {
  const m = new T.Mesh(geometry, material);
  m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
};
// The bars that hold the boom of a maker, from its mast at x = from to the boom at x = to, `long`
// times as long as usual: the stays, on one side and the other, and then the ropes
const barsOf = (long) =>
  [...made.stays, { ...made.rope, rope: true }].flatMap((s) => {
    const whole = Math.hypot(s.y - s.head.y, s.z - s.head.z),
      own = stay(s.head, s.y, hinge.z + (s.z - hinge.z) * long, s.over);
    return (s.from || s.to ? [-1, 1] : [1]).map((d) => ({
      ...s,
      ...own,
      from: d * s.from,
      half: d * (s.from + ((s.to - s.from) * s.upper) / whole), // X of the joint
      to: d * s.to,
    }));
  });
const bars = made?.maker && barsOf(1),
  // Links and ropes of a boom. Those of a maker have the ropes in a mesh of their own.
  ropes = made?.maker ? 2 : 14,
  ties = made?.maker ? 2 * (bars.length - ropes) : 0,
  arms = parts.map(([geometry, material]) => instanced(geometry, material, booms.length)),
  links = instanced(cube, mat(steel), booms.length * ropes),
  props = made?.maker && instanced(own("bar", bar), tinted, booms.length * ties),
  plates = booms.map((b) => plain(cube, b.number));
// Tie rod of one metre, stretched later to its length
function bar({ body }) {
  box(0, 0, 0, 1, 1, 1, body);
  return bake();
}
const up = new T.Vector3(0, 1, 0),
  one = new T.Vector3(1, 1, 1),
  base = new T.Matrix4(),
  turn = new T.Matrix4(),
  local = new T.Matrix4(),
  pivot = new T.Matrix4(),
  q = new T.Quaternion(),
  [p, v, size] = Array.from({ length: 3 }, () => new T.Vector3());
// Turns an instance of unit cubes into a bar between two points { y, z } of the plane of the crane,
// at x, or from x to `to` across it. `base` has to hold the place of that crane already.
function link(mesh, index, x, a, b, width = 0.26, to = x) {
  v.set(to - x, b.y - a.y, b.z - a.z);
  size.set(width, v.length(), width);
  p.set((x + to) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  local.compose(p, q.setFromUnitVectors(up, v.normalize()), size);
  mesh.setMatrixAt(index, local.premultiply(base));
}
// The stays of a boom at an angle, and the rope that holds it while it is up, from a place of
// `mesh` on. They run along the inner side of the chords, clear of the handrails. `long` is how
// many times the usual length the boom has.
function tie(mesh, first, a, long = 1) {
  // z of a point of the usual boom on one that is `long` times as long
  const out = (z) => hinge.z + (z - hinge.z) * long;
  for (const [s, x] of [-7.35, 7.35].entries()) {
    for (const [k, { z, upper }] of stays.entries()) {
      const { joint, end } = stayAt({ z: out(z), upper }, a);
      link(mesh, first + k * 4 + s * 2, x, mast, joint);
      link(mesh, first + k * 4 + s * 2 + 1, x, joint, end);
    }
    link(mesh, first + 12 + s, x * 0.93, mast, onBoom(33.2, out(41), a), 0.12);
  }
}
// The same for the boom of a maker: `list` is of barsOf(). The stays go to `mesh` from place `i` on
// and the ropes to `lines` from place `j` on.
function hold(mesh, i, lines, j, list, a) {
  for (const s of list) {
    if (s.rope) {
      link(lines, j++, s.from, s.head, onBoom(s.y, s.z, a), 0.12, s.to);
      continue;
    }
    const { joint, end } = stayAt(s, a);
    link(mesh, i++, s.from, s.head, joint, s.wide, s.half);
    link(mesh, i++, s.half, joint, end, s.wide, s.to);
  }
}
// The rest of the cranes. Each piece is one draw for all of them, but for the numbers.
const still = standing.map(([geometry, material]) => instanced(geometry, material, booms.length)),
  [drums, hung, lying] = [drum, hanging, metre].map((g) => instanced(g, tinted, booms.length)),
  labels = booms.map((b) => plain(numbers, b.number)),
  // One on each side of the crane, green or red
  lights = made?.remote ? signals(made) : [],
  disc = new T.CylinderGeometry(0.17, 0.17, 0.05, 16).rotateZ(Math.PI / 2),
  discs =
    made?.remote && instanced(disc, new T.MeshBasicMaterial({ fog: false }), booms.length * 2),
  free = new T.Color(0x20e07f),
  taken = new T.Color(0xff3326),
  // What settle() and swing() write
  below = [...still, drums, hung, lying, ...(discs ? [discs] : [])],
  above = [...arms, links, ...(props ? [props] : [])];
// Leaves in `base` the place of a crane, and asks for the shadows and for `list` to be uploaded
function stand({ frame, x }, list) {
  const at = place(frame, x, 0);
  base.compose(p.set(at.x, 0, at.z), q.setFromAxisAngle(up, at.angle), one);
  for (const m of list) m.instanceMatrix.needsUpdate = true;
  r.shadowMap.needsUpdate = true;
}
// Writes what a crane has on the rails, with the reel turned by the cable that lies up to its pit
function settle(i) {
  const b = booms[i],
    { d, x: from, y, long } = reels.laid(drop, b.pit - b.x),
    wound = reelTurn(b.pit - b.x - drop, reels.wound(reel), reel.side);
  stand(b, below);
  for (const m of still) m.setMatrixAt(i, base);
  labels[i].matrix.copy(base);
  local.makeRotationZ(wound).setPosition(reel.x, reel.y, reel.z);
  drums.setMatrixAt(i, local.premultiply(base));
  // Half a turn and not a mirror, which would show the inside of an instance
  local.makeRotationY(d < 0 ? Math.PI : 0).setPosition(drop, 0, reel.z);
  hung.setMatrixAt(i, local.premultiply(base));
  local.makeScale(long, 1, 1).setPosition(d < 0 ? from - long : from, y, reel.z);
  lying.setMatrixAt(i, local.premultiply(base));
  for (const [k, [x, h, z, side]] of lights.entries())
    discs.setMatrixAt(2 * i + k, local.makeTranslation(x + side * 0.1, h, z).premultiply(base));
}
// Writes the boom of a crane, with its number and what holds it
function swing(i) {
  const b = booms[i],
    a = b.up * top;
  stand(b, above);
  turn
    .makeTranslation(0, hinge.y, hinge.z)
    .multiply(pivot.makeRotationX(-a))
    .multiply(pivot.makeTranslation(0, -hinge.y, -hinge.z))
    .premultiply(base);
  for (const m of arms) m.setMatrixAt(i, turn);
  plates[i].matrix
    .copy(turn)
    .multiply(local.makeTranslation(0, tip[0], tip[1]))
    .multiply(local.makeScale(tip[2], tip[3], 0.12));
  if (bars) hold(props, i * ties, links, i * ropes, bars, a);
  else tie(links, i * ropes, a);
}
// Takes a crane, by its place in `booms`, to x along its quay. On every frame, and it seldom moves.
function travel(i, x) {
  if (booms[i].x === x) return;
  booms[i].x = x;
  settle(i);
  swing(i);
}
// Turns the lights of a crane red or green. On every frame.
function signal(i, busy) {
  if (booms[i].busy === busy) return;
  booms[i].busy = busy;
  for (const k of lights.keys()) discs.setColorAt(2 * i + k, busy ? taken : free);
  discs.instanceColor.needsUpdate = true;
}
// Runs on every frame, with t in seconds since 1970. It writes only the booms that have moved since
// the last one, and only then asks for new shadows. A boom without a berth stays up. A simulated
// incident may put some up with held(i, t), from 0 to 1, where i is the place in G.cranes.
export function updateBooms(t, held) {
  for (const [i, b] of booms.entries()) {
    const at = Number(b.id) - 1,
      own = b.berth ? boomAt(b.berth, t, traffic.cranes[at].calls) : 1,
      raised = held && own < 1 ? Math.max(own, held(at, t)) : own;
    if (raised === b.up) continue;
    b.up = raised;
    swing(i);
  }
}
for (const i of booms.keys()) {
  settle(i);
  if (discs) signal(i, false);
}
updateBooms(0);
// Where a crane is along its quay, by its place in G.cranes, and whether its boom is more up than
// down
export function craneNow(index) {
  const { x, up: raised } = booms.find((b) => b.id === number(index));
  return { x, up: raised > 0.5 };
}
// A crane on its own around x = 0, with a longer boom if it has to serve a row further than the
// usual ones. `raise` puts the boom at a share of the way up, and `face` is the material of its
// number, which no other one shares: who takes the crane away disposes of it and of its map.
export function crane(id, row) {
  const g = new T.Group(),
    boom = new T.Group(),
    long = Math.max(1, (row + 4 - hinge.z) / (reach - hinge.z)),
    list = bars && barsOf(long),
    lines = new T.InstancedMesh(cube, mat(steel), ropes),
    mesh = list && new T.InstancedMesh(own("bar", bar), tinted, ties),
    // Adds a piece to the part that stands or to the boom
    add = (parent, geometry, material) => {
      const m = new T.Mesh(geometry, material);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
  g.add(boom, lines);
  if (mesh) g.add(mesh);
  boom.scale.z = long;
  boom.position.set(0, hinge.y, hinge.z);
  const face = plate(id),
    end = new T.Mesh(cube, face);
  end.position.set(0, tip[0] - hinge.y, tip[1] - hinge.z);
  end.scale.set(tip[2], tip[3], 0.12);
  boom.add(end);
  add(g, numbers, face);
  for (const piece of standing) add(g, ...piece);
  for (const piece of parts) add(boom, ...piece).position.set(0, -hinge.y, -hinge.z);
  // Its reel, the cable that hangs from it, the one that lies on the ground and the pit
  const [turning, hung, lying] = [drum, hanging, metre].map((geometry) => add(g, geometry, tinted)),
    outlet = new T.Group();
  turning.position.set(reel.x, reel.y, reel.z);
  hung.position.set(drop, 0, reel.z);
  reels.pit(0, reel.z, 0);
  flush(outlet);
  g.add(outlet);
  const light = new T.MeshBasicMaterial({ color: free });
  if (made?.remote)
    for (const [x, y, z, d] of lights) add(g, disc, light).position.set(x + d * 0.1, y, z);
  for (const m of [lines, ...(mesh ? [mesh] : [])]) {
    m.castShadow = true;
    m.frustumCulled = false;
  }
  return {
    g,
    face,
    // The lights of the lane, with the spreader there
    signal: (...spreader) => light.color.copy(laneTaken(...spreader) ? taken : free),
    // With the crane at x along its quay, turns the reel and lays its cable up to `pit`, also along it
    wind(x, pit) {
      const { d, x: from, y, long } = reels.laid(drop, pit - x);
      turning.rotation.z = reelTurn(pit - x - drop, reels.wound(reel), reel.side);
      hung.scale.x = d;
      lying.position.set(from, y, reel.z);
      lying.scale.x = d * long;
      outlet.position.x = pit - x;
    },
    // From 0, down over the ship, to 1, up at 80 degrees. The stays follow the boom.
    raise(share) {
      boom.rotation.x = -share * top;
      base.identity();
      if (list) hold(mesh, 0, lines, 0, list, share * top);
      else tie(lines, 0, share * top, long);
      lines.instanceMatrix.needsUpdate = true;
      if (mesh) mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

export { lanes };
