// Truck routes over the road grid. Every pose is a function of time, so the viewer
// can jump to any instant. Start times are chosen so that no two trucks meet.
import { t } from "../i18n/index.js";
import { fleet, ride, shuttleLoops } from "./carriers.js";
import { checks, comes, goes } from "./circuit.js";
import { placeOn, pointOn, reaches } from "./drawing.js";
import { heading } from "./front.js";
import { apronZ, otherOf, quayLane } from "./layout.js";
import { place as inFrame, within } from "./motion.js";
import { cycleSeconds, jobAt, turnsOf } from "./sim.js";
import { apart, gatePlaces, laneSizes, looseWay, splits } from "./sizes.js";
import { whole } from "./steps.ts";
import { timetable } from "./timetable.js";
import { trainWays } from "./trainroad.js";
export const spacing = 23;
export const kingpin = 5, // trailer centre to kingpin
  wheelbase = 3.4, // of the tractor, whose rear axle carries the kingpin
  axles = { terminal: 8.6, road: 7.6, short: 3.7 }, // kingpin to trailer axle
  coupled = 14.8, // between the centres of two trailers in a row
  hook = 6.4; // trailer centre to the eye of the dolly that carries the second one
const step = 1;
// Unit vector to the right of a heading [x, z], the side on which the trucks drive
const right = ([x, z]) => [-z, x];

// Share of a heading that goes on in another one: 1 for the same and -1 for the opposite
const same = (a, b) => a[0] * b[0] + a[1] * b[1];
const sharpest = -0.94; // cosine of the closest turn between two streets, of 160 degrees

// Shortest route between two points of the streets, or null without one. Each turn counts as 30 m
// more. Trucks keep right, never turn back and go along a street of one way only that way. Points that are not a crossing, such as the mouth of
// a block, go in `extra`.
function route({ h: along, v: across, o: slanted = [] }, extra, from, hIn, to, hOut) {
  // Key of a place reached with a heading. The same place with another heading is another one.
  const id = (x, z, h) => `${x},${z},${h}`;
  const square = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ],
    // The streets at an angle, with the places to stop on each one
    lines = slanted.map((road) => ({
      way: road.way,
      flow: road.flow,
      stops: [
        ...road.cross,
        ...extra.filter((p) => isOn(road, p)).map((point) => ({ at: placeOn(road, point), point })),
      ],
    }));
  // Whether one heading is the opposite of the other, or almost
  const back = (a, b) => same(a, b) < sharpest;
  // Next place to stop from a point in a direction, or undefined at the end of the street
  const next = (x, z, h) => {
    const [at, u, k, d] = h[0] ? [z, x, 0, h[0]] : [x, z, 1, h[1]],
      places = [];
    // Two of them, where one goes on from the end of another
    for (const road of h[0] ? along : across) {
      if (road.at !== at || !reaches(road, u) || road.flow === -d) continue;
      places.push(...road.cross.map((c) => c.at));
      for (const p of extra) if (p[1 - k] === at && reaches(road, p[k])) places.push(p[k]);
    }
    const ahead = places.filter((v) => (v - u) * d > 0).map((v) => v * d);
    if (!ahead.length) return;
    const to = Math.min(...ahead) * d;
    return h[0] ? [to, z] : [x, to];
  };
  // The same along the streets at an angle that go through a point, both ways, as pairs of
  // a heading and a place
  const onward = (x, z) =>
    lines.flatMap(({ way, flow, stops }) => {
      const here = stops.find(({ point: p }) => p[0] === x && p[1] === z);
      if (!here) return [];
      return [1, -1].map((d) => {
        let best;
        for (const { at, point } of stops) {
          const far = (at - here.at) * d;
          if (far > 1e-6 && !(far >= best?.far)) best = { far, point };
        }
        return [way.map((v) => d * v), flow === -d ? undefined : best?.point];
      });
    });
  const open = [{ x: from[0], z: from[1], h: hIn, cost: 0, path: [] }],
    done = new Set();
  while (open.length) {
    // The cheapest place, and of several the last one added
    let least = 0;
    for (let i = 1; i < open.length; i++) if (open[i].cost <= open[least].cost) least = i;
    const [n] = open.splice(least, 1),
      k = id(n.x, n.z, n.h);
    if (done.has(k)) continue;
    done.add(k);
    if (n.x === to[0] && n.z === to[1] && !back(n.h, hOut)) return n.path;
    for (const [h, p] of [
      ...square.map((h) => [h, !back(n.h, h) && next(n.x, n.z, h)]),
      ...onward(n.x, n.z),
    ]) {
      if (!p || back(n.h, h)) continue;
      const [x, z] = p,
        turn = same(n.h, h),
        // A right angle counts whole, and the others by how much of it they are.
        extra = turn > 1 - 1e-9 ? 0 : turn ? (Math.acos(turn) / Math.PI) * 60 : 30,
        long = h[0] && h[1] ? Math.hypot(x - n.x, z - n.z) : Math.abs(x - n.x) + Math.abs(z - n.z);
      open.push({ x, z, h, cost: n.cost + long + extra, path: [...n.path, { x: n.x, z: n.z, h }] });
    }
  }
  return null;
}
// Whether a point is on the middle of a street at an angle
const isOn = (road, p) => {
  const u = placeOn(road, p),
    [x, z] = pointOn(road, u);
  return reaches(road, u) && Math.hypot(x - p[0], z - p[1]) < 0.01;
};
// From the middle of a street to the middle of its lane, `most` metres at the most
const lanesOf =
  ({ h, v, o = [] }, most = Infinity) =>
  (l) => {
    if (l.h[0] && l.h[1]) {
      const { width } = o.find((r) => Math.abs(same(r.way, l.h)) > 1 - 1e-9 && isOn(r, [l.x, l.z]));
      return { ...l, off: Math.min(most, width / 4) };
    }
    const [list, at, u] = l.h[0] ? [h, l.z, l.x] : [v, l.x, l.z],
      { width } = list.find((r) => r.at === at && reaches(r, u));
    return { ...l, off: Math.min(most, width / 4) };
  };
// Where a block takes its trucks from and gives them back
const mouth = (b, { u, point }) => {
  if (point) return point;
  const { x, z } = b.at(u, b.lane);
  return [x, z];
};
// Corners of the lane centre lines. Each leg is {x, z, h, off}.
function corners(legs) {
  const pts = [];
  for (let i = 1; i < legs.length; i++) {
    const a = legs[i - 1],
      b = legs[i];
    if (a.h[0] === b.h[0] && a.h[1] === b.h[1]) continue;
    if ([...a.h, ...b.h].some((v) => v % 1)) {
      // Not square: the point whose distances to both middles are those of their lanes
      const [[u, w], [p, q]] = [right(a.h), right(b.h)],
        k = u * q - w * p;
      pts.push([b.x + (a.off * q - b.off * w) / k, b.z + (b.off * u - a.off * p) / k]);
      continue;
    }
    const H = a.h[0] ? a : b,
      V = a.h[0] ? b : a;
    pts.push([V.x + right(V.h)[0] * V.off, H.z + right(H.h)[1] * H.off]);
  }
  return pts;
}
// How a driver takes a corner: open out before a right angle, build the turn up in a few
// metres and fade it out slowly while the trailer comes into line.
// With two trailers every turn is longer.
const solo = { rise: 12, fade: 6, open: 2 }, // fade: metres per metre from kingpin to axle
  pair = { rise: 14, fade: 8.4, open: 2.5 },
  lead = 30, // metres before the corner where the truck starts to open out
  lateral = 1.7, // m/s²
  wheel = 0.4; // rad/s at the front wheels
