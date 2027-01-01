import * as T from "three";
import { gateMate, gateUnit } from "../model/history.ts";
import { classAt } from "../model/imo.js";
import { isCold } from "../model/reefer.js";
import { brought, stationRtg, takes, unitText, yardAt, yardCrane } from "../model/sim.js";
import { half, longOf, sizeOf } from "../model/sizes.js";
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
// Tractors with their trailers. Those of the terminal and those of the road have their own models,
// which take turns, and the road also has a `short` trailer of 20 ft. One draw call per model of
// trailer, one or two per model of tractor, one for the dollies and one for the front wheels, which
// steer. `count` is the trailers: a double has two.
export function fleet({ scene, tinted, terminal, road, steered, dolly, count }) {
  // Adds a mesh with room for `size` instances and none in use yet. `owners` keeps whose each one
  // is, in the same order, for ownerOf().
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
  // The front wheels of all the trucks, the dollies and the models of each kind of truck, which
  // take turns. `used` counts the trucks of a kind.
  const wheels = layer(steered, tinted, 2 * count),
    dollies = layer(dolly, tinted),
    shorts = layer(road.short, tinted),
    [ours, theirs] = [terminal, road].map(({ cabs, trailers }) => ({
      used: 0,
      cabs: cabs.map((c) => {
        // One mesh, or two if badge() has painted the cab. The second one casts no shadow.
        const parts = [layer(c.body, tinted)];
        if (c.map) {
          parts.push(layer(c.geometry, c.map));
          parts[1].castShadow = false;
        }
        return parts;
      }),
      trailers: trailers.map((t) => ({ mesh: layer(t.geometry, tinted), reefer: t.reefer })),
    }));
  const meshes = [
      ...[ours, theirs].flatMap((k) => [
        ...k.cabs.map(([body]) => body),
        ...k.trailers.map((t) => t.mesh),
      ]),
      shorts,
    ],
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
  // Writes the place of an instance of take(). It is not seen until commit().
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
    // Whose an instance is: { lane, rig }, { station, rig } or null if it is a parked truck
    ownerOf: (mesh, instance) => mesh.userData.owners[instance],
    // Where a truck is now, or null out of sight
    poseOf: (i) => rigs[i].pose,
    // Adds a truck of the terminal, or one that comes by road if `visitor`, and returns its number
    // for set(). It stays hidden until then. `short` is for one that may go with a trailer of 20
    // ft. Only on load: commit() does not upload the colours.
    add(who, color, visitor, double, short) {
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
        brief: short && take(shorts, owner, paint),
        wheels: [1, -1].map((side) => [side, take(wheels, owner, 0xffffff)]),
      });
      return rigs.length - 1;
    },
    // Whether its trailer has a generator. The containers that it brings are then reefers.
    reefer: (i) => rigs[i].reefer,
    // Puts truck i at a pose of the model, or hides it without one. A double needs the pose of its
    // second trailer in `p.rear`. With `short` it goes with its trailer of 20 ft, and p is the pose
    // of that one. It runs on every frame for all but the parked trucks.
    set(i, p, short) {
      const { cab, trailer, rear, brief, wheels } = rigs[i];
      rigs[i].pose = p;
      if (!p) {
        for (const part of [...cab, trailer, ...(rear || []), ...wheels.map((w) => w[1])])
          put(part, hidden);
        if (brief) put(brief, hidden);
        return;
      }
      if (rear) couple(p.rear, ...rear);
      if (brief) put(short ? trailer : brief, hidden);
      couple(p, short ? brief : trailer);
      tractor.copy(o.matrix);
      for (const part of cab) put(part, tractor);
      for (const [side, part] of wheels) {
        // The rim faces outwards on both sides.
        wheel.makeRotationY((p.steer || 0) + (side < 0 ? Math.PI : 0));
        wheel.setPosition(-wheelbase, 0.66, side * 1.07);
        put(part, wheel.premultiply(tractor));
      }
    },
    // Gives road truck i one of the cabs without the name of a maker, or its own one again. It is hidden
    // until the next set().
    unnamed(i, on) {
      const rig = rigs[i],
        plain = theirs.cabs.filter((_, k) => !road.cabs[k].name);
      rig.own ??= rig.cab;
      if (on && !rig.bare) {
        const [[body, n]] = rig.own,
          parts = plain[i % plain.length];
        body.getColorAt(n, colour);
        const color = colour.getHex();
        rig.bare = parts.map((m, k) => take(m, body.userData.owners[n], k ? undefined : color));
        parts[0].instanceColor.needsUpdate = true;
      }
      for (const part of rig.cab) put(part, hidden);
      rig.cab = on ? rig.bare : rig.own;
    },
    // Uploads what set() wrote: call it once a frame, after the last truck. The sphere goes too,
    // because a click looks at it first and an old one misses the trucks that have moved since.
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
  resize,
  label,
  storage,
}) {
  const pickables = [];
  // One for each plan of dispatch(), with its trucks, its containers and the label of its crane.
  // Its update() has to run on every frame, before commit() of the trucks.
  const stations = plans.map((plan, i) => {
    const { block, boxes } = plan,
      id = block.name.trim();
    const rigs = Array.from({ length: plan.trucks }, (_, k) =>
      trucks.add(
        { station: i },
        roadColors[(3 * i + k) % roadColors.length],
        true,
        boxes === 2 && !plan.loose,
        plan.places.some((p) => p.short),
      ),
    );
    const imo = block.cargo === "imo" ? classAt(block, block.rtgBay) : undefined;
    // Container of its own, which a click can find. put() gives it a number and a place.
    const make = () => {
      const m = container(0, 0, 0, 0, scene);
      if (imo) label(m, imo);
      pickables.push(m);
      return m;
    };
    const loads = Array.from({ length: boxes * rigs.length }, make),
      placed = Array.from({ length: 5 }, make);
    const point = tag(yardCrane(block), block.wx, 21, block.wz, "rtg");
    // Remainder from 0 to k - 1, also when n is negative
    const wrap = (n, k) => ((n % k) + k) % k,
      // Truck that brings the container of a turn. A double takes two turns in a row.
      rigOf = (turn) => rigs[wrap(Math.floor(turn / boxes), rigs.length)],
      along = block.frame.angle + (block.heading > 0 ? Math.PI : 0),
      [sine, cosine] = [Math.sin(block.frame.angle), Math.cos(block.frame.angle)];
    // Shows the container of a turn and returns its mesh. `details` is the same object while the
    // number is, also when the crane takes the container and another mesh shows it: main.js tells by
    // it whether the chosen one is still there.
    function put(mesh, turn, x, y, z, angle, area, tier, truck) {
      const n = gateUnit(turn, i),
        { feet, twin, short } = placeOf(turn);
      if (mesh.scale.x !== longOf(twin ? 40 : feet) || mesh.userData.twin !== twin) {
        resize(mesh, feet, twin);
        mesh.userData.twin = twin;
      }
      // The trailers with a generator bring reefers, and to a block of reefers nothing else comes.
      const cold = isCold(block, block.rtgBay) || (!short && trucks.reefer(rigOf(brought(turn))));
      mesh.material = cold ? reefers(n % 8) : palettes[n % 8];
      mesh.position.set(x, y, z);
      mesh.rotation.y = angle;
      mesh.visible = true;
      if (mesh.userData.details?.n !== n)
        mesh.userData.details =
          [...loads, ...placed].find((m) => m.userData.details?.n === n)?.userData.details ?? {};
      const { position, rotation } = mesh;
      const leaves = takes(turn);
      Object.assign(mesh.userData.details, {
        position,
        rotation,
        n,
        area,
        tier,
        truck,
        leaves,
        feet,
        mate: twin ? gateMate(turn, i) : undefined,
        imo,
        cold,
      });
      return mesh;
    }
    // Place of the container of a turn, as in gatePlaces(), and how far behind the middle of its
    // trailer it goes
    const placeOf = (turn) => plan.places[wrap(brought(turn), 10)],
      behind = (turn) => -placeOf(turn).half * half;
    const station = { ...plan, id, point, rigs, x: block.wx, z: block.wz };
    // On every frame, with t in UTC seconds: its crane, trucks and containers. It leaves what the
    // page shows of the station: `state`, `number`, `line` and `waiting`. A simulated incident gives
    // the hour of its crane and its trucks.
    station.update = (t, { hour = t, trucks: own } = {}) => {
      const e = hour + plan.phase,
        state = yardAt(e, plan.period, block.keep);
      station.state = state;
      const { s, slot, cycle, take, locked, height, trolley } = state;
      const crane = stationRtg(e, plan.period, block.stops, block.reach, plan.places, block.keep);
      machines.get(block)(crane);
      const over = block.at(block.x + crane.dx, block.lane);
      point.pos.x = over.x;
      point.pos.z = over.z;
      if (crane.away) state.stage = "Reordenando";
      for (const m of [...loads, ...placed]) m.visible = false;
      for (const r of rigs) trucks.set(r, null);
      station.waiting = 0;
      station.load = null;
      const onRoad = own ?? stationTrucks(plan, t);
      for (const o of onRoad) {
        const { short } = placeOf(o.turn);
        if (short) o.pose = plan.at(o.e - plan.start, true);
        trucks.set(rigOf(o.turn), o.pose, short);
      }
      // The second trailer carries the container of the next turn, or the other half of the only one.
      const full = onRoad.flatMap(({ turn, e, pose }) => [
        { turn, own: e, pose },
        ...(boxes === 2 ? [{ turn: turn + 1, own: e - plan.period, pose: pose.rear ?? pose }] : []),
      ]);
      for (const { turn, own, pose } of full) {
        const k = wrap(turn, loads.length),
          leaves = takes(turn),
          near = Math.abs(pose.x * sine + pose.z * cosine - block.lane) < 0.5;
        if (turn > cycle && near && !(turn % boxes)) station.waiting++;
        // The RTG has already taken the container off, or it has not put it on yet.
        if (leaves ? own < 24 : own >= 15) continue;
        put(
          loads[k],
          turn,
          pose.x + behind(turn) * Math.cos(pose.angle),
          2.76,
          pose.z - behind(turn) * Math.sin(pose.angle),
          pose.angle,
          leaves ? `Camión desde ${id}` : near ? `Cola de ${id}` : `Camión hacia ${id}`,
          1,
          true,
        );
        if (turn === cycle) station.load = loads[k];
      }
      // The rows of the bay before the one of this turn have their containers.
      const first = brought(cycle) - slot;
      for (let k = 0; k <= slot; k++) {
        const held = k === slot && locked;
        if (k === slot && !held && (take ? s >= 24 : s < 61)) continue;
        if (!held && !storage.visible && k < slot) continue;
        const own = k === slot ? cycle : first + k,
          spot = block.at(
            held ? block.x + crane.dx : block.bays[block.rtgBay] + placeOf(own).aside,
            block.lane + block.dir * (held ? trolley : 18.5 - 3 * k),
          );
        const m = put(
          placed[k],
          own,
          spot.x,
          held ? height : 6.66,
          spot.z,
          along,
          held ? yardCrane(block) : id,
          3,
          held,
        );
        m.visible = held || storage.visible;
        if (k === slot) station.load = m;
      }
      const { n, mate, feet } = station.load?.userData.details ?? {};
      station.number = station.load ? unitText(n, mate) : "";
      station.size = station.load ? sizeOf(feet, mate !== undefined) : undefined;
      station.line = station.load ? n % 8 : 0;
    };
    return station;
  });
  return { stations, pickables };
}
