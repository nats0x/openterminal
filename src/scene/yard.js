import * as T from "three";
import { gateUnit } from "../model/history.ts";
import { code, stationRtg, yardAt } from "../model/sim.js";
import { kingpin, stationTrucks, wheelbase } from "../model/traffic.js";

const ivory = 0xe6eced,
  red = 0xd84232,
  orange = 0xf5b123;
export const truckColors = [ivory, red, 0x18989d, 0x2074bb, orange];
export const roadColors = [
  ivory,
  0x1f4e8c,
  red,
  0xf1f3f1,
  0x2f6b4f,
  0x3a4148,
  orange,
  0x18989d,
  0x7c1f2c,
  0x9fb0ba,
];
const chassisColors = [0x2b343b, 0xa8322a, 0x274a78, 0x68757d];
// Tractors with their trailers. Those of the terminal and those of the road have their own
// models, which take turns. One draw call for each trailer, one or two for each tractor
// and one for all the front wheels, which steer.
export function fleet({ scene, tinted, terminal, road, steered, count }) {
  const layer = (geometry, material, size = count) => {
    const m = new T.InstancedMesh(geometry, material, size);
    m.count = 0;
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);
    m.userData.owners = [];
    scene.add(m);
    return m;
  };
  const wheels = layer(steered, tinted, 2 * count),
    [ours, theirs] = [terminal, road].map(({ cabs, trailers }) => ({
      used: 0,
      cabs: cabs.map((c) => {
        const parts = [layer(c.body, tinted)];
        if (c.map) {
          parts.push(layer(c.geometry, c.map));
          parts[1].castShadow = false;
        }
        return parts;
      }),
      trailers: trailers.map((t) => ({ mesh: layer(t.geometry, tinted), reefer: t.reefer })),
    }));
  const meshes = [ours, theirs].flatMap((k) => [
      ...k.cabs.map(([body]) => body),
      ...k.trailers.map((t) => t.mesh),
    ]),
    all = [wheels, ...[ours, theirs].flatMap((k) => k.cabs.flatMap((c) => c.slice(1))), ...meshes];
  const o = new T.Object3D(),
    tractor = new T.Matrix4(),
    wheel = new T.Matrix4(),
    colour = new T.Color(),
    hidden = new T.Matrix4().makeScale(0, 0, 0),
    rigs = [];
  // Next free instance of a mesh
  const take = (mesh, owner, color) => {
    mesh.userData.owners.push(owner);
    mesh.setMatrixAt(mesh.count, hidden);
    if (color !== undefined) mesh.setColorAt(mesh.count, colour.setHex(color));
    return [mesh, mesh.count++];
  };
  const put = ([mesh, i], matrix) => mesh.setMatrixAt(i, matrix);
  return {
    meshes,
    ownerOf: (mesh, instance) => mesh.userData.owners[instance],
    // A truck of the terminal, or one that comes by road
    add(owner, color, visitor) {
      const kind = visitor ? theirs : ours,
        n = kind.used++,
        { mesh, reefer } = kind.trailers[n % kind.trailers.length];
      rigs.push({
        reefer,
        // Only the body takes the colour of the fleet, not the lamps and the grille.
        cab: kind.cabs[n % kind.cabs.length].map((m, k) => take(m, owner, k ? undefined : color)),
        trailer: take(mesh, owner, visitor ? chassisColors[(n >> 2) % 4] : color),
        wheels: [1, -1].map((side) => [side, take(wheels, owner, 0xffffff)]),
      });
      return rigs.length - 1;
    },
    reefer: (i) => rigs[i].reefer,
    set(i, p) {
      const { cab, trailer, wheels } = rigs[i];
      if (!p) {
        for (const part of [...cab, trailer, ...wheels.map((w) => w[1])]) put(part, hidden);
        return;
      }
      o.position.set(p.x, 0, p.z);
      o.rotation.y = p.angle;
      o.updateMatrix();
      put(trailer, o.matrix);
      o.position.x -= kingpin * Math.cos(p.angle);
      o.position.z += kingpin * Math.sin(p.angle);
      o.rotation.y += p.hitch || 0;
      o.updateMatrix();
      tractor.copy(o.matrix);
      for (const part of cab) put(part, tractor);
      for (const [side, part] of wheels) {
        // The rim faces outwards on both sides.
        wheel.makeRotationY((p.steer || 0) + (side < 0 ? Math.PI : 0));
        wheel.setPosition(-wheelbase, 0.66, side * 1.07);
        put(part, wheel.premultiply(tractor));
      }
    },
    commit() {
      for (const m of all) {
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
  reefers,
  storage,
}) {
  const pickables = [];
  const stations = plans.map((plan, i) => {
    const { block } = plan,
      id = block.name.trim();
    const rigs = Array.from({ length: plan.trucks }, (_, k) =>
      trucks.add({ station: i }, roadColors[(3 * i + k) % roadColors.length], true),
    );
    const make = () => {
      const m = container(0, 0, 0, 0, scene);
      pickables.push(m);
      return m;
    };
    const loads = rigs.map(make),
      placed = Array.from({ length: 5 }, make);
    const point = tag(`RTG-${id}`, block.x, 21, block.lane, "rtg");
    const wrap = (n, k) => ((n % k) + k) % k,
      along = block.heading > 0 ? Math.PI : 0;
    function put(mesh, turn, x, y, z, angle, area, tier, truck) {
      const n = gateUnit(turn, i);
      // The trailers with a generator bring reefers.
      mesh.material = trucks.reefer(rigs[wrap(turn, rigs.length)])
        ? reefers(n % 8)
        : palettes[n % 8];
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
          along,
          locked ? `RTG-${id}` : id,
          3,
          locked,
        );
      if (storage.visible)
        for (let k = 0; k < slot; k++)
          put(placed[k], cycle - slot + k, block.x, 6.66, block.rowZ(4 - k), along, id, 3);
      station.number = station.load ? code(station.load.userData.details.n) : "";
      station.line = station.load ? station.load.userData.details.n % 8 : 0;
    };
    return station;
  });
  return { stations, pickables };
}