// Straight legs for the trailer axle. The third number of a point, if any, is how many
// metres before that corner the trailer may start to turn.
function straights(points, stops, { open }) {
  const pts = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const p = pts.at(-1),
      q = points[i],
      r = points[i + 1];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]),
      n = r && Math.hypot(r[0] - q[0], r[1] - q[1]);
    if (r) {
      const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l],
        [vx, vz] = [(r[0] - q[0]) / n, (r[1] - q[1]) / n];
      // It starts to open out beyond the last stop.
      let far = Math.min(lead, l - lead / 2);
      for (const [x, z] of stops) {
        const to = (q[0] - x) * ux + (q[1] - z) * uz;
        if (Math.abs((q[0] - x) * uz - (q[1] - z) * ux) < 0.1 && to > 0 && to < l)
          far = Math.min(far, to - 5);
      }
      if (far > lead / 2 && Math.abs(ux * vz - uz * vx) > 0.9) {
        pts.push([q[0] - far * ux, q[1] - far * uz]);
        pts.push([q[0] - open * vx, q[1] - open * vz, q[2]]);
        continue;
      }
    }
    pts.push(q);
  }
  const legs = [];
  let s = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x, z, early = Infinity] = pts[i - 1],
      len = Math.hypot(pts[i][0] - x, pts[i][1] - z);
    if (len < 1e-6) continue;
    legs.push({ s, len, x, z, early, dx: (pts[i][0] - x) / len, dz: (pts[i][1] - z) / len });
    s += len;
  }
  return legs;
}
// Metres that a turn starts before its corner, so that it ends on the next leg.
const ahead = (a, b) => (0.35 * a * a + 0.4 * a * b + 0.1 * b * b) / (0.5 * a + 0.4 * b);
// One turn per corner. It ends before the next stop, where the trailer arrives straight.
function turns(legs, stops, axle, { rise, fade }) {
  const out = [];
  for (let i = 1; i < legs.length; i++) {
    const { s, early, dx, dz } = legs[i],
      c = { s, dx: dx - legs[i - 1].dx, dz: dz - legs[i - 1].dz, a: rise, b: fade * axle };
    if (Math.hypot(c.dx, c.dz) < 1e-4) continue;
    const after = Math.min(...stops.filter((m) => m > s).map((m) => m - s)),
      room = Math.min(early, ...stops.filter((m) => m <= s).map((m) => s - m));
    if (c.a + c.b - ahead(c.a, c.b) > after) {
      const p = 0.4 * after - 0.5 * c.a;
      c.b = (p + Math.sqrt(p * p + 1.2 * c.a * (0.5 * after - 0.15 * c.a))) / 0.6;
    }
    const f = Math.min(1, room / ahead(c.a, c.b));
    c.a *= f;
    c.b *= f;
    c.from = s - ahead(c.a, c.b);
    c.to = c.from + c.a + c.b;
    out.push(c);
  }
  return out;
}
// Share of a turn done at s: offset from the legs, change of direction and its rate. The
// rate has no jumps, so neither the trailer nor the front wheels have them.
function turned({ s, a, b, from }, at) {
  const u = at - from,
    t = at - s,
    c = 1 / (0.5 * a + 0.4 * b);
  let far, dir, bend;
  if (u < a) {
    const w = u / a;
    far = c * a * a * w ** 4 * (0.25 - 0.1 * w);
    dir = c * a * w ** 3 * (1 - 0.5 * w);
    bend = c * w * w * (3 - 2 * w);
  } else {
    const w = 1 - (u - a) / b;
    far = t + c * b * b * w ** 5 * (0.2 - 0.1 * w);
    dir = 1 - c * b * w ** 4 * (1 - 0.6 * w);
    bend = c * w ** 3 * (4 - 3 * w);
  }
  return t < 0 ? [far, dir, bend] : [far - t, dir - 1, bend];
}
// Heading in radians, as the scene turns the trucks: 0 looks to -X and π/2 to +Z
const angle = (dx, dz) => Math.atan2(dz, -dx);
// The same angle between -π and π
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Kingpin and headings of the first trailer and the tractor, from those of the second trailer.
// Seen backwards in time, the first axle is towed by the eye of the dolly: it does not slide.
function front(Q, axle) {
  const tail = hook + kingpin - axle,
    bar = coupled - kingpin - hook,
    eye = Q.map((q) => [q.x - bar * Math.cos(q.cab), q.z + bar * Math.sin(q.cab)]),
    out = [];
  let a = Q.at(-1).a;
  for (let i = Q.length - 1; i >= 0; i--) {
    if (i < Q.length - 1) {
      const dx = eye[i + 1][0] - eye[i][0],
        dz = eye[i + 1][1] - eye[i][1],
        d = Math.hypot(dx, dz),
        e = angle(dx, dz) - a;
      a += 2 * Math.atan((d * Math.sin(e)) / (2 * tail + d * Math.cos(e)));
    }
    const far = tail + axle;
    out[i] = { x: eye[i][0] - far * Math.cos(a), z: eye[i][1] + far * Math.sin(a), a };
  }
  return out.map((p, i) => {
    const u = out[Math.max(0, i - 1)],
      v = out[Math.min(out.length - 1, i + 1)];
    return { ...p, cab: angle(v.x - u.x, v.z - u.z), rear: Q[i] };
  });
}
// A trip follows its points through the stops. Each stop is the resting centre of the load.
// The path is that of the last axle. The tractor goes where it has to go for the axle to
// roll along it, so the trailer never slides. With `short`, its at() gives the pose of a trailer of
// 20 ft behind the same tractor.
export function trip(
  points,
  stops,
  loop,
  fast = () => false,
  axle = axles.terminal,
  double = false,
) {
  const manner = double ? pair : solo,
    legs = straights(points, stops, manner),
    length = legs.at(-1).s + legs.at(-1).len;
  // Metres along the legs at which the last axle stands when the load rests on a stop. With two
  // trailers it is the load of the first one, `coupled` metres ahead of the other.
  const locate = ([x, z]) => {
    let best = Infinity,
      where = 0;
    for (const g of legs) {
      const u = Math.max(0, Math.min(g.len, (x - g.x) * g.dx + (z - g.z) * g.dz)),
        e = Math.hypot(g.x + g.dx * u - x, g.z + g.dz * u - z);
      if (e < best - 1e-6) {
        best = e;
        where = g.s + u + kingpin - axle - (double ? coupled : 0);
      }
    }
    return where;
  };
  const marks = stops.map(locate),
    start = loop ? marks[0] : 0,
    bends = turns(legs, loop ? [...marks, marks[0] + length] : marks, axle, manner);
  const list = marks.concat(loop ? [] : [0, length]);
  for (let s = start + step; s < start + length; s += step)
    if (marks.every((m) => Math.abs(m - s) > 0.05)) list.push(s);
  list.sort((a, b) => a - b);
  const n = list.length,
    // Index of the next sample. After the last comes the first in a loop, or else the last itself.
    next = (i) => (i + 1 < n ? i + 1 : loop ? 0 : i),
    // The same backwards
    prev = (i) => (i ? i - 1 : loop ? n - 1 : 0);
  let g = 0;
  // Kingpin of the last trailer, its heading and that of the tractor or dolly in front
  const Q = list.map((s) => {
    while (g + 1 < legs.length && s >= legs[g + 1].s) g++;
    const l = legs[g];
    let x = l.x + l.dx * (s - l.s),
      z = l.z + l.dz * (s - l.s),
      { dx, dz } = l,
      ax = 0,
      az = 0;
    for (const c of bends) {
      if (s <= c.from || s >= c.to) continue;
      const [far, dir, bend] = turned(c, s);
      x += c.dx * far;
      z += c.dz * far;
      dx += c.dx * dir;
      dz += c.dz * dir;
      ax += c.dx * bend;
      az += c.dz * bend;
    }
    const d = Math.hypot(dx, dz),
      a = angle(dx, dz);
    return {
      x: x + (dx / d) * axle,
      z: z + (dz / d) * axle,
      a,
      cab: a - Math.atan((axle * (dx * az - dz * ax)) / d ** 3),
    };
  });
  const P = double ? front(Q, axle) : Q;
  const ds = P.map((p, i) => Math.hypot(P[next(i)].x - p.x, P[next(i)].z - p.z));
  // Headings of a trailer of 20 ft at every sample. The shorter it is, the sooner it comes into line
  // behind the kingpin that pulls it.
  function shorter() {
    const out = [P[0].a];
    for (let i = 1; i < n; i++) {
      const way = angle(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z),
        off = Math.tan((way - out[i - 1]) / 2) * Math.exp(-ds[i - 1] / axles.short);
      out.push(way - 2 * Math.atan(off));
    }
    return out;
  }
  let brief; // those of shorter(), from the first time that they are needed
  const steer = P.map((_, i) => {
    const h = prev(i),
      d = (h === i ? 0 : ds[h]) + ds[i];
    return d ? Math.atan((wheelbase * wrap(P[next(i)].cab - P[h].cab)) / d) : 0;
  });
  const stopAt = marks.map((m) => list.indexOf(m));
  // Speed limits by curvature and by how fast the driver turns the wheel
  const v = P.map((p, i) => {
    const h = prev(i),
      k = Math.abs(Math.tan(steer[i])) / wheelbase,
      rate = Math.abs(steer[i] - steer[h]) / (ds[h] || 1);
    return Math.min(fast(p.z) ? 13 : 8, Math.sqrt(lateral / (k + 1e-9)), wheel / (rate + 1e-9));
  });
  // Pose at a share f of the way between two samples. They hold the kingpin, and a pose the centre
  // of the load. `hitch` is the angle from the trailer to what pulls it, and `from` and `to` are the
  // headings of the trailer.
  const between = (p, q, f, from = p.a, to = q.a) => {
    const a = from + wrap(to - from) * f,
      cab = p.cab + wrap(q.cab - p.cab) * f;
    return {
      x: p.x + (q.x - p.x) * f + kingpin * Math.cos(a),
      z: p.z + (q.z - p.z) * f - kingpin * Math.sin(a),
      angle: a,
      hitch: wrap(cab - a),
    };
  };
  // Pose u metres after sample i. steer is the angle of the front wheels and rear, the pose
  // of the second trailer, whose hitch is that of its dolly.
  function pose(i, u, short) {
    if (short) brief ||= shorter();
    const j = next(i),
      f = ds[i] ? Math.min(1, Math.max(0, u / ds[i])) : 0,
      p = short ? between(P[i], P[j], f, brief[i], brief[j]) : between(P[i], P[j], f);
    p.steer = steer[i] + (steer[j] - steer[i]) * f;
    if (double) p.rear = between(P[i].rear, P[j].rear, f);
    return p;
  }
  return timetable({ ds, v, stopAt, loop, pose });
}

