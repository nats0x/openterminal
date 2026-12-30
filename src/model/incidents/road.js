// All that moves over the ground of a terminal: the trucks or the machines of the cranes, the road
// trucks and those of the exchange and of the trains. The traffic is the same again every `period` seconds, so a list of
// where they all are in each second of it tells whether a place is free for ever.
import { shuttleAt, truckAt } from "../exchange.js";
import { roadLamps } from "../lighting.ts";
import { place } from "../motion.js";
import { inside } from "../polygon.js";
import { bodies, craneTrucks, stationTrucks, touching } from "../traffic.js";
import { trainsOn } from "../trainroad.js";

export const period = 600; // of the exchange. The rest repeats twice in it
const cell = 40; // metres of the squares in which the places are kept
// Remainder from 0 to k - 1, also when n is negative
const mod = (n, k) => ((n % k) + k) % k;
const square = (x, z) => Math.floor(x / cell) * 8192 + Math.floor(z / cell);

// Whether some bodies touch some others
export const meet = (a, b) => a.some((p) => b.some((q) => touching(p, q)));
// The same bodies with `more` metres of air around them
export const wider = (list, more) =>
  list.map((b) => Object.assign([...b], { 8: (b[8] ?? 2.25) + more }));

const posts = new WeakMap();
// Whether some bodies touch what never moves and is not inside a block, which are the street lamps and
// the wheels of the quay cranes with the low beam between them, or go over the edge of a quay. It is a
// function of the bodies, made the first time for each terminal.
export function solidOf(G) {
  if (posts.has(G)) return posts.get(G);
  const squares = new Map(),
    add = (x, z, r) => {
      const key = square(x, z);
      if (!squares.has(key)) squares.set(key, []);
      squares.get(key).push([x, z, x, z, x, z, x, z, r]);
    };
  for (const { x, z } of roadLamps(G)) add(x, z, 0.3);
  for (const { x: u, ship } of G.cranes)
    for (const d of [-1, 1])
      for (const v of [-17, -2])
        for (const far of [0.9, 2.7, 4.5, 6, 7.4, 9.4, 11.4, 13.4]) {
          const { x, z } = place(ship.frame, u + d * far, v);
          add(x, z, 1);
        }
  // The sides of the land that are not those of the fence, beyond which is the city
  const { fence } = G.gate,
    shore = G.land
      .map(([x, z], i) => [x, z, ...G.land[(i + 1) % G.land.length]])
      .filter(([, z, , w]) => Math.max(z, w) > fence + 1),
    wet = (x, z, r) =>
      z > fence &&
      (!inside(G.land, x, z) ||
        shore.some(([a, b, c, d]) => {
          const [u, v] = [c - a, d - b],
            k = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
          return Math.hypot(a + u * k - x, b + v * k - z) < r;
        }));
  const solid = (list) =>
    list.some((b) => {
      for (let i = 0; i < 8; i += 2) if (wet(b[i], b[i + 1], b[8])) return true;
      const [u, v] = [Math.floor(b[2] / cell), Math.floor(b[3] / cell)];
      for (let i = u - 1; i < u + 2; i++)
        for (let j = v - 1; j < v + 2; j++)
          if (squares.get(i * 8192 + j)?.some((o) => apart(b, o) < 0)) return true;
      return false;
    });
  posts.set(G, solid);
  return solid;
}
// Metres between two bodies, less than nothing when they touch
function apart(a, b) {
  let least = Infinity;
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      least = Math.min(least, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]) - a[8] - b[8]);
  return least;
}

