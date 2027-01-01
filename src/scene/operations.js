import { laneCargo } from "../model/calls.js";
import { laneMate, laneUnit } from "../model/history.ts";
import { classAt } from "../model/imo.js";
import { isCold } from "../model/reefer.js";
import { clocks, laneFeet, laneRtg, splitAt, stsAt } from "../model/sim.js";
import { craneTrucks, trailerOf } from "../model/traffic.js";
import { container, palettes, reefers, resize, skins, storage } from "./containers.js";
import { label } from "./danger.js";
import { port } from "./plan.js";
import { machines } from "./rtg.js";
import { scene } from "./stage.js";
import "./vehicles.js"; // gives each lane its `rigs`, its `fleet` and its `cargo`

// Runs on every frame for each lane: its trucks, containers and two cranes at t, in UTC seconds.
// It leaves in l what the card shows: `track`, `load` and `m`. In the lane `selected` the container
// of the card is seen even with those at rest hidden. Call commit() of the `fleets` after the last
// lane.
export function updateLane(l, i, t, selected) {
  const clock = clocks(t, l),
    list = laneCargo(port, l, t),
    shown = new Map(list);
  const poses = craneTrucks(l, t);
  // The spreader of a shuttle also lowers its middle twistlocks for two of 20 ft.
  if (l.carrier === "shuttle")
    for (const [c, p] of list)
      if (p.where === "truck" && laneFeet(l, c) === 20) {
        const on = trailerOf(l, poses, c);
        if (on) on.twin = 1;
      }
  for (const [k, rig] of l.rigs.entries()) l.fleet.set(rig, poses[k]);
  // Recycle the containers that are out of sight for the new ones.
  const spare = [];
  for (const [c, m] of l.cargo)
    if (!shown.has(c)) {
      l.cargo.delete(c);
      m.userData.skin?.map.dispose();
      m.userData.skin?.dispose();
      m.userData.skin = null;
      spare.push(m);
    }
  for (const [c, p] of list) {
    let m = l.cargo.get(c);
    const n = laneUnit(c, l.index),
      feet = laneFeet(l, c),
      // Two that go together are one mesh, and each of those that go one by one has its own.
      twin = feet === 20 && !splitAt(l, c),
      cold = isCold(l.block, l.block.rtgBay),
      plain = cold ? reefers(n % 8) : palettes[n % 8];
    if (!m) {
      m = spare.pop();
      if (!m) {
        m = container(0, 0, 0, 0, scene);
        if (l.block.cargo === "imo") label(m, classAt(l.block, l.block.rtgBay));
      }
      m.userData.lane = i;
      m.userData.cycle = c;
      m.userData.feet = feet;
      m.userData.mate = twin ? laneMate(c, l.index) : undefined;
      m.material = plain;
      resize(m, feet, twin);
      l.cargo.set(c, m);
    }
    const on = p.where === "truck" && trailerOf(l, poses, c);
    if (on) on.load = n;
    m.position.set((on || p).x, on ? (on.y ?? 2.76) : p.y, (on || p).z);
    m.rotation.y = on ? (on.box ?? on.angle) : p.angle;
    if (on && p.aside) m.translateX(p.aside);
    m.userData.phase = p.phase;
    const still = p.where === "ship" || p.where === "block";
    m.visible = !still || storage.visible || (i === selected && c === l.track);
    // Only the containers on the move carry their own number: each one takes a texture, to be
    // disposed of when it stops or goes out of sight.
    if (still === !!m.userData.skin) {
      m.userData.skin?.map.dispose();
      m.userData.skin?.dispose();
      m.userData.skin = still ? null : skins(n % 8, n, cold, m.userData.mate);
      m.material = m.userData.skin || plain;
      if (twin) resize(m, feet, twin, !still);
    }
  }
  for (const m of spare) scene.remove(m);
  // Keep the same container until it is delivered, then take the next one in sight.
  const current = l.cargo.get(l.track),
    phase = current?.userData.phase;
  if (!current || (!l.hold && phase === 14)) {
    const next = list.find(([, p]) => p.phase < 14);
    if (next || !current) l.track = (next || list.at(-1) || [l.track])[0];
    l.hold = false;
  } else if (phase > 0 && phase < 14) l.hold = false;
  l.load = l.cargo.get(l.track);
  const sts = stsAt(clock.sts, l.calls, l);
  l.m = sts;
  l.sts(l.x + sts.dx, sts.crane, sts.hook, sts.locked, sts);
  // A simulated incident may move this one apart from its work.
  machines.get(l.block)(
    l.yard ?? laneRtg(clock.rtg, l.block.stops, l, l.block.reach, l.block.keep),
  );
}
