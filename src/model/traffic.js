// Truck routes over the road grid. Every pose is a function of time, so the viewer
// can jump to any instant. Start times are chosen so that no two trucks meet.
import { t } from "../i18n/index.js";
import { reaches } from "./drawing.js";
import { apronZ, quayLane } from "./layout.js";
import { place as inFrame, within } from "./motion.js";
import { jobAt, turnsOf } from "./sim.js";
export const spacing = 23;
export const kingpin = 5, // trailer centre to kingpin
  wheelbase = 3.4, // of the tractor, whose rear axle carries the kingpin
  axles = { terminal: 8.6, road: 7.6 }, // kingpin to trailer axle
  coupled = 14.8, // between the centres of two trailers in a row
  hook = 6.4; // trailer centre to the eye of the dolly that carries the second one
const step = 1;
const right = ([x, z]) => [-z, x];

// Shortest route between two points of the streets. Trucks keep right and never turn back.
// Points that are not a crossing, such as the mouth of a block, go in `extra`.
function route({ h: along, v: across }, extra, from, hIn, to, hOut) {
  const id = (x, z, h) => `${x},${z},${h}`;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  const back = (a, b) => a[0] === -b[0] && a[1] === -b[1];
  // Next place to stop from a point in a direction, or undefined at the end of the street
  const next = (x, z, h) => {
    const [at, u, k, d] = h[0] ? [z, x, 0, h[0]] : [x, z, 1, h[1]],
      places = [];
    // Two of them, where one goes on from the end of another
    for (const road of h[0] ? along : across) {
      if (road.at !== at || !reaches(road, u)) continue;
      places.push(...road.cross.map((c) => c.at));
      for (const p of extra) if (p[1 - k] === at && reaches(road, p[k])) places.push(p[k]);
    }
    const ahead = places.filter((v) => (v - u) * d > 0).map((v) => v * d);
    return ahead.length ? Math.min(...ahead) * d : undefined;
  };
  const open = [{ x: from[0], z: from[1], h: hIn, cost: 0, path: [] }],
    done = new Set();
  while (open.length) {
    open.sort((a, b) => b.cost - a.cost);
    const n = open.pop(),
      k = id(n.x, n.z, n.h);
    if (done.has(k)) continue;
    done.add(k);
    if (n.x === to[0] && n.z === to[1] && !back(n.h, hOut)) return n.path;
    for (const h of dirs) {
      if (back(n.h, h)) continue;
      const u = next(n.x, n.z, h);
      if (u === undefined) continue;
      const x = h[0] ? u : n.x,
        z = h[0] ? n.z : u;
      const turn = h[0] === n.h[0] && h[1] === n.h[1] ? 0 : 30;
      open.push({
        x,
        z,
        h,
        cost: n.cost + Math.abs(x - n.x) + Math.abs(z - n.z) + turn,
        path: [...n.path, { x: n.x, z: n.z, h }],
      });
    }
  }
  return null;
}
// From the middle of a street to the middle of its lane
const lanesOf =
  ({ h, v }) =>
  (l) => {
    const [list, at, u] = l.h[0] ? [h, l.z, l.x] : [v, l.x, l.z];
    return { ...l, off: list.find((r) => r.at === at && reaches(r, u)).width / 4 };
  };
