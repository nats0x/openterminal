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

// Every container block has its RTG.
const count = Math.max(1, gantries.length);
const rtgs = new T.InstancedMesh(portal([6, -21.6]), tinted, count);
rtgs.castShadow = rtgs.receiveShadow = true;
for (const x of [-7.28, 7.28])
  for (const z of [2.5, -9.5, -17.5]) box(x, 15.82, z, 0.6, 0.14, 0.9, lamps);
const lights = new T.InstancedMesh(bake(), lamps, count);
for (const m of [rtgs, lights]) {
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
}
const o = new T.Object3D();
const machines = new Map(
  gantries.map((b, i) => {
    rtgs.setColorAt(i, new T.Color(orange));
    const signs = [
      [7.35, 0],
      [-22.95, Math.PI],
    ].map(([z, turn]) =>
      sign(
        b.name.trim(),
        b.x,
        16.75,
        b.lane - b.dir * z,
        5.4,
        1.15,
        0x17303f,
        white,
        b.dir < 0 ? turn : turn + Math.PI,
        scene,
      ),
    );
    const boxes = b.stops.map((_, k) => container(0, 0, 0, (i * 3 + k * 5) % 8, scene)),
      lift = hoist(15.6);
    b.craneX = b.x;
    // Draws one state of the crane, as given by the model.
    const move = ({ dx, trolley, height, locked, moved }) => {
      const x = b.x + dx;
      b.craneX = x;
      o.position.set(x, 0, b.lane);
      // The model has its stacks on -Z. Mirrored rows turn it round.
      o.rotation.y = b.dir < 0 ? 0 : Math.PI;
      o.updateMatrix();
      for (const m of [rtgs, lights]) {
        m.setMatrixAt(i, o.matrix);
        m.instanceMatrix.needsUpdate = true;
      }
      for (const s of signs) s.position.x = x;
      lift(x, b.lane + b.dir * trolley, height, locked);
      moved.forEach((m, k) => {
        boxes[k].position.set(b.x + m.dx, m.y, b.lane + b.dir * m.row);
        boxes[k].visible = m.held || storage.visible;
      });
    };
    return [b, move];
  }),
);
scene.add(rtgs, lights);
flush();
const working = new Set([...lanes.map((l) => l.block), ...traffic.stations.map((s) => s.block)]);
const idle = gantries.filter((b) => !working.has(b));
function updateIdle(t) {
  for (const [i, b] of idle.entries())
    machines.get(b)(idleRtg(t + ((i * 61) % cycleSeconds), b.stops));
}

export { machines, updateIdle };
