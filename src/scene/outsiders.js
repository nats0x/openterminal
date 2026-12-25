// The machines whose position comes from outside, each one with the shape of its type.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { prefixes } from "../model/sim.js";
import { kingpin, wheelbase } from "../model/traffic.js";
import { machinery } from "./carriers.js";
import { container, skins } from "./containers.js";
import { portal } from "./gantry.js";
import { hoist } from "./hoist.js";
import { box, cylinder, tinted } from "./kit.js";
import { carrierOf } from "./makers/carriers.js";
import { craneColour } from "./makers/colores.js";
import { emptyHandler, reachStacker, topHandler } from "./makers/lifts.js";
import { G } from "./plan.js";
import { scene } from "./stage.js";
import { crane, trolley } from "./sts.js";
import { tractors } from "./tractors.js";
import { carts, steered } from "./trailers.js";

// A copy of what bake() gives with its white parts in a colour, and moved along X
function dye(geometry, colour, x = 0) {
  const g = geometry.clone().translate(x, 0, 0),
    { color } = g.attributes,
    c = new T.Color(colour);
  for (let i = 0; i < color.count; i++) if (color.getW(i)) color.setXYZW(i, c.r, c.g, c.b, 0);
  return g;
}
const truck = {
  kind: "truck",
  maker: "ours",
  axles: [],
  // A terminal tractor with its trailer, in one piece
  body: () =>
    mergeGeometries([
      dye(tractors[0].body, 0xe6eced, -kingpin),
      dye(carts[0].geometry, 0x2b343b),
      ...[1, -1].map((side) =>
        steered
          .clone()
          .rotateY(side < 0 ? Math.PI : 0)
          .translate(-kingpin - wheelbase, 0.66, side * 1.07),
      ),
    ]),
};
const portals = new Map(); // on tyres and on rails, built once
// A yard crane of OpenTerminal in g, with its hoist. The origin is in the middle of its legs.
function yardCrane(g, onRails) {
  if (!portals.has(onRails))
    portals.set(onRails, dye(portal([6, -21.6], onRails), craneColour.rtg));
  const inner = new T.Group(),
    body = new T.Mesh(portals.get(onRails), tinted);
  body.castShadow = body.receiveShadow = true;
  inner.position.z = 7.8;
  inner.add(body);
  g.add(inner);
  hoist(15.6, !onRails, inner)(0, -9.5, 9, false);
}
// The quay crane of the terminal, over the water, with the origin in the middle of its legs
function quay(g, id) {
  const { g: whole, raise, face } = crane(id, 0);
  g.userData.face = face;
  raise(0);
  whole.position.z = 9.5;
  trolley(whole)(0, 15, 24, false);
  g.add(whole);
}
// The maker of the plan for its kind of carrier, or else another one
const carrier = (type, maker) =>
  carrierOf(G.plan.carrier?.type === type ? G.plan.carrier : { type, maker });
// By type, as TIC 4.0 names it:
// machine: what machinery() draws, or build(g, id) what it puts in a group
// load: where it holds a container, as [x, y, z, turn], with the front to -X
// top: height of its label, size: times that its ring is bigger, still: it has no front to follow
const kinds = {
  __proto__: null, // or a type like "constructor" would find something
  SHC: { machine: carrier("shuttle", "kalmar"), load: [0, 1.88], top: 13 },
  AGV: { machine: carrier("agv", "konecranes"), load: [0, 3.21], top: 7 },
  SC: { machine: carrierOf({ type: "straddle", maker: "kalmar" }), load: [0, 1.88], top: 18.5 },
  TT: { machine: truck, load: [0, 2.76], top: 7 },
  RS: { machine: reachStacker, load: [...reachStacker.hold, 0, Math.PI / 2], top: 9 },
  TH: { machine: topHandler, load: [...topHandler.hold, 0, Math.PI / 2], top: 11 },
  ECH: { machine: emptyHandler, load: [...emptyHandler.hold, 0, Math.PI / 2], top: 15 },
  // In the frame of the crane, which looks to the water with its front to +Z
  STS: { build: quay, load: [0, 24, 24.5], top: 57, size: 1.6, still: true, turn: -Math.PI / 2 },
  // Each one draws its crane in g.
  RTG: { build: (g) => yardCrane(g, false), load: [0, 9, -1.7], top: 22, size: 1.9, still: true },
  RMG: { build: (g) => yardCrane(g, true), load: [0, 9, -1.7], top: 22, size: 1.9, still: true },
  ASC: { build: (g) => yardCrane(g, true), load: [0, 9, -1.7], top: 22, size: 1.9, still: true },
};
// Without a type, a purple post
const post = {
  // Builds the post in g.
  build: (g) => box(0, 2, 0, 3, 4, 3, 0x763ad1, g, cylinder),
  load: [0, 5.4],
  top: 9,
};
// How a type is drawn. One that nobody knows is a post.
export const kindOf = (type) => kinds[type] ?? post;

