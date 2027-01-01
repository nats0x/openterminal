// Road trucks and shuttle carriers of an exchange gate, as functions of the hour. A truck backs into its
// bay from the aisle. A shuttle takes its container to a block, goes on to another one for that of the next
// truck and comes back. The crane of each block stacks what they leave and has the next one ready for them.
import { t } from "../i18n/index.js";
import { fleet, trail } from "./carriers.js";
import { checks, comes, goes } from "./circuit.js";
import { spots } from "./gates.js";
import { smooth } from "./motion.js";
import { chassis, stacked, tripRtg, tripSeconds } from "./sim.js";
import { exchangeFeet, grip, rest } from "./sizes.js";
import { whole } from "./steps.ts";
import { timetable } from "./timetable.js";
import {
  axles,
  bodyPoints,
  cleared,
  corners,
  craneLoops,
  lanesOf,
  pieceOf,
  route,
  touching,
  trip,
} from "./traffic.js";

export const period = 600; // seconds from a truck to the next one of its bay
const dt = 0.5,
  roads = 300, // seconds after which the trucks of the blocks do the same again
  bins = roads / dt,
  size = period / dt,
  booth = 3, // as in traffic.js
  turn = 22, // metres from the lanes to where a truck that backs comes in line with its bay
  past = 14, // and the ones that it has gone by then across the aisle, at 45 degrees
  slower = 2.4, // times that it takes to back what it would take to come out
  gear = 2, // seconds that it stands still before backing
  rows = [56, 44], // where trucks cross between the lanes and the aisle: on their way in and out
  out = 9, // seconds for the driver to get to the safety cabin, or back in the cab
  { shuttle: kind } = fleet,
  bend = 8, // radius of the turns of a shuttle in the exchange
  apart = 4.39, // half of what goes from a shuttle to another: its width and 3 m
  crane = 144, // seconds from when a shuttle leaves a block until the next one can come in
  late = 3, // seconds between the laps of the second shuttle that are tried
  ring = 3; // places in the block. A container leaves two laps after it has come
export const heights = { truck: chassis, ground: kind.low, road: 1.95, up: 3.5, clear: 4.4 };
// Bays of each shuttle in a lap: where it leaves a container and where it takes the next one
const teams = [
  [
    [0, 1],
    [4, 5],
  ],
  [
    [2, 3],
    [6, 7],
  ],
];
const mod = (v, n) => ((v % n) + n) % n;

// Way of a truck of a bay through lane k. comes(s) is its place s seconds after it left the
// city, until it is `parked`, and goes(s) the one s seconds after it leaves its bay, until `exit`.
function visit(G, v, k) {
  const g = G.gate,
    [a, b] = [g.lane(1, k), g.lane(-1, k)],
    P = g.portal,
    { at } = G.exchange,
    far = G.city - 60,
    fast = (z) => z < P - 130,
    // Points of the aisle and of the bay
    p = (u, z) => Object.values(at(u, z)),
    // Across the aisle, so many metres from the line of the bay
    across = (m) => p(turn - m * Math.SQRT1_2, v - m * Math.SQRT1_2),
    entry = checks(g, k),
    stood = booth * entry.length,
    go = trip(
      [
        ...comes(g, k, far),
        [a, P - 62, 30],
        [a, P + rows[0]],
        p(spots.down, rows[0]),
        p(spots.down, v + spots.down - turn),
        across(past + 30),
      ],
      [...entry, across(past)],
      false,
      fast,
      axles.road,
    ),
    // It backs along the way that it would take to come out, which is the only one without sliding.
    back = trip(
      [p(spots.bay + 9, v), p(turn, v), across(past + 30)],
      [p(spots.bay, v), across(past)],
      false,
      undefined,
      axles.road,
    ),
    leave = trip(
      [
        p(spots.bay + 9, v),
        p(spots.up, v),
        p(spots.up, rows[1]),
        [b, P + rows[1]],
        [b, P - 62, 30],
        ...goes(g, k, far),
      ],
      [p(spots.bay, v), [b, P + 6]],
      false,
      fast,
      axles.road,
    );
  const backs = back.schedule(0, [0, 0]),
    // Seconds to a stop of a way
    to = (w, k) => w.travel(0, w.stopAt.at(k)),
    [s0, s1] = [to(back, 0), to(back, 1)],
    first = go.schedule(0, [...entry.map(() => booth), 0]),
    shunt = to(go, -1) + stood,
    parked = shunt + gear + (s1 - s0) * slower,
    last = leave.schedule(0, [0, booth]),
    l0 = to(leave, 0);
  return {
    parked,
    passIn: to(go, -2) + stood,
    checked: entry.slice(1).map((_, i) => cleared(go, i)), // when it leaves each pre-gate
    passOut: to(leave, 1) - l0 + booth,
    exit: last.total - l0,
    comes: (s) =>
      s < shunt
        ? first.at(s)
        : backs.at(s1 - Math.min(s1 - s0, Math.max(0, s - shunt - gear) / slower)),
    goes: (s) => last.at(l0 + s),
  };
}