// Two trailers need a wide road and a long block lane, to be in line under the RTG. The block is
// measured as the editor draws it, without the room to turn at its ends. `cold` is for one of
// reefers, whose racks take room.
export const doubles = { road: 16, block: 104, cold: 113 };
const bend = 62,
  // Metres of lane from the first bay that a truck reaches to the one where the RTG serves it
  upstream = (b) => Math.abs(b.x - (b.heading > 0 ? b.bays[0] : b.bays.at(-1)));
// Whether a double can get to a block: wide streets around it, and enough lane before the RTG for
// both trailers to come into line
const fits = (G, b) =>
    !b.transfer &&
    Math.min(G.R, G.rearWidth, b.lo.road.width, b.hi.road.width) >= doubles.road &&
    upstream(b) >= bend,
  // Whether a crane is on the side quay, whose road is narrow. Never in a chain of quays.
  narrow = (G, c) => Boolean(G.side && c.ship.frame.angle);
const cycle = 150,
  booth = 3; // plate and container are read on the move, the driver only confirms
// Seconds up to when a truck leaves the control k of its way in
export const cleared = (way, k) => way.travel(0, way.stopAt[k]) + (k + 1) * booth;
export const maxStations = 24;
// Quay loop: crane, block, waiting place and back to the crane. Yields the same loop with the spare
// time shared out in other ways, for when its trucks would meet each other or the ones of other
// cranes. Trucks go along the lane of the cranes of their ship. A shuttle or an AGV enters it and
// leaves it between its own crane and the next ones, so it never passes under the load of another.
// `loose` is 0 when the crane takes ashore those of 20 ft one by one, 1 when it is the ones that go
// aboard, and undefined when they go two at a time both ways.
export function* craneLoops(G, c, double, loose) {
  if (c.block.transfer) {
    const machine = fleet[G.plan.carrier.type],
      loops = machine.type === "shuttle" ? shuttleLoops : dockLoops;
    for (const { first, last, side } of transferWays(G, c, c.block)) {
      const more = { home: last, mirror: side < 0, loose };
      yield* loops(first, [first[0], last[0]], machine, more);
    }
    return;
  }
  const b = c.block,
    { frame } = c.ship,
    { joints, dir = 1 } = G.quays.find((q) => q.name === c.ship.quay),
    // A side quay has a narrower road of its own, joined to the streets that reach it.
    side = narrow(G, c) ? G.side : null,
    streets = side ? sideStreets(G) : G.roads,
    kind = fleet[G.plan.carrier?.type],
    // The ends of a machine open out in a turn. Further from the middle of the road of the quay,
    // they would reach the legs of a crane.
    most = kind?.off ?? Infinity,
    keep = lanesOf(streets, most),
    E = frame.angle ? heading(dir) : [1, 0];
  const mates = kind ? [c.x] : G.cranes.filter((o) => o.ship === c.ship).map((o) => o.x),
    back = double ? coupled : 0, // the last trailer comes out of a turn later
    enter = Math.min(...mates) - (kind?.near ?? 22) - back,
    leave = Math.max(...mates) + (kind?.near ?? 19),
    craneZ = kind?.laneZ ?? quayLane,
    far = kind ? 26 : 36; // from there to the turn into a street
  const own = side ? 3 : Math.min(most, G.off),
    lane = (side ? side.road - side.x : apronZ) + own,
    // Point (u, v) of the quay in the world, as [x, z, r]. r is the third number of straights().
    at = (u, v, r) => {
      const p = inFrame(frame, u, v);
      return [p.x, p.z, r];
    };
  const a = joints.find(({ u }) => u >= leave + far),
    d = joints.findLast(({ u }) => u <= enter + back - far);
  if (!a || !d) return;
  // Metres to change between the quay lane and the road. A machine crosses at 60 degrees.
  const slant = kind && Math.abs(lane - craneZ) / Math.sqrt(3),
    glideOut = slant ?? (double ? Math.min(34, a.u - leave - 12) : 24),
    glideIn = slant ?? (double ? 34 : 24),
    ease = kind ? 7.5 : 14;
  const [from, to] = [mouth(b, b.entry), mouth(b, b.exit)],
    h = b.way,
    there = route(streets, [from, to], a.at, E, from, h),
    home = there && route(streets, [from, to], to, h, d.at, E);
  if (!home) return;
  // Point of the truck lane, u metres past the place under the RTG
  const under = (u) => mouth(b, { u: b.x + b.heading * u }),
    // Leg along the road of the quay from one of its joints
    end = ([x, z]) => ({ x, z, h: E, off: own });
  const legs = [
    end(a.at),
    ...there.map(keep),
    { x: from[0], z: from[1], h, off: 0 },
    ...home.map(keep),
    end(d.at),
  ];
  const bends = corners(legs),
    [x, z] = bends.at(-1),
    last = within(frame, { x, z }).x;
  // Without room for that, a double turns from the aisle straight into the quay lane.
  const direct = double && enter - last < 90;
  if (direct) bends[bends.length - 1] = at(last, quayLane);
  const points = [
    at(c.x + (kind ? 0 : 0.01), craneZ),
    at(leave, craneZ, ease),
    at(leave + glideOut, lane, ease),
    ...bends,
    ...(direct ? [] : [at(enter - glideIn, lane, ease), at(enter, craneZ, ease)]),
    at(c.x, craneZ),
  ];
  if (kind?.type === "shuttle") {
    yield* shuttleLoops(points, [points[0], under(0), under(14)], kind, { loose });
    return;
  }
  // A double pulls forward one trailer under the crane, and again under the RTG, where it
  // spends the spare time. It carries the containers of two moves in a row.
  const stops = [
      points[0],
      ...(double ? [at(c.x + coupled, quayLane)] : []),
      under(0),
      under(double ? coupled : spacing),
    ],
    t = kind
      ? ride(points, stops, kind)
      : trip(points, stops, true, undefined, axles.terminal, double);
  if (!t) return;
  const boxes = double ? 2 : 1,
    extra = double ? cycle : 0; // from one trailer to the other
  const [S, S2, Y, W] = double ? t.stopAt : [t.stopAt[0], ...t.stopAt],
    pull = t.travel(S, S2),
    out = t.travel(S2, Y),
    clear = t.travel(Y, W),
    comeback = t.travel(W, S);
  // Seconds of a turn without the spare time. Up to 110 s of it fit at the first stop, and 100 with
  // an AGV, which would come in under the load of the turn before. The cranes alternate discharges
  // and loads, so the trucks of a lane carry one kind or the other: they are an even number, or
  // doubles with one container each way. With `loose`, the ones that wait for two containers leave
  // `later`, and the ones that bring them come `sooner`.
  const later = loose === 0 ? apart : 0,
    sooner = loose === 1 ? apart + 7 : 0,
    busy = comeback + out + 36 + later + (2 * extra || clear),
    trucks = (3 - boxes) * Math.ceil((busy + sooner) / (2 * cycle)),
    slack = trucks * cycle * boxes - busy,
    second = double ? [cycle - pull] : [],
    leaves = double ? cycle - clear : 0,
    early = kind ? 100 : 110;
  // A lane that would do with an odd number has time left over, and waits under the RTG too.
  for (const stand of slack > 210 ? [slack - 210, slack - 170, 110] : [0]) {
    if (kind && stand > 115) continue; // the next load would come over an AGV
    const free = slack - stand;
    for (const share of [1, 0.75, 0.5, 0.25, 0]) {
      // Lap of a truck that is at the crane between `few` and `most` seconds before its turn,
      // leaves it `late` and is so much `more` under the RTG
      const lap = (few, most, late, more) => {
          const least = Math.max(0, free - most),
            wait = least + (free - few - least) * share,
            { at } = t.schedule(S, [0, ...second, 16 + stand + more, leaves + wait]);
          return (s) => at(s - late);
        },
        own = lap(0, early, later, 0),
        // The ones of a load
        other = loose === undefined ? own : lap(sooner, early - later, 0, later);
      yield {
        trucks,
        boxes,
        loose,
        delay: extra + out + later - 20,
        start: 75,
        // Pose of truck k of the lane, s seconds into its lap
        at: (s, k) => (k % 2 ? other : own)(s),
        ...(kind && {
          carrier: kind.type,
          low: kind.low,
          laneZ: kind.laneZ,
          length: t.length,
        }),
      };
    }
  }
}
// Laps of the AGV of a crane to a transfer area, with the arguments of shuttleLoops(). One goes in
// forwards, waits under the crane of the block for its container and comes back in reverse. The next one
// needs both places free, so the spare time goes into a slower way.
function* dockLoops(points, stops, kind, { home, mirror, loose }) {
  const later = loose === 0 ? apart : 0,
    sooner = loose === 1 ? apart + 7 : 0,
    laps = [];
  for (let share = 1; share > 0.3; share -= 0.05) {
    const way = ride(points, stops, { ...kind, top: share * kind.top }, home);
    if (!way) return;
    const [S, Y] = way.stopAt,
      out = way.travel(S, Y),
      busy = way.travel(Y, S) + out + 36 + later,
      trucks = 2 * Math.ceil((busy + sooner) / (2 * cycle)),
      slack = trucks * cycle - busy;
    // Up to 100 s of it fit at the quay
    for (const stand of [0, 20, 40])
      if (slack >= stand + sooner && slack <= stand + 100) laps.push({ way, out, trucks, stand });
  }
  laps.sort((a, b) => a.trucks - b.trucks || a.stand - b.stand);
  for (const { way, out, trucks, stand } of laps) {
    // Lap of an AGV that leaves the quay `late` and is so much `more` at the block
    const lap = (late, more) => {
        const { at } = way.schedule(way.stopAt[0], [0, 16 + stand + more]);
        return (s) => at(s - late);
      },
      own = lap(later, 0),
      other = later ? lap(0, later) : own;
    yield {
      trucks,
      boxes: 1,
      loose,
      delay: out + later - 20,
      start: 75,
      carrier: kind.type,
      low: kind.low,
      laneZ: kind.laneZ,
      length: way.length,
      mirror,
      // Pose of AGV k of the lane, s seconds into its lap, with the way its container looks as `box`
      at(s, k) {
        const p = (k % 2 ? other : own)(s);
        p.box = p.angle + (mirror ? Math.PI : 0);
        return p;
      },
    };
  }
}
// Ways of the machines of a crane to the transfer area of a block, the shortest first: the points of
// the `first` half and those of the `last` one. They leave the crane to one side or the other, go into
// the block and come back in reverse, so they never turn round.
export function transferWays(G, { ship, x }, b) {
  const { frame } = ship,
    quay = G.quays.find((q) => q.name === ship.quay),
    index = -1 - (quay.road ?? 0),
    road = [...G.roads.h, ...G.roads.v, ...G.roads.o].find((r) => r.index === index);
  if (!road || (G.side && frame.angle)) return [];
  const { off: most, near, laneZ } = fleet[G.plan.carrier.type],
    keep = lanesOf(G.roads, most),
    own = Math.min(most, G.off),
    door = mouth(b, b.entry),
    spot = mouth(b, { u: b.x }),
    h = b.way,
    ways = [];
  for (const side of [1, -1]) {
    // Along the quay, away from the crane. Those who go towards its end keep to the water.
    const [out, back] = [side, -side].map((s) => heading(quay.dir ?? 0).map((v) => s * v + 0)),
      far = (lane) => near + Math.abs(lane - laneZ) / Math.sqrt(3), // it crosses at 60 degrees
      // Its lane on the road of the quay when it goes and when it comes back
      [go, come] = [apronZ + side * own, apronZ - side * own],
      // Middle of the road where it joins it, or leaves it
      joint = (u) => {
        const p = inFrame(frame, x + side * u, apronZ);
        return road.way ? [p.x, p.z] : road.axis === "h" ? [p.x, road.at] : [road.at, p.z];
      },
      [from, to] = [joint(far(go)), joint(far(come))],
      extra = [from, to, door],
      there = route(G.roads, extra, from, out, door, h),
      home = route(
        G.roads,
        extra,
        door,
        h.map((v) => -v + 0),
        to,
        back,
      );
    if (!there || !home) continue;
    const at = (u, v, r) => {
        const p = inFrame(frame, x + side * u, v);
        return [p.x, p.z, r];
      },
      along = ([x, z], way) => ({ x, z, h: way, off: own }),
      inside = { x: door[0], z: door[1], off: 0 },
      first = [
        at(0, laneZ),
        at(near, laneZ, 7.5),
        at(far(go), go, 7.5),
        ...corners([along(from, out), ...there.map(keep), { ...inside, h }]),
        spot,
      ],
      last = [
        spot,
        ...corners([{ ...inside, h: h.map((v) => -v + 0) }, ...home.map(keep), along(to, back)]),
        at(far(come), come, 7.5),
        at(near, laneZ, 7.5),
        at(0, laneZ),
      ],
      long = [first, last]
        .flatMap((w) => w.slice(1).map((p, i) => Math.hypot(p[0] - w[i][0], p[1] - w[i][1])))
        .reduce((p, q) => p + q);
    ways.push({ side, first, last, long });
  }
  return ways.sort((p, q) => p.long - q.long);
}
// The streets plus the road of a side quay, with the ones that reach it made longer up to it.
// G.roads stays as it was.
function sideStreets(G) {
  const { road, links } = G.side,
    own = { axis: "v", at: road, from: -links.at(-1), to: -links[0], width: 12 };
  const h = G.roads.h.map((r) =>
    links.includes(-r.at) ? { ...r, to: road, cross: [...r.cross, own] } : r,
  );
  own.cross = h.filter((r) => links.includes(-r.at));
  return { h, v: [...G.roads.v, own] };
}
// The gate where the trucks of a lane of `gate`, an index of G.gates, go out, and the lane there
const exitOf = (G, gate, lane) => {
  const out = G.gates[G.gates[gate].exit];
  return { out, k: Math.min(lane, out.lanes - 1) };
};
// Ways along the streets from a gate to a block and from there to the gate where its trucks go out, or
// null without one of them. At a transfer area both begin and end beside its door.
function yardWays(G, b, gate) {
  const [node, last] = [G.gates[gate], exitOf(G, gate, 0).out].map((g) => [g.x, g.rear]),
    [from, to] = [b.transfer ? b.exit : b.entry, b.exit].map((end) => mouth(b, end)),
    h = b.transfer ? right(b.way) : b.way,
    extra = [node, last, from, to],
    inbound = route(G.roads, extra, node, [0, 1], from, h),
    outbound = inbound && route(G.roads, extra, to, h, last, [0, -1]);
  return outbound && { inbound, outbound, from, to };
}
// Between gate and yard there are two lanes each way. Right turns use the outer one: metres from the
// middle for a leg of the way.
const outer = (G, l) => (l.h[0] < 0 ? 3 * G.off : G.off);
// Points of the way of a road truck to a block and back, from the city to the city. With two trailers it
// goes `back` metres further on after the yard. Null without a way
function errand(G, b, gate, lane, back = 0) {
  const ways = yardWays(G, b, gate);
  if (!ways) return null;
  const { inbound, outbound, from } = ways,
    g = G.gates[gate],
    { out, k } = exitOf(G, gate, lane),
    keep = lanesOf(G.roads),
    offIn = outer(G, inbound[0]),
    offOut = outer(G, outbound.at(-1)),
    a = g.lane(1, lane),
    d = out.lane(-1, k),
    far = G.city - 60;
  return [
    ...comes(g, lane, far),
    [a, g.portal - 62, 30],
    [a, g.portal + 26, 20],
    [g.x - offIn, g.portal + 58, 20],
    ...corners([
      { x: g.x, z: g.portal, h: [0, 1], off: offIn },
      ...inbound.map(keep),
      { x: from[0], z: from[1], h: b.way, off: 0 },
      ...outbound.map(keep),
      { x: out.x, z: out.rear, h: [0, -1], off: offOut },
    ]),
    [out.x + offOut, out.portal + 58 + back, 20],
    [d, out.portal + 26 + back, 20],
    [d, out.portal - 62, 30],
    ...goes(out, k, far),
  ];
}
// Road trucks: from the city to the block and back through `gate`, an index of G.gates. With `loose` each
// one has two of 20 ft on its only trailer, and stays under the RTG for two turns.
function gateTrip(G, b, gate, lane, period, double, loose) {
  if (b.transfer) return dockTrip(G, b, gate, lane, period, loose);
  const g = G.gates[gate],
    { out, k: leaving } = exitOf(G, gate, lane),
    back = double ? coupled : 0,
    // Point of the truck lane, u metres past the place under the RTG
    under = (u) => mouth(b, { u: b.x + b.heading * u }),
    points = errand(G, b, gate, lane, back);
  if (!points) return null;
  const places = double
      ? Math.max(0, Math.min(b.queue, Math.floor((upstream(b) - bend) / (spacing + coupled))))
      : b.queue,
    entry = checks(g, lane),
    first = entry.length - 1; // the stop at the booth
  const queue = Array.from({ length: places }, (_, k) => under(-(spacing + back) * (places - k)));
  // The cab stops short of the arm, which stands 9 m past the middle of the booth.
  const stops = [
    ...entry,
    ...queue,
    under(0),
    ...(double ? [under(coupled)] : []),
    [out.lane(-1, leaving), out.portal + 6],
  ];
  const t = trip(points, stops, false, (z) => z < g.portal - 130, axles.road, double),
    S = t.stopAt.slice(first), // from the booth on
    n = S.length,
    stood = booth * entry.length; // seconds, up to when it leaves the booth
  const dwell = Array(n).fill(booth);
  // Service starts at 0 and the truck leaves at 35 s, or pulls forward for its second
  // container, one period later. The places of the queue empty 25 s after it leaves.
  const boxes = double || loose ? 2 : 1,
    turn = boxes * period;
  let ready = -places * turn - period + 90;
  const arrival = ready;
  for (let k = 1; k < n - 1; k++) {
    const go =
      k > places ? (k - places - (loose ? 0 : 1)) * period + 35 : (k - places) * turn - period + 60;
    dwell[k] = go - ready;
    ready = go + t.travel(S[k], S[k + 1]);
  }
  const start = arrival - t.travel(0, S[0]) - stood - t.travel(S[0], S[1]);
  const plan = t.schedule(0, [...Array(first).fill(booth), ...dwell]);
  const passIn = start + t.travel(0, S[0]) + stood,
    passOut = ready + booth;
  return {
    start,
    total: plan.total,
    trucks: Math.ceil(plan.total / turn),
    boxes,
    loose,
    period, // of each container
    gate,
    lane,
    ...{ exit: g.exit, out: leaving },
    passes: [
      [1, passIn],
      [-1, passOut],
    ],
    // When it leaves each pre-gate
    checked: Array.from({ length: first }, (_, k) => cleared(t, k) + start),
    at: plan.at,
  };
}

