// The vehicles that answer an incident: the streets that they take, the way that they follow and when
// they go along it. They give way to all the traffic, so nobody has to make room for them.

import { placeOn, pointOn } from "../drawing.js";
import { apronZ } from "../front.js";
import { place } from "../motion.js";
import { corners, lanesOf, route, sideStreets, touching } from "../traffic.js";

// Metres of each one, long, wide and from one axle to the other, and the most that it does in a
// second, inside the fence and out of it. `ahead` is how far its middle is from the point that follows
// the way, halfway between its axles. A `loaded` stacker is one with a container along it.
export const kinds = {
  van: { long: 5.9, wide: 2.05, base: 3.5, fast: 10, road: 14 },
  ambulance: { long: 6.6, wide: 2.15, base: 3.9, fast: 11, road: 16 },
  engine: { long: 8.6, wide: 2.5, base: 4.6, fast: 11, road: 16 },
  stacker: { long: 13.6, wide: 3.7, base: 6.5, ahead: 2, fast: 5, road: 5 },
  loaded: { long: 21.6, wide: 3.7, base: 6.5, ahead: 6.1, fast: 4, road: 4 },
};
// Metres of air around them, for what happens within a second
export const air = 0.7;
const slow = 2, // most that one brakes in a second, in m/s
  still = 0.5; // metres of a step along a way

// Discs of a vehicle at a pose, as bodyPoints() gives them
export function discs(kind, { x, z, angle }) {
  const { long, wide, ahead = 0 } = kinds[kind],
    r = wide / 2 + 0.35,
    a = long / 2 - r + 0.2,
    [cos, sin] = [Math.cos(angle), Math.sin(angle)],
    list = [a, a / 3, -a / 3, -a].flatMap((d) => [x - (ahead + d) * cos, z + (ahead + d) * sin]);
  list.push(r);
  return list;
}

// The road that goes along a quay: the streets that it joins, how far from the edge its middle is,
// how far from there its lanes are and the point of the middle at u metres along the quay
export function quayRoad(G, quay) {
  const { frame } = quay;
  if (G.side && frame.x === G.side.x && !G.stretches)
    return {
      frame,
      streets: sideStreets(G),
      v: G.side.road - G.side.x,
      off: 3,
      point: (u) => [G.side.road, -u],
    };
  const all = [...G.roads.h, ...G.roads.v, ...G.roads.o],
    road = all.find((r) => r.index === -1 - (quay.road ?? 0));
  return {
    frame,
    streets: G.roads,
    v: apronZ,
    off: G.off,
    point(u) {
      const { x, z } = place(frame, u, apronZ);
      return pointOn(road, placeOn(road, [x, z]));
    },
  };
}
// Unit heading along a quay, for d = 1 or -1, exact when the quay is square to the others
export function along({ angle }, d) {
  const neat = (v) => (Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) + 0 : v);
  return [neat(d * Math.cos(angle)), neat(-d * Math.sin(angle))];
}
// Points from the city to the point `to` of the middle of a street, where the way goes on with the
// heading h, `off` metres to the right, or null when no street gets there
export function enter(G, { streets, to, h, off }, gate = 0, lane = 0) {
  const g = G.gates[gate],
    from = [g.x, g.rear],
    inbound = route(streets, [from, to], from, [0, 1], to, h);
  if (!inbound?.length) return null;
  const keep = lanesOf(streets),
    offIn = inbound[0].h[0] < 0 ? 3 * G.off : G.off,
    a = g.lane(1, lane),
    before = g.avenue(1, lane),
    legs = [
      { x: g.x, z: g.portal, h: [0, 1], off: offIn },
      ...inbound.map(keep),
      { x: to[0], z: to[1], h, off },
    ];
  return [
    [before[0], G.city - 60],
    before,
    [a, g.portal - 62, 30],
    [a, g.portal + 26, 20],
    [g.x - offIn, g.portal + 58, 20],
    ...corners(legs),
  ];
}
// The same to a place beside a quay, u metres along it and v from its edge. d is the way that the
// vehicle looks, 1 towards +u. With `wrong` it goes along the quay by the lane of those who come the
// other way, past a queue.
export function comeIn(G, quay, { u, v, d }, gate = 0, lane = 0, wrong = false) {
  const road = quayRoad(G, quay),
    own = wrong ? { ...road, off: -road.off } : road,
    { streets, frame, off } = own,
    points = enter(G, { streets, to: own.point(u - 34 * d), h: along(frame, d), off }, gate, lane);
  return points && [...points, ...beside(own, { u, v, d }, -1)];
}
// The way back to the city from there
export function goOut(G, quay, { u, v, d }, gate = 0, lane = 0, wrong = false) {
  const g = G.gates[gate],
    road = quayRoad(G, quay),
    own = wrong ? { ...road, off: -road.off } : road,
    from = own.point(u + 34 * d),
    to = [g.x, g.rear],
    h = along(own.frame, d),
    outbound = route(own.streets, [from, to], from, h, to, [0, -1]);
  if (!outbound?.length) return null;
  const keep = lanesOf(own.streets),
    offOut = outbound.at(-1).h[0] < 0 ? 3 * G.off : G.off,
    a = g.lane(-1, lane),
    after = g.avenue(-1, lane),
    legs = [
      { x: from[0], z: from[1], h, off: own.off },
      ...outbound.map(keep),
      { x: g.x, z: g.rear, h: [0, -1], off: offOut },
    ];
  return [
    ...beside(own, { u, v, d }, 1),
    ...corners(legs),
    [g.x + offOut, g.portal + 58, 20],
    [a, g.portal + 26, 20],
    [a, g.portal - 62, 30],
    after,
    [after[0], G.city - 60],
  ];
}
// Points between the lane of the road of a quay and a place beside it, before it with `end` -1 and
// after it with 1. `soft` are the metres that it goes along for each one to the side and `plain` those
// that it goes straight next to the place.
export function beside({ frame, v: middle, off }, { u, v, d }, end, soft = 1.4, plain = 7) {
  const lane = middle + d * off,
    slant = Math.max(8, soft * Math.abs(v - lane)),
    list = [
      [u + end * d * (slant + plain), lane],
      [u + end * d * plain, v],
      [u, v],
    ].map(([a, b]) => {
      const p = place(frame, a, b);
      return [p.x, p.z];
    });
  return end < 0 ? list : list.reverse();
}
// Points between two places beside the same quay, along its road. `soft` and `plain` are those with
// which it gets to the second one.
export const between = (own, a, b, soft, plain) => [
  ...beside(own, a, 1),
  ...beside(own, b, -1, soft, plain),
];