// Way of a shuttle through some corners [x, z, r], at rest at both ends. at(s) is its place after s
// seconds, with `run`, what its wheels have rolled, up to `rolled`. With `back` it goes with its front
// behind. slow(p) is the most that it may go at a point. Null when a turn does not fit.
function drive(points, back, slow) {
  const path = trail(points, [points[0], points.at(-1)], kind);
  if (!path) return null;
  const { list } = path,
    n = list.length,
    way = back ? -1 : 1,
    ds = list.map((p, i) => (list[i + 1]?.s ?? p.s) - p.s),
    steer = list.map((p) => -way * Math.atan(kind.axle * p.k)),
    v = list.map((p, i) => {
      const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)],
        rate = Math.abs(steer[b] - steer[a]) / (list[b].s - list[a].s);
      return Math.min(
        slow(p),
        Math.sqrt(kind.lateral / (Math.abs(p.k) + 1e-9)),
        0.4 / (rate + 1e-9), // rad/s of the wheels, as in carriers.js
      );
    });
  const pose = (i, u) => {
    const [p, q] = [list[i], list[Math.min(n - 1, i + 1)]],
      f = ds[i] ? Math.min(1, Math.max(0, u / ds[i])) : 0;
    return {
      type: "shuttle",
      x: p.x + (q.x - p.x) * f,
      z: p.z + (q.z - p.z) * f,
      angle: p.a + Math.atan2(Math.sin(q.a - p.a), Math.cos(q.a - p.a)) * f + (back ? Math.PI : 0),
      steer: steer[i] + (steer[Math.min(n - 1, i + 1)] - steer[i]) * f,
      run: way * (p.s + (q.s - p.s) * f),
    };
  };
  const { total, at } = timetable({ ds, v, stopAt: [0, n - 1], loop: false, pose }).schedule(
    0,
    [0, 0],
  );
  return { total, at, rolled: way * list.at(-1).s };
}

// Ways of a shuttle along the streets: from the mouth of the exchange to the block of the door X, from
// there to that of Y, and home. Null when it cannot get there.
function streets(G, X, Y) {
  const { road } = G.exchange,
    J = [road.x, road.z],
    // The last street goes on up to the road of the exchange.
    net = {
      h: G.roads.h.map((r) =>
        r.at === road.z ? { ...r, from: Math.min(r.from, road.x), to: Math.max(r.to, road.x) } : r,
      ),
      v: G.roads.v,
    },
    keep = lanesOf(net),
    minus = (h) => h.map((c) => -c + 0),
    node = (d) => [d.x, d.z],
    own = (h) => ({ x: road.x, z: road.z, h, off: spots.aside }),
    inside = (d, h) => ({ x: d.x, z: d.z, h, off: 0 }),
    spot = ({ b }) => {
      const p = b.at(b.x, b.lane);
      return [p.x, p.z];
    },
    mouth = (dir) => [road.x - dir * spots.aside, road.edge - 7],
    slow = ({ z }) => (z < road.edge ? 5 : 8),
    soft = (pts) => pts.map((p) => [...p, 9]);
  const there = route(net, [J, node(X)], J, [0, 1], node(X), X.way),
    home = route(net, [J, node(Y)], node(Y), minus(Y.way), J, [0, -1]);
  if (!there || !home) return null;
  const go = drive(
      [mouth(1), ...soft(corners([own([0, 1]), ...there.map(keep), inside(X, X.way)])), spot(X)],
      false,
      slow,
    ),
    come = drive(
      [
        spot(Y),
        ...soft(corners([inside(Y, minus(Y.way)), ...home.map(keep), own([0, -1])])),
        mouth(-1),
      ],
      true,
      slow,
    );
  // It backs out to one side of the street or to the other, and goes on forwards from there.
  let best = null;
  for (const s of [1, -1]) {
    const along = X.way[0] ? [0, s] : [s, 0],
      ahead = minus(along),
      m = 17,
      stop = { x: X.x + along[0] * m, z: X.z + along[1] * m, h: along },
      u = X.way[0] ? stop.z : stop.x;
    if (u < X.street.from || u > X.street.to) continue;
    const at = node(stop),
      next = route(net, [at, node(Y)], at, ahead, node(Y), Y.way);
    if (!next) continue;
    const { off } = keep(stop),
      wait = [at[0] - ahead[1] * off, at[1] + ahead[0] * off],
      back = drive(
        [spot(X), ...soft(corners([inside(X, minus(X.way)), { ...stop, off: -off }])), wait],
        true,
        slow,
      ),
      on = drive(
        [
          wait,
          ...soft(corners([{ ...stop, h: ahead, off }, ...next.map(keep), inside(Y, Y.way)])),
          spot(Y),
        ],
        false,
        slow,
      );
    if (back && on && !(best && best.back.total + best.on.total <= back.total + on.total))
      best = { back, on };
  }
  return go && come && best && { go, ...best, come };
}
// Ways of shuttle i in the exchange: in(k) to a bay, wait(k) from a bay to where it waits, past the last
// one, set(k) from there to another bay and out(k) from a bay to the streets
function yardWays({ at, d, bays, road }, i) {
  const p = (u, v) => Object.values(at(u, v)),
    // The road may be a bit off its usual place.
    u0 = Math.abs(road.x - at(0, 0).x),
    lane = (dir) => u0 - dir * d * spots.aside,
    mouth = (dir) => [road.x - dir * spots.aside, road.edge - 7],
    stand = p(u0 + (i ? 1 : -1) * spots.aside, bays.at(-1) - 13),
    slow = ({ x }) => (Math.abs(x - at(0, 0).x) < spots.mouth + 5.5 ? 2.4 : 6),
    way = (pts, back) => drive(pts, back, slow),
    own = u0 + (i ? 1 : -1) * spots.aside;
  return {
    in: (k) => way([mouth(-1), [...p(lane(-1), bays[k]), bend], p(spots.bay, bays[k])], true),
    wait: (k) => way([p(spots.bay, bays[k]), [...p(own, bays[k]), bend], stand], false),
    set: (k) => way([stand, [...p(own, bays[k]), bend], p(spots.bay, bays[k])], true),
    out: (k) => way([p(spots.bay, bays[k]), [...p(lane(1), bays[k]), bend], mouth(1)], false),
  };
}
// Seconds to take a container `m` metres up or down
const lifts = (m) => Math.max(1.5, (1.875 * Math.abs(m)) / 0.75);
// Whole number of steps of the clock, so that all that is compared falls on the same instants
const even = (s) => Math.ceil(s / dt - 1e-6) * dt;
// Bodies of a machine or of a truck every half second of a way of so many seconds
const trace = (at, long) =>
  Array.from({ length: Math.round(long / dt) + 1 }, (_, i) => bodyPoints(at(i * dt)));