const dock = { early: 12, past: 30, rate: 0.55 }; // metres before the corner at which the trailer
// turns, metres past it where the truck stops to back in and how slow it does, against its way out
// Points of the way of a road truck to a transfer area and of its way back, with the ones where it turns.
// Null without a way
function dockWay(G, b, gate, lane) {
  const ways = yardWays(G, b, gate);
  if (!ways) return null;
  const { inbound, outbound, to: door } = ways,
    g = G.gates[gate],
    { out, k } = exitOf(G, gate, lane),
    spot = mouth(b, { u: b.x }),
    h = b.way,
    H = right(h), // out of the block to the lane that is next to it
    keep = lanesOf(G.roads),
    [offIn, offOut] = [outer(G, inbound[0]), outer(G, outbound.at(-1))],
    street = keep({ x: door[0], z: door[1], h: H }),
    a = g.lane(1, lane),
    d = out.lane(-1, k),
    far = G.city - 60;
  const [corner] = corners([{ x: door[0], z: door[1], h, off: 0 }, street]),
    // Where it stops before it backs in, and a bit further on
    [turn, beyond] = [0, 4].map((m) => corner.map((v, i) => v + H[i] * (dock.past + m)));
  const come = [
      ...comes(g, lane, far),
      [a, g.portal - 62, 30],
      [a, g.portal + 26, 20],
      [g.x - offIn, g.portal + 58, 20],
      ...corners([{ x: g.x, z: g.portal, h: [0, 1], off: offIn }, ...inbound.map(keep), street]),
      beyond,
    ],
    leave = [
      spot,
      [...corner, dock.early],
      ...corners([
        street,
        ...outbound.map(keep),
        { x: out.x, z: out.rear, h: [0, -1], off: offOut },
      ]),
      [out.x + offOut, out.portal + 58, 20],
      [d, out.portal + 26, 20],
      [d, out.portal - 62, 30],
      ...goes(out, k, far),
    ];
  return { come, leave, spot, corner, turn, beyond };
}
// The same to a transfer area. The truck goes past its place along the street, backs into it, waits
// for the crane and leaves the way it came in, now forwards.
function dockTrip(G, b, gate, lane, period, loose) {
  const way = dockWay(G, b, gate, lane);
  if (!way) return null;
  const { come, leave, spot, corner, turn, beyond } = way,
    g = G.gates[gate],
    { out, k: leaving } = exitOf(G, gate, lane);
  const fast = (z) => z < g.portal - 130,
    drive = (points, stops) => trip(points, stops, false, fast, axles.road),
    entry = checks(g, lane),
    stood = booth * entry.length,
    arrival = drive(come, [...entry, turn]),
    // Its way back, which it goes the other way round
    back = drive([spot, [...corner, dock.early], beyond], [spot, turn]),
    exit = drive(leave, [spot, [out.lane(-1, leaving), out.portal + 6]]);
  const [A, B] = [arrival.stopAt.slice(-2), back.stopAt],
    reverse = back.travel(B[0], B[1]) / dock.rate,
    pause = 2, // before it goes back
    first = arrival.travel(0, A[0]) + stood + arrival.travel(A[0], A[1]),
    docked = first + pause + reverse;
  const plans = [
    arrival.schedule(0, [...entry.map(() => booth), 0]).at,
    back.schedule(B[0], [0, 0]).at,
    exit.schedule(exit.stopAt[0], [0, booth]),
  ];
  // The service begins at 0, and it leaves at 35 of its last turn. It is in its place a bit before.
  const start = -25 - docked,
    boxes = loose ? 2 : 1,
    late = (boxes - 1) * period,
    stay = 60 + late,
    total = docked + stay + plans[2].total;
  return {
    start,
    total,
    trucks: Math.ceil(total / (boxes * period)),
    boxes,
    loose,
    period,
    gate,
    lane,
    ...{ exit: g.exit, out: leaving },
    passes: [
      [1, start + arrival.travel(0, A[0]) + stood],
      [-1, late + 35 + exit.travel(exit.stopAt[0], exit.stopAt[1]) + booth],
    ],
    checked: Array.from({ length: entry.length - 1 }, (_, k) => cleared(arrival, k) + start),
    at(t, short) {
      if (t < first) return plans[0](t, short);
      const s = t - first - pause;
      if (s < reverse) return plans[1]((reverse - Math.max(0, s)) * dock.rate, short);
      return plans[2].at(t - docked - stay, short);
    },
  };
}
// Shares each automatic block between its two cranes, which run on the same rails and cannot pass each
// other. One with vehicles stays by them and leaves the rest of the block to the other one, and with none
// they take turns, as idleRtg() has it, to go up to the end of the other. That of a ship has more work than
// that of the trucks, and goes far when there is no ship. In a block with racks of reefers each one keeps to
// its part, as somebody goes into them.
function shareBlocks(G, cranes, stations) {
  const ships = new Set(G.cranes.filter((_, i) => cranes[i]).map((c) => c.block)),
    trucks = new Set(stations.map((s) => s.block)),
    work = (o) => (trucks.has(o) ? 2 : ships.has(o) ? 1 : 0),
    clear = 21; // metres between the middles of both cranes, which are 20.2 m long at most
  for (const a of G.blocks) {
    const b = a.end < 0 && otherOf(G, a);
    if (!b || a.racks || b.racks) continue;
    const pair = [a, b],
      bays = pair.flatMap((p) => p.bays),
      // Leaves a crane with its two first stops and up to five more that are at most so many metres away. The
      // bays go to one and the other by turns, so they never move the same container.
      reach = (o, most) => {
        const far = bays
            .filter((_, i) => i % 2 === (o === a ? 0 : 1))
            .map((u) => u - o.x)
            .filter((dx) => Math.abs(dx) > 45 && Math.abs(dx) <= most)
            .sort((m, n) => Math.abs(m) - Math.abs(n)),
          picks = Array.from({ length: 5 }, (_, k) => Math.round(((k + 1) * far.length) / 5) - 1);
        o.stops = [...o.stops.slice(0, 2), ...far.filter((_, i) => picks.includes(i))];
        return b.x - a.x - clear - Math.max(...o.stops.map(Math.abs)); // what is left for the other one
      };
    if (work(a) !== work(b)) {
      const [busy, other] = work(a) > work(b) ? pair : [b, a],
        left = reach(busy, ships.has(busy) ? 75 : 0);
      reach(other, ships.has(other) ? Math.min(left, 256) : left); // as far as it has time for
    } else if (!work(a)) {
      const [left, right] = pair.map((o) => reach(o, 0));
      reach(a, right);
      reach(b, left);
    }
  }
}
// Blocks whose crane has no vehicles, each one with the seconds that it goes ahead of the hour, so that they
// do not move together. The two of a block go by the same clock.
export function idleBlocks(G, { cranes, stations, exchange }) {
  const working = new Set(
    [...G.cranes.filter((_, i) => cranes[i]), ...stations, ...(exchange?.cranes ?? [])].map(
      (s) => s.block,
    ),
  );
  return new Map(
    G.blocks.filter((b) => !working.has(b)).map((b) => [b, (b.index * 437) % (8 * cycleSeconds)]),
  );
}

