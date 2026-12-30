// Draws an incident over the scene: its vehicles, people and props in one batch, and its lights. All of
// it is reserved when the incident opens and depends only on the hour.
import * as T from "three";
import { timeOf } from "../../model/incidents/hours.js";
import { place } from "../../model/motion.js";
import { clocks, stsAt } from "../../model/sim.js";
import { skins } from "../containers.js";
import { portalDome } from "../gantry.js";
import { lit } from "../light.js";
import { quayCrane } from "../makers/quay.js";
import { land, sea } from "../makers/sts-parts.js";
import { craneOf } from "../makers/yard.js";
import { G, traffic } from "../plan.js";
import { railway } from "../rail.js";
import { machines } from "../rtg.js";
import { scene } from "../stage.js";
import { boats, tugs } from "../tugs.js";
import { bars, trucks } from "../vehicles.js";
import { boxes } from "./boxes.js";
import { dust } from "./dust.js";
import { haulers } from "./engine.js";
import { glare } from "./lights.js";
import { model, strides } from "./models.js";
import { spray } from "./spray.js";

// As the usual material of bake(), for a batch
const material = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), true),
  before = material.onBeforeCompile;
// The places of a batch are not in an attribute, so the lamps and the colours look for them elsewhere.
material.onBeforeCompile = (shader) => {
  before(shader);
  shader.vertexShader = shader.vertexShader
    .replace(
      "vLampPos=",
      `#ifdef USE_BATCHING
lampP=batchingMatrix*lampP;lampN=mat3(batchingMatrix)*lampN;
#endif
vLampPos=`,
    )
    .replace(
      "vColor.a=1.;",
      `#ifdef USE_BATCHING_COLOR
vColor.rgb=mix(color.rgb,getBatchingColor(getIndirectIndex(gl_DrawID)).rgb,color.a);
#endif
vColor.a=1.;`,
    );
};
material.customProgramCacheKey = () => "lamp-batch";

const o = new T.Object3D(),
  tone = new T.Color(),
  gone = new T.Matrix4().makeScale(0, 0, 0),
  up = new T.Vector3(0, 1, 0),
  way = new T.Vector3(),
  // What makes a wake, by its kind
  hulls = { tug: { long: 24.5, wide: 9 }, launch: { long: 14, wide: 4.2 } };
