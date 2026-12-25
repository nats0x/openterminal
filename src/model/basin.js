// Muelle 2, round the corner. Its ship comes along the fairway like the others, turns to port
// with two tugs beyond the corner and goes alongside with the bow inland. To leave, two tugs pull
// it off, swing it in the basin and it goes out to the east, clear of the fairway.
import { accel, channel, place, sail, shift, smooth } from "./motion.js";

const radius = 130, // of the turn
  creep = 2.2, // m/s, with the tugs made fast
  abeam = 60, // from the berth where the ship stops before going alongside
  hold = 45, // seconds at that speed before the turn, while the tugs make fast
  overlap = 40, // seconds of going alongside in which it still makes its last metres ahead
  round = (radius * Math.PI) / 2;

// Middle of the ship along its quay, in metres
const middle = (d) => (d.stern + d.bow) / 2,
  // From the berth where it swings, with the stern clear of the booms.
  offing = (d) => (d.bow - d.stern) / 2 + 43;
// Pose of a ship whose centre is at (x, z).
export function centred(d, x, z, angle) {
  const o = place({ x: 0, z: 0, angle }, middle(d), d.centre);
  return { x: x - o.x, z: z - o.z, angle };
}
// Seconds before mooring at which the turn starts.
const turnAt = (d) =>
  shift.in - overlap + (2 * (middle(d) - radius + channel)) / creep + round / creep;
// The same when, on its way in, it still makes that speed.
export const creepsAt = (d, speed) => turnAt(d) + hold + (speed - creep) / accel;
const soft = 0.3; // share of the way that the turn takes to gather speed, and to lose it
// Fraction turned after a share s of the way, with a soft start and end.
function ease(s) {
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  if (s > 0.5) return 1 - ease(1 - s);
  return (s < soft ? (s * s) / (2 * soft) : s - soft / 2) / (1 - soft);
}

// Pose u seconds after mooring and w after the departure, or null out of sight, at far metres.
export function basinPose(far, frame, d, u, w) {
  const line = frame.x + d.centre,
    z = -middle(d);
  if (u >= 0 && w <= 0) return { state: "moored", ...frame };
  if (w > 0) {
    const ahead = sail(w - 165);
    if (ahead > far) return null;
    const angle = (Math.PI / 2) * (1 - smooth((w - 50) / 130));
    return {
      state: "leaving",
      ...centred(d, line + offing(d) * smooth(w / 90) + ahead, z, angle),
    };
  }
  const state = "arriving",
    side = line + abeam * (1 - smooth(1 + u / shift.in)),
    leg = middle(d) - radius + channel,
    stop = (2 * leg) / creep,
    togo = Math.max(0, -u - shift.in + overlap);
  // Metres still to sail ahead: braking along the berth, at a crawl in the turn, from the sea.
  const left =
    togo < stop
      ? (creep * togo) ** 2 / (4 * leg)
      : leg + creep * (togo - stop) + sail(togo - stop - round / creep - hold);
  const margin = (soft * round) / (2 * (1 - soft)),
    angle = (Math.PI / 2) * (1 - ease((left - leg + margin) / (round + 2 * margin)));
  if (left <= leg) return { state, ...centred(d, side, z + left, angle) };
  const x = line + abeam - radius,
    a = (left - leg) / radius;
  if (left < leg + round)
    return {
      state,
      ...centred(d, x + radius * Math.cos(a), channel - radius + radius * Math.sin(a), angle),
    };
  const back = left - leg - round;
  if (back > far + x) return null;
  return { state, ...centred(d, x - back, channel, angle) };
}
