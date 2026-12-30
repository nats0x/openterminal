// The trains of the scene before they are in sight: an invented trip with stops that ends at the mouth
// of the tunnel just when each one comes out of it. As everything there, it only depends on the hour.
import { noise } from "./noise.js";
import {
  headPose,
  inSight,
  trainPeriod,
  trains,
  visitorOf,
  visitors,
  workSeconds,
} from "./rail.ts";
import { bodyPose, consist, haulerOf, haulers, trackOf, yardTrains } from "./railyard.ts";
import { estimate, trainStatus } from "./trainway.js";

const minute = 60,
  ahead = 6, // trains that the list has before they come
  after = 30 * minute; // that it keeps one that has gone
// Kilometres to the terminal of each place and of the stops on the way, the nearest first, with the
// minutes of each one. The last kilometres are slower.
const near = [6, 0],
  routes = [
    { from: "Valdeoca", km: 312, stops: [near, [41, 25], [148, 50], [233, 20]] },
    { from: "Robledal", km: 186, stops: [near, [58, 40], [121, 20]] },
    { from: "Puerto Alto", km: 428, stops: [near, [41, 20], [196, 60], [305, 35]] },
    { from: "Villafranca Norte", km: 97, stops: [near, [33, 25]] },
    { from: "Montellano", km: 254, stops: [near, [58, 30], [163, 45]] },
  ];
const cruise = 100 / 3.6, // m/s, the most that loaded wagons do
  slow = 40 / 3.6;

const mod = (n, k) => ((n % k) + k) % k;
export const routeOf = (turn) => routes[mod(turn, routes.length)];
// Seconds that a train comes later than planned, or before with a minus: a few minutes, most of the
// times, and now and then more than half an hour
export function delayOf(turn) {
  const luck = noise("late", turn),
    more = noise("minutes", turn);
  return minute * (luck < 0.65 ? -4 + 11 * more : luck < 0.87 ? 9 + 14 * more : 28 + 34 * more);
}
// Metres to the terminal and km/h of a train `before` seconds ahead of its arrival, or null when it
// has not left yet. What it is late by goes in its longest stop.
export function tripAt(turn, before) {
  const { km, stops } = routeOf(turn),
    longest = Math.max(...stops.map(([, minutes]) => minutes));
  let at = 0,
    rest = before;
  for (const [stop, minutes] of [...stops, [km, 0]]) {
    const speed = at < near[0] ? slow : cruise,
      ride = ((stop - at) * 1000) / speed,
      halt = minutes * minute + (minutes === longest ? delayOf(turn) : 0);
    if (rest <= ride) return { left: at * 1000 + rest * speed, speed: 3.6 * speed };
    rest -= ride;
    if (rest <= halt) return { left: stop * 1000, speed: 0 };
    rest -= halt;
    at = stop;
  }
  return null;
}

// Trains of the scene at time t
const inScene = (r, t) => (r.yard ? yardTrains(r, t) : trains(r, t));
// Pose of the end of a train that is seen first as it comes and last as it goes, or null in the tunnel
function trainHead(r, train) {
  if (r.yard) return bodyPose(r, train, consist(r, train.turn).bodies[0]);
  const pose = headPose(r, train);
  return inSight(r, pose.z) ? pose : null;
}
// The same for the train of a turn at time t, also null when there is none
export function headAt(r, turn, t) {
  const train = inScene(r, t).find((n) => n.turn === turn);
  return train ? trainHead(r, train) : null;
}
const known = new WeakMap(); // hours of comesAt() of each terminal
// Hour at which a train comes out of the tunnel
export function comesAt(r, turn) {
  const hours = known.get(r) ?? new Map();
  known.set(r, hours);
  if (hours.has(turn)) return hours.get(turn);
  if (hours.size > 200) hours.clear();
  // It is out when it stops, and an hour before that it was not.
  let to = turn * (r.yard?.period ?? trainPeriod(r)),
    from = to - 3600;
  while (to - from > 0.01) {
    const middle = (from + to) / 2;
    if (headAt(r, turn, middle)) to = middle;
    else from = middle;
  }
  hours.set(turn, to);
  return to;
}
// Hour at which it begins to leave
const leavesAt = (r, turn) =>
  r.yard ? (turn + r.yard.stay) * r.yard.period + 120 : turn * trainPeriod(r) + workSeconds(r);

// Rows of the list at time t: the trains of the scene, the one that has just gone and the next ones, each
// with its `turn`. The hour from its position is worked out as that of a real one.
export function simulatedTrains(r, t) {
  const list = inScene(r, t),
    first = Math.floor((t - after) / (r.yard?.period ?? trainPeriod(r))) - (r.yard?.stay ?? 0) - 2,
    rows = [];
  for (let turn = first, next = 0; next < ahead; turn++) {
    const comes = comesAt(r, turn),
      leaves = leavesAt(r, turn),
      own = list.find((n) => n.turn === turn),
      number = String(41000 + 7 * mod(turn, 1000)),
      engine = r.yard ? haulers[haulerOf(turn)].name : visitors[visitorOf(turn)],
      train = {
        id: `turn ${turn}`,
        ...{ turn, number, name: number, origin: routeOf(turn).from, wagons: r.wagons },
        // The class of the engine goes after its operator.
        ...{ engine, operator: engine.split(" ")[0] },
        track: String((r.yard ? trackOf(r, turn) : mod(turn, r.tracks)) + 1),
        eta: Math.round((comes - delayOf(turn)) / 300) * 300,
      },
      row = (seen) => trainStatus({ ...train, seen }, { now: t });
    if (t < comes) {
      next++;
      const now = tripAt(turn, comes - t);
      // Before it leaves it sends nothing, and the plan is all that there is.
      if (!now) {
        rows.push(row(null));
        continue;
      }
      // What it has sent each ten minutes of the last hours
      const points = [{ t, left: now.left }];
      for (let k = 1; k <= 24; k++) {
        const before = tripAt(turn, comes - t + 600 * k);
        if (before) points.unshift({ t: t - 600 * k, left: before.left });
      }
      rows.push(row({ t, ...now, ...estimate(points) }));
    } else if (t < leaves) {
      const here = row({ t, inside: true, in: comes });
      rows.push(own?.shift ? { ...here, state: "Entrando" } : here);
    } else if (own || t < leaves + after) rows.push(row({ t, out: leaves }));
  }
  return rows;
}
