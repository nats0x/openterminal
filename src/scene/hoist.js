import * as T from "three";
import { trolley } from "./gantry.js";
import { bake, box, cylinder, dark, orange, steel, tinted, white, yellow } from "./kit.js";
import { scene } from "./stage.js";

// Hoist: trolley, spreader and cables share their geometry between machines.
const crateGreen = 0x00ff91;
function stsTrolley() {
  for (const z of [-1.7, 1.7]) box(0, 0, z, 9.4, 0.9, 0.5, yellow);
  for (const x of [-4.6, 4.6]) box(x, 0, 0, 0.6, 1, 3.9, steel);
  box(0, 0.5, 0, 9, 0.1, 3.4, steel);
  for (const x of [-4, 4]) box(x, -0.6, 0, 0.5, 0.8, 2.4, dark);
  // Glazed cab behind the load
  box(0, -1.18, 2.9, 2.3, 2.5, 2.1, white);
  box(0, -1.4, 2.95, 2.36, 1.6, 2.16, 0x174760);
  for (const a of [-1.14, 0, 1.14]) box(a, -1.4, 4.02, 0.08, 1.7, 0.08, white);
  box(0, 0.12, 2.9, 2.6, 0.2, 2.5, steel);
  box(0, -2.5, 2.9, 2.5, 0.16, 2.3, dark);
  return bake();
}
const heads = [trolley(), stsTrolley(), trolley(false)];
const spreaders = [false, true].map((locked) => {
  // Telescopic frame, end beams, twistlocks and headblock
  box(0, 1.72, 0, 6.4, 0.5, 1.5, yellow);
  for (const b of [-0.45, 0.45]) box(0, 1.68, b, 11.7, 0.34, 0.32, yellow);
  for (const a of [-5.8, 5.8]) {
    box(a, 1.63, 0, 0.46, 0.5, 2.44, yellow);
    for (const b of [-1.06, 1.06]) {
      box(a, 1.435, b, 0.46, 0.25, 0.3, dark).rotation.y = locked ? Math.PI / 2 : 0;
      box(a + Math.sign(a) * 0.3, 1.62, b, 0.16, 0.5, 0.42, dark);
    }
  }
  box(0, 2.15, 0, 3.6, 0.42, 1.1, dark);
  for (const a of [-1.3, 1.3])
    box(a, 2.5, 0, 0.85, 0.5, 0.85, steel, null, cylinder).rotation.x = Math.PI / 2;
  for (const b of [-0.78, 0.78]) box(2.4, 2.05, b, 0.3, 0.18, 0.1, locked ? crateGreen : orange);
  return bake();
});
for (const a of [-1.3, 1.3]) for (const b of [-0.4, 0.4]) box(a, -0.5, b, 0.07, 1, 0.07, dark);
const cables = bake();
function hoist(height, cab = true) {
  const parts = [heads[height > 25 ? 1 : cab ? 0 : 2], spreaders[0], cables].map((geo) => {
    const m = new T.Mesh(geo, tinted);
    m.castShadow = true;
    scene.add(m);
    return m;
  });
  // The trolley of the portal cranes rides above their girders, and its drums with it.
  const [head, spreader, wire] = parts,
    drum = height > 25 ? height : height + 3.6;
  return (x, z, y, locked, angle = 0) => {
    spreader.geometry = spreaders[locked ? 1 : 0];
    head.position.set(x, height, z);
    wire.position.set(x, drum, z);
    wire.scale.y = drum - y - 2.5;
    spreader.position.set(x, y, z);
    for (const m of parts) m.rotation.y = angle;
  };
}

export { hoist };
