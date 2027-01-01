// Who has to stop, and where, when something of the terminal stops. Each one goes on along its way
// until it would need who has stopped, and waits in a place where nobody else goes by. As all of them
// wait the same seconds, and those are a whole number of rounds of the traffic, later they fit again
// among the others.
import { shuttleAt, truckAt } from "../exchange.js";
import { isUp, laneRtg, stationRtg, stsAt } from "../sim.js";
import { bodies, craneTrucks } from "../traffic.js";
import { trainTrucks } from "../trainroad.js";
import { ownHour } from "./hours.js";
import { meet, period, roadOf, wider } from "./road.js";

export const beat = 300; // seconds after which the streets are the same: a delay is a multiple of it
const hours = 7200, // seconds after a stop until which the trucks that come later are looked for
  gap = 1.3, // more metres of air than touching() asks for, around each one in a queue
  sway = 0.6, // the same around who waits, for those that go by while it sets off
  braking = 1.1, // m/s²
  quiet = 0.5; // seconds to stop what is not moving
// Remainder from 0 to k - 1, also when n is negative
const mod = (n, k) => ((n % k) + k) % k;

// The times at which a vehicle of a lane and one of its two cranes need each other, as
// { crane, truck, from, to } in hours of the lane, for the laps that touch a stretch of time. A crane
// that has to come down over a truck finds it there, and a shuttle finds the ground free.
export function meetings(lane, from, to) {
  const { phase, delay, trucks, boxes, start, hands, loose } = lane,
    every = lane.every ?? boxes * 150,
    list = [],
    // Laps last `trucks` times `every`. The first one that may still be on its way
    first = Math.floor((from + phase - start) / every) - trucks - 1,
    last = Math.ceil((to + phase - start) / every) + 1;
  for (let n = first; n <= last; n++) {
    const truck = mod(n, trucks),
      own = n * every - phase, // hour in which the first cycle of the lap begins
      add = (crane, a, b) => list.push({ crane, truck, from: own + a, to: own + b });
    if (!hands) {
      // With two containers of 20 ft lifted one by one, the truck of a load comes sooner and the one
      // of a discharge leaves later.
      const slow = every === 150 && loose === mod(n, 2);
      add("sts", slow && loose ? -20 : 48, every - 150 + (slow && !loose ? 136 : 76));
      add("yard", delay + 86, delay + every - 150 + 108);
      continue;
    }
    const [[up, down], [back, out]] = hands,
      take = 359 - out, // when it takes the load from the block, by the clock of its crane
      set = (trucks - 1) * every + 284 - back; // and when it leaves it at the quay
    add("sts", up - 19, up + 4);
    add("yard", delay + down - 6, delay + down + 18);
    add("yard", delay + take - 18, delay + take + 4);
    add("sts", set - 6, set + 18);
  }
  return list.filter((m) => m.to > from && m.from < to);
}
// Names of what moves: "sts 3" and "yard 3" are the cranes of a lane, "truck 3 1" one of its
// vehicles, "gate 5" the yard crane of a station and "turn 5 1234" the road truck of one of its turns.
const read = (id) => {
  const [kind, i, k] = id.split(" ");
  return { kind, i: Number(i), k: Number(k) };
};
// What there is to know of a terminal to stop it: poser(id), the pose of a vehicle as a function of an
// hour of its own, and calm(id, h), whether a crane may wait at one
export function things({ G, traffic }) {
  // The same hours are asked for many times.
  const known = new Map(),
    poser = (id) => {
      if (known.has(id)) return known.get(id);
      const { kind, i, k } = read(id),
        st = traffic.stations[i],
        list = new Map(),
        find =
          kind === "truck"
            ? (h) => craneTrucks(traffic.cranes[i], h)[k]
            : (h) => {
                const s = h + st.phase - k * st.period - st.start;
                return s < 0 || s > st.total ? null : st.at(s);
              },
        pose = (h) => {
          if (!list.has(h)) list.set(h, find(h));
          return list.get(h);
        };
      known.set(id, pose);
      return pose;
    };
  // 2 for a crane at rest with its hook up and empty, 1 with something on it and 0 at work
  const calm = (id, h) => {
    const { kind, i } = read(id);
    if (kind === "sts") {
      const { hook, locked } = stsAt(h + traffic.cranes[i].phase, undefined, traffic.cranes[i]);
      return hook < 22.5 ? 0 : locked ? 1 : 2;
    }
    if (kind === "yard") {
      const lane = traffic.cranes[i],
        { stops, reach, keep } = G.cranes[i].block,
        at = h + lane.phase - lane.delay,
        m = laneRtg(at, stops, { ...lane, calls: undefined }, reach, keep);
      return m.away || !isUp(m, 10.5, keep) ? 0 : m.locked ? 1 : 2;
    }
    const { phase, period: own, block, places } = traffic.stations[i],
      { stops, reach, keep } = block,
      m = stationRtg(h + phase, own, stops, reach, places, keep);
    return m.away || !isUp(m, 11, keep) ? 0 : m.locked ? 1 : 2;
  };
  return { poser, calm };
}