// Way through some points [x, z, r], with its corners rounded over r metres on each side, 9 without
// a third number, as { long, at(s) }. at() gives the point s metres from its start.
export function way(points) {
  const list = [points[0].slice(0, 2)],
    // Points between two, about half a metre apart
    straight = ([x, z]) => {
      const [a, b] = list.at(-1),
        n = Math.max(1, Math.round(Math.hypot(x - a, z - b) / still));
      for (let i = 1; i <= n; i++) list.push([a + ((x - a) * i) / n, b + ((z - b) * i) / n]);
    };
  for (let i = 1; i < points.length - 1; i++) {
    const [[a, b], [x, z, r = 9], [c, d]] = points.slice(i - 1, i + 2),
      [p, q] = [Math.hypot(x - a, z - b), Math.hypot(c - x, d - z)],
      cut = Math.min(r, 0.48 * p, 0.48 * q);
    if (cut < 0.2) continue;
    const from = [x + ((a - x) * cut) / p, z + ((b - z) * cut) / p],
      to = [x + ((c - x) * cut) / q, z + ((d - z) * cut) / q],
      n = Math.ceil((1.8 * cut) / still);
    straight(from);
    for (let k = 1; k <= n; k++) {
      const t = k / n,
        [e, f, g] = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      list.push([e * from[0] + f * x + g * to[0], e * from[1] + f * z + g * to[1]]);
    }
  }
  straight(points.at(-1));
  // Metres from the start at each point
  const S = new Float64Array(list.length);
  for (let i = 1; i < list.length; i++)
    S[i] = S[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]);
  const long = S.at(-1);
  return {
    long,
    // Point s metres from the start. Before it and after the end it goes on straight.
    at(s) {
      let [a, b] = [0, S.length - 2];
      while (a < b) {
        const m = (a + b + 1) >> 1;
        if (S[m] <= s) a = m;
        else b = m - 1;
      }
      const f = (s - S[a]) / (S[a + 1] - S[a] || 1),
        [[x, z], [u, w]] = [list[a], list[a + 1]];
      return [x + (u - x) * f, z + (w - z) * f];
    },
  };
}
// Pose of a vehicle with its middle s metres along a way: both axles are on it. Its front looks to -X
// at the angle 0, as that of the trucks.
export function poseOn(w, kind, s) {
  const { base } = kinds[kind],
    [a, b] = w.at(s + base / 2),
    [c, d] = w.at(s - base / 2);
  return { x: (a + c) / 2, z: (b + d) / 2, angle: Math.atan2(b - d, c - a) };
}

