// The road trucks that take containers away from the trains of a rail yard and bring others to them. They
// come from the gate, go into the lanes under the cranes by a slip road, stop beside their wagon and leave by
// another one at the far end. Every pose is a function of time, as in traffic.js.
import { checks, comes, goes } from "./circuit.js";
import { lanes, roadJobs, yardInset, yardLoad } from "./railyard.ts";
import { chassis } from "./sim.js";
import { axles, cleared, corners, lanesOf, route, trip } from "./traffic.js";

const every = 300, // seconds after which the streets are the same: one may set off that often
  booth = 3, // as in traffic.js
  clear = 36, // metres of street that a slip road leaves up to a crossing
  run = 34, // and of its lane that a truck goes from it before it may stop, and the other way
  braking = 1.1, // m/s²
  pulling = 0.8,
  slant = Math.SQRT1_2;
const mod = (n, k) => ((n % k) + k) % k;

// Trucks of each lane that may be on the road at a time: one that comes and one that goes
export const rigsEach = 2;

// The slip roads between the lanes and the street that runs beside them, or null without one. The lanes go
// `d` along X, away from the gate, from X = `from` to `to`. `mouths` are the X where each slip road meets the
// middle of the street, and `z` is halfway between the lanes, where it meets them.
export function linksOf({ rail: r, roads }) {
  if (!r?.yard) return null;
  const d = r.side,
    z = r.trackZ[0] + (lanes[0] + lanes[1]) / 2,
    edge = r.trackZ[0] + yardInset - 0.8,
    ends = [2, r.yard.runway[1] - 2].map((u) => r.end + r.dir * u).sort((a, b) => d * (a - b)),
    [road] = roads.h
      .filter((h) => {
        const gap = h.at - h.width / 2 - edge,
          // The same street has to go by both ends of the lanes.
          beside = h.lo < Math.min(...ends) + 60 && h.hi > Math.max(...ends) - 60;
        return !h.flow && gap > -1 && gap < 24 && beside;
      })
      .sort((a, b) => a.at - b.at);
  if (!road) return null;
  const over = road.at - z,
    // The crossings, and the ends of the street
    marks = [road.lo, road.hi, ...road.cross.map((c) => c.at)].map((x) => d * x),
    [a, b] = ends.map((x) => d * x),
    before = Math.max(...marks.filter((x) => x < a + 60)),
    after = Math.min(...marks.filter((x) => x > b - 60)),
    from = Math.max(a, before + clear + over),
    to = Math.min(b, after - clear - over);
  if (to - from < 4 * run) return null;
  return {
    ...{ d, road, z, over, from: d * from, to: d * to },
    mouths: [d * (from - over), d * (to + over)],
  };
}
// Way of the trucks of lane k through a lane of a gate, as { come, go }, or null without one. `x` is where a
// truck is at the end of the first and at the beginning of the second, and `speed` how fast it goes there.
function wayOf(G, links, k, gate, lane) {
  const { d, road, z, mouths, from, to } = links,
    g = G.gates[gate],
    out = G.gates[g.exit],
    leaving = Math.min(lane, out.lanes - 1),
    [a, b] = mouths.map((x) => [x, road.at]),
    ends = [
      [g.x, g.rear],
      [out.x, out.rear],
    ],
    extra = [...ends, a, b],
    inbound = route(G.roads, extra, ends[0], [0, 1], a, [d, 0]),
    outbound = route(G.roads, extra, b, [d, 0], ends[1], [0, -1]);
  if (!inbound || !outbound) return null;
  const keep = lanesOf(G.roads),
    outer = (l) => (l.h[0] < 0 ? 3 * G.off : G.off),
    [offIn, offOut] = [outer(inbound[0]), outer(outbound.at(-1))],
    far = G.city - 60,
    aside = lanes[k] - (lanes[0] + lanes[1]) / 2,
    // Its lane, by the place where the middle of a slip road gets to both
    own = (x) => ({ x, z, h: [d, 0], off: d * aside }),
    [p, q] = [g.lane(1, lane), out.lane(-1, leaving)],
    fast = (v) => v < g.portal - 130,
    entry = checks(g, lane);
  const come = trip(
      [
        ...comes(g, lane, far),
        [p, g.portal - 62, 30],
        [p, g.portal + 26, 20],
        [g.x - offIn, g.portal + 58, 20],
        ...corners([
          { x: g.x, z: g.portal, h: [0, 1], off: offIn },
          ...inbound.map(keep),
          { x: a[0], z: a[1], h: [d * slant, -slant], off: 0 },
          own(from),
        ]),
        [from + d * run, z + aside],
      ],
      entry,
      false,
      fast,
      axles.road,
    ),
    go = trip(
      [
        [to - d * run, z + aside],
        ...corners([
          own(to),
          { x: to, z, h: [d * slant, slant], off: 0 },
          ...outbound.map(keep),
          { x: out.x, z: out.rear, h: [0, -1], off: offOut },
        ]),
        [out.x + offOut, out.portal + 58, 20],
        [q, out.portal + 26, 20],
        [q, out.portal - 62, 30],
        ...goes(out, leaving, far),
      ],
      [[q, out.portal + 6]],
      false,
      fast,
      axles.road,
    );
  const [first, second] = [
      come.schedule(
        0,
        entry.map(() => booth),
      ),
      go.schedule(0, [booth]),
    ],
    pace = (at, t) => Math.abs(at(t + 0.5).x - at(t).x) * 2;
  return {
    ...{ d, z: z + aside, gate, lane, exit: g.exit, out: leaving },
    come: {
      ...{ total: first.total, at: first.at },
      ...{ x: first.at(first.total).x, speed: pace(first.at, first.total - 0.5) },
      passed: come.travel(0, come.stopAt.at(-1)) + booth * entry.length,
      checked: entry.slice(1).map((_, i) => cleared(come, i)),
    },
    go: {
      ...{ total: second.total, at: second.at },
      ...{ x: second.at(0).x, speed: pace(second.at, 0) },
      passed: go.travel(0, go.stopAt[0]) + booth,
    },
  };
}
// Poses of all those that are on a part of a way `t` seconds after one set off, if one goes each time
export function trainsOn({ total, at }, t) {
  const list = [];
  for (let s = mod(t, every); s <= total; s += every) list.push(at(s));
  return list;
}
// The steps of the search for the hours of the trucks of each lane, among the ones already on the road:
// `place` and `undo` are those of dispatching(). Gives a way for each of the first two cranes, or none.
export function* trainWays(G, stations, place, undo) {
  const links = linksOf(G),
    ways = [];
  if (!links) return ways;
  const used = (gate, lane) =>
    [...stations, ...ways].filter((s) => s.gate === gate && s.lane === lane).length;
  const options = G.gates
    .flatMap((g, gate) => Array.from({ length: g.lanes }, (_, lane) => [gate, lane]))
    .sort(
      ([g, a], [h, b]) =>
        used(g, a) - used(h, b) ||
        Math.abs(G.gates[g].x - links.from) - Math.abs(G.gates[h].x - links.from),
    );
  for (let k = 0; k < Math.min(lanes.length, G.rail.yard.cranes); k++)
    for (const [gate, lane] of options) {
      const way = wayOf(G, links, k, gate, lane);
      if (!way) return ways;
      const { come, go } = way;
      come.phase = place((t) => trainsOn(come, t), 150 * k, every);
      yield;
      if (come.phase === null) continue;
      const undone = undo();
      go.phase = place((t) => trainsOn(go, t), 150 * k, every);
      yield;
      if (go.phase === null) {
        undone();
        continue;
      }
      ways.push({
        ...way,
        // X between which a truck may stop
        near: [
          come.x + links.d * (come.speed ** 2 / (2 * braking) + 1),
          go.x - links.d * (go.speed ** 2 / (2 * pulling) + 1),
        ],
      });
      break;
    }
  return ways;
}

