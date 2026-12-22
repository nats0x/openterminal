// Muelle 2, round the corner. Its ship comes along the fairway like the others, turns to port
// with two tugs beyond the corner and goes alongside with the bow inland. To leave, two other
// tugs pull it off, swing it in the basin and it goes out to the east, clear of the fairway.
import { channel, place, sail, shift, smooth, tugHome, tugLength } from "./motion.js";
import { halfBreadth } from "./stowage.js";

const radius = 130, // of the turn
  creep = 2.2, // m/s, with the tugs made fast
  abeam = 60, // from the berth where the ship stops before going alongside
  hold = 45, // seconds that the tugs take to come alongside
  overlap = 40, // the last metres ahead are made while it goes alongside
  round = (radius * Math.PI) / 2;

const middle = (d) => (d.stern + d.bow) / 2,
  // From the berth where it swings, with the stern clear of the booms.
  offing = (d) => (d.bow - d.stern) / 2 + 43;
// Pose of a ship whose centre is at (x, z).
function centred(d, x, z, angle) {
  const o = place({ x: 0, z: 0, angle }, middle(d), d.centre);
  return { x: x - o.x, z: z - o.z, angle };
}
// Seconds before mooring at which the turn starts.
export const turnAt = (d) =>
  shift.in - overlap + (2 * (middle(d) - radius + channel)) / creep + round / creep;
// Fraction turned after a share s of the way, with a soft start and end.
const soft = 0.3;
function ease(s) {
  if (s <= 0) return 0;
  if (s >= 1) return 1;
  if (s > 0.5) return 1 - ease(1 - s);
  return (s < soft ? (s * s) / (2 * soft) : s - soft / 2) / (1 - soft);
}

// Pose u seconds after mooring, or null out of sight. w counts from the departure.
export function basinPose(port, frame, d, u) {
  const w = u - port.stay,
    line = frame.x + d.centre,
    z = -middle(d);
  if (u >= 0 && w <= 0) return { state: "moored", ...frame };
  if (w > 0) {
    const ahead = sail(w - 165);
    if (ahead > port.far) return null;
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
  if (back > port.far + x) return null;
  return { state, ...centred(d, x - back, channel, angle) };
}

// Four tugs: two bring ships in from the fairway, two take them out from the basin. The first
// two stand by the moored ship until they can cross the fairway, back seconds after mooring.
export const crossing = 130;
export function basinTugs(port, frame, design, t, back = 12) {
  const turn = turnAt(design(0)),
    list = [];
  const pair = (call, close, homes, u) => {
    const d = design(call),
      ship = basinPose(port, frame, d, u) ?? frame;
    for (const [i, side] of [-1, 1].entries()) {
      const along = middle(d) + side * 0.26 * (d.bow - d.stern),
        // They back off square to the hull before they turn away.
        off = halfBreadth(d, along) + tugLength / 2 + 1 + 240 * close * (1 - close),
        at = place(ship, along, d.centre + off),
        [x, z] = homes[i],
        // They set out across the fairway first, clear of the tugs of Muelle 1.
        lead = u < 0 ? close ** 3 : close;
      list.push({
        x: x + (at.x - x) * lead,
        z: z + (at.z - z) * close,
        angle: ship.angle * smooth(2 * close),
        close,
      });
    }
  };
  const from = (call) => t - call * port.period,
    inward = Math.floor((t + turn + hold + 60) / port.period),
    u = from(inward);
  pair(
    inward,
    smooth((u + turn + 25) / hold) - smooth((u - back) / crossing),
    [
      [frame.x - 35, tugHome + 20],
      [frame.x + 10, tugHome + 20],
    ],
    u,
  );
  const outward = Math.floor(t / port.period),
    w = from(outward) - port.stay;
  pair(
    outward,
    smooth((w + 65) / 60) - smooth((w - 172) / 60),
    [
      [frame.x + 150, 20],
      [frame.x + 185, 20],
    ],
    from(outward),
  );
  return list;
}