// How a vehicle goes along a way from the hour `from`, a whole second: as soon as it can, without
// touching what is on the road. crowd(t, fn) calls fn(x, z, () => bodies) for each one there at t.
// `fence` is the Z beyond which it is out in the city, where it may begin or end at full speed, `solid`
// that of solidOf() and with `back` it goes backwards. Gives
// { from, to, at(t), far(t) }, or null when it does not arrive within `most` seconds. It has a place
// for each half metre, each second and each speed in m/s, and the first of them that gets to the end
// is the best.
export function drive(
  w,
  kind,
  from,
  crowd,
  { fence = -Infinity, most = 600, solid = () => false, back: turned = false } = {},
) {
  const { fast: slowly, road: fast } = kinds[kind],
    // A place and its speed are always both even or both odd, so the last one, where it stands, is even.
    n = 2 * Math.max(1, Math.round(w.long / still / 2)),
    ds = w.long / n,
    poseAt = (s) => {
      const p = poseOn(w, kind, s);
      return turned ? { ...p, angle: p.angle + Math.PI } : p;
    },
    poses = Array.from({ length: n + 1 }, (_, i) => poseAt(i * ds)),
    shapes = [],
    shape = (i) => (shapes[i] ??= wide(discs(kind, poses[i]))),
    out = poses.map((p) => p.z < fence),
    // m/s at each place, by its turns
    top = poses.map((_, i) => {
      const [a, b] = [poses[Math.max(0, i - 1)], poses[Math.min(n, i + 1)]],
        turned = Math.abs(wrapped(b.angle - a.angle)) / (2 * ds);
      return Math.min(out[i] ? fast : slowly, Math.sqrt(1.6 / (turned + 1e-6)));
    });
  if (poses.some((p, i) => i % 2 === 0 && solid([discs(kind, p)]))) return null;
  // Whether each place from `lo` to `hi` is taken at t, by those that are near the way then
  const taken = (t, lo, hi) => {
    const near = [],
      known = new Int8Array(hi - lo + 1);
    crowd(t, (x, z, list) => {
      for (let i = lo; i <= hi + 15; i += 16) {
        const p = poses[Math.min(i, hi)];
        if (Math.abs(p.x - x) + Math.abs(p.z - z) < 48) return near.push(list());
      }
    });
    return (i) => {
      if (!near.length) return false;
      known[i - lo] ||= near.some((list) => list.some((b) => touching(shape(i), b))) ? 1 : -1;
      return known[i - lo] > 0;
    };
  };
  // Of each second, the speed one second before at each place and speed, and where it begins
  const V = fast + 1,
    back = [];
  let base = 0,
    now = new Int8Array(V).fill(-1); // from `base` on, V speeds for each half metre
  now[out[0] ? fast : 0] = 0;
  back.push({ base, list: now });
  for (let t = 1; t <= most; t++) {
    const size = now.length / V,
      reach = Math.min(n - base, size - 1 + 2 * fast),
      next = new Int8Array((reach + 1) * V).fill(-1),
      half = taken(from + t - 0.5, base, base + reach),
      whole = taken(from + t, base, base + reach);
    let first = -1,
      last = -1;
    for (let i = 0; i < size; i++)
      for (let v = 0; v < V; v++) {
        if (now[i * V + v] < 0) continue;
        for (let u = Math.min(fast, v + 1); u >= Math.max(0, v - slow); u--) {
          // Half metres in a second between the two speeds
          const j = i + u + v,
            s = base + j;
          if (s > n || (u > top[s] + 0.5 && u > v - slow) || next[j * V + u] >= 0) continue;
          if (s === n && u && !out[n]) continue;
          if (whole(s) || half(base + i + Math.round(v + (u - v) / 4))) continue;
          next[j * V + u] = v;
          last = Math.max(last, j);
          first = first < 0 ? j : Math.min(first, j);
        }
      }
    if (last < 0) return null;
    // The ones that are far behind the first one are not worth it.
    first = Math.max(first, last - 260);
    now = next.slice(first * V, (last + 1) * V);
    base += first;
    back.push({ base, list: now });
    if (base + now.length / V - 1 < n) continue;
    const v = now.slice(-V).findIndex((u) => u >= 0);
    return trip(back, [n, v], ds, kind, from, w.long, poseAt);
  }
  return null;
}
// The same discs with that air
const wide = (p) => Object.assign(p, { 8: p[8] + air });
// Angle from -PI to PI
const wrapped = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// What drive() has found, from the end to the start
function trip(back, end, ds, kind, from, long, poseAt) {
  const total = back.length - 1,
    place = new Float64Array(total + 1),
    speed = new Float64Array(total + 1);
  let [s, v] = end;
  for (let t = total; t >= 0; t--) {
    place[t] = s;
    speed[t] = v;
    if (!t) break;
    const { base, list } = back[t],
      u = list[(s - base) * (kinds[kind].road + 1) + v];
    s -= u + v;
    v = u;
  }
  // Metres along the way at t, with the same acceleration all along each second
  const far = (t) => {
    const u = Math.min(total, Math.max(0, t - from)),
      i = Math.min(total - 1, Math.floor(u)),
      f = u - i;
    return ds * (place[i] + 2 * (speed[i] * f + ((speed[i + 1] - speed[i]) * f * f) / 2));
  };
  return { from, to: from + total, kind, long, far, at: (t) => poseAt(far(t)) };
}