const known = new WeakMap(); // the visits of each period of a crane, by the site that they are of
// The visits of the trucks of crane j in its period p, one after another as { rig, leaves, x, start, stop, at, go, out, end }: the
// hour at which it sets off from the city, stops by its wagon, gets its container or gives it, moves off, is on
// its way out and is gone. In a simulated incident they wait as long as their crane.
function visitsOf(r, j, p) {
  if (!known.has(r)) known.set(r, new Map());
  const list = known.get(r),
    key = 8 * p + j;
  if (list.has(key)) return list.get(key);
  if (list.size > 60) list.clear();
  const { come, go, d } = r.yard.trucks[j],
    { held } = r,
    cut = held?.cut?.(j) ?? Infinity,
    real = (hour) => held?.real?.(hour, j) ?? hour,
    // Seconds from the end of the way in to the stop, and from there to the beginning of the way out
    slow = (x) => (d * (x - come.x)) / come.speed + come.speed / (2 * braking),
    quick = (x) => (d * (go.x - x)) / go.speed + go.speed / (2 * pulling),
    // Last hour not after t at which one may set off, and first one not before it
    last = (t) => every * Math.floor((t + come.phase) / every) - come.phase,
    next = (t) => every * Math.ceil((t + go.phase) / every) - go.phase;
  const made = roadJobs(r, j, p).flatMap(({ from, to, at, x, ...job }, i) => {
    const before = come.total + slow(x),
      usual = last(from - before),
      start = usual < cut ? usual : last(real(from) - before);
    if (start === Infinity) return [];
    let out = next(real(to) + quick(x));
    // Nobody leaves while the place is closed.
    if (out - quick(x) > cut && real(to) === to) out = next(real(cut + 1) + quick(x));
    return {
      ...{
        ...job,
        rig: j * rigsEach + (i % rigsEach),
        x,
        start,
        at: real(at),
        out,
        stop: start + before,
      },
      ...{ go: out - quick(x), end: out + go.total },
    };
  });
  list.set(key, made);
  return made;
}
// Where one is at t, or null when it is not on the road
function poseOf(way, v, t) {
  const { come, go, d, z } = way;
  if (t < v.start || t > v.end) return null;
  if (t < v.start + come.total) return come.at(t - v.start);
  if (t >= v.out) return go.at(t - v.out);
  let x = v.x;
  if (t < v.stop) {
    const left = v.stop - t,
      full = come.speed / braking; // seconds that it brakes
    x -= d * (left < full ? (braking * left * left) / 2 : come.speed * (left - full / 2));
  } else if (t > v.go) {
    const own = t - v.go,
      full = go.speed / pulling;
    x += d * (own < full ? (pulling * own * own) / 2 : go.speed * (own - full / 2));
  }
  return { x, z, angle: d > 0 ? Math.PI : 0, hitch: 0, steer: 0 };
}
// The trucks that are on the road at t, as { rig, pose, visit, full }: `rig` is their number, from 0 to
// `rigsEach` for each lane, and `full` whether they have their container.
export function trainTrucks(r, t) {
  const list = [],
    // When the whole road stops they do too, wherever they are, and their crane has an hour of its own.
    road = r.held?.road?.(t);
  for (const [j, way] of (r.yard.trucks ?? []).entries()) {
    const crane = r.held?.hour(t, j) ?? t,
      p = Math.floor(crane / r.yard.period),
      done = road === undefined ? t : crane;
    for (const q of [p - 1, p, p + 1])
      for (const visit of visitsOf(r, j, q)) {
        const pose = poseOf(way, visit, road ?? t);
        if (!pose) continue;
        list.push({ rig: visit.rig, pose, visit, full: visit.leaves === done >= visit.at });
      }
  }
  return list;
}
// Text that changes when some truck gets its container, gives it or comes or goes with it
export const trucksKey = (r, t) =>
  trainTrucks(r, t)
    .map(({ rig, visit, full }) => `${rig} ${visit.n} ${full}`)
    .join();