// What the card calls each type
export const typeNames = {
  __proto__: null,
  STS: "STS",
  RTG: "RTG",
  RMG: "RMG",
  ASC: "ASC",
  SC: "Straddle carrier",
  RS: "Reach stacker",
  TH: "Carretilla para llenos",
  ECH: "Carretilla para vacíos",
  TT: "Camión de la terminal",
  SHC: "Shuttle carrier",
  AGV: "AGV",
};
const pools = new Map();
// Machines of a type that are instances: those that nobody uses are kept for the next one
function poolOf(type) {
  if (!pools.has(type))
    pools.set(type, { fleet: machinery(kinds[type].machine, 100), free: [], users: [] });
  return pools.get(type);
}
// Puts a unit from outside in the scene, hidden until set(). `unit` has `id` and `type`.
export function outsider(unit) {
  const { machine, build, load: hold, turn = 0 } = kindOf(unit.type),
    pool = machine && poolOf(unit.type),
    i = pool && (pool.free.pop() ?? pool.fleet.add({ type: unit.type })),
    g = new T.Group();
  let held = null,
    number = null;
  if (pool) pool.users[i] = unit;
  else build(g, unit.id);
  g.visible = false;
  g.userData.unit = unit;
  scene.add(g);
  // Takes its container off and frees its number.
  const empty = () => {
    if (!held) return;
    g.remove(held);
    held.material.map.dispose();
    held.material.dispose();
    held = null;
  };
  return {
    // Moves it to a pose, with `run` as in the model, and the number of the container that it
    // carries. Without a pose it is hidden.
    set(pose, load) {
      pool?.fleet.set(i, pose && { ...pose, y: hold[1], steer: 0 });
      g.visible = Boolean(pose);
      if (!pose) return;
      g.position.set(pose.x, 0, pose.z);
      g.rotation.y = pose.angle + turn;
      if (number === load) return;
      number = load;
      empty();
      if (!load) return;
      const [x, y, z = 0, across = 0] = hold;
      held = container(x, y, z, 0, g);
      held.rotation.y = across;
      // In the colours of its line, when its letters are those of one of them
      const line = prefixes.indexOf(load.slice(0, 4));
      held.material = skins(line < 0 ? undefined : line, load);
    },
    // Takes the machine off the scene, with everything that was only its own.
    remove() {
      empty();
      scene.remove(g);
      if (pool) {
        pool.fleet.set(i, null);
        pool.users[i] = null;
        pool.free.push(i);
        return;
      }
      g.traverse((m) => m.isInstancedMesh && m.dispose());
      g.userData.face?.map.dispose();
      g.userData.face?.dispose();
    },
  };
}
// What a click looks at, and the unit of what it finds, or undefined
export function outside() {
  const list = [...pools.values()].flatMap((p) => p.fleet.meshes);
  for (const o of scene.children)
    if (o.visible && o.userData.unit) o.traverse((m) => m.isMesh && list.push(m));
  return list;
}
// The machine that a click has found, or nothing
export function unitAt(object, instance) {
  const type = object.userData.owners?.[instance]?.type;
  if (type) return pools.get(type).users[instance];
  for (let o = object; o; o = o.parent) if (o.userData.unit) return o.userData.unit;
}
// Uploads the instances, once a frame
export const commitOutsiders = () => {
  for (const p of pools.values()) p.fleet.commit();
};