// The same body with room around it for another shuttle
const wide = (p) => [...p.slice(0, 8), apart];

// Strip of the plan, along the quay, of the middle of a body. Two that touch are in the same one or in two
// that are next to each other, since their middles are not more than 34 m apart.
const band = (p) => Math.floor(p[3] / 34);
// Trucks and machines of the terminal by the half second of `roads` and by their band(), those near the gate
// or its road and those near the points of `ways`, as {body, of}: its bodyPoints() and the index of its
// station, or -1 for the ones that always stay, of the cranes, of the trains and of the stations before `least`.
function* traffic(G, { cranes, stations, train = [] }, ways, least) {
  const { x, portal: P, width, way } = G.gate,
    [gate, street] = [0, 1].map(() => Array.from({ length: bins }, () => new Map())),
    r = 14,
    far = spots.far + r,
    // The road to the gate may come from one side, through its pre-gates.
    aside = (way ?? []).flat().map((p) => p.x),
    boxes = [
      [
        gate,
        [
          Math.min(x - width / 2 - far, ...aside.map((u) => u - 2 * r)),
          G.city - 100,
          Math.max(x + width / 2 + far, ...aside.map((u) => u + 2 * r)),
          P + 80,
        ],
      ],
      ...ways.map((list) => {
        const [a, b] = [2, 3].map((k) => list.map((p) => p[k]));
        return [
          street,
          [Math.min(...a) - r, Math.min(...b) - r, Math.max(...a) + r, Math.max(...b) + r],
        ];
      }),
    ],
    // Metres from a pose to a box, 0 inside
    off = ({ x, z }, [a, b, c, d]) => Math.max(a - x, x - c, b - z, z - d, 0);
  const add = (of, at, long, every, from) => {
    // From the first instant of the clock
    const first = mod(-from, dt);
    for (let i = 0; first + i * dt < long; ) {
      const pose = at(first + i * dt),
        k = Math.round((first + from) / dt) + i;
      let least = Infinity;
      for (const p of pose.rear ? [pose, pose.rear] : [pose]) {
        const near = new Set();
        for (const [table, box] of boxes) {
          const m = off(p, box);
          least = Math.min(least, m);
          if (!m) near.add(table);
        }
        if (!near.size) continue;
        const body = bodyPoints(p);
        for (const table of near)
          for (let j = 0; j < bins; j += every / dt) {
            const all = table[mod(k + j, bins)],
              list = all.get(band(body));
            if (list) list.push({ body, of });
            else all.set(band(body), [{ body, of }]);
          }
      }
      // Nobody goes faster than 13 m/s, so it looks at the ones that are far in longer steps.
      i += Math.max(1, Math.floor(least / 13 / dt));
    }
  };
  for (const l of cranes)
    if (l) {
      const every = l.every ?? l.boxes * 150,
        // With containers one by one, the trucks of a load do not go like the ones of a discharge.
        kinds = l.every || l.loose === undefined ? 1 : 2;
      for (let k = 0; k < kinds; k++)
        add(-1, (s) => l.at(s, k), l.trucks * every, kinds * every, l.start - l.phase + k * every);
      yield;
    }
  for (const [i, s] of stations.entries()) {
    add(i < least ? -1 : i, s.at, s.total, s.boxes * s.period, s.start - s.phase);
    yield;
  }
  for (const leg of train.flatMap(({ come, go }) => [come, go]))
    add(-1, leg.at, leg.total, roads, -leg.phase);
  return { gate, street };
}
// The first station of an instant of traffic() with a truck that a body touches, Infinity without any
function hitBy(p, all) {
  let first = Infinity;
  for (let b = band(p) - 1; b <= band(p) + 1; b++)
    for (const { body, of } of all.get(b) ?? []) if (of < first && touching(p, body)) first = of;
  return first;
}
// For each half second of `roads`, the first station that a trace which begins then touches. Without
// that one and the ones after it, the way is clear.
function barred(list, street) {
  const by = Array(bins).fill(Infinity);
  for (const [i, p] of list.entries())
    for (let j = 0; j < bins; j++) {
      const k = mod(j - i, bins);
      if (by[k] >= 0) by[k] = Math.min(by[k], hitBy(p, street[j]));
    }
  return by;
}

