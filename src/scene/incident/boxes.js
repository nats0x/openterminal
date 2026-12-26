// The containers of an incident, without the name of any carrier, and those of the scene of which they
// take the place while it is open.
import * as T from "three";
import { longOf } from "../../model/sizes.js";
import { crate, palettes, skins } from "../containers.js";
import { vessels } from "../ships.js";
import { scene } from "../stage.js";

const o = new T.Object3D(),
  tone = new T.Color();
// Opens some containers, { feet, color, at(t) }, with the pose { x, y, z, q } or null. `hides` says
// what they take the place of: `stowed`, the points of the `ship`, and `load`, the box of a cycle of a
// lane, that is drawn plain where the scene has it. frame() needs the lanes of the scene.
export function boxes(list, { ship, stowed = [], load } = {}) {
  const skin = skins(undefined),
    count = list.length + (load ? 1 : 0),
    mesh = new T.InstancedMesh(crate, skin, count);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  for (const [i, { color }] of [...list, ...(load ? [load] : [])].entries())
    mesh.setColorAt(i, tone.set(color));
  scene.add(mesh);
  const put = (i, visible) => {
    if (!visible) o.scale.setScalar(0);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  };
  // The ship on which something is hidden, with what it takes to give it back
  let seen = null;
  function conceal() {
    const v = vessels.find((o) => o.ship === ship);
    if (seen?.v === v) return;
    seen = v && { v, was: [], signs: [] };
    if (!v) return;
    for (const m of v.cargo.children) {
      const { array } = m.instanceMatrix;
      for (let i = 0; i < array.length; i += 16)
        if (
          stowed.some(
            (p) =>
              Math.abs(array[i + 12] - p.x) < 0.1 &&
              Math.abs(array[i + 13] - p.y) < 0.1 &&
              Math.abs(array[i + 14] - p.z) < 0.1,
          )
        ) {
          seen.was.push([m, i, array.slice(i, i + 12)]);
          array.fill(0, i, i + 12);
          m.instanceMatrix.needsUpdate = true;
        }
    }
    // Neither the name of the carrier nor that of the ship
    v.body.traverse((m) => {
      if (m.material?.map && !palettes.includes(m.material) && m.visible) seen.signs.push(m);
    });
    for (const m of seen.signs) m.visible = false;
  }
  function reveal() {
    if (!seen || !vessels.includes(seen.v)) return;
    for (const [m, i, values] of seen.was) {
      m.instanceMatrix.array.set(values, i);
      m.instanceMatrix.needsUpdate = true;
    }
    for (const m of seen.signs) m.visible = true;
  }
  return {
    frame(t, lanes) {
      if (ship) conceal();
      for (const [i, b] of list.entries()) {
        const p = b.at(t);
        if (p) {
          o.position.set(p.x, p.y, p.z);
          o.quaternion.set(...p.q);
          o.scale.set(longOf(b.feet), 2.62, 2.44);
        }
        put(i, p);
      }
      if (load) {
        const m = lanes[load.lane]?.cargo.get(load.cycle);
        if (m) {
          o.position.copy(m.position);
          o.quaternion.copy(m.quaternion);
          o.scale.copy(m.scale);
          m.visible = false;
        }
        put(list.length, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    close() {
      reveal();
      scene.remove(mesh);
      mesh.dispose();
      skin.map.dispose();
      skin.dispose();
    },
  };
}
