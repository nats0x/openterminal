import * as T from "three";
import { gateUnit } from "../model/history.ts";
import { code, stationRtg, yardAt } from "../model/sim.js";
import { stationTrucks } from "../model/traffic.js";

const dark = 0x203445,
  tire = 0x121c25,
  ivory = 0xe6eced,
  red = 0xd84232,
  steel = 0x677c88,
  paintwork = 0xffffff; // replaced by the colour of each instance
export const truckColors = [ivory, red, 0x18989d, 0x2074bb, 0xf5b123];
export function vehicle({ box, cylinder, bake }) {
  box(0, 1.26, 0, 12.7, 0.38, 2.52, steel);
  for (const s of [-1, 1]) box(6.39, 1.17, s, 0.14, 0.21, 0.4, red);
  const wheels = (list) => {
    for (const s of [-1, 1])
      for (const x of list) {
        box(x, 0.66, s * 1.08, 1.15, 0.42, 1.15, tire, null, cylinder).rotation.x = Math.PI / 2;
        box(x, 0.66, s * 1.31, 0.59, 0.07, 0.59, steel, null, cylinder).rotation.x = Math.PI / 2;
      }
  };
  wheels([3, 4.25, 5.5]);
  const trailer = bake();
  // Measured from the kingpin.
  box(-2, 1, 0, 5, 0.44, 2.36, dark);
  box(-3.1, 2.09, 0, 2.8, 2.95, 2.48, paintwork);
  box(-3.3, 2.8, 0, 2.48, 1.12, 2.52, 0x193848);
  box(-3.1, 3.55, 0, 2.8, 0.34, 2.55, paintwork);
  box(-3.5, 3.84, 0, 1.5, 0.25, 1.94, ivory);
  box(-4.53, 1.33, 0, 0.1, 0.79, 1.5, dark);
  for (const s of [-1, 1]) {
    box(-4.48, 1, s * 0.99, 0.2, 0.29, 0.43, 0xffffbf);
    box(-4, 2.8, s * 1.38, 0.22, 0.52, 0.18, dark);
  }
  wheels([-3.45, -0.7, 0.55]);
  return { trailer, cab: bake() };
}
// All trucks share two draw calls.
export function fleet({ scene, tinted, parts, count }) {
  const meshes = [parts.trailer, parts.cab].map((geo) => {
    const m = new T.InstancedMesh(geo, tinted, count);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(m);
    return m;
  });
  const o = new T.Object3D(),
    colour = new T.Color(),
    hidden = new T.Matrix4().makeScale(0, 0, 0),
    owners = [];
  let used = 0;
  return {
    meshes,
    owners,
    add(owner, color) {
      const i = used++;
      owners.push(owner);
      for (const m of meshes) m.setColorAt(i, colour.setHex(color));
      this.set(i, null);
      return i;
    },
    set(i, p) {
      if (!p) {
        for (const m of meshes) m.setMatrixAt(i, hidden);
        return;
      }
      o.position.set(p.x, 0, p.z);
      o.rotation.y = p.angle;
      o.updateMatrix();
      meshes[0].setMatrixAt(i, o.matrix);
      o.position.x -= 5 * Math.cos(p.angle);
      o.position.z += 5 * Math.sin(p.angle);
      o.rotation.y += p.hitch || 0;
      o.updateMatrix();
      meshes[1].setMatrixAt(i, o.matrix);
    },
    commit() {
      for (const m of meshes) {
        m.count = used;
        m.instanceMatrix.needsUpdate = true;
        m.boundingSphere = null;
      }
    },
  };
}
// Blocks served by road trucks.
export function yardSystem({
  G,
  stations: plans,
  trucks,
  machines,
  tag,
  scene,
  container,
  palettes,
  storage,
}) {
  const pickables = [];
  const stations = plans.map((plan, i) => {
    const { block } = plan,
      id = block.name.trim();
    const rigs = Array.from({ length: plan.trucks }, (_, k) =>
      trucks.add({ station: i }, truckColors[(i + k) % 5]),
    );
    const make = () => {
      const m = container(0, 0, 0, 0, scene);
      pickables.push(m);
      return m;
    };
    const loads = rigs.map(make),
      placed = Array.from({ length: 5 }, make);
    const point = tag(`RTG-${id}`, block.x, 21, block.lane, "rtg");
    const wrap = (n, k) => ((n % k) + k) % k;
    function put(mesh, turn, x, y, z, angle, area, tier, truck) {
      const n = gateUnit(turn, i);
      mesh.material = palettes[n % 8];
      mesh.position.set(x, y, z);
      mesh.rotation.y = angle;
      mesh.visible = true;
      if (mesh.userData.details?.n !== n)
        mesh.userData.details = {
          position: mesh.position,
          rotation: mesh.rotation,
        };
      Object.assign(mesh.userData.details, { n, area, tier, truck });
      return mesh;
    }
    const station = { ...plan, id, point, rigs, x: block.x, z: block.lane };
    station.update = (t) => {
      const e = t + plan.phase,
        state = yardAt(e, plan.period);
      station.state = state;
      const { s, slot, cycle, locked, height, trolley } = state;
      const crane = stationRtg(e, plan.period, block.stops);
      machines.get(block)(crane);
      point.pos.x = block.x + crane.dx;
      if (crane.away) state.stage = "Reordenando";
      for (const m of [...loads, ...placed]) m.visible = false;
      for (const r of rigs) trucks.set(r, null);
      station.waiting = 0;
      station.load = null;
      for (const { turn, e: own, pose } of stationTrucks(plan, t)) {
        const k = wrap(turn, rigs.length);
        trucks.set(rigs[k], pose);
        if (own >= 15) continue;
        const near = Math.abs(pose.z - block.lane) < 0.5;
        if (turn > cycle && near) station.waiting++;
        put(
          loads[k],
          turn,
          pose.x,
          2.76,
          pose.z,
          pose.angle,
          near ? `Cola de ${id}` : `Camión hacia ${id}`,
          1,
          true,
        );
        if (turn === cycle) station.load = loads[k];
      }
      if (s >= 15)
        station.load = put(
          placed[slot],
          cycle,
          block.x,
          locked ? height : 6.66,
          block.lane + block.dir * (locked ? trolley : 18.5 - 3 * slot),
          0,
          locked ? `RTG-${id}` : id,
          3,
          locked,
        );
      if (storage.visible)
        for (let k = 0; k < slot; k++)
          put(placed[k], cycle - slot + k, block.x, 6.66, block.rowZ(4 - k), 0, id, 3);
      station.number = station.load ? code(station.load.userData.details.n) : "";
      station.line = station.load ? station.load.userData.details.n % 8 : 0;
    };
    return station;
  });
  return { stations, pickables };
}