// What a shuttle does in a period, from when it leaves with a container, as steps {from, to, way, still, y0,
// y1, a, b}: along a way or `still` at its end, with its load from y0 to y1 between the seconds a and b of the
// step. It waits `stay` seconds at the second block. Null when a lap does not have so many.
function round({ way, yard, bays, lap, stay }) {
  const steps = [],
    laps = [],
    { road, up, truck, ground, clear } = heights;
  let t = 0,
    y = road,
    on = null;
  const step = (long, y1 = y, a = 0, b = long) => {
      steps.push({ from: t, to: t + long, way: on, still: true, y0: y, y1, a, b });
      t += long;
      y = y1;
    },
    go = (w, ...rest) => {
      on = w;
      step(w.long, ...rest);
      steps.at(-1).still = false;
    },
    hoist = (y1) => step(even(lifts(y1 - y)), y1),
    pause = (s) => step(s);
  for (const [n, [give, take]] of bays.entries()) {
    const [there, wait, set, away] = [
        yard.in(give),
        yard.wait(give),
        yard.set(take),
        yard.out(take),
      ],
      o = {};
    if (![there, wait, set, away].every(Boolean)) return null;
    // To its block, where it leaves what it brings, and to the other one for the next
    go(way.go);
    hoist(ground);
    o.left = t;
    pause(1);
    hoist(clear);
    go(way.back);
    o.clear = t;
    pause(0.5);
    go(way.on);
    o.there = t;
    hoist(ground);
    o.got = t + 0.5;
    pause(1);
    hoist(road);
    pause(stay);
    o.home = t;
    go(way.come);
    // The truck that takes it away
    o.into = t;
    go(there, up, 0, there.near);
    hoist(truck);
    o.given = t;
    pause(1);
    hoist(clear);
    o.gone = t + wait.far;
    go(wait);
    // and the one that brings another
    const rest = (n + 1) * lap - t - set.long - 2 * even(lifts(clear - truck)) - away.long;
    if (rest < 2) return null;
    pause(even(rest) - 1);
    o.set = t;
    go(set);
    hoist(truck);
    o.taken = t + 0.5;
    pause(1);
    hoist(up);
    o.off = t + away.far;
    go(away, road, away.far, away.far + 4);
    pause((n + 1) * lap - t);
    laps.push(o);
  }
  let net = 0;
  for (const s of steps) {
    s.run = net - (s.still ? s.way.rolled : 0);
    if (!s.still) net += s.way.rolled;
  }
  return { steps, laps, net };
}