// Stops of all those that have to wait, by their names, when the ones of `first`, a list of
// [name, stop], stop at the hour `at` or later, and nobody may go through `walls`, a list of
// { list, from } with bodies and the hour since when they are there. free(list) tells that some bodies
// are where nobody may wait. `delay` are the seconds that they will wait. One of `first` with `early` may
// stop before its hour. Null when somebody has no place where to wait.
export const jam = (world, given) =>
  halt(world, given) ??
  (world.traffic.cranes.some((lane) => lane?.queue) ? halt(world, given, true) : null);
// The same, and with `inLine` the AGVs that queue stop only where they were already waiting
function halt(world, { at, first, walls = [], free = () => false, delay = 900 }, inLine = false) {
  const { traffic } = world,
    road = roadOf(traffic),
    { poser, calm } = things(world),
    stops = new Map(first),
    given = new Set(first.filter(([, { early }]) => !early).map(([id]) => id)),
    limits = new Map(), // latest hour at which each one may stop
    standing = new Map(), // bodies of those that wait on the road
    horizon = at + 2 * period;
  let sound = true;
  // Tells one that it has to stop at an hour, or before it
  const hurry = (id, hour) => {
    if (stops.has(id) ? stops.get(id).cut <= hour : (limits.get(id) ?? Infinity) <= hour) return;
    if (given.has(id) || hour < at) {
      sound = false;
      return;
    }
    limits.set(id, hour);
    stops.delete(id);
    standing.delete(id);
  };
  const groupOf = (id) => {
      const { kind, i } = read(id);
      return kind === "truck" ? `lane ${i}` : kind === "turn" ? `gate ${i}` : "";
    },
    moves = (id) => /^t/.test(id),
    // Those of the road that count as one of the names above
    known = (mover, t) => {
      const { kind, i, k } = read(mover.id);
      if (kind === "truck") return [`truck ${i} ${k}`];
      if (kind !== "road") return [];
      const st = traffic.stations[i],
        every = st.boxes * st.period,
        e = t + st.phase - st.start,
        list = [];
      for (let m = Math.ceil((e - st.total) / every); m <= Math.floor(e / every); m++)
        list.push(`turn ${i} ${m * st.boxes}`);
      return list;
    };
  // Those of a lane or of a station that are on the road at some time from `at` on
  const mates = (group) => {
    const { kind, i } = read(group);
    if (kind === "lane")
      return Array.from({ length: traffic.cranes[i].trucks }, (_, k) => `truck ${i} ${k}`);
    if (kind !== "gate") return [];
    const list = new Set();
    for (let t = at; t < horizon; t += traffic.stations[i].period)
      for (const id of known({ id: `road ${i}` }, t)) list.add(id);
    return [...list];
  };
  // First hour from `from` to `to` at which a vehicle on its way touches some bodies, or undefined
  const contact = (id, list, from, to) => {
    const pose = poser(id);
    for (let h = Math.max(at, from); h <= to; h++) {
      const p = pose(h);
      if (!p) continue;
      if (list.every((b) => Math.abs(b[2] - p.x) + Math.abs(b[3] - p.z) > 52)) continue;
      if (meet(bodies(p), list)) return h;
    }
  };
  // Latest hour at which a crane can wait, not after its limit
  const settle = (id, limit) => {
    for (const least of [2, 1])
      for (let h = limit; h >= at; h--) if (calm(id, h) >= least) return { cut: h, soft: quiet };
  };
  // The same for a vehicle, in a place where it is in nobody's way or, without one, where the fewest of
  // the others go by. Those, as `behind`, have to wait too.
  const park = (id, limit) => {
    const group = groupOf(id),
      pose = poser(id),
      queues = read(id).kind === "truck" && traffic.cranes[read(id).i].queue,
      air = queues ? 0.3 : sway, // they go by each other along two lanes that are closer than that
      others = [...standing].filter(([o]) => o !== id).map(([o, l]) => [o, stops.get(o).cut, l]),
      // The one that stopped first also goes first, by the place where the other one still waits. Those that go
      // one behind the other are looked at second by second, while only one of the two has stopped or gone on.
      shut = (h, soft, list) =>
        others.some(([o, cut, l]) => {
          const doubt =
            cut < h
              ? contact(o, wider(list, air), cut, h + 3)
              : contact(id, wider(l, air), h, cut + 3);
          if (doubt === undefined) return false;
          const [own, other] = [{ cut: h, soft }, stops.get(o)],
            ends = [own, other].flatMap((s) => [s.cut - s.soft, s.cut + s.soft]);
          for (let t = Math.floor(Math.min(...ends)); t <= Math.max(...ends); t++)
            for (const hour of [t, t + delay]) {
              const p = pose(ownHour(own, delay, hour)),
                q = poser(o)(ownHour(other, delay, hour));
              if (!p || !q || Math.abs(p.x - q.x) + Math.abs(p.z - q.z) > 52) continue;
              if (meet(wider(bodies(p), air), bodies(q))) return true;
            }
          return false;
        });
    let last = at - 1;
    // As far as it can go
    for (let h = at; h <= limit; h++) {
      const p = pose(h);
      if (p && others.some(([, cut, list]) => h >= cut && meet(bodies(p), list))) break;
      if (p && walls.some((w) => h >= w.from && meet(bodies(p), w.list))) break;
      last = h;
    }
    const mine = (mover) =>
      mover.group === group || known(mover, at).some((o) => stops.has(o) || limits.has(o));
    // Whether it touches somebody who goes by while it brakes or sets off
    const rolls = (h, soft, skip) => {
      for (let s = -Math.ceil(soft); s <= soft; s++)
        for (const hour of [h + s, h + delay + s]) {
          const p = pose(ownHour({ cut: h, soft }, delay, hour));
          let hit = false;
          if (p)
            road.each(hour, skip, (x, z, list) => {
              if (Math.abs(p.x - x) + Math.abs(p.z - z) < 60) hit ||= meet(bodies(p), list());
            });
          if (hit) return true;
        }
      return false;
    };
    let best;
    for (let h = last; h >= at; h--) {
      const p = pose(h);
      if (!p) return { cut: h, soft: quiet };
      const near = pose(h - 0.5) ?? p,
        speed = 2 * Math.hypot(p.x - near.x, p.z - near.z),
        soft = Math.max(quiet, speed / (2 * braking));
      if (h - soft < at || (inLine && queues && speed > 0.01)) continue;
      const list = wider(bodies(p), gap);
      if (others.some(([, , l]) => meet(list, l)) || walls.some((w) => meet(list, w.list)))
        continue;
      if (free(list)) continue;
      const own = bodies(p),
        behind = road.across(own, mine);
      if (best && behind.size >= best.behind.size) continue;
      // Those of the exchange and of the trains do not wait for anybody on the road.
      if (
        [...behind].some(({ group }) => ["exchange", "train"].includes(group)) ||
        shut(h, soft, own)
      )
        continue;
      if (rolls(h, soft, (mover) => mine(mover) || behind.has(mover))) continue;
      best = { cut: h, soft, list: own, behind };
      if (!behind.size) break;
    }
    return best;
  };

  // Tells some of the road to stop before they touch some bodies that are there from an hour on
  const hold = (movers, list, from) => {
    // The road repeats, so whoever gets there does it within a period.
    for (const mover of movers)
      for (const id of new Set([0, 150, 300, 450, 600].flatMap((s) => known(mover, from + s)))) {
        const hour = contact(id, list, from, from + period);
        if (hour !== undefined) hurry(id, hour - 1);
      }
  };
  for (const { list, from } of walls) {
    // Nor for a wall
    if (road.across(list, (mover) => mover.group !== "train").size) return null;
    const passing = road.passing(list);
    hold(
      road.movers.filter((mover) => passing.has(mover.id)),
      list,
      from,
    );
  }
  const pending = [...stops.keys()];
  for (let tries = 0; sound && tries < 400; tries++) {
    const id = pending.shift();
    if (id === undefined) {
      // The one that has less time to stop
      const [next] = [...limits].filter(([o]) => !stops.has(o)).sort((a, b) => a[1] - b[1]);
      if (!next) return follow(traffic, stops, at + hours + delay - 900);
      const stop = (moves(next[0]) ? park : settle)(...next);
      if (!stop) return null;
      const { list, behind = [], ...own } = stop;
      stops.set(next[0], own);
      hold(behind, list, own.cut);
      if (list) standing.set(next[0], list);
      pending.push(next[0]);
      continue;
    }
    if (!stops.has(id)) continue;
    const { kind, i, k } = read(id),
      { cut } = stops.get(id);
    // Who needs it later cannot go on either.
    if (kind === "turn" || kind === "gate") {
      const { phase, period: own, boxes } = traffic.stations[i],
        turns = kind === "turn" ? [id] : mates(`gate ${i}`);
      for (const turn of turns) {
        const begins = read(turn).k * own - phase,
          other = kind === "turn" ? `gate ${i}` : turn;
        if (begins + (boxes - 1) * own + 36 > cut) hurry(other, begins + 1);
      }
    } else
      for (const m of meetings(traffic.cranes[i], cut, horizon)) {
        const pair = [`${m.crane} ${i}`, `truck ${i} ${m.truck}`];
        if (kind === "truck" ? m.truck === k : m.crane === kind)
          hurry(pair[kind === "truck" ? 0 : 1], Math.max(cut, m.from));
      }
    // And who would run into it stops behind.
    const list = standing.get(id);
    if (!list) continue;
    const passing = road.passing(list);
    for (const o of new Set([...mates(groupOf(id)), ...limits.keys(), ...stops.keys()])) {
      // The road truck of a turn is the one of its station.
      if (o === id || !moves(o) || !passing.has(o.replace(/^turn (\d+) .*/, "road $1"))) continue;
      const to = stops.get(o)?.cut ?? limits.get(o) ?? horizon,
        hour = contact(o, list, cut, to);
      if (hour !== undefined) hurry(o, hour - 1);
    }
  }
  return null;
}