// Where a block takes its trucks from and gives them back
const mouth = (b, { u }) => {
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
const angle = (dx, dz) => Math.atan2(dz, -dx);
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
// roll along it, so the trailer never slides.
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
    next = (i) => (i + 1 < n ? i + 1 : loop ? 0 : i),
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
  const steer = P.map((_, i) => {
    const h = prev(i),
      d = (h === i ? 0 : ds[h]) + ds[i];
    return d ? Math.atan((wheelbase * wrap(P[next(i)].cab - P[h].cab)) / d) : 0;
  });
  const stopAt = marks.map((m) => list.indexOf(m));
  // Speed limits by curvature and by how fast the driver turns the wheel, then
  // acceleration and braking in both directions.
  const v = P.map((p, i) => {
    const h = prev(i),
      k = Math.abs(Math.tan(steer[i])) / wheelbase,
      rate = Math.abs(steer[i] - steer[h]) / (ds[h] || 1);
    return Math.min(fast(p.z) ? 13 : 8, Math.sqrt(lateral / (k + 1e-9)), wheel / (rate + 1e-9));
  });
  for (const j of stopAt) v[j] = 0;
  if (loop)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < n; i++)
        v[(i + 1) % n] = Math.min(v[(i + 1) % n], Math.sqrt(v[i] ** 2 + 1.8 * ds[i]));
      for (let i = n - 1; i >= 0; i--)
        v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2.2 * ds[i]));
    }
  else {
    for (let i = 0; i < n - 1; i++)
      v[i + 1] = Math.min(v[i + 1], Math.sqrt(v[i] ** 2 + 1.8 * ds[i]));
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2.2 * ds[i]));
  }
  const time = (i) => (2 * ds[i]) / (v[i] + v[(i + 1) % n]);
  const travel = (a, b) => {
    let t = 0;
    for (let i = a; i !== b; i = (i + 1) % n) t += time(i);
    return t;
  };
  const between = (p, q, f) => {
    const a = p.a + wrap(q.a - p.a) * f,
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
  function pose(i, u) {
    const j = next(i),
      f = ds[i] ? Math.min(1, Math.max(0, u / ds[i])) : 0,
      p = between(P[i], P[j], f);
    p.steer = steer[i] + (steer[j] - steer[i]) * f;
    if (double) p.rear = between(P[i].rear, P[j].rear, f);
    return p;
  }
  // Fix the departure and arrival of every sample, starting at sample `first`.
  function schedule(first, dwell) {
    const count = loop ? n + 1 : n,
      T = new Float64Array(count),
      out = new Float64Array(count);
    for (let q = 0, t = 0; q < count; q++) {
      const i = (first + q) % n;
      T[q] = t;
      const j = stopAt.indexOf(i);
      if (j >= 0 && q > 0) t += dwell[j] || 0;
      out[q] = t;
      if (q < count - 1) t += time(i);
    }
    const total = out[count - 1];
    return {
      total,
      at(t) {
        let a = 0,
          b = count - 1;
        while (a < b) {
          const m = (a + b + 1) >> 1;
          if (T[m] <= t) a = m;
          else b = m - 1;
        }
        const i = (first + a) % n,
          u = Math.max(0, t - out[a]);
        if (a === count - 1 || !u) return pose(i, 0);
        const acc = (v[(i + 1) % n] ** 2 - v[i] ** 2) / (2 * ds[i]);
        return pose(i, v[i] * u + (acc * u * u) / 2);
      },
    };
  }
  return { stopAt, travel, schedule, last: n - 1 };
}

// Two trailers need a wide road and a long block lane, to be in line under the RTG.
export const doubles = { road: 16, block: 122 };
const bend = 62,
  upstream = (b) => Math.abs(b.x - (b.heading > 0 ? b.bays[0] : b.bays.at(-1)));
const fits = (G, b) =>
    Math.min(G.R, G.rearWidth, b.lo.road.width, b.hi.road.width) >= doubles.road &&
    upstream(b) >= bend,
  // The road of a side quay. The ones of a chain of quays are as wide as the others.
  narrow = (G, c) => Boolean(G.side && c.ship.frame.angle);
const cycle = 150,
  booth = 3, // plate and container are read on the move, the driver only confirms
  maxStations = 24;
