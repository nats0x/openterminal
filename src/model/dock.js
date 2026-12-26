// Berths of a chain of quays that are away from the fairway: walls, quays at an angle and the bottom of
// a dock. The ship comes along a line further out, stops in front of its berth, turns there to lie
// like its quay and moves along the dock with two tugs. It never turns inside: at the wall on the
// left of a dock it enters by the bow and at the one on the right by the stern. When there is land in
// front of its berth it goes along the quay first. It leaves the same way back to that line, and then
// goes on to the east.
import { centred } from "./basin.js";
import { place, sail, smooth } from "./motion.js";

const quarter = Math.PI / 2,
  // Middle of the ship along its quay, in metres
  middle = (d) => (d.stern + d.bow) / 2,
  pace = 1.2, // m/s along the dock, on average
  brisk = 4, // and in what is over 1200 m of it
  // From a to b as k goes from 0 to 1
  mix = (a, b, k) => a + (b - a) * k,
  sails = (m) => Math.min(m, 1200) / pace + Math.max(0, m - 1200) / brisk;
// Seconds of each part of the way, from the berth out: off the wall, along the quay, straight along
// the dock and turning. `haste` is how many times faster than usual it goes.
function parts(lane, { frame, abeam, along }, d, haste) {
  const off = frame.angle || along ? abeam : 0,
    { z } = place(frame, middle(d) + along, d.centre + (along ? off : 0)),
    turn = (130 * Math.abs(frame.angle)) / quarter;
  return [3 * off, sails(Math.abs(along)), sails(lane - z), turn].map((s) => s / haste);
}
// Seconds between the berth and the line where the ship turns, turn included. The same in as out
export const dockTime = (lane, ship, d, haste = 1) =>
  parts(lane, ship, d, haste).reduce((a, b) => a + b, 0);

// Pose u seconds after mooring and w after the departure, or null out of sight, at far metres.
export function dockPose(far, lane, ship, d, u, w, haste = 1) {
  const { frame, abeam, along } = ship;
  if (u >= 0 && w <= 0) return { state: "moored", ...frame };
  const [off, run, out, turn] = parts(lane, ship, d, haste),
    s = w > 0 ? w : -u,
    // Share done, softly, of the part that starts `from` seconds off the berth and lasts `long`
    k = (from, long) => (long ? smooth((s - from) / long) : 1),
    ahead = sail(s - off - run - out - turn);
  if (ahead > far) return null;
  const berth = place(frame, middle(d), d.centre),
    clear = off ? place(frame, middle(d), d.centre + abeam) : berth,
    exit = along ? place(frame, middle(d) + along, d.centre + abeam) : clear,
    // Its X or its Z on the way to where it goes straight out
    way = (q) => mix(berth[q], clear[q], k(0, off)) + (exit[q] - clear[q]) * k(off, run);
  return {
    state: w > 0 ? "leaving" : "arriving",
    ...centred(
      d,
      way("x") + (w > 0 ? ahead : -ahead),
      mix(way("z"), lane, k(off + run, out)),
      frame.angle * (1 - k(off + run + out, turn)),
    ),
  };
}