// Adds to the stops those of the road trucks that come until an hour after the last one that waits for
// the crane of a station: they set off as much later. Gives the stops.
export function follow(traffic, stops, until) {
  for (const [j, { boxes, period: own, phase, start }] of traffic.stations.entries()) {
    const gate = stops.get(`gate ${j}`);
    if (!gate) continue;
    const held = [...stops.keys()].filter((id) => id.startsWith(`turn ${j} `)),
      last = Math.max(
        boxes * Math.floor((gate.cut + phase) / own / boxes),
        ...held.map((id) => read(id).k),
      );
    for (let k = last + boxes; k * own - phase + start < until; k += boxes)
      stops.set(`turn ${j} ${k}`, { cut: k * own - phase + start - 1, soft: quiet });
  }
  return stops;
}
// Poses of the vehicles of a lane, each one at its own hour
const laneAt = (lane, i, stops, delay, t) =>
  Array.from({ length: lane.trucks }, (_, k) => {
    const id = `truck ${i} ${k}`;
    return [id, craneTrucks(lane, ownHour(stops.get(id), delay, t))[k]];
  });
// The same of the road trucks of station number j, as stationTrucks() gives them. The ones that have
// waited come later than usual.
export function stationAt(st, j, stops, delay, t) {
  const every = st.boxes * st.period,
    e = t + st.phase - st.start,
    list = [];
  for (let m = Math.ceil((e - delay - st.total) / every); m <= Math.floor(e / every); m++) {
    const turn = m * st.boxes,
      s = ownHour(stops.get(`turn ${j} ${turn}`), delay, t) + st.phase - m * every - st.start;
    if (s >= 0 && s <= st.total) list.push({ turn, e: s + st.start, pose: st.at(s) });
  }
  return list;
}
// Truck j of an exchange at t with some stops, or null. The one of an accident has a way of its own, `at`.
export function visitAt(yard, j, stops, delay, t) {
  const stop = stops.get(`visit ${j}`);
  return stop?.at ? stop.at(t) : truckAt(yard.trucks[j], ownHour(stop, delay, t));
}
// The same of its shuttle j
export function shuttleThen(yard, j, stops, delay, t) {
  const stop = stops.get(`shuttle ${j}`);
  return stop?.at ? stop.at(t) : shuttleAt(yard, j, ownHour(stop, delay, t));
}
// All of them that are there, as [name, pose]
const yardAt = (yard, stops, delay, t) =>
  [
    ...(yard?.trucks ?? []).map((_, j) => [`visit ${j}`, visitAt(yard, j, stops, delay, t)]),
    ...(yard?.shuttles ?? []).map((_, j) => [
      `shuttle ${j}`,
      shuttleThen(yard, j, stops, delay, t),
    ]),
  ].filter(([, p]) => p);