const roads = new WeakMap();
// The road of a terminal, given what dispatch() and exchange() have made. It is worked out the first
// time: in the terminal of the demo it takes a few tenths of a second.
export function roadOf(traffic) {
  if (roads.has(traffic)) return roads.get(traffic);
  const yard = traffic.exchange,
    // The cranes always at work, or a place would look free only because there is no ship now
    lanes = traffic.cranes.map((l) => l && { ...l, calls: undefined, pace: undefined }),
    movers = [], // as { id, group, pose(s), count }: `group` is the lane or the station
    names = new Map();
  // Adds a vehicle, or all those of a station, which are as many as pose() gives
  const add = (id, group, poses) => {
    names.set(id, movers.length);
    movers.push({ id, group, poses });
  };
  for (const [i, l] of lanes.entries())
    for (let k = 0; k < (l?.trucks ?? 0); k++)
      add(`truck ${i} ${k}`, `lane ${i}`, (s) => [craneTrucks(l, s)[k]]);
  for (const [j, st] of traffic.stations.entries())
    add(`road ${j}`, `gate ${j}`, (s) => stationTrucks(st, s).map((v) => v.pose));
  for (const [j, v] of (yard?.trucks ?? []).entries())
    add(`visit ${j}`, "exchange", (s) => [truckAt(v, s)]);
  for (const j of (yard?.shuttles ?? []).keys())
    add(`shuttle ${j}`, "exchange", (s) => [shuttleAt(yard, j, s)]);
  // Those of the trains, as if one went each time that it can
  for (const [j, { come, go }] of (traffic.train ?? []).entries())
    for (const [name, leg] of Object.entries({ come, go }))
      add(`train ${j} ${name}`, "train", (s) => trainsOn(leg, s + leg.phase));
  const seconds = Array.from({ length: period }, () => []), // the places of each second
    squares = new Map(),
    places = [];
  for (let s = 0; s < period; s++)
    for (const [who, { poses }] of movers.entries())
      for (const [n, p] of poses(s).entries()) {
        if (!p) continue;
        const id = places.push({ x: p.x, z: p.z, s, who, n, list: null }) - 1,
          key = square(p.x, p.z);
        seconds[s].push(id);
        if (!squares.has(key)) squares.set(key, []);
        squares.get(key).push(id);
      }
  // Bodies of a place, worked out when something gets near it
  const bodiesOf = (o) => (o.list ??= bodies(movers[o.who].poses(o.s)[o.n]));
  // Whether a body gets to a place, without looking at its shape
  const near = (b, o) => Math.abs(b[2] - o.x) + Math.abs(b[3] - o.z) < 52;
  const road = {
    movers,
    // Whether some bodies that stay where they are touch somebody at any second. Those for which
    // skip(mover) is true do not count.
    busy(list, skip = () => false) {
      for (const b of list) {
        const [u, v] = [Math.floor(b[2] / cell), Math.floor(b[3] / cell)];
        for (let i = u - 1; i < u + 2; i++)
          for (let j = v - 1; j < v + 2; j++)
            for (const id of squares.get(i * 8192 + j) ?? []) {
              const o = places[id];
              if (near(b, o) && !skip(movers[o.who]) && meet([b], bodiesOf(o))) return true;
            }
      }
      return false;
    },
    // Those that touch some bodies that stay where they are at any second, but for those of skip()
    across(list, skip) {
      const found = new Set();
      for (const b of list) {
        const [u, v] = [Math.floor(b[2] / cell), Math.floor(b[3] / cell)];
        for (let i = u - 1; i < u + 2; i++)
          for (let j = v - 1; j < v + 2; j++)
            for (const id of squares.get(i * 8192 + j) ?? []) {
              const o = places[id],
                mover = movers[o.who];
              if (!found.has(mover) && near(b, o) && !skip(mover) && meet([b], bodiesOf(o)))
                found.add(mover);
            }
      }
      return found;
    },
    // Names of those that go by some bodies at some second, near enough to touch them or not
    passing(list) {
      const found = new Set();
      for (const b of list) {
        const [u, v] = [Math.floor(b[2] / cell), Math.floor(b[3] / cell)];
        for (let i = u - 1; i < u + 2; i++)
          for (let j = v - 1; j < v + 2; j++)
            for (const id of squares.get(i * 8192 + j) ?? [])
              if (near(b, places[id])) found.add(movers[places[id].who].id);
      }
      return found;
    },
    // Who touches some bodies at time t, or undefined
    at(list, t, skip = () => false) {
      for (const id of seconds[mod(Math.round(t), period)]) {
        const o = places[id];
        if (list.some((b) => near(b, o)) && !skip(movers[o.who]) && meet(list, bodiesOf(o)))
          return movers[o.who];
      }
    },
    // Calls fn(x, z, () => bodies) for each one on the road at time t, but for those of skip(). Between two
    // seconds they are those of the first one, as somebody may leave the road before the other.
    each(t, skip, fn) {
      for (const id of seconds[mod(Math.floor(t), period)]) {
        const o = places[id];
        if (skip(movers[o.who])) continue;
        fn(o.x, o.z, () => {
          if (!(t % 1)) return bodiesOf(o);
          // Between two seconds it is the one of its group that is nearest to there.
          const far = (p) => Math.abs(p.x - o.x) + Math.abs(p.z - o.z),
            all = movers[o.who].poses(t).filter(Boolean);
          return all.length ? bodies(all.reduce((a, p) => (far(p) < far(a) ? p : a))) : bodiesOf(o);
        });
      }
    },
  };
  roads.set(traffic, road);
  return road;
}