// Trucks, shuttles and cranes of the exchange of G, among the `cranes` and the `stations` of dispatch(), or
// null without an exchange. When its trucks find no gap the last stations leave, as few as it takes, or else
// it has half the trucks. If nothing helps, or its shuttles are `cut` off, all its lists are empty.
export const exchange = (G, others) => whole(exchanging(G, others));
// The steps of exchange(), as those of dispatching()
export function* exchanging(G, others) {
  if (!G.exchange) return null;
  const { stations } = others,
    all = stations.length,
    least = Math.max(0, all - spared),
    among = yield* seek(G, others, least);
  for (const laps of among ? [[roads, period], [period]] : [])
    for (let n = all; n >= least; n--) {
      const yard = yield* among(n, laps);
      if (!yard) continue;
      stations.length = n;
      return yard;
    }
  return { ...idle(G.exchange), cut: !among };
}
// What gets no trucks from dispatch() or in the `yard` of exchange() and stranded() does not say, as its
// warnings: the cranes of a ship whose trucks find no gap, and the exchange
export function stalled(G, { cranes }, yard) {
  const lost = G.cranes.filter(
      (c, i) => c.on && c.block && !cranes[i] && !craneLoops(G, c, false).next().done,
    ),
    list = [...new Set(lost.map((c) => c.ship))].map((ship) => {
      const [kind, index] = pieceOf(G, ship),
        text = t("{n} STS de {a} sin {b}: no queda hueco en las calles", {
          n: lost.filter((c) => c.ship === ship).length,
          a: ship.name,
          b: fleet[G.plan.carrier?.type]?.name ?? t("camiones"),
        });
      return { kind, index, text, stop: false };
    });
  // Without its two blocks, problems() says it.
  if (G.exchange?.doors.length && !yard.trucks.length) {
    const text = yard.cut
      ? t("Por el sentido de las calles, el intercambio se queda sin shuttles")
      : t("El intercambio se queda sin camiones: no queda hueco entre los demás");
    list.push({ kind: "gate", text, stop: false });
  }
  return list;
}
// Most stations that leave their place to the trucks of the exchange
const spared = 6;
// An exchange where nothing moves
const idle = (yard) => ({
  ...yard,
  ...{ doors: [], trucks: [], shuttles: [], cranes: [], loads: [] },
});
// A function that gives the exchange among the first n stations of `others`, n not under `least`, with
// one of some `laps` for its shuttles, or null when its trucks find no gap. Null when the shuttles find
// no way, or only one that is too long.
function* seek(G, others, least) {
  const yard = G.exchange,
    { doors } = yard;
  if (doors.length < 2) return null;
  const ways = [streets(G, ...doors), streets(G, doors[1], doors[0])];
  if (!ways.every(Boolean)) return null;
  // Each way knows its trace, and in the exchange when it goes past the end of the bays.
  const u = (p) => Math.abs(p.x - yard.at(0, 0).x),
    known = new Map(),
    measured = (w) => {
      w.long = even(w.total);
      w.trace = trace(w.at, w.long);
      w.wide = w.trace.map(wide);
      return w;
    };
  const inside = [0, 1].map((i) => {
    const make = yardWays(yard, i);
    return Object.fromEntries(
      Object.entries(make).map(([name, fn]) => [
        name,
        (k) => {
          const id = [name, k, i].join();
          if (!known.has(id)) {
            const w = fn(k);
            if (w) {
              measured(w);
              const passes = (test) =>
                Math.max(0, w.trace.findIndex((_, j) => test(u(w.at(j * dt)))) * dt);
              w.near = passes((v) => v < spots.mouth + 7);
              w.far = passes((v) => v > spots.mouth + 5.5);
            }
            known.set(id, w);
          }
          return known.get(id);
        },
      ]),
    );
  });
  for (const w of ways) for (const o of Object.values(w)) measured(o);
  const { gate, street } = yield* traffic(
    G,
    others,
    ways.flatMap((w) => Object.values(w).map((o) => o.trace)),
    least,
  );
  // Seconds of a round at which something happens, the same in every lap up to the way home
  const probe = [0, 1].map((i) =>
      round({ way: ways[i], yard: inside[i], bays: teams[i], lap: period, stay: 0 }),
    ),
    first = probe.map((r) => r?.laps[0]);
  if (!probe.every(Boolean)) return null;
  const still = (p, n) => Array(Math.round(n / dt)).fill(p),
    // Trace of a round up to a second
    traced = ({ steps }, from, to, key = "trace") =>
      steps
        .filter((s) => s.from >= from && s.to <= to)
        .flatMap((s) =>
          s.still ? still(s.way[key].at(-1), s.to - s.from) : s.way[key].slice(0, -1),
        ),
    leave = probe.map((r, i) => barred(traced(r, 0, first[i].home), street)),
    home = ways.map((w) => barred(w.come.trace, street)),
    find = visits(G, gate);
  // The rounds of both, or null when one has no time or they get too close
  const together = (lap, later, stay) => {
    const made = [0, 1].map((i) =>
      round({
        way: ways[i],
        yard: inside[i],
        bays: teams[i].slice(0, period / lap),
        lap,
        stay: stay[i],
      }),
    );
    if (!made.every(Boolean)) return null;
    const [a, b] = made.map((r) => traced(r, 0, period, "wide"));
    return a.some((p, n) => touching(p, b[mod(n - later / dt, size)])) ? null : made;
  };
  // What together() has given, which depends on what each one stays at its second block
  const made = new Map();
  return function* (n, laps) {
    let tries = 0;
    for (const lap of laps)
      for (let j = 0; j < lap / late; j++) {
        // The second one goes about half a lap after the first one, a bit more or less
        const later = lap / 2 + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * late,
          // From when each block is free until the other shuttle comes for its container
          ready = [
            mod(later + first[1].there - 6 - first[0].clear, lap),
            mod(first[0].there - 6 - first[1].clear - later, lap),
          ];
        if (ready.some((s) => s < crane || s > lap - 30)) continue;
        for (let k = 0; k < bins; k++) {
          const from = [k * dt, k * dt + later];
          if (from.some((s, i) => leave[i][mod(s / dt, bins)] < n)) continue;
          const stay = from.map((s, i) => {
            for (let m = 0; m < 60 / dt; m++)
              if (home[i][mod((s + first[i].home) / dt + m, bins)] >= n) return m * dt;
            return Infinity;
          });
          if (!stay.every(Number.isFinite)) continue;
          const id = [lap, later, ...stay].join();
          if (!made.has(id)) made.set(id, together(lap, later, stay));
          const both = made.get(id);
          if (!both) continue;
          const shuttles = both.map((r, i) => ({ ...r, start: from[i] })),
            trucks = yield* find(shuttles, n);
          if (trucks)
            return { ...yard, lap, trucks, shuttles, ...chain(doors, shuttles, trucks, lap) };
          if (++tries > 6) return null;
          k += 10 / dt - 1; // half a second later it would meet the same trucks
        }
      }
    return null;
  };
}
// A function that gives the road trucks for what the shuttles do among those of the gate in `road` of the
// first n stations, or null when one of them finds no gap. Each one is in its bay some time before its
// shuttle and leaves when the way is clear.
function visits(G, road) {
  const { bays, d } = G.exchange,
    { R } = G,
    { x, width, lanes, lane } = G.gate,
    // A little wider for what happens in between, except on the avenue, where others go alongside. `by` has
    // what is known of barred() for it.
    way = (at, long) => ({
      list: trace(at, even(long)).map((p) => p.concat(p[1] < G.gate.portal - 85 ? 2.3 : 3.1)),
      by: [],
    }),
    // One in eight is enough to rule out most of them.
    steps = [8, 1],
    // The first station that is in a way at one of the half seconds of `roads`
    bar = ({ list, by }, k) => {
      if (by[k] === undefined) {
        let first = Infinity;
        for (const n of steps)
          for (let i = 0; i < list.length && first >= 0; i += n)
            first = Math.min(first, hitBy(list[i], road[mod(k + i, bins)]));
        by[k] = first;
      }
      return by[k];
    },
    known = new Map(),
    // The ways to a bay and back through a lane
    through = (bay, k) => {
      const id = `${bay} ${k}`;
      if (!known.has(id)) {
        const v = visit(G, bays[bay], k),
          parked = even(v.parked);
        known.set(id, { v, parked, come: way(v.comes, parked), leave: way(v.goes, v.exit) });
      }
      return known.get(id);
    };
  // On the side of the gate away from the exchange a truck has to turn before the plaza gets narrow,
  // from P + 24 to P + 62, and from the furthest lanes it would leave the asphalt.
  const w = width / 2,
    near = (k) => {
      const [side, z] = Math.sign(lane(1, k) - x) === d ? [-1, rows[1]] : [1, rows[0]];
      return Math.abs(lane(side, k) - x) + 3 < w - ((w - R) * (z - 24)) / 38;
    };
  return function* (shuttles, n) {
    const used = Array(lanes).fill(0),
      trucks = [],
      // Trucks of the exchange on the way, by the half second of a period
      busy = Array.from({ length: size }, () => []),
      clear = (w, k) =>
        bar(w, mod(k, bins)) >= n &&
        steps.every((m) => {
          for (let i = 0; i < w.list.length; i += m)
            if (busy[mod(k + i, size)].some((q) => touching(w.list[i], q))) return false;
          return true;
        }),
      put = (list, k) => {
        for (const [i, p] of list.entries()) busy[mod(k + i, size)].push(p);
      };
    const jobs = shuttles.flatMap(({ start, laps }, i) =>
      laps.flatMap((o, m) =>
        [
          [0, o.into, o.given, o.gone],
          [1, o.set, o.taken, o.off],
        ].map(([brings, ...at]) => {
          const [called, hand, free] = at.map((s) => start + s);
          return {
            bay: teams[i][m][brings],
            brings: Boolean(brings),
            shuttle: i,
            called,
            hand,
            free,
          };
        }),
      ),
    );
    jobs.sort((a, b) => a.called - b.called);
    for (const job of jobs) {
      const truck = () => {
        for (const k of [...used.keys()].filter(near).sort((a, b) => used[a] - used[b])) {
          const { v, parked, come, leave } = through(job.bay, k),
            last = Math.floor((job.called - out - 20 - parked) / dt),
            [long, away] = [come.list.length, leave.list.length];
          for (let i = 0; i < 260 / dt; i++) {
            if (!clear(come, last - i)) continue;
            for (let j = Math.ceil((job.free + out) / dt); j < (job.free + 150) / dt; j++) {
              // The next one of its bay needs a while to come in.
              if (j + away > last - i + size + long - 40) break;
              if (!clear(leave, j)) continue;
              put(come.list, last - i);
              put(Array(j - (last - i) - long).fill(come.list.at(-1)), last - i + long);
              put(leave.list, j);
              used[k]++;
              const start = (last - i) * dt,
                // The rest goes in seconds from there.
                [called, hand, free] = [job.called, job.hand, job.free].map((s) => s - start);
              return { ...job, ...v, lane: k, start, called, hand, free, leaves: j * dt - start };
            }
            break;
          }
        }
        return null;
      };
      const found = truck();
      yield;
      if (!found) return null;
      trucks.push(found);
    }
    return trucks;
  };
}