// Quay loop: crane, block, waiting place and back to the crane. Yields the same loop with
// the spare time shared out in other ways, for when two trucks of the crane would meet.
function* craneLoops(G, c, double) {
  const b = c.block,
    { frame } = c.ship,
    { joints } = G.quays.find((q) => q.name === c.ship.quay),
    // A side quay has a narrower road of its own, joined to the streets that reach it.
    side = narrow(G, c) ? G.side : null,
    streets = side ? sideStreets(G) : G.roads,
    keep = lanesOf(streets),
    inland = Math.sign(frame.angle),
    E = inland ? [0, -inland] : [1, 0];
  const same = G.cranes.filter((o) => o.ship === c.ship).map((o) => o.x),
    back = double ? coupled : 0, // the last trailer comes out of a turn later
    enter = Math.min(...same) - 22 - back,
    leave = Math.max(...same) + 19;
  const own = side ? 3 : G.off,
    lane = (side ? side.road - side.x : apronZ) + own,
    at = (u, v, r) => {
      const p = inFrame(frame, u, v);
      return [p.x, p.z, r];
    };
  const a = joints.find(({ u }) => u >= leave + 36),
    d = joints.findLast(({ u }) => u <= enter + back - 36);
  if (!a || !d) return;
  // Metres to change between the quay lane and the road
  const glideOut = double ? Math.min(34, a.u - leave - 12) : 24,
    glideIn = double ? 34 : 24;
  const [from, to] = [mouth(b, b.entry), mouth(b, b.exit)],
    h = b.way,
    there = route(streets, [from, to], a.at, E, from, h),
    home = there && route(streets, [from, to], to, h, d.at, E);
  if (!home) return;
  const under = (u) => mouth(b, { u: b.x + b.heading * u }),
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
    at(c.x + 0.01, quayLane),
    at(leave, quayLane, 14),
    at(leave + glideOut, lane, 14),
    ...bends,
    ...(direct ? [] : [at(enter - glideIn, lane, 14), at(enter, quayLane, 14)]),
    at(c.x, quayLane),
  ];
  // A double pulls forward one trailer under the crane, and again under the RTG, where it
  // spends the spare time. It carries the containers of two moves in a row.
  const t = trip(
      points,
      [
        points[0],
        ...(double ? [at(c.x + coupled, quayLane)] : []),
        under(0),
        under(double ? coupled : spacing),
      ],
      true,
      undefined,
      axles.terminal,
      double,
    ),
    boxes = double ? 2 : 1,
    extra = double ? cycle : 0; // from one trailer to the other
  const [S, S2, Y, W] = double ? t.stopAt : [t.stopAt[0], ...t.stopAt],
    pull = t.travel(S, S2),
    out = t.travel(S2, Y),
    clear = t.travel(Y, W),
    comeback = t.travel(W, S);
  // Seconds of a turn without the spare time. Up to 110 s of it fit at the first stop.
  // The cranes alternate discharges and loads, so the trucks of a lane carry one kind or the
  // other: they are an even number, or doubles with one container each way.
  const busy = comeback + out + 36 + (2 * extra || clear),
    trucks = (3 - boxes) * Math.ceil(busy / (2 * cycle)),
    slack = trucks * cycle * boxes - busy,
    second = double ? [cycle - pull] : [],
    leaves = double ? cycle - clear : 0;
  // A lane that would do with an odd number has time left over, and waits under the RTG too.
  for (const stand of slack > 210 ? [slack - 210, slack - 170, 110] : [0]) {
    const least = Math.max(0, slack - stand - 110);
    for (const share of [1, 0.75, 0.5, 0.25, 0]) {
      const wait = least + (slack - stand - least) * share;
      yield {
        trucks,
        boxes,
        delay: extra + out - 20,
        start: 75,
        at: t.schedule(S, [0, ...second, 16 + stand, leaves + wait]).at,
      };
    }
  }
}
function sideStreets(G) {
  const { road, links } = G.side,
    own = { axis: "v", at: road, from: -links.at(-1), to: -links[0], width: 12 };
  const h = G.roads.h.map((r) =>
    links.includes(-r.at) ? { ...r, to: road, cross: [...r.cross, own] } : r,
  );
  own.cross = h.filter((r) => links.includes(-r.at));
  return { h, v: [...G.roads.v, own] };
}
// Road trucks: from the city to the block and back through the gate.
function gateTrip(G, b, lane, period, double) {
  const g = G.gate,
    back = double ? coupled : 0,
    off = G.off,
    keep = lanesOf(G.roads),
    h = b.way,
    [from, to] = [mouth(b, b.entry), mouth(b, b.exit)],
    under = (u) => mouth(b, { u: b.x + b.heading * u });
  const node = [g.x, G.rear],
    IN = [0, 1],
    OUT = [0, -1];
  const inbound = route(G.roads, [node, from, to], node, IN, from, h),
    outbound = inbound && route(G.roads, [node, from, to], to, h, node, OUT);
  if (!outbound) return null;
  // Between gate and yard there are two lanes each way. Right turns use the outer one.
  const west = (l) => (l.h[0] < 0 ? 3 * off : off),
    offIn = west(inbound[0]),
    offOut = west(outbound.at(-1));
  const legs = [
    { x: g.x, z: g.portal, h: IN, off: offIn },
    ...inbound.map(keep),
    { x: from[0], z: from[1], h, off: 0 },
    ...outbound.map(keep),
    { x: g.x, z: G.rear, h: OUT, off: offOut },
  ];
  const a = g.lane(1, lane),
    d = g.lane(-1, lane),
    far = G.city - 60,
    before = [g.x - 4, g.portal - 120, 30],
    after = [g.x + 4, g.portal - 120, 30];
  const points = [
    [g.x - 4, far],
    before,
    [a, g.portal - 62, 30],
    [a, g.portal + 26, 20],
    [g.x - offIn, g.portal + 58, 20],
    ...corners(legs),
    [g.x + offOut, g.portal + 58 + back, 20],
    [d, g.portal + 26 + back, 20],
    [d, g.portal - 62, 30],
    after,
    [g.x + 4, far],
  ];
  const places = double
    ? Math.max(0, Math.min(b.queue, Math.floor((upstream(b) - bend) / (spacing + coupled))))
    : b.queue;
  const queue = Array.from({ length: places }, (_, k) => under(-(spacing + back) * (places - k)));
  // The cab stops short of the arm, which stands 7 m past the booth.
  const stops = [
    [a, g.portal - 6],
    ...queue,
    under(0),
    ...(double ? [under(coupled)] : []),
    [d, g.portal + 6],
  ];
  const t = trip(points, stops, false, (z) => z < g.portal - 130, axles.road, double),
    n = stops.length,
    S = t.stopAt;
  const dwell = Array(n).fill(booth);
  // Service starts at 0 and the truck leaves at 35 s, or pulls forward for its second
  // container, one period later. Each place empties 60 s into a turn.
  const boxes = double ? 2 : 1,
    turn = boxes * period;
  let ready = -places * turn - period + 90;
  const arrival = ready;
  for (let k = 1; k < n - 1; k++) {
    const go = k > places ? (k - places - 1) * period + 35 : (k - places) * turn - period + 60;
    dwell[k] = go - ready;
    ready = go + t.travel(S[k], S[k + 1]);
  }
  const start = arrival - t.travel(0, S[0]) - booth - t.travel(S[0], S[1]);
  const plan = t.schedule(0, dwell);
  const passIn = start + t.travel(0, S[0]) + booth,
    passOut = ready + booth;
  return {
    start,
    total: plan.total,
    trucks: Math.ceil(plan.total / turn),
    boxes,
    period, // of each container
    lane,
    passes: [
      [1, passIn],
      [-1, passOut],
    ],
    at: plan.at,
  };
}