// Four points along each vehicle, enough to detect any contact. A machine of `fleet` has a ninth
// number, the radius of the discs around them. For a truck it is half of `clearance`.
export const bodyPoints = ({ x, z, angle, hitch, type }) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  if (type) {
    const { body, disc } = fleet[type],
      [a, b] = body,
      [ac, as, bc, bs] = [a * cos, a * sin, b * cos, b * sin];
    return [x - ac, z + as, x - bc, z + bs, x + bc, z - bs, x + ac, z - as, disc];
  }
  const c2 = Math.cos(angle + hitch),
    s2 = Math.sin(angle + hitch);
  const kx = x - kingpin * cos,
    kz = z + kingpin * sin;
  return [x + 5.4 * cos, z - 5.4 * sin, x, z, kx, kz, kx - 3.6 * c2, kz + 3.6 * s2];
};
// A second trailer counts as one more body, with its dolly in place of the tractor.
export const bodies = (p) => (p.rear ? [p, p.rear] : [p]).map(bodyPoints);
export const clearance = 4.5;
// Whether two bodies of bodyPoints() have any points too close, `clearance` metres for two trucks.
// With their centres more than 34 m apart, x and z added up, they cannot.
export function touching(a, b) {
  const far = Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]);
  if (far > 34) return false;
  const near = (a[8] ?? clearance / 2) + (b[8] ?? clearance / 2);
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      if ((a[i] - b[j]) ** 2 + (a[i + 1] - b[j + 1]) ** 2 < near ** 2) return true;
  return false;
}
// Metres from the middle of a body, its second point, that no other body reaches without touching it
const reachOf = (p) => {
  let far = 0;
  for (let i = 0; i < 8; i += 2) far = Math.max(far, Math.hypot(p[i] - p[2], p[i + 1] - p[3]));
  return far + (p[8] ?? clearance / 2);
};
const horizon = 300,
  dt = 0.5,
  bins = horizon / dt,
  cell = 22; // bodies whose centres are further apart cannot touch: 8.6 + 8.6 + clearance