// Seconds of the crane from when its place is free: it takes hold of a container and lets go of it, on
// the ground and in the stack
const holds = { up: 14, down: 59, again: 84, back: 127, trip: 150 };
// The cranes of both blocks and the way of each container, from the truck that brings it to the one
// that takes it away, in seconds of a period
function chain(doors, shuttles, trucks, lap) {
  const laps = period / lap,
    cranes = doors.map(({ b }, i) => {
      const start = shuttles[i].start + shuttles[i].laps[0].clear,
        other = shuttles[1 - i],
        // Once the other shuttle has left with its container, the crane may go about on its own.
        gone = mod(other.start + other.laps[0].home + 10 - start, lap);
      return { block: b, start, alone: gone + tripSeconds < lap - 20 ? gone : 0 };
    }),
    after = (s, least, every) => s + every * Math.ceil((least - s) / every);
  const loads = cranes.flatMap(({ start }, i) =>
    Array.from({ length: laps }, (_, n) => {
      const mine = shuttles[i],
        other = shuttles[1 - i],
        free = start + n * lap,
        left = free - mine.laps[0].clear + mine.laps[0].left,
        // It has it from the lap before.
        was = mod(n - 1, laps),
        taken = mine.start + mine.laps[was].taken - (n ? 0 : period),
        ready = free + (ring - 1) * lap + holds.back;
      const got = after(other.start + other.laps[0].got, ready, lap),
        m = mod(Math.round((got - other.start - other.laps[0].got) / lap), laps),
        given = got + other.laps[m].given - other.laps[m].got,
        find = (brings, shuttle, turn) =>
          trucks.find((v) => v.bay === teams[shuttle][turn][brings ? 1 : 0]),
        [from, to] = [find(true, i, was), find(false, 1 - i, m)];
      return {
        crane: i,
        n,
        from,
        to,
        shuttles: [i, 1 - i],
        start: taken - from.hand,
        taken,
        left,
        free,
        // When the crane lets go of it in the stack, and when it takes it again
        stacked: free + holds.down,
        fetched: free + (ring - 1) * lap + holds.again,
        got,
        given,
        end: given - to.hand + to.leaves + to.exit,
      };
    }),
  );
  return { cranes, loads };
}

