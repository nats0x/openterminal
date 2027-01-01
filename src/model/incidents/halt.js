// The whole terminal at rest, as when the wind goes over the limit. All that goes over the ground stops
// where it is at the same hour, so that nobody runs into anybody, and each crane a bit before or after it,
// with its hook up and empty. The few vehicles whose crane cannot do it stop some seconds away from the
// others, if nobody is in their way.
import { craneAt } from "../exchange.js";
import { isUp } from "../sim.js";
import { bodies } from "../traffic.js";
import { ownHour } from "./hours.js";
import { follow, meetings, things } from "./jam.js";
import { meet, roadOf } from "./road.js";

const soft = 6, // seconds that the vehicles take to stop, the fastest ones too
  sooner = 30, // seconds before its vehicles in which a crane may stop
  later = 100, // and after them
  apart = 40, // seconds between some vehicles and the others
  few = 5; // groups of vehicles of the quay that may stop by themselves

// The cranes that share some vehicles, each one with the times at which it needs one of them, as
// [vehicle, from, to], and the names of those that are on the road at an hour
function groupsOf({ cranes, stations }, from, to) {
  return [
    ...cranes.flatMap((lane, i) => {
      if (!lane) return [];
      const list = meetings(lane, from, to),
        names = Array.from({ length: lane.trucks }, (_, k) => `truck ${i} ${k}`);
      return {
        name: `lane ${i}`,
        cranes: ["sts", "yard"].map((kind) => ({
          id: `${kind} ${i}`,
          needs: list.filter((m) => m.crane === kind).map((m) => [names[m.truck], m.from, m.to]),
        })),
        there: () => names,
      };
    }),
    ...stations.map(({ phase, period, boxes, start, total }, j) => {
      const every = boxes * period,
        turns = (a, b) =>
          Array.from({ length: Math.max(0, Math.floor(b) - Math.ceil(a) + 1) }, (_, k) => {
            return Math.ceil(a) + k;
          });
      return {
        name: `gate ${j}`,
        cranes: [
          {
            id: `gate ${j}`,
            needs: turns((from + phase) / every - 1, (to + phase) / every).map((m) => [
              `turn ${j} ${m * boxes}`,
              m * every - phase + 1,
              (m + 1) * every - period - phase + 36,
            ]),
          },
        ],
        there: (hour) =>
          turns(
            (hour + phase - start - total - soft) / every,
            (hour + phase - start + soft) / every,
          ).map((m) => `turn ${j} ${m * boxes}`),
      };
    }),
  ];
}
// The first hour from `from` to `to` at which it can stop, as { hour, stops }: the stops are those of jam(),
// with those of the exchange as "visit 3" and "shuttle 1". Null when there is none.
export function halt(world, from, to) {
  const { traffic } = world,
    { exchange: yard } = traffic,
    { poser, calm } = things(world),
    road = roadOf(traffic),
    groups = groupsOf(traffic, from - sooner - apart, to + later + apart),
    known = new Map(),
    // Whether a crane has its hook up and empty
    free = (id, h) => {
      const key = `${id} ${h}`;
      if (!known.has(key)) known.set(key, calm(id, h) === 2);
      return known.get(key);
    },
    // Whether a vehicle that stops at an hour is already where a crane finds it until another one
    waits = (id, hour, end) => {
      const pose = poser(id),
        o = pose(hour - soft);
      for (let h = hour - soft; h <= end; h++) {
        const p = pose(h);
        if (!o || !p || Math.hypot(p.x - o.x, p.z - o.z) > 0.02) return false;
      }
      return true;
    },
    // Hour at which a crane stops when its vehicles do it at `hour`, or undefined
    rests = ({ id, needs }, hour) => {
      for (let d = 0; d <= later; d++) {
        const [after, before] = [hour + d, hour - d];
        if (
          free(id, after) &&
          needs.every(([v, a, b]) => b <= hour || a >= after || waits(v, hour, Math.min(b, after)))
        )
          return after;
        if (d <= sooner && free(id, before) && needs.every(([, a, b]) => b <= before || a >= hour))
          return before;
      }
    },
    // Hours at which the cranes of a group stop, or null
    settle = (g, hour) => {
      const cuts = g.cranes.map((c) => rests(c, hour));
      return cuts.includes(undefined) ? null : cuts;
    };
  // Whether the vehicles of a group that stop at `own` get in the way of the ones that do it at `hour`, or
  // of those in `apart`, a map of groups and hours, while some of them have stopped and the others have not
  // and, `delay` seconds later, when they go on
  const blocks = (g, own, hour, others) => {
    const delay = 4 * (apart + soft),
      skip = (mover) =>
        mover.group === g.name || [...others.keys()].some((o) => o.name === mover.group),
      bodiesAt = (o, cut, t) =>
        o.there(cut).flatMap((id) => {
          const p = poser(id)(Math.round(ownHour({ cut, soft }, delay, t)));
          return p ? bodies(p) : [];
        });
    for (const begins of [0, delay])
      for (let t = Math.min(own, hour) - soft; t <= Math.max(own, hour) + soft; t++) {
        const list = bodiesAt(g, own, begins + t);
        if (road.at(list, ownHour({ cut: hour, soft }, delay, begins + t), skip)) return true;
        for (const [o, cut] of others) if (meet(list, bodiesAt(o, cut, begins + t))) return true;
      }
    return false;
  };
  for (let hour = from; hour <= to; hour++) {
    if (yard?.cranes.some((c, i) => !isUp(craneAt(yard, i, hour), 11, c.block.keep))) continue;
    const hours = new Map(),
      bad = [];
    for (const g of groups) {
      if (bad.length > few) break;
      const cuts = settle(g, hour);
      if (cuts) hours.set(g, [hour, cuts]);
      // The barriers of the gates know only one hour.
      else bad.push(...(g.name.startsWith("gate") ? Array(few + 1) : [g]));
    }
    if (bad.length > few) continue;
    const others = new Map();
    for (const g of bad)
      for (let d = 1; d <= apart && !others.has(g); d++)
        for (const own of [hour + d, hour - d]) {
          const cuts = settle(g, own);
          if (!cuts || blocks(g, own, hour, others)) continue;
          hours.set(g, [own, cuts]);
          others.set(g, own);
          break;
        }
    if (others.size < bad.length) continue;
    const stops = new Map();
    for (const [g, [cut, cuts]] of hours) {
      for (const [i, { id }] of g.cranes.entries()) stops.set(id, { cut: cuts[i], soft: 0.5 });
      for (const id of g.there(cut)) stops.set(id, { cut, soft });
    }
    for (const j of (yard?.trucks ?? []).keys()) stops.set(`visit ${j}`, { cut: hour, soft });
    for (const j of (yard?.shuttles ?? []).keys()) stops.set(`shuttle ${j}`, { cut: hour, soft });
    return { hour, stops: follow(traffic, stops, hour + 7200) };
  }
  return null;
}
