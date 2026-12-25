// Berths of a chain of quays that are away from the fairway: walls and the bottom of a dock.
// The ship comes along a line further out, stops in front of its berth, turns there if it goes
// to a wall and moves along the dock with two tugs. It never turns inside: at the wall on the
// left of a dock it enters by the bow and at the one on the right by the stern. It leaves the
// same way back to that line, and then goes on to the east.
import { centred } from "./basin.js";
import { place, sail, smooth } from "./motion.js";

// Middle of the ship along its quay, in metres
const middle = (d) => (d.stern + d.bow) / 2,
  pace = 1.2, // m/s along the dock, on average
  // From a to b as k goes from 0 to 1
  mix = (a, b, k) => a + (b - a) * k;
// Seconds of each part of the way, from the berth out: off the wall, along the dock and turning.
function parts(lane, { frame, abeam }, d) {
  const wall = Boolean(frame.angle),
    { z } = place(frame, middle(d), d.centre);
  return wall ? [3 * abeam, (lane - z) / pace, 130] : [0, (lane - z) / pace, 0];
}
// Seconds between the berth and the line where the ship turns, turn included. The same in as out
export const dockTime = (lane, ship, d) => parts(lane, ship, d).reduce((a, b) => a + b, 0);

// Pose u seconds after mooring and w after the departure, or null out of sight, at far metres.
export function dockPose(far, lane, ship, d, u, w) {
  const { frame, abeam } = ship;
  if (u >= 0 && w <= 0) return { state: "moored", ...frame };
  const [off, along, turn] = parts(lane, ship, d),
    s = w > 0 ? w : -u,
    // Share done, softly, of the part that starts `from` seconds off the berth and lasts `long`
    k = (from, long) => (long ? smooth((s - from) / long) : 1),
    ahead = sail(s - off - along - turn);
  if (ahead > far) return null;
  const berth = place(frame, middle(d), d.centre),
    clear = off ? place(frame, middle(d), d.centre + abeam) : berth;
  return {
    state: w > 0 ? "leaving" : "arriving",
    ...centred(
      d,
      mix(berth.x, clear.x, k(0, off)) + (w > 0 ? ahead : -ahead),
      mix(mix(berth.z, clear.z, k(0, off)), lane, k(off, along)),
      frame.angle * (1 - k(off + along, turn)),
    ),
  };
}
