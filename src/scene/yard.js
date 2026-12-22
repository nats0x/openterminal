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
// and one for all the front wheels, which steer. Doubles add a dolly and a second trailer.
export function fleet({ scene, tinted, terminal, road, steered, dolly, count }) {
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
    dollies = layer(dolly, tinted),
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
    all = [
      wheels,
      dollies,
      ...[ours, theirs].flatMap((k) => k.cabs.flatMap((c) => c.slice(1))),
      ...meshes,
    ];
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
  // Places a trailer and leaves in o the frame of what pulls it
  function couple(p, trailer, front) {
    o.position.set(p.x, 0, p.z);
    o.rotation.y = p.angle;
    o.updateMatrix();
    put(trailer, o.matrix);
    o.position.x -= kingpin * Math.cos(p.angle);
    o.position.z += kingpin * Math.sin(p.angle);
    o.rotation.y += p.hitch || 0;
    o.updateMatrix();
    if (front) put(front, o.matrix);
  }
  return {
    meshes,
    ownerOf: (mesh, instance) => mesh.userData.owners[instance],
    // Where a truck is now, or null out of sight
    poseOf: (i) => rigs[i].pose,
    // A truck of the terminal, or one that comes by road
    add(who, color, visitor, double) {
      const kind = visitor ? theirs : ours,
        n = kind.used++,
        { mesh, reefer } = kind.trailers[n % kind.trailers.length],
        paint = visitor ? chassisColors[(n >> 2) % 4] : color,
        owner = who && { ...who, rig: rigs.length };
      rigs.push({
        reefer,
        // Only the body takes the colour of the fleet, not the lamps and the grille.
        cab: kind.cabs[n % kind.cabs.length].map((m, k) => take(m, owner, k ? undefined : color)),
        trailer: take(mesh, owner, paint),
        rear: double && [take(mesh, owner, paint), take(dollies, owner, paint)],
        wheels: [1, -1].map((side) => [side, take(wheels, owner, 0xffffff)]),
      });
      return rigs.length - 1;
    },
    reefer: (i) => rigs[i].reefer,
    set(i, p) {
      const { cab, trailer, rear, wheels } = rigs[i];
      rigs[i].pose = p;
      if (!p) {
        for (const part of [...cab, trailer, ...(rear || []), ...wheels.map((w) => w[1])])
          put(part, hidden);
        return;
      }
      if (rear) couple(p.rear, ...rear);
      couple(p, trailer);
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
    const { block, boxes } = plan,
      id = block.name.trim();
    const rigs = Array.from({ length: plan.trucks }, (_, k) =>
      trucks.add({ station: i }, roadColors[(3 * i + k) % roadColors.length], true, boxes === 2),
    );
    const make = () => {
      const m = container(0, 0, 0, 0, scene);
      pickables.push(m);
      return m;
    };
    const loads = Array.from({ length: boxes * rigs.length }, make),
      placed = Array.from({ length: 5 }, make);
    const point = tag(`RTG-${id}`, block.wx, 21, block.wz, "rtg");
    const wrap = (n, k) => ((n % k) + k) % k,
      rigOf = (turn) => rigs[wrap(Math.floor(turn / boxes), rigs.length)],
      along = block.frame.angle + (block.heading > 0 ? Math.PI : 0);
    function put(mesh, turn, x, y, z, angle, area, tier, truck) {
      const n = gateUnit(turn, i);
      // The trailers with a generator bring reefers.
      mesh.material = trucks.reefer(rigOf(turn)) ? reefers(n % 8) : palettes[n % 8];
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
    const station = { ...plan, id, point, rigs, x: block.wx, z: block.wz };
    station.update = (t) => {
      const e = t + plan.phase,
        state = yardAt(e, plan.period);
      station.state = state;
      const { s, slot, cycle, locked, height, trolley } = state;
      const crane = stationRtg(e, plan.period, block.stops);
      machines.get(block)(crane);
      const over = block.at(block.x + crane.dx, block.lane);
      point.pos.x = over.x;
      point.pos.z = over.z;
      if (crane.away) state.stage = "Reordenando";
      for (const m of [...loads, ...placed]) m.visible = false;
      for (const r of rigs) trucks.set(r, null);
      station.waiting = 0;
      station.load = null;
      const onRoad = stationTrucks(plan, t);
      for (const { turn, pose } of onRoad) trucks.set(rigOf(turn), pose);
      // The second trailer carries the container of the next turn.
      const full = onRoad.flatMap(({ turn, e, pose }) => [
        { turn, own: e, pose },
        ...(pose.rear ? [{ turn: turn + 1, own: e - plan.period, pose: pose.rear }] : []),
      ]);
      for (const { turn, own, pose } of full) {
        if (own >= 15) continue;
        const k = wrap(turn, loads.length);
        const near = Math.abs((block.turn ? pose.x : pose.z) - block.lane) < 0.5;
        if (turn > cycle && near && !(turn % boxes)) station.waiting++;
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
      const spot = block.at(block.x, block.lane + block.dir * (locked ? trolley : 18.5 - 3 * slot));
      if (s >= 15)
        station.load = put(
          placed[slot],
          cycle,
          spot.x,
          locked ? height : 6.66,
          spot.z,
          along,
          locked ? `RTG-${id}` : id,
          3,
          locked,
        );
      if (storage.visible)
        for (let k = 0; k < slot; k++) {
          const { x, z } = block.at(block.x, block.rowZ(4 - k));
          put(placed[k], cycle - slot + k, x, 6.66, z, along, id, 3);
        }
      station.number = station.load ? code(station.load.userData.details.n) : "";
      station.line = station.load ? station.load.userData.details.n % 8 : 0;
    };
    return station;
  });
  return { stations, pickables };
}
