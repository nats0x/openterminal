import * as T from "three";
import { tugsAt } from "../model/calls.js";
import { bake, box, cylinder, dark, steel, tinted, white } from "./kit.js";
import { port } from "./plan.js";
import { scene } from "./stage.js";

// Harbour tug with its bow towards +X: fendered hull, wheelhouse, funnels and mast.
function tug() {
  box(-0.6, -0.2, 0, 12.6, 2.6, 5.6, 0x16324a);
  box(6.1, -0.1, 0, 2.6, 2.4, 3.8, 0x16324a);
  box(-0.4, 1.2, 0, 13, 0.35, 5.8, 0x9c3a2a);
  for (let z = -2.4; z <= 2.5; z += 1.2) box(6.6, 0.4, z, 1.6, 1.5, 1, dark, null, cylinder);
  for (let x = -6; x <= 5; x += 1.8)
    for (const z of [-2.9, 2.9])
      box(x, 0.5, z, 1.3, 0.45, 1.3, dark, null, cylinder).rotation.x = Math.PI / 2;
  box(0.4, 2.5, 0, 6.4, 2.4, 4.2, white);
  box(1.1, 4.6, 0, 4, 1.9, 3.6, 0x1b3a4d);
  box(1.1, 5.7, 0, 4.5, 0.3, 4, white);
  box(1.1, 7.4, 0, 0.18, 3.2, 0.18, steel);
  box(1.1, 7.6, 0, 0.18, 0.18, 1.8, steel);
  for (const z of [-1.3, 1.3]) box(-2, 4.4, z, 1.1, 2.6, 0.9, 0xe2531d);
  box(-4.6, 1.9, 0, 1.5, 1.1, 1.8, steel, null, cylinder).rotation.x = Math.PI / 2;
  return bake();
}
// Two per berth, and two more for the last one when it is on Muelle 2.
const count = port.berths.reduce((n, b) => n + tugsAt(port, b, 0).length, 0),
  tugs = new T.InstancedMesh(tug(), tinted, count);
tugs.castShadow = tugs.receiveShadow = true;
tugs.frustumCulled = false;
tugs.instanceMatrix.setUsage(T.DynamicDrawUsage);
scene.add(tugs);
const o = new T.Object3D();
export function updateTugs(t) {
  for (const b of port.berths)
    for (const [k, p] of tugsAt(port, b, t).entries()) {
      const i = b.index * 2 + k;
      o.position.set(p.x, -2.1 + 0.08 * Math.sin(t * 1.6 + i), p.z);
      // The bow faces the ship.
      o.rotation.set(0.015 * Math.sin(t * 1.3 + i), Math.PI / 2 + p.angle, 0);
      o.updateMatrix();
      tugs.setMatrixAt(i, o.matrix);
    }
  tugs.instanceMatrix.needsUpdate = true;
}