// The lamps of a crane of the quay, on both ends of the beams over its wheels. Gives where they are at
// t, as [x, y, z], because the crane moves a little along the quay.
function lampsOf(i, lane) {
  const { portal = { x: 11 }, sill } = quayCrane(G.plan.sts) ?? {},
    { x, ship } = G.cranes[i],
    { frame } = G.quays.find((q) => q.name === ship.quay),
    own = traffic.cranes[i];
  return [-1, 1].flatMap((d) =>
    [land, sea].map((v) => (t) => {
      const l = lane?.(i, t) ?? own,
        p = place(frame, x + stsAt(clocks(t, l).sts, l.calls, l).dx + d * (portal.x + 0.8), v);
      return [p.x, sill ?? 2.35, p.z];
    }),
  );
}
// Those of the crane of a block, on both sides of its lane and of its stacks
function domesOf({ block, at }) {
  const [x, y, back = y] = craneOf(block)?.dome ?? portalDome;
  return [-x, x].flatMap((d) => [at(d, -6, y), at(d, 6.6 + 3 * block.rows, back)]);
}
const point = new T.Vector3();
// Opens the barriers of the gates for those that come from the city or go back there, and for the trucks
// that have waited at their own hours. Gives the function that leaves them as they were. When all stops
// at once the barriers already go by the hour of the incident.
function gates(vehicles, { window: [from, to], stops, delay, hour }) {
  if (hour) return () => {};
  const usual = bars.map(({ own }) => [own, [...own]]);
  for (const { arm, own, long = 7.1 } of bars) {
    for (const { station, at, every, stay } of [...own]) {
      const j = traffic.stations.indexOf(station),
        visit = `visit ${station.visit}`;
      if (!stops.has(`gate ${j}`) && !stops.has(visit)) continue;
      own.splice(
        own.findIndex((pass) => pass.station === station),
        1,
      );
      for (
        let m = Math.floor((from - delay - at) / every);
        m <= Math.ceil((to - at) / every);
        m++
      ) {
        const stop = stops.get(visit) ?? stops.get(`turn ${j} ${m * station.boxes}`);
        own.push({ at: timeOf(stop, delay, at + m * every), every: 1e9, stay });
      }
    }
    const { z } = arm.rotation,
      near = vehicles.map(() => null); // since when each one is by the barrier
    // As it is when it is down
    arm.rotation.z = 0;
    arm.updateWorldMatrix(true, false);
    const inverse = arm.matrixWorld.clone().invert();
    arm.rotation.z = z;
    for (let t = from; t <= to; t++)
      for (const [i, v] of vehicles.entries()) {
        const p = v.at(t),
          { x, z } = p ? point.set(p.x, 0, p.z).applyMatrix4(inverse) : { x: Infinity, z: 0 };
        if (x > 0 && x < long && Math.abs(z) < 13) near[i] ??= t;
        else if (near[i] !== null) {
          own.push({ at: near[i], every: 1e9, stay: t - near[i] + 2 });
          near[i] = null;
        }
      }
  }
  return () => {
    for (const [own, list] of usual) own.splice(0, own.length, ...list);
  };
}
// Opens an incident and gives { frame(t, speed, lanes), close() }
export function stage(incident) {
  const { vehicles = [], people = [], beacons = [], rods = [], hides = {} } = incident,
    domes = beacons.flatMap((b) =>
      (b.block ? domesOf(b) : lampsOf(b.crane, incident.lane)).map((at) => ({ ...b, at })),
    ),
    props = [
      ...(incident.props ?? []),
      ...domes.map(({ at }) => ({
        kind: "dome",
        at(t) {
          const [x, y, z] = at(t);
          return { x, y, z };
        },
      })),
    ],
    names = new Set([
      ...vehicles.map((v) => v.kind),
      ...props.map((p) => p.kind),
      ...(people.length ? ["person", "pointing", ...strides] : []),
      ...rods.map((r) => r.kind ?? "rod"),
    ]),
    shapes = [...names].map((name) => [name, model(name)]),
    count = vehicles.length + people.length + props.length + rods.length,
    batch = new T.BatchedMesh(
      Math.max(1, count),
      shapes.reduce((n, [, g]) => n + g.attributes.position.count, 1),
      0,
      material,
    ),
    ids = new Map(shapes.map(([name, g]) => [name, batch.addGeometry(g)]));
  batch.castShadow = batch.receiveShadow = true;
  batch.frustumCulled = false;
  batch.sortObjects = false;
  scene.add(batch);
  // One instance of a model, that show() puts at a pose or hides without one
  const add = (name, color = 0xffffff) => {
      const id = batch.addInstance(ids.get(name));
      batch.setColorAt(id, tone.set(color));
      return id;
    },
    show = (id, p, y = 0) => {
      batch.setVisibleAt(id, Boolean(p));
      if (!p) return;
      o.position.set(p.x, p.y ?? y, p.z);
      o.rotation.set(p.roll ?? 0, p.angle ?? 0, p.pitch ?? 0, "YXZ");
      o.scale.setScalar(1);
      o.updateMatrix();
      batch.setMatrixAt(id, o.matrix);
    };
  // Puts a bar between two points, or hides it without them.
  const stretch = (id, ends, wide) => {
    batch.setVisibleAt(id, Boolean(ends));
    if (!ends) return;
    o.position.set(...ends[0]);
    way.set(...ends[1]).sub(o.position);
    o.scale.set(wide, way.length(), wide);
    o.quaternion.setFromUnitVectors(up, way.normalize());
    o.updateMatrix();
    batch.setMatrixAt(id, o.matrix);
    o.scale.setScalar(1);
  };
  const cars = vehicles.map((v) => ({ ...v, id: add(v.kind, v.color) })),
    folk = people.map((p) => ({ p, id: add("person", p.vest ?? 0xd8e02a) })),
    things = props.map((p) => ({ ...p, id: add(p.kind, p.color) })),
    sticks = rods.map((r) => ({ ...r, id: add(r.kind ?? "rod", r.color) })),
    cargo = incident.boxes ? boxes(incident.boxes, hides) : null,
    wakes = vehicles.filter((v) => hulls[v.kind]).map((v) => ({ ...v, ...hulls[v.kind] })),
    wet = incident.splashes || wakes.length ? spray(incident.splashes ?? [], wakes) : null,
    powder = incident.dust ? dust(incident.dust) : null,
    pull = incident.engines ? haulers(incident.engines) : null,
    shut = gates([...vehicles.filter((v) => !v.afloat), ...(incident.passes ?? [])], incident),
    lights = glare([
      ...(incident.lamps ?? []),
      ...domes.map(({ from, to, at }) => ({
        color: "amber",
        at(t) {
          if (t < from || t >= to) return null;
          const [x, y, z] = at(t);
          return [x, y + 0.22, z];
        },
      })),
    ]);
  const floor = 0.1; // height of the ground of the quay
  if (incident.rail) railway.held = incident.rail;
  // The containers of an exchange with an accident are those of no carrier. The first ones are reefers.
  const plain = (incident.exchange ? [0xe3e7e6, 0x8c4a35, 0x3f6a83, 0x6b7f4f] : []).map((color) => {
    const skin = skins(undefined);
    skin.color.set(color);
    return skin;
  });
  if (incident.exchange) traffic.exchange.held = { ...incident.exchange, skins: plain };
  // And its trucks are those of no maker.
  const rigs = incident.exchange ? traffic.exchange.trucks.map((v) => v.rig) : [];
  for (const rig of rigs) trucks.unnamed(rig, true);
  return {
    // Runs on every frame, with t in UTC seconds, how fast the hours go by, 1 or more, and the lanes
    // of the scene
    frame(t, speed, lanes) {
      for (const [mesh, list] of [
        [tugs, hides.tugs],
        [boats, hides.boats],
      ])
        for (const n of list ?? []) mesh.setMatrixAt(n, gone);
      for (const { block, at } of incident.cranes ?? []) machines.get(block)(at(t));
      for (const b of sticks) stretch(b.id, b.at(t), b.wide);
      cargo?.frame(t, lanes);
      wet?.frame(t);
      powder?.frame(t);
      pull?.frame(t);
      for (const c of cars) show(c.id, c.at(t), floor);
      for (const { p, id } of folk) {
        const at = p.at(t);
        show(id, at, floor);
        if (at)
          batch.setGeometryIdAt(
            id,
            ids.get(
              at.stride === null
                ? at.arm
                  ? "pointing"
                  : "person"
                : strides[Math.floor(at.stride / 0.38) % 4],
            ),
          );
      }
      for (const c of things)
        show(
          c.id,
          t < (c.from ?? -Infinity) || t >= (c.to ?? Infinity) ? null : c.at ? c.at(t) : c,
          floor,
        );
      lights.frame(t, speed);
    },
    close() {
      scene.remove(batch);
      batch.dispose();
      lights.close();
      cargo?.close();
      wet?.close();
      powder?.close();
      pull?.close();
      if (incident.rail) railway.held = null;
      if (incident.exchange) traffic.exchange.held = null;
      for (const rig of rigs) trucks.unnamed(rig, false);
      for (const skin of plain) {
        skin.map.dispose();
        skin.dispose();
      }
      shut();
    },
  };
}