// Those of the road at t with the stops of jam(), as crowd() of drive() has to give them. `crew` are
// the vehicles of the response that go before.
export function crowdOf({ traffic }, stops, delay, crew = []) {
  const road = roadOf(traffic),
    held = new Set(
      [...stops.keys()]
        .map((id) => read(id))
        .flatMap(({ kind, i }) =>
          kind === "truck"
            ? [`lane ${i}`]
            : kind === "turn"
              ? [`gate ${i}`]
              : ["visit", "shuttle"].includes(kind)
                ? ["exchange"]
                : [],
        ),
    ),
    skip = (mover) => held.has(mover.group);
  return (t, fn) => {
    road.each(t, skip, fn);
    for (const group of held) {
      const { kind, i } = read(group),
        list =
          kind === "lane"
            ? laneAt(traffic.cranes[i], i, stops, delay, t)
            : kind === "gate"
              ? stationAt(traffic.stations[i], i, stops, delay, t).map((v) => [v.turn, v.pose])
              : yardAt(traffic.exchange, stops, delay, t);
      for (const [, p] of list) if (p) fn(p.x, p.z, () => bodies(p));
    }
    for (const c of crew) {
      const p = c.at(t);
      if (p) fn(p.x, p.z, () => [c.discs(p)]);
    }
  };
}
// Where all those of the road are at t with the stops of jam(), as [name, bodies]. `rail` is the terminal of
// trains as the incident leaves it.
export function roadAt({ G, traffic }, stops, delay, t, rail = G?.rail) {
  const list = [
    ...(traffic.train?.length ? trainTrucks(rail, t) : []).map((o) => [`train ${o.rig}`, o.pose]),
    ...traffic.cranes.flatMap((lane, i) => (lane ? laneAt(lane, i, stops, delay, t) : [])),
    ...traffic.stations.flatMap((st, j) =>
      stationAt(st, j, stops, delay, t).map((v) => [`turn ${j} ${v.turn}`, v.pose]),
    ),
    ...yardAt(traffic.exchange, stops, delay, t),
  ];
  return list.filter(([, p]) => p).map(([id, p]) => [id, bodies(p)]);
}
