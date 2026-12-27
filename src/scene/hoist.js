import * as T from "three";
import { rest } from "../model/sizes.js";
import { trolley } from "./gantry.js";
import { bake, box, cylinder, dark, orange, steel, tinted, white, yellow } from "./kit.js";
import { chosen, painted } from "./makers/colores.js";
import { eyes } from "./makers/sts-parts.js";
import { G } from "./plan.js";
import { scene } from "./stage.js";
import { stretch, telescopes } from "./telescope.js";

// Hoist: trolley, spreader and cables share their geometry between machines.
const crateGreen = 0x00ff91;
// Trolley of a quay crane around its origin, with the cab on the side of the water or, without a
// driver, with cameras in its place. Its frame is yellow unless the plan gives the cranes a colour.
function stsTrolley(cab = true) {
  for (const z of [-1.7, 1.7]) box(0, 0, z, 9.4, 0.9, 0.5, chosen.sts ?? yellow);
  for (const x of [-4.6, 4.6]) box(x, 0, 0, 0.6, 1, 3.96, steel);
  box(0, 0.5, 0, 9, 0.1, 3.4, steel);
  for (const x of [-4, 4]) box(x, -0.6, 0, 0.5, 0.8, 2.4, dark);
  if (!cab) {
    eyes(2.6, -0.3);
    return bake();
  }
  // Glazed cab behind the load
  box(0, -1.18, 2.9, 2.3, 2.5, 2.1, white);
  box(0, -1.4, 2.95, 2.36, 1.6, 2.16, 0x174760);
  for (const a of [-1.15, 0, 1.15]) box(a, -1.4, 4.02, 0.08, 1.7, 0.08, white);
  box(0, 0.12, 2.9, 2.6, 0.2, 2.5, steel);
  box(0, -2.5, 2.9, 2.5, 0.16, 2.3, dark);
  return bake();
}
const heads = [
  trolley(true, chosen.yard),
  stsTrolley(),
  trolley(false, chosen.yard),
  stsTrolley(false),
];
// Spreader with its twistlocks and its lamps, which turn and go green when it is locked. The ropes
// take it by its headblock or, without one, by four ears at `ears`, [x, z] from its middle. `boxes`
// puts two on it, and `marked` the marks that the camera of the trolley follows. It is drawn open
// for 40 ft and with the four twistlocks of the middle out, as for two of 20: telescopes() closes
// it.
function spreader(locked, { ears, boxes, marked } = {}) {
  // Telescopic frame, end beams, twistlocks and headblock
  box(0, 1.72, 0, 5.4, 0.5, 1.5, yellow);
  box(0, 1.74, 0, 0.8, 0.44, 2.44, yellow);
  for (const a of [-0.24, 0.24])
    for (const b of [-1.06, 1.06])
      box(a, 1.435, b, 0.3, 0.25, 0.3, dark).rotation.y = locked ? Math.PI / 2 : 0;
  for (const b of [-0.45, 0.45]) box(0, 1.68, b, 11.7, 0.34, 0.32, yellow);
  for (const a of [-5.8, 5.8]) {
    box(a, 1.63, 0, 0.46, 0.5, 2.44, yellow);
    for (const b of [-1.06, 1.06]) {
      box(a, 1.435, b, 0.42, 0.25, 0.3, dark).rotation.y = locked ? Math.PI / 2 : 0;
      box(a + Math.sign(a) * 0.3, 1.62, b, 0.16, 0.5, 0.42, dark);
    }
  }
  if (boxes) for (const a of [-0.8, 0.8]) box(a, 2.4, 0, 1, 0.9, 1, steel);
  if (ears)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box(a * ears[0], 2.12, b * ears[1], 0.5, 0.35, 0.1, dark);
  else {
    box(0, 2.15, 0, 3.6, 0.42, 1.1, dark);
    for (const a of [-1.3, 1.3])
      box(a, 2.5, 0, 0.85, 0.5, 0.85, steel, null, cylinder).rotation.x = Math.PI / 2;
  }
  for (const b of [-0.78, 0.78]) box(2.4, 2.05, b, 0.3, 0.18, 0.1, locked ? crateGreen : orange);
  if (marked) {
    box(0, 2.44, 0, 0.7, 0.16, 0.5, white);
    for (const a of [-0.24, 0, 0.24])
      for (const b of [-0.15, 0.15]) box(a, 2.53, b, 0.1, 0.03, 0.1, dark, null, cylinder);
  }
  return bake();
}
const spreaders = [false, true].map((locked) => spreader(locked)),
  marked = [false, true].map((locked) => spreader(locked, { marked: true }));