// The containers that they carry, as those of yardCargo(). `truck` is the number of the truck.
export const trucksCargo = (r, t) =>
  trainTrucks(r, t)
    .filter(({ full }) => full)
    .map(({ rig, pose, visit }) => ({
      ...yardLoad(r, visit.leaves ? visit.turn : visit.turn - 1, visit.id),
      ...{ x: pose.x, y: chassis, z: pose.z, angle: pose.angle },
      place: visit.leaves ? "Camión desde el tren" : "Camión hacia el tren",
      truck: rig,
    }));
// The ways as the trucks of a gate for its barriers: due(d, t) tells whether one goes in, with d 1, or out
// at that hour.
export const trainPasses = (r) =>
  (r?.yard?.trucks ?? []).map(({ come, go, gate, lane, exit, out }, j) => ({
    ...{ gate, lane, exit, out, phase: 0, period: every, boxes: 1 },
    passes: [
      [1, come.passed - come.phase],
      [-1, go.passed - go.phase],
    ],
    checked: come.checked.map((s) => s - come.phase),
    due(d, t) {
      const p = Math.floor(t / r.yard.period);
      return [p - 1, p, p + 1].some((q) =>
        visitsOf(r, j, q).some((v) =>
          d > 0 ? t > v.start && t < v.start + come.total : t > v.out && t <= v.end,
        ),
      );
    },
  }));