// Place of a truck at t, or null while it is away
export function truckAt({ start, parked, leaves, exit, comes, goes }, t) {
  const s = mod(t - start, period);
  if (s < leaves) return comes(Math.min(s, parked));
  return s < leaves + exit ? goes(s - leaves) : null;
}
// Place of shuttle i of an exchange at t, as machinery() takes it: y is the height of the centre of
// the container that it carries or could carry.
export function shuttleAt({ shuttles }, i, t) {
  const { steps, net, start } = shuttles[i],
    turn = Math.floor((t - start) / period),
    s = t - start - turn * period;
  let [a, b] = [0, steps.length - 1];
  while (a < b) {
    const m = (a + b + 1) >> 1;
    if (steps[m].from <= s) a = m;
    else b = m - 1;
  }
  const o = steps[a],
    u = s - o.from,
    p = o.way.at(o.still ? o.way.long : u);
  p.y = o.y0 + (o.y1 - o.y0) * smooth((u - o.a) / (o.b - o.a));
  p.run += o.run + turn * net;
  return p;
}
// State of the crane of block i at t, as the ones of sim.js, with `take` while it gets ready the
// container of the next truck, `lap`, the one in which that one came, `part` of the work done and `stage`
export function craneAt({ cranes, lap }, i, t) {
  const { block, start, alone } = cranes[i],
    turn = Math.floor((t - start) / lap),
    s = t - start - turn * lap,
    { up, down, again, back, trip } = holds,
    // Share of a move between two seconds
    move = (a, b) => smooth((s - a) / (b - a)),
    [to, from] = [turn, turn + 1].map((n) => rowOf(n)),
    // Without time to be alone in a lap, it never moves on its own. It is back some seconds before the next
    // one, as its hook comes down to the height at which it works.
    idle = alone
      ? tripRtg(s - alone, turn, block.stops, lap - 4 - alone, block.keep)
      : tripRtg(-Infinity, 0, block.stops, 0, block.keep),
    more = (block.keep.high ?? top) - top,
    lowered = more * move(lap - 4, lap + 6),
    take = s >= down + 7,
    // Of what it moves in this lap, first and then, and first in the next one
    [first, second, then] = [turn, turn + 1 - ring, turn + 1].map((n) => {
      const feet = exchangeFeet(block, n);
      return grip(feet, feet === 20);
    }),
    // It opens and closes with nothing on it, over the stacks and over the lane
    grown = (key) =>
      first[key] +
      (second[key] - first[key]) * move(66, 74) +
      (rest[key] - second[key]) * move(138, trip) +
      (then[key] - rest[key]) * move(lap - 20, lap),
    ends = take ? [74, 81, again, 92, 111, back - 3, back, 138] : [0, 12, up, 29, 47, 56, down, 66];
  const state = {
    ...idle,
    take,
    lap: take ? turn + 1 - ring : turn,
    open: grown("open"),
    twin: grown("twin"),
    part: take ? Math.min(1, s / 138) : s / 138,
    stage: stages[take ? 1 : 0][ends.filter((end) => s >= end).length - (take ? 0 : 1)],
  };
  if (idle.away) state.stage = "Reordenando";
  if (alone && s > alone) return Object.assign(state, { height: idle.height - lowered });
  const over = move(28, 47) - move(92, 111),
    low = top - heights.ground,
    high = top - stacked;
  return Object.assign(state, {
    dx: block.reach * over,
    trolley: to * move(28, 47) + (from - to) * move(66, 74) - from * move(92, 111),
    height:
      top +
      more * (1 - move(-4, 6) + move(133, trip)) -
      lowered -
      low * (move(0, 12) - move(up, 29) + move(111, back - 3) - move(back, 138)) -
      high * (move(47, 56) - move(down, 66) + move(74, 81) - move(again, 92)),
    locked: (s >= up && s < down) || (s >= again && s < back),
  });
}
const top = 11, // height of the hook at rest
  // Metres from the lane to the place of the container of a lap
  rowOf = (n) => 15.5 - 3 * mod(n, ring),
  stages = [
    ["Aproximación", "Bloqueo", "Izado", "Traslado", "Apilado", "Desbloqueo", "Retorno", "Retorno"],
    [
      "Aproximación",
      "Aproximación",
      "Bloqueo",
      "Izado",
      "Traslado",
      "Descenso al suelo",
      "Desbloqueo",
      "Retorno",
      "En espera",
    ],
  ];
