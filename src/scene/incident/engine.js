// The engines of an incident, without the colours or the name of any company
import * as T from "three";
import { engines } from "../locos.js";
import { fill, high, low } from "../operators.js";
import { scene } from "../stage.js";

const pale = "#dfe3e2",
  band = "#c9502b",
  // As those of operators.js
  livery = {
    kind: 335,
    roof: 0x8d989f,
    wagons: [],
    side(g, details) {
      fill(g, pale, -11, low, 11, high);
      fill(g, band, -11, low, 11, 1.5);
      details();
    },
    front(g, details) {
      fill(g, pale, -1.6, low, 1.6, high);
      fill(g, band, -1.6, low, 1.6, 1.9);
      details();
    },
  };
let made;
// Opens some engines, each one a function that gives its pose at t, or null when it is not seen
export function haulers(list) {
  made ??= engines([livery])[0];
  const mesh = new T.InstancedMesh(made.body, made.map, list.length),
    o = new T.Object3D();
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    frame(t) {
      mesh.count = 0;
      for (const at of list) {
        const p = at(t);
        if (!p) continue;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set(p.roll, p.angle, p.pitch, "YXZ");
        o.updateMatrix();
        mesh.setMatrixAt(mesh.count++, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
    },
    close() {
      scene.remove(mesh);
      mesh.dispose();
    },
  };
}
