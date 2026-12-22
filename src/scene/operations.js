import { laneCargo } from "../model/calls.js";
import { laneUnit } from "../model/history.ts";
import { clocks, laneRtg, stsAt } from "../model/sim.js";
import { craneTrucks } from "../model/traffic.js";
import { container, palettes, skins, storage } from "./containers.js";
import { port } from "./plan.js";
import { machines } from "./rtg.js";
import { scene } from "./stage.js";
import { trucks } from "./vehicles.js";

const wrap = (n, k) => ((n % k) + k) % k;
export function updateLane(l, i, t, selected) {
  const clock = clocks(t, l, l.loading),
    list = laneCargo(port, l, t),
    shown = new Map(list);
  const poses = craneTrucks(l, t);
  for (const [k, rig] of l.rigs.entries()) trucks.set(rig, poses[k]);
  // Recycle the containers of finished calls for the new ones.
  const spare = [];
  for (const [c, m] of l.cargo)
    if (!shown.has(c)) {
      l.cargo.delete(c);
      spare.push(m);
    }
  for (const [c, p] of list) {
    let m = l.cargo.get(c);
    if (!m) {
      m = spare.pop() || container(0, 0, 0, 0, scene);
      m.userData.lane = i;
      m.userData.cycle = c;
      m.material = palettes[laneUnit(c, l.index) % 8];
      l.cargo.set(c, m);
    }
    const on = p.where === "truck" && poses[wrap(c, l.trucks)];
    m.position.set((on || p).x, on ? 2.76 : p.y, (on || p).z);
    m.rotation.y = (on || p).angle;
    m.userData.phase = p.phase;
    const still = p.where === "ship" || p.where === "block";
    m.visible = !still || storage.visible || (i === selected && c === l.track);
    // Only the containers on the move carry their own number.
    if (still === !!m.userData.skin) {
      m.userData.skin?.map.dispose();
      m.userData.skin?.dispose();
      const n = laneUnit(c, l.index);
      m.userData.skin = still ? null : skins(n % 8, n);
      m.material = m.userData.skin || palettes[n % 8];
    }
  }
  for (const m of spare) {
    m.userData.skin?.map.dispose();
    m.userData.skin?.dispose();
    scene.remove(m);
  }
  // Keep the same container until it is delivered, then take the next one in sight.
  const current = l.cargo.get(l.track),
    phase = current?.userData.phase;
  if (!current || (!l.hold && phase === 14)) {
    const next = list.find(([, p]) => p.phase < 14);
    if (next || !current) l.track = (next || list.at(-1) || [l.track])[0];
    l.hold = false;
  } else if (phase > 0 && phase < 14) l.hold = false;
  l.load = l.cargo.get(l.track);
  const sts = stsAt(clock.sts, l.loading, l.calls);
  l.m = sts;
  l.sts(l.x, sts.crane, sts.hook, sts.locked);
  machines.get(l.block)(laneRtg(clock.rtg, l.loading, l.block.stops, l.calls));
}