for (const a of [-1.3, 1.3]) for (const b of [-0.4, 0.4]) box(a, -0.5, b, 0.07, 1, 0.07, dark);
const cables = bake();
const o = new T.Object3D(),
  // One for each crane, the three of a side berth without a ship and the one of the trains
  room = G.blocks.length + G.cranes.length + 4;
// Takes a place among the instances of a piece in `parent`, one draw call for all of them, and
// returns how to set it. With 0 of width it is not seen. `opens` is for the spreaders, which also
// take how open they are.
function piece(geometry, parent, opens = false) {
  let m = parent.children.find((c) => (c.userData.source ?? c.geometry) === geometry);
  if (!m) {
    const count = parent === scene ? room : 1;
    m = opens ? telescopes(geometry, count) : new T.InstancedMesh(geometry, tinted, count);
    m.count = 0;
    m.castShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(m);
  }
  const i = m.count++;
  return (x, y, z, angle, wide = 1, tall = wide, grip = undefined) => {
    if (grip) stretch(m, i, grip);
    o.position.set(x, y, z);
    o.rotation.y = angle;
    o.scale.set(wide, tall, wide);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.instanceMatrix.needsUpdate = true;
  };
}
// Adds a trolley, a spreader and its cables to `parent`, the terminal or the crane of the cargo view
// that carries them, and returns how to move them. `height` is that of the trolley: above 25 m it is
// the one of a quay crane, and `cab` only counts for the others. `crane` is that of craneOf() or
// quayCrane(), when it has a maker or no driver.
function hoist(height, cab = true, parent = scene, crane = null) {
  // A piece of that maker, built only once
  const own = (name, build) => painted(crane.kind, crane.maker, name, build);
  const head = piece(
      crane?.maker
        ? own(`trolley ${cab}`, (paint) => crane.trolley(paint, cab))
        : heads[height > 25 ? (crane?.remote ? 3 : 1) : cab ? 0 : 2],
      parent,
    ),
    [open, closed] = (crane?.remote ? marked : spreaders).map((geo, i) =>
      piece(
        crane?.spreader ? own(`spreader ${i}`, () => spreader(i > 0, crane.spreader)) : geo,
        parent,
        true,
      ),
    ),
    wire = piece(crane?.maker ? own("ropes", crane.ropes.build) : cables, parent),
    // The trolley of the portal cranes rides above their girders, and its drums with it.
    drum = height + (crane?.maker ? crane.ropes.top : height > 25 ? 0 : 3.6),
    // From the centre of the container up to where the ropes end
    low = crane?.spreader ? 2.2 : 2.5;
  // Mind the order: x, z and then y, the height of the centre of the container that hangs. `grip`
  // is any state of the model that has `open` and `twin`. It runs on every frame for each crane
  // that moves.
  return (x, z, y, locked, angle = 0, grip = rest) => {
    head(x, height, z, angle);
    open(x, y, z, angle, locked ? 0 : 1, undefined, grip);
    closed(x, y, z, angle, locked ? 1 : 0, undefined, grip);
    wire(x, drum, z, angle, 1, drum - y - low);
  };
}

export { hoist };
