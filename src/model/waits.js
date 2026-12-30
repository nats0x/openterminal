// What keeps each quay crane waiting, hour by hour. Between the discharge and the load of every pair of its
// cycles it rests for some seconds. What a rest has over the usual ones is a wait: for the AGV that has the next
// container when that is what stops it, or else of the crane itself.
import { callOf, cycleSeconds, jobAt, lateAt, spanOf } from "./sim.js";

const pair = 2 * cycleSeconds,
  least = 20; // seconds of a wait that is worth telling

// Hour at which the clock of a crane gets to its second v
const hourOf = (lane, v) => v - lane.phase + lateAt(lane, v);

// Parts of a window in which a crane has a ship to work, as { call, from, to }, in UTC seconds. `lane` is one of
// portCalls().
export function shifts({ calls, phase }, from, to) {
  const list = [];
  for (let call = callOf(Math.floor((from + phase) / cycleSeconds), calls); ; call++) {
    const [first, count] = spanOf(call, calls),
      [begins, ends] = [first, first + count].map((n) => n * cycleSeconds - phase);
    if (begins >= to) return list;
    if (count && ends > from)
      list.push({ call, from: Math.max(from, begins), to: Math.min(to, ends) });
  }
}
// Waits of a crane that are over between two hours, as { from, to, agv }, by time. `agv` is whether it was for one.
export function waitsOf(lane, from, to) {
  const { pace, idle, stuck, phase, calls } = lane,
    list = [];
  if (!pace) return list; // it keeps time
  for (let n = Math.floor((from + phase) / pair) - 2; n * pair - phase < to; n++) {
    const more = pace(n + 1) - pace(n);
    if (more < least || !jobAt(2 * n + 1, calls)) continue;
    const ends = hourOf(lane, n * pair + idle[1]);
    if (ends > from && ends <= to) list.push({ from: ends - more, to: ends, agv: stuck(n + 1) });
  }
  return list;
}
// Seconds of a list of either of them
export const total = (list) => list.reduce((sum, { from, to }) => sum + to - from, 0);
