// The report of a call: the pace of its cranes, how long its containers take between the ship and the block, and
// what the cranes waited for, next to the calls that its berth had before.
import { crewOf, movesAt, timesOf } from "./calls.js";
import { cycleSeconds, jobAt, lateAt, spanOf, turnsOf } from "./sim.js";
import { shifts, total, waitsOf } from "./waits.js";

const before = 8; // calls that it goes back

// The middle one of some numbers, or null without any
export function median(list) {
  if (!list.length) return null;
  const sorted = [...list].sort((a, b) => a - b),
    k = sorted.length / 2;
  return (sorted[Math.floor(k)] + sorted[Math.ceil(k) - 1]) / 2;
}
// A call up to the hour t: containers per hour of a crane, median of the seconds from the ship to the block and
// from the block to the ship, and seconds that its cranes worked and waited, all of them together. Null before its
// first move.
function sums(port, berth, call, t) {
  const crew = crewOf(port, berth, call),
    { etb, etd } = timesOf(berth, call),
    until = Math.min(t, etd),
    trips = { in: [], out: [] };
  let [worked, agv, crane] = [0, 0, 0];
  for (const { id } of crew) {
    const lane = port.traffic.cranes[id - 1],
      [first, count] = spanOf(call, lane.calls),
      waits = waitsOf(lane, etb, until);
    worked += total(shifts(lane, etb, until));
    agv += total(waits.filter((w) => w.agv));
    crane += total(waits.filter((w) => !w.agv));
    // Its seconds are those of movements(): off the ship at 13 and in the block at 147, or out of the block at
    // 106, some cycles before, and aboard at 121.
    for (let cycle = first; cycle < first + count; cycle++) {
      const { load } = jobAt(cycle, lane.calls),
        start = cycle * cycleSeconds,
        at = (s) => start + s + lateAt(lane, start + s);
      const [from, to] = load
        ? [start + lane.delay - turnsOf(lane) * cycleSeconds + 106, at(121)]
        : [at(13), start + lane.delay + 147];
      if (to - lane.phase > until) break;
      trips[load ? "out" : "in"].push(to - from);
    }
  }
  const moves = movesAt(port, berth, call, until);
  if (!worked || !(moves.in + moves.out)) return null;
  return {
    rate: ((moves.in + moves.out) * 3600) / worked,
    ...{ in: median(trips.in), out: median(trips.out) },
    ...{ worked, agv, crane, idle: (agv + crane) / worked },
  };
}
// The report of a call at the hour t, or null before its first move. `usual` has the median of `rate`, `in`,
// `out` and `idle` in the calls before.
export function reportOf(port, berth, call, t) {
  const own = sums(port, berth, call, t);
  if (!own) return null;
  const others = Array.from({ length: before }, (_, k) =>
    sums(port, berth, call - 1 - k, Infinity),
  ).filter(Boolean);
  return {
    ...own,
    usual: Object.fromEntries(
      ["rate", "in", "out", "idle"].map((k) => [k, median(others.map((o) => o[k]))]),
    ),
  };
}
