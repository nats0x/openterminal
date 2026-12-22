import * as T from "three";
import { cycleSeconds, idleRtg } from "../model/sim.js";
import { gantries } from "./blocks.js";
import { container, storage } from "./containers.js";
import { portal } from "./gantry.js";
import { hoist } from "./hoist.js";
import { bake, box, flush, orange, sign, tinted, white } from "./kit.js";
import { traffic } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { lanes } from "./sts.js";

// Every container block has its yard crane: as wide as its rows, on tyres or, when it is
// automatic, on rails. The ones without a driver on board have no cab.
const kinds = new Map();
for (const b of gantries) {
  const auto = b.mode === "auto",
    key = `${b.rows}${auto}`;
  if (!kinds.has(key)) kinds.set(key, { rows: b.rows, auto, list: [] });
  kinds.get(key).list.push(b);
}
const o = new T.Object3D(),
  meshes = new Map();
for (const { rows, auto, list } of kinds.values()) {
  const back = -6.6 - 3 * rows;
  const bodies = new T.InstancedMesh(portal([6, back], auto), tinted, list.length);
  bodies.castShadow = bodies.receiveShadow = true;
  for (const x of [-7.28, 7.28])
    for (const z of [2.5, back + 12.1, back + 4.1]) box(x, 15.82, z, 0.6, 0.14, 0.9, lamps);
  const lights = new T.InstancedMesh(bake(), lamps, list.length);
  for (const m of [bodies, lights]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  }
  for (const [i, b] of list.entries()) {
    bodies.setColorAt(i, new T.Color(orange));
    meshes.set(b, [[bodies, lights], i]);
  }
  scene.add(bodies, lights);
}
const machines = new Map(
  gantries.map((b, i) => {
    const { angle } = b.frame,
      [parts, index] = meshes.get(b);
    const signs = [
      [7.35, 0],
      [-7.95 - 3 * b.rows, Math.PI],
    ].map(([z, turn]) => {
      const m = sign(
        b.name.trim(),
        0,
        16.75,
        0,
        5.4,
        1.15,
        0x17303f,
        white,
        angle + (b.dir < 0 ? turn : turn + Math.PI),
        scene,
      );
      return [m, b.lane - b.dir * z];
    });
    const boxes = b.stops.map((_, k) => container(0, 0, 0, (i * 3 + k * 5) % 8, scene)),
      lift = hoist(15.6, b.mode === "manual");
    b.craneX = b.x;
    // Draws one state of the crane, as given by the model.
    const move = ({ dx, trolley, height, locked, moved }) => {
      const x = b.x + dx,
        at = b.at(x, b.lane);
      b.craneX = x;
      o.position.set(at.x, 0, at.z);
      // The model has its stacks on -Z. Mirrored rows turn it round.
      o.rotation.y = angle + (b.dir < 0 ? 0 : Math.PI);
      o.updateMatrix();
      for (const m of parts) {
        m.setMatrixAt(index, o.matrix);
        m.instanceMatrix.needsUpdate = true;
      }
      for (const [s, v] of signs) {
        const p = b.at(x, v);
        s.position.x = p.x;
        s.position.z = p.z;
      }
      const head = b.at(x, b.lane + b.dir * trolley);
      lift(head.x, head.z, height, locked, angle);
      moved.forEach((m, k) => {
        const p = b.at(b.x + m.dx, b.lane + b.dir * m.row);
        boxes[k].position.set(p.x, m.y, p.z);
        boxes[k].rotation.y = angle;
        boxes[k].visible = m.held || storage.visible;
      });
    };
    return [b, move];
  }),
);
flush();
const working = new Set([...lanes.map((l) => l.block), ...traffic.stations.map((s) => s.block)]);
const idle = gantries.filter((b) => !working.has(b));
function updateIdle(t) {
  for (const [i, b] of idle.entries())
    machines.get(b)(idleRtg(t + ((i * 61) % cycleSeconds), b.stops));
}

export { machines, updateIdle };
