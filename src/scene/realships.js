import { alongside, distance } from "../model/arrivals.js";
import { shipDesign } from "../model/stowage.js";
import { serverNow } from "../ui/clock.js";
import { fleet, real } from "../ui/live.js";
import { tag, untag } from "../ui/tags.js";
import { group } from "./kit.js";
import { G, scale } from "./plan.js";
import { build, dismantle } from "./ships.js";
import { V } from "./stage.js";

// Ships at their AIS position. All look the same: nothing is known of their line or cargo.
const paintwork = {
    ...{ hull: 0x3a5a70, lash: 0x5d6b76, plain: true },
    funnel: [
      [0x3a5a70, 0.88],
      [0x17303f, 1],
    ],
  },
  reach = 0.75 * G.span, // beyond it there is only haze
  ahead = 180; // seconds that a ship is taken along its course without a new position
const drawn = new Map(),
  pin = real && tag("", 0, 0, 0, "ship");
if (pin) pin.hide = true;

// What is drawn of a ship: its name and, if it is known to be over 30 m long, a hull designed like
// those of the terminal. `key` tells later on whether its name or its size have changed.
function make(hull, key) {
  const { length, beam } = hull,
    name = hull.name || `MMSI ${hull.mmsi}`,
    item = { key, name, label: tag(name, 0, 0, 0, "ship") };
  if (length > 30) {
    const ship = { stern: -length / 2, bow: length / 2, x: 0, line: 0, columns: [], vessel: name };
    if (beam) ship.beam = beam;
    ship.design = shipDesign(ship);
    item.body = group();
    item.body.add(build(ship, paintwork));
    // Turns around its centre and not around the berth line.
    item.body.children[0].position.z = -ship.design.centre;
    item.design = { ...ship.design, centre: 0 };
  }
  return item;
}
// Takes a ship and its name off the scene. The caller also has to take it out of `drawn`, because a
// second time would drop the label of something else.
function drop(item) {
  untag(item.label);
  if (item.body) dismantle(item.body);
}
// Where a ship is now, in metres of the plan. The ones at the quay lean on its fenders.
function place(hull, now) {
  const dt = Math.min(ahead, Math.max(0, now - hull.t));
  if (alongside(hull, fleet.site.length / 2))
    return {
      x: hull.x,
      z: (hull.beam ?? 0) / 2 + 3.5,
      angle: Math.cos(hull.angle ?? 0) < 0 ? Math.PI : 0,
      still: true,
    };
  return { x: hull.x + hull.vx * dt, z: hull.z + hull.vz * dt, angle: hull.angle };
}
// In sight, and on the water side of the main quay
const near = ({ x, z }) => Math.hypot(x, z) < reach && z > 0;

// Ships at the quay and in sight, in the form that the water shading takes. No others.
export let afloat = [];
// Runs on every frame, and does nothing without AIS. `now` is the hour of the server, in seconds,
// and not that of the simulation, so a replay asks for `hidden`. The ships glide to their place, or
// jump when it is over 400 m away.
export function updateReal(now, dt, hidden) {
  if (!real) return;
  for (const [mmsi, item] of drawn)
    if (!fleet.hulls.has(mmsi)) {
      drop(item);
      drawn.delete(mmsi);
    }
  afloat = [];
  for (const [mmsi, hull] of fleet.hulls) {
    const to = place(hull, now),
      key = [hull.name, hull.length, hull.beam].join("|");
    let item = drawn.get(mmsi);
    // The name and the size arrive later than the first position.
    if (item && item.key !== key) {
      drop(item);
      drawn.delete(mmsi);
      item = null;
    }
    if (!item) {
      if (!near(to)) continue;
      item = make(hull, key);
      drawn.set(mmsi, item);
    }
    const k = Math.hypot(to.x - item.x, to.z - item.z) < 400 ? Math.min(1, dt) : 1;
    item.x = k < 1 ? item.x + (to.x - item.x) * k : to.x;
    item.z = k < 1 ? item.z + (to.z - item.z) * k : to.z;
    if (to.angle !== null) {
      const turn = to.angle - (item.angle ?? to.angle);
      item.angle = (item.angle ?? to.angle) + Math.atan2(Math.sin(turn), Math.cos(turn)) * k;
    }
    const seen = near(to) && !hidden,
      { body, label } = item;
    label.hide = !seen;
    label.pos.set(item.x, body ? 42 : 6, item.z);
    if (!body) continue;
    // Without a heading there is only the name on the water.
    body.visible = seen && item.angle !== undefined;
    body.position.set(item.x, 0, item.z);
    body.rotation.y = item.angle ?? 0;
    if (body.visible && to.still) afloat.push({ pose: item, ship: item });
  }
}
// Camera for a ship. One that is out of sight gets its name on the horizon.
export function sight(hull, name) {
  const at = place(hull, serverNow()),
    { x: sx, z: sz } = drawn.get(hull.mmsi) ?? at,
    length = hull.length ?? 120;
  pin.hide = true;
  if (near(at)) return [V(sx, 8, sz), V(58, 90, length + 32).multiplyScalar(at.still ? 1 : 1.5)];
  const far = Math.hypot(at.x, at.z),
    [x, z] = [at.x / far, at.z / far];
  pin.el.textContent = `${name}, ${distance(far)}`;
  pin.pos.set(x * reach, 25 * scale, z * reach);
  pin.hide = false;
  return [V(x * 160, 20, z * 160), V(-x * 380 * scale, 95 * scale, -z * 380 * scale)];
}
// Takes away the name that sight() leaves on the horizon
export const unpin = () => {
  if (pin) pin.hide = true;
};
// Names that the orders of the TOS may use.
export const named = () =>
  [...drawn.values()].map(({ name, x, z }) => ({ name, point: V(x, 13, z) }));