// Containers of a way of the exchange in sight at t, as { turn, lap, on, leaves, x, y, z, angle }: how
// many have gone that way before, the lap of its crane, what holds it, "truck", "shuttle", "ground",
// "crane" or "stack", and whether it is on its way out. An incident gives as `held` the hours at which
// each one goes, hour(kind, i, t), and its trucks and shuttles, truck(i, t) and shuttle(i, t).
export function loadsAt(yard, load, t, held = null) {
  const list = [],
    { crane, from, to } = load,
    [give, take] = load.shuttles,
    [i, k] = held ? [from, to].map((v) => yard.trucks.indexOf(v)) : [],
    own = (kind, n) => (held ? held.hour(kind, n, t) : t),
    [first, brings, stacks, takes, last] = [
      own("visit", i),
      own("shuttle", give),
      own("block", crane),
      own("shuttle", take),
      own("visit", k),
    ];
  for (
    let turn = Math.floor((first - load.start) / period);
    turn * period + load.end > last;
    turn--
  ) {
    const past = turn * period,
      { block } = yard.cranes[crane],
      { up, down, again, back } = holds,
      later = load.fetched - holds.again,
      s = stacks - past,
      leaves = takes - past >= load.got || s >= later,
      lap = turn * (period / yard.lap) + load.n,
      add = (on, { x, y, z, angle }) => list.push({ turn, lap, on, leaves, x, y, z, angle }),
      truck = (v, n) =>
        add("truck", { ...(held ? held.truck(n, t) : truckAt(v, t)), y: heights.truck }),
      shuttle = (n) => {
        const p = held ? held.shuttle(n, t) : shuttleAt(yard, n, t);
        add("shuttle", { ...p, angle: p.angle + Math.PI });
      };
    if (brings - past < load.taken) truck(from, i);
    else if (takes - past >= load.given) truck(to, k);
    else if (brings - past < load.left) shuttle(give);
    else if (takes - past >= load.got) shuttle(take);
    else {
      // In the block it looks as the shuttle left it, with its front inwards.
      const [dx, dz] = yard.doors[crane].way,
        put = (on, u, v, y) =>
          add(on, {
            ...block.at(block.x + u, block.lane + block.dir * v),
            y,
            angle: Math.atan2(dz, -dx) + Math.PI,
          });
      if (s < load.free + up || s >= later + back) put("ground", 0, 0, heights.ground);
      else if (s < load.free + down || s >= later + again) {
        const { dx, trolley, height } = craneAt(yard, crane, stacks);
        put("crane", dx, trolley, height);
      } else put("stack", block.reach, rowOf(lap), stacked);
    }
  }
  return list;
}
// How far the driver of a truck is from the cab at t, from 0 to 1, in the safety cabin
export function driverAt({ start, parked, free }, t) {
  const s = mod(t - start, period);
  return Math.min(smooth((s - parked - 3) / 5), 1 - smooth((s - free - 2) / 5));
}