// Four points along each vehicle, enough to detect any contact.
export const bodyPoints = ({ x, z, angle, hitch }) => {
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    c2 = Math.cos(angle + hitch),
    s2 = Math.sin(angle + hitch);
  const kx = x - kingpin * cos,
    kz = z + kingpin * sin;
  return [x + 5.4 * cos, z - 5.4 * sin, x, z, kx, kz, kx - 3.6 * c2, kz + 3.6 * s2];
};
// A second trailer counts as one more body, with its dolly in place of the tractor.
export const bodies = (p) => (p.rear ? [p, p.rear] : [p]).map(bodyPoints);
export const clearance = 4.5;
export function touching(a, b) {
  const far = Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]);
  if (far > 34) return false;
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      if ((a[i] - b[j]) ** 2 + (a[i + 1] - b[j + 1]) ** 2 < clearance ** 2) return true;
  return false;
}
const horizon = 300,
  dt = 0.5,
  bins = horizon / dt,
  cell = 34; // beyond this distance touching() is always false
// A truck comes from the crane, stops under the RTG and goes back to the crane. Between two
// ships it has nothing to carry: it is null from the last stop under the RTG until the first.
export function craneTrucks(lane, t) {
  const every = lane.boxes * cycle,
    span = lane.trucks * every,
    u = t + lane.phase - lane.start;
  return Array.from({ length: lane.trucks }, (_, k) => {
    const turn = Math.floor((u - k * every) / span),
      s = u - k * every - turn * span,
      served = (turn * lane.trucks + k) * lane.boxes,
      // Seconds since it stopped under the RTG
      under = s + lane.start - lane.delay - 95;
    const busy =
      (under < 16 && jobAt(served, lane.calls)) ||
      (under >= 0 && jobAt(served + turnsOf(lane), lane.calls));
    return busy ? lane.at(s) : null;
  });
}
// Trailer that carries the container of a crane cycle, given the trucks of its lane.
export function trailerOf({ trucks, boxes }, poses, cycle) {
  const pose = poses[((Math.floor(cycle / boxes) % trucks) + trucks) % trucks];
  return cycle % boxes ? pose.rear : pose;
}
// Trucks on the road for a station, as {turn, pose}. The turn is that of the first container.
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
export function dispatch(G) {
  // Trucks already on the road, by map square. A stopped truck is a single entry.
  const busy = new Map();
  const square = (x, z) => Math.floor(x / cell) * 4096 + Math.floor(z / cell);
  // Try every start time and keep the first one without conflicts. The poses repeat
  // every span seconds, so each pair of poses that touch rules out some start times.
  function place(poses, hint, span) {
    const n = span / dt,
      own = [];
    let last = [];
    for (let j = 0; j < n; j++) {
      const list = poses(j * dt).map(bodies);
      if (
        list.some((a, i) =>
          list.some((b, k) => k > i && a.some((p) => b.some((q) => touching(p, q)))),
        )
      )
        return null;
      last = list.flat().map((p) => {
        const same = last.find(
          (o) => p[0] === o.p[0] && p[1] === o.p[1] && p[6] === o.p[6] && p[7] === o.p[7],
        );
        if (same) same.count++;
        else own.push({ p, from: j, count: 1, n });
        return same || own.at(-1);
      });
    }
    const first = Math.round(hint / dt),
      taken = new Uint8Array(n);
    // Every other start time is tried.
    let left = n / 2;
    for (let j = 0; j < n; j++) if ((j + first) % 2) taken[j] = 1;
    // Start with poses far apart in time: a hopeless plan is discarded sooner.
    for (let phase = 0; phase < 16; phase++)
      for (let k = phase; k < own.length; k += 16) {
        const a = own[k];
        for (let u = -1; u < 2; u++)
          for (let v = -1; v < 2; v++)
            for (const b of busy.get(square(a.p[2] + u * cell, a.p[3] + v * cell)) || []) {
              if (Math.abs(a.p[2] - b.p[2]) + Math.abs(a.p[3] - b.p[3]) > cell) continue;
              const g = Math.min(n, b.n),
                s0 = a.from - b.from - b.count + 1 + 2 * bins,
                count = Math.min(g, a.count + b.count - 1);
              let free = false;
              for (let s = s0; s < s0 + count && !free; s++)
                for (let m = s % g; m < n && !free; m += g) free = !taken[m];
              if (!free || !touching(a.p, b.p)) continue;
              for (let s = s0; s < s0 + count; s++)
                for (let m = s % g; m < n; m += g)
                  if (!taken[m]) {
                    taken[m] = 1;
                    left--;
                  }
              if (!left) return null;
            }
      }
    for (let k = 0; k < n; k += 2) {
      const shift = (first + k) % bins;
      if (taken[shift % n]) continue;
      for (const o of own) {
        const id = square(o.p[2], o.p[3]);
        if (!busy.has(id)) busy.set(id, []);
        busy.get(id).push({ ...o, from: (o.from - shift + bins) % n });
      }
      return shift * dt;
    }
    return null;
  }
  const active = G.cranes.filter((c) => c.on);
  let pairs = G.plan.double ? active.filter((c) => !narrow(G, c) && fits(G, c.block)) : [];
  const lanes = () =>
    G.cranes.map((c) => {
      if (!c.on) return null;
      const hint = (active.indexOf(c) * cycle) / active.length,
        own = c.block;
      // Around a dock the ways are longer and cross more: with no free slot to its block, the
      // crane takes another one from the gate.
      for (const b of G.stretches ? [own, ...G.service] : [own]) {
        c.block = b;
        for (const double of pairs.includes(c) ? [true, false] : [false])
          for (const loop of craneLoops(G, c, double)) {
            const lane = { ...loop, phase: 0 };
            lane.phase = place((t) => craneTrucks(lane, t), hint, cycle * lane.boxes);
            if (lane.phase === null) continue;
            if (b !== own) G.service.splice(G.service.indexOf(b), 1, own);
            return lane;
          }
      }
      c.block = own;
      return null;
    });
  let cranes = lanes();
  // Doubles never stop a crane: the ships of the ones without a free slot go back to singles.
  while (pairs.length && active.some((c) => !cranes[G.cranes.indexOf(c)])) {
    const lost = active.filter((c) => !cranes[G.cranes.indexOf(c)]).map((c) => c.ship),
      left = pairs.filter((c) => !lost.includes(c.ship));
    pairs = left.length < pairs.length ? left : [];
    busy.clear();
    cranes = lanes();
  }
  const stations = [],
    expected = Math.min(maxStations, G.service.length);
  let full = 0;
  for (const b of G.service) {
    // Several blocks in a row without a free slot mean that the roads are full.
    if (stations.length === maxStations || full === 8) break;
    full++;
    const n = stations.length,
      used = (lane) => stations.filter((s) => s.lane === lane).length;
    // Take the booth with the least work, or any other one that has a free slot.
    const options = Array.from({ length: G.gate.lanes }, (_, k) => [150, k]).sort(
      (p, q) => used(p[1]) - used(q[1]),
    );
    options.push([300, options[0][1]]);
    // One block in three takes doubles, which use the booth in line with the road. Next to the
    // rear road there is no room for their way out.
    if (G.plan.duo && !(n % 3) && fits(G, b) && b.wz - G.rear > 30) options.unshift([150, 0, true]);
    for (const [period, lane, double] of options) {
      const trip = gateTrip(G, b, lane, period, double);
      if (!trip) break;
      const st = { ...trip, phase: 0, block: b };
      // Try first to space the arrivals evenly.
      const hint = st.passes[0][1] + (n * cycle) / expected;
      st.phase = place(
        (t) => stationTrucks(st, t).map((v) => v.pose),
        ((hint % period) + period) % period,
        period * st.boxes,
      );
      if (st.phase === null) continue;
      stations.push(st);
      full = 0;
      break;
    }
  }
  return { cranes, stations };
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
  const short = t("bloque de menos de {n} m", { n: doubles.block }),
    full = t("no queda hueco en las calles");
  if (double) {
    const active = G.cranes.filter((c) => c.on),
      single = active.filter((c) => cranes[G.cranes.indexOf(c)]?.boxes !== 2),
      side = single.filter((c) => narrow(G, c)).length,
      tight = single.filter((c) => !narrow(G, c) && !fits(G, c.block)).length,
      rest = single.length - side - tight;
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
    if (tight) notes.push(t("En sencillo, {n}: {why}.", { n: tight, why: short }));
    if (rest) notes.push(t("En sencillo, {n}: {why}.", { n: rest, why: full }));
  }
  if (duo) {
    const n = stations.filter((s) => s.boxes === 2).length;
    notes.push(t("Dúo tráiler en {a} de {b} bloques con puerta.", { a: n, b: stations.length }));
    if (!n)
      notes.push(t("Motivo: {why}.", { why: G.service.some((b) => fits(G, b)) ? full : short }));
  }
  return notes;
}