// A truck comes from the crane, stops under the RTG and goes back to the crane. Between two
// ships it has nothing to carry: it is null from the last stop under the RTG until the first.
// `late` are the seconds that each truck is behind the crane, in a simulated incident.
// Those of a lane with a `queue` have places of their own, which lineUp() gives.
export function craneTrucks(lane, t) {
  if (lane.queue)
    return Array.from({ length: lane.trucks }, (_, k) =>
      lane.queue(k, t + lane.phase - (lane.late?.[k] ?? 0), lane.usual ?? lane),
    );
  const every = lane.every ?? lane.boxes * cycle,
    span = lane.trucks * every,
    u = t + lane.phase - lane.start,
    // What the crane does in cycle n, or nothing between two ships
    has = (n) => jobAt(n, lane.calls);
  // Up to the RTG a truck is on the road for `served`, the crane cycle that starts its lap, and
  // from there on for the one of its next lap. A shuttle comes and goes while it rests at the block,
  // `rest` seconds into its lap, and takes a load to the quay before the discharge of `served`.
  return Array.from({ length: lane.trucks }, (_, k) => {
    const own = u - k * every - (lane.late?.[k] ?? 0),
      turn = Math.floor(own / span),
      s = own - turn * span,
      lap = turn * lane.trucks + k,
      served = lane.rest ? 2 * (s < lane.rest ? lap : lap + lane.trucks) : lap * lane.boxes,
      // Seconds since it stopped under the RTG
      under = s + lane.start - lane.delay - 95;
    const busy = lane.rest
      ? has(served - 1) || has(served)
      : (under < 16 && has(served)) || (under >= 0 && has(served + turnsOf(lane)));
    if (!busy) return null;
    const p = lane.at(s, k);
    if (lane.carrier) p.run += turn * lane.length; // its wheels go on from one lap to the next
    return p;
  });
}
// Trailer that carries the container of a crane cycle, given the trucks of its lane. A shuttle has
// that of an odd cycle, a load, and then that of the next one. `key` is that of laneCargo().
export function trailerOf({ trucks, boxes, rest }, poses, key) {
  const cycle = Math.floor(key),
    n = Math.floor(rest ? (cycle + 1) / 2 : cycle / boxes),
    pose = poses[((n % trucks) + trucks) % trucks];
  return cycle % boxes ? pose.rear : pose;
}
// Trucks on the road for a station, as {turn, e, pose}. The turn is that of the first container and
// e the seconds since that turn began, negative before it.
export function stationTrucks(st, t) {
  const e = t + st.phase,
    every = st.boxes * st.period,
    out = [];
  const first = Math.ceil((e - st.start - st.total) / every),
    last = Math.floor((e - st.start) / every);
  for (let m = first; m <= last; m++)
    out.push({
      turn: m * st.boxes,
      e: e - m * every,
      pose: st.at(e - m * every - st.start),
    });
  return out;
}
// Of some transfer areas, the few that the machines of a crane get to first
const nearest = (G, c, blocks) =>
  blocks
    .map((b) => ({ b, long: transferWays(G, c, b)[0]?.long ?? Infinity }))
    .filter(({ long }) => long < Infinity)
    .sort((p, q) => p.long - q.long)
    .slice(0, 8)
    .map(({ b }) => b);
