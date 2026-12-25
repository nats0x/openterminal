// What is known of a machine that sends its position once a second: how good it is and how long ago
// the last one came.
import { within } from "./motion.js";
import { craneTrucks } from "./traffic.js";

// Levels of the signal
export const good = 0,
  low = 1,
  lost = 2;
// Metres that a position may be wrong, by its quality in NMEA: 1 GPS, 2 with corrections, 3 PPS,
// 4 and 5 RTK, fixed and float, and 6 only estimated
const doubts = { 1: 5, 2: 2, 3: 3, 4: 0, 5: 0.6, 6: 8 };
// Metres of doubt of a position of that quality
export const doubtOf = (quality) => doubts[quality] ?? 0;
// Without a quality, a position counts as a good one.
export const levelOf = (quality = 4) => (quality === 0 ? lost : quality === 4 ? good : low);

// Under a quay crane there are few satellites: the position gets worse, after `fades` seconds it is
// lost, and it comes back `found` seconds after it went under. Outside it takes `clears` to be good.
const fades = 6,
  found = 34,
  clears = 4;
export const trail = 12; // seconds of positions that are kept
// Whether a point is under a crane of terminal(), from leg to leg
function covered({ ship, x }, p) {
  const q = within(ship.frame, p);
  return Math.abs(q.x - x) < 12 && q.z > -20 && q.z < 0;
}
// Signal of each machine of craneTrucks() at t, or null for the one that is out of sight:
// x, z, angle: the last position that came, `since` seconds ago
// level, and doubt in metres
// trail: that position and the ones before it, up to `trail`, the newest one first
// speed: m/s in the last second
export function laneSignal(lane, crane, t) {
  const past = [craneTrucks(lane, t)],
    // Where a machine was s seconds before
    at = (k, s) => {
      past[s] ??= craneTrucks(lane, t - s);
      return past[s][k];
    };
  // The signal of machine k: its level, its doubt and its trail, or null when it is not there
  return past[0].map((p, k) => {
    if (!p) return null;
    // Whether it was under the crane s seconds before
    const under = (s) => at(k, s) && covered(crane, at(k, s));
    let inside = 0,
      since = 0,
      level = good;
    while (inside < found && under(inside)) inside++;
    if (inside >= fades && inside < found) {
      level = lost;
      since = inside - fades + 1;
    } else if (inside) level = low;
    else for (let s = 1; s <= clears && !level; s++) if (under(s)) level = low;
    const heard = [];
    for (let s = 0; s <= trail && at(k, since + s); s++) heard.push(at(k, since + s));
    const { x, z, angle } = heard[0],
      back = at(k, 1) ?? p;
    return {
      x,
      z,
      angle,
      since,
      level,
      doubt: [0, 3, 1.4][level],
      trail: heard,
      speed: Math.hypot(p.x - back.x, p.z - back.z),
    };
  });
}
// Heading of the scene, in radians and 0 towards -X, of an angle in degrees from the north of the
// plan, which is -Z, clockwise
export const headingOf = (degrees) => {
  const a = (degrees * Math.PI) / 180;
  return Math.atan2(-Math.cos(a), -Math.sin(a));
};
// Pose at a share of the way between two, which turns to the nearer side. It stays at the second
// one, with nothing newer to go to.
export function between(a, b, share) {
  if (share >= 1) return b;
  const turn = b.angle - a.angle;
  return {
    x: a.x + (b.x - a.x) * share,
    z: a.z + (b.z - a.z) * share,
    angle: a.angle + Math.atan2(Math.sin(turn), Math.cos(turn)) * share,
  };
}