// Start times for all the trucks such that no two ever touch: a lane for each crane, or null, and
// the stations of the road trucks. It can take seconds, so it runs once on load. With a chain of quays
// it may swap the block of a crane with one of G.service.
export const dispatch = (G) => whole(dispatching(G));
// The steps of dispatch(), one for each time that it looks for a gap
export function* dispatching(G) {
  // Trucks already on the road, by map square: a list of each of their numbers, side by side in memory
  // because they are read millions of times. A stopped truck is a single entry.
  let busy = new Map(),
    latest; // the bodies of the last plan that found a start time
  // Key of the square of `cell` metres a side where a point is
  const square = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  // First start time without conflicts, from `hint` on and a second apart, or null. The poses
  // repeat every span seconds, so each pair of poses that touch rules out some start times.
  function place(poses, hint, span) {
    const n = span / dt,
      own = [],
      first = Math.round(hint / dt),
      taken = new Uint8Array(n);
    // Every other start time is tried.
    let left = n / 2;
    for (let j = 0; j < n; j++) if ((j + first) % 2) taken[j] = 1;
    // Rules out the start times at which an entry touches a truck on the road. True if none is left.
    function hopeless(a) {
      const [, , x, z] = a.p,
        own = reachOf(a.p);
      for (let u = -1; u < 2; u++)
        for (let v = -1; v < 2; v++) {
          const list = busy.get(square(x + u * cell, z + v * cell));
          if (!list) continue;
          for (let i = 0; i < list.p.length; i++) {
            const dx = x - list.x[i],
              dz = z - list.z[i],
              near = own + list.reach[i];
            if (dx * dx + dz * dz > near * near) continue;
            const g = Math.min(n, list.n[i]),
              s0 = a.from - list.from[i] - list.count[i] + 1 + 2 * bins,
              count = Math.min(g, a.count + list.count[i] - 1);
            let free = false;
            for (let s = s0; s < s0 + count && !free; s++)
              for (let m = s % g; m < n && !free; m += g) free = !taken[m];
            if (!free || !touching(a.p, list.p[i])) continue;
            for (let s = s0; s < s0 + count; s++)
              for (let m = s % g; m < n; m += g)
                if (!taken[m]) {
                  taken[m] = 1;
                  left--;
                }
          }
        }
      return !left;
    }
    // Many plans are hopeless, and one pose in eight is enough to tell without computing the rest.
    for (let j = 0; j < n; j += 8)
      for (const p of poses(j * dt).flatMap(bodies))
        if (hopeless({ p, from: j, count: 1 })) return null;
    let last = [];
    for (let j = 0; j < n; j++) {
      const list = poses(j * dt).map(bodies);
      if (
        list.some((a, i) =>
          list.some((b, k) => k > i && a.some((p) => b.some((q) => touching(p, q)))),
        )
      )
        return null;
      // A body that has not moved since the last step adds to its entry instead of making another
      last = list.flat().map((p) => {
        const same = last.find(
          (o) => p[0] === o.p[0] && p[1] === o.p[1] && p[6] === o.p[6] && p[7] === o.p[7],
        );
        if (same) same.count++;
        else own.push({ p, from: j, count: 1, n });
        return same || own.at(-1);
      });
    }
    // Start with poses far apart in time: a hopeless plan is discarded sooner.
    for (let phase = 0; phase < 16; phase++)
      for (let k = phase; k < own.length; k += 16) if (hopeless(own[k])) return null;
    for (let k = 0; k < n; k += 2) {
      const shift = (first + k) % bins;
      if (taken[shift % n]) continue;
      for (const o of own) o.from = (o.from - shift + bins) % n;
      add(own);
      latest = own;
      return shift * dt;
    }
    return null;
  }
  // Puts on the road the bodies that place() has found a start time for
  function add(own) {
    for (const o of own) {
      const id = square(o.p[2], o.p[3]);
      if (!busy.has(id))
        busy.set(id, { x: [], z: [], reach: [], from: [], count: [], n: [], p: [] });
      const list = busy.get(id);
      list.x.push(o.p[2]);
      list.z.push(o.p[3]);
      list.reach.push(reachOf(o.p));
      list.from.push(o.from);
      list.count.push(o.count);
      list.n.push(o.n);
      list.p.push(o.p);
    }
  }
  // Takes them off it
  function remove(own) {
    for (const o of own) {
      const list = busy.get(square(o.p[2], o.p[3])),
        i = list.p.indexOf(o.p);
      for (const values of Object.values(list)) values.splice(i, 1);
    }
  }
  const active = G.cranes.filter((c) => c.on),
    road = new Map(); // the bodies of each lane
  let pairs = G.plan.double ? active.filter((c) => !narrow(G, c) && fits(G, c.block)) : [];
  // The first loop of a crane with its block that finds a free start time, as a lane, or nothing.
  // Its trucks go into `busy`.
  const start = function* (c, double, loose) {
    const hint = (active.indexOf(c) * cycle) / active.length;
    for (const loop of craneLoops(G, c, double, loose)) {
      const lane = { ...loop, phase: 0 };
      // Loads are listed six cycles ahead, and these would leave their block before that.
      if (turnsOf(lane) > 6) break;
      // With containers one by one, the trucks of a discharge and those of a load go differently.
      const span = lane.every ?? cycle * (loose === undefined ? lane.boxes : 2);
      lane.phase = place((t) => craneTrucks(lane, t), hint, span);
      yield;
      if (lane.phase === null) continue;
      road.set(lane, latest);
      return lane;
    }
  };
  // The lane of a crane, or null if it is off or finds no free start time
  const laneOf = function* (c) {
    if (!c.on) return null;
    const own = c.block;
    // Around a dock the ways are longer and cross more: with no free slot to its block, the
    // crane takes another one from the gate. With a transfer area it takes one that nobody has.
    const others = own.transfer ? G.spare : G.stretches ? G.service : [];
    for (const b of own.transfer ? nearest(G, c, [own, ...others]) : [own, ...others]) {
      c.block = b;
      for (const double of pairs.includes(c) ? [true, false] : [false]) {
        const lane = yield* start(c, double);
        if (!lane) continue;
        if (b !== own) others.splice(others.indexOf(b), 1, own);
        return lane;
      }
    }
    c.block = own;
    return null;
  };
  // Those of all the cranes, with the ones in `first` before the others. The roads have to be empty.
  const lanes = function* (first = []) {
    const made = new Map([...first, ...G.cranes].map((c) => [c, null]));
    for (const c of made.keys()) made.set(c, yield* laneOf(c));
    return G.cranes.map((c) => made.get(c));
  };
  const lost = (cranes) => active.filter((c) => !cranes[G.cranes.indexOf(c)]);
  let cranes = yield* lanes();
  // Doubles never stop a crane: the ships of the ones without a free slot go back to singles.
  while (pairs.length && lost(cranes).length) {
    const ships = lost(cranes).map((c) => c.ship),
      left = pairs.filter((c) => !ships.includes(c.ship));
    pairs = left.length < pairs.length ? left : [];
    busy.clear();
    cranes = yield* lanes();
  }
  // Around a chain of quays, the cranes without a free slot choose first in another try. The one that
  // leaves fewer of them stays.
  for (let k = 0, first = []; k < 3 && G.stretches && lost(cranes).length; k++) {
    const before = [cranes, busy, G.cranes.map((c) => c.block), [...G.service], [...G.spare]];
    first = [...new Set([...lost(cranes), ...first])];
    busy = new Map();
    cranes = yield* lanes(first);
    if (lost(cranes).length < lost(before[0]).length) continue;
    [cranes, busy] = before;
    for (const [i, c] of G.cranes.entries()) c.block = before[2][i];
    for (const [i, list] of [G.service, G.spare].entries())
      list.splice(0, Infinity, ...before[3 + i]);
    break;
  }
  const stations = [],
    expected = Math.min(maxStations, G.service.length);
  let full = 0;
  for (const b of G.service) {
    // Several blocks in a row without a free slot mean that the roads are full.
    if (stations.length === maxStations || full === 8) break;
    full++;
    const n = stations.length,
      // Stations that already go through a gate, or through one of its booths
      used = (gate, lane) =>
        stations.filter((s) => s.gate === gate && (lane === undefined || s.lane === lane)).length,
      // Metres to a gate along X, and 60 more for each truck that its lanes have already
      cost = (i) => Math.abs(b.wx - G.gates[i].x) + (60 * used(i)) / G.gates[i].lanes,
      ways = [...G.gates.keys()].sort((i, k) => cost(i) - cost(k)),
      [near] = ways;
    // Take the booth with the least work, or any other one that has a free slot, at the gate that is
    // nearer or, when it has none, at another one.
    const options = ways.flatMap((gate) => {
      const own = Array.from({ length: G.gates[gate].lanes }, (_, k) => [
        150,
        k,
        false,
        false,
        gate,
      ]);
      own.sort((p, q) => used(gate, p[1]) - used(gate, q[1]));
      return [...own, [300, own[0][1], false, false, gate]];
    });
    // One block in three takes doubles, which use the booth in line with the road. Next to the
    // rear road there is no room for their way out.
    if (G.plan.duo && !(n % 3) && fits(G, b) && b.wz - G.gates[near].rear > 30)
      options.unshift([150, 0, true, false, near]);
    // And another one in three, trucks with two of 20 ft that go one by one. With few lanes at the
    // gate they make room for more blocks, and the trucks of the exchange would have none left.
    if (n % 3 === 1 && splits(b) && !(G.exchange && G.gate.lanes < 4))
      options.unshift([150, options[0][1], false, true, near]);
    for (const [period, lane, double, loose, gate] of options) {
      const trip = gateTrip(G, b, gate, lane, period, double, loose);
      if (!trip) continue;
      const st = { ...trip, phase: 0, block: b, places: gatePlaces(b, loose, double) };
      // Try first to space the arrivals evenly.
      const hint = st.passes[0][1] + (n * cycle) / expected;
      st.phase = place(
        (t) => stationTrucks(st, t).map((v) => v.pose),
        ((hint % period) + period) % period,
        period * st.boxes,
      );
      yield;
      if (st.phase === null) continue;
      stations.push(st);
      full = 0;
      break;
    }
  }
  // Then some cranes take those of 20 ft one by one, if their trucks still find room among the
  // rest.
  for (const [i, lane] of cranes.entries()) {
    const c = G.cranes[i],
      way = lane?.boxes === 1 ? looseWay(c.block, i) : undefined;
    if (way === undefined) continue;
    remove(road.get(lane));
    const other = yield* start(c, false, way);
    if (other) cranes[i] = other;
    else add(road.get(lane));
  }
  // What each crane moves, once it is known with which block
  for (const [i, lane] of cranes.entries())
    if (lane) lane.sizes = laneSizes(G.cranes[i], i, lane.carrier);
  // Last, those of the trains, which find room among the others. undo() keeps the last ones that place()
  // has put on the road to take them off it later.
  if (G.rail?.yard)
    G.rail.yard.trucks = yield* trainWays(G, stations, place, () => {
      const own = latest;
      return () => remove(own);
    });
  shareBlocks(G, cranes, stations);
  return { cranes, stations, train: G.rail?.yard?.trucks ?? [] };
}
// The `kind` and the `index` of a ship in the warnings. The one of the side quay is not in the plan, but
// its quay is, after the main one.
export function pieceOf(G, { name }) {
  const index = G.plan.ships.findIndex((s) => s.name === name);
  return index < 0 ? ["front", 1] : ["ships", index];
}
// Blocks and ships whose trucks have no way to come and go because of the streets of one way, as the
// warnings of problems(). A plan without any is not looked at.
export const stranded = (G) => whole(stranding(G));
// The steps of stranded(), one for each block and each crane
export function* stranding(G) {
  if (!G.plan.roads.some((r) => r.flow)) return [];
  const found = [],
    say = (kind, index, text) =>
      found.some((o) => o.kind === kind && o.index === index) ||
      found.push({ kind, index, text, stop: false });
  for (const b of G.service) {
    if (![...G.gates.keys()].some((gate) => yardWays(G, b, gate)))
      say(
        "blocks",
        b.index,
        t("Por el sentido de las calles nadie va y vuelve a {a}", { a: b.name }),
      );
    yield;
  }
  for (const c of G.cranes) {
    if (c.on && c.block && craneLoops(G, c, false).next().done)
      say(
        ...pieceOf(G, c.ship),
        t("Por el sentido de las calles, las STS de {a} no tienen camiones", { a: c.ship.name }),
      );
    yield;
  }
  return found;
}
// The way of a road truck to a block and back, as tourOf(): that of its `station` of dispatch(), or without
// one that of the nearest gate it can use. Null without a way
export function yardTour(G, b, station) {
  const far = (i) => Math.abs(b.wx - G.gates[i].x),
    near = [...G.gates.keys()].sort((i, k) => far(i) - far(k));
  for (const gate of station ? [station.gate] : near) {
    const g = G.gates[gate],
      lane = station?.lane ?? g.lanes - 1,
      stops = [...checks(g, lane), mouth(b, { u: b.x })],
      way = b.transfer ? dockWay(G, b, gate, lane) : { come: errand(G, b, gate, lane), leave: [] };
    if (way?.come) return { come: way.come, leave: way.leave, stops };
  }
  return null;
}
// What became of the doubles that the plan asks for, and why
export function doubleNotes(G, { cranes, stations }) {
  const { double, duo } = G.plan,
    notes = [];
  if (!double && !duo) return notes;
  if (G.R < doubles.road)
    return [
      t("Se queda en sencillo: dos remolques necesitan calles de {n} m o más.", {
        n: doubles.road,
      }),
    ];
  // Tells whether a block holds reefers, which need more room to turn.
  const isCold = (b) => b.cargo === "reefer",
    // Reason given for a block that is too short for doubles
    short = (cold) => t("bloque de menos de {n} m", { n: cold ? doubles.cold : doubles.block }),
    full = t("no queda hueco en las calles");
  if (double) {
    const active = G.cranes.filter((c) => c.on),
      single = active.filter((c) => cranes[G.cranes.indexOf(c)]?.boxes !== 2),
      side = single.filter((c) => narrow(G, c)).length,
      tight = single.filter((c) => !narrow(G, c) && !fits(G, c.block)),
      rest = single.length - side - tight.length;
    notes.push(
      t("Doble remolque en {a} de {b} STS.", {
        a: active.length - single.length,
        b: active.length,
      }),
    );
    if (side)
      notes.push(
        t("En sencillo, {n}: {why}.", { n: side, why: t("el vial del Muelle 2 es estrecho") }),
      );
    for (const cold of [false, true]) {
      const n = tight.filter((c) => isCold(c.block) === cold).length;
      if (n) notes.push(t("En sencillo, {n}: {why}.", { n, why: short(cold) }));
    }
    if (rest) notes.push(t("En sencillo, {n}: {why}.", { n: rest, why: full }));
  }
  if (duo) {
    const n = stations.filter((s) => s.boxes === 2 && !s.loose).length;
    notes.push(t("Dúo tráiler en {a} de {b} bloques con puerta.", { a: n, b: stations.length }));
    if (!n)
      notes.push(
        t("Motivo: {why}.", {
          why: G.service.some((b) => fits(G, b)) ? full : short(G.service.every(isCold)),
        }),
      );
  }
  return notes;
}
// How many quay cranes work with the machines that the plan asks for, and why not the others
export function carrierNotes(G, { cranes }) {
  const kind = fleet[G.plan.carrier?.type],
    all = G.cranes.filter((c) => c.on).length,
    n = cranes.filter(Boolean).length,
    notes = [];
  if (!kind) return notes;
  notes.push(t("{name} en {a} de {b} STS.", { name: kind.name, a: n, b: all }));
  if (n < all)
    notes.push(t("Paradas, {n}: {why}.", { n: all - n, why: t("no queda hueco en las calles") }));
  return notes;
}
// For the shuttles of an exchange, which go along the same streets
export { corners, lanesOf, route, sideStreets };
