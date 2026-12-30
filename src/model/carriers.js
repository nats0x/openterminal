// Machines that go between the quay and the yard instead of trucks. They are rigid and the wheels of
// both ends steer alike, so their centre rolls along the path.
import { smooth } from "./motion.js";
import { apart } from "./sizes.js";
import { timetable } from "./timetable.js";

// Metres, m/s and m/s². `axle` goes from the centre to the wheels of each end, `least` is the
// tightest turn, `low` the height of the centre of a container where a crane takes it or leaves it,
// `laneZ` the lane under the quay cranes, in the frame of the quay, and `near` how far from its crane
// a machine enters that lane and leaves it. `off` is the most that it keeps from the middle of a
// street. Four discs of radius `disc`, at the distances of `body`
// from the centre, cover the machine with its container.
export const fleet = {
  agv: {
    type: "agv",
    tag: "AGV",
    name: "AGV",
    axle: 4.6,
    top: 6,
    lateral: 0.85,
    least: 7,
    low: 3.21,
    laneZ: -10,
    near: 20.7,
    off: 2.7,
    body: [6, 2],
    disc: 2.5,
  },
  shuttle: {
    type: "shuttle",
    tag: "SHC",
    name: "Shuttle carrier",
    axle: 3.85,
    top: 8.3,
    lateral: 1.2,
    least: 6.6,
    low: 1.38,
    laneZ: -8.5,
    near: 18.8,
    off: 3,
    body: [3.9, 1.3],
    disc: 2.9,
  },
};
const wide = 11, // radius of a turn with room for it
  ramp = 4, // metres in which the wheels come round
  wheel = 0.4; // rad/s of the wheels, as in the trucks
// Heading as in traffic.js, and an angle between -π and π
const angle = (dx, dz) => Math.atan2(dz, -dx);
// The same angle between -π and π
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Turn of `a` radians with a radius of r: its length, the metres that it takes before and after the
// corner, and its points half a metre apart or less, each with its heading and its curvature.
function curve(a, r) {
  const rise = Math.min(ramp, Math.sqrt(a * ramp * r)), // a small turn does not get to r
    k = rise / (ramp * r),
    length = a / k + rise,
    n = Math.ceil(2 * length),
    h = length / n,
    points = [[0, 0, 0, 0]];
  // Turned so far, s metres into the curve. The wheels take `rise` metres to turn and to come back.
  const heading = (s) =>
    s < rise
      ? (k * s * s) / (2 * rise)
      : s > length - rise
        ? a - (k * (length - s) ** 2) / (2 * rise)
        : k * (s - rise / 2);
  for (let i = 1; i <= n; i++) {
    const [x, y] = points[i - 1],
      s = i * h,
      [p, q, u] = [s - h, s - h / 2, s].map(heading);
    points.push([
      x + (h / 6) * (Math.cos(p) + 4 * Math.cos(q) + Math.cos(u)),
      y + (h / 6) * (Math.sin(p) + 4 * Math.sin(q) + Math.sin(u)),
      u,
      k * Math.min(1, s / rise, (length - s) / rise),
    ]);
  }
  const [x, y] = points[n];
  return { length, points, room: x - y / Math.tan(a) };
}
// Largest radius up to r of a turn of `a` radians that takes `room` metres before its corner
const fitting = (a, room, r) => Math.min(r, (room - ramp / 2 - 0.1) / Math.tan(a / 2));

// Path of the centre through some corners [x, z, r], as samples a metre apart or less. r is the
// radius of the turn there, if it is not the usual one. Each stop is on a straight stretch and has
// a sample of its own. Null when a turn or a stop does not fit.
function trail(points, stops, { least }) {
  const pts = [...points],
    // Stretch i of the way: its first point, the direction it goes and its length
    leg = (i) => {
      const [p, q] = [pts[i], pts[i + 1]],
        l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      return { x: p[0], z: p[1], dx: (q[0] - p[0]) / l, dz: (q[1] - p[1]) / l, l };
    },
    // Radians from one leg to the next, positive to the right
    turn = (a, b) => Math.atan2(a.dx * b.dz - a.dz * b.dx, a.dx * b.dx + a.dz * b.dz),
    // Whether the turns at both ends of a leg fit in it with the radius r
    fits = (a, b, c, r) =>
      [turn(a, b), turn(b, c)].every((v) => fitting(Math.abs(v), b.l / 2, r) >= r);
  // Two opposite turns too close together become a diagonal: both corners move away.
  for (let i = 1; i + 2 < pts.length; i++) {
    const [a, , c] = [leg(i - 1), leg(i), leg(i + 1)];
    if (turn(a, leg(i)) * turn(leg(i), c) > 0) continue;
    for (let k = 0; k < 40 && !fits(a, leg(i), c, Math.min(least + 1, pts[i][2] ?? wide)); k++) {
      pts[i] = [pts[i][0] - a.dx / 4, pts[i][1] - a.dz / 4, pts[i][2]];
      pts[i + 1] = [pts[i + 1][0] + c.dx / 4, pts[i + 1][1] + c.dz / 4, pts[i + 1][2]];
    }
  }
  const legs = pts.slice(1).map((_, i) => leg(i)),
    list = [],
    marks = [];
  let s = 0,
    from = 0; // metres of the leg taken by the turn before it
  for (const [i, g] of legs.entries()) {
    const next = legs[i + 1],
      a = next ? turn(g, next) : 0,
      // Metres of a leg that a turn may take. Another one shares them, but not at both ends.
      half = (o, k) => (k > 0 && k < legs.length - 1 ? o.l / 2 : o.l),
      r =
        next &&
        fitting(Math.abs(a), Math.min(half(g, i), half(next, i + 1)), pts[i + 1][2] ?? wide);
    if (r < least - 1e-6) return null;
    const c = next && curve(Math.abs(a), r),
      to = c ? g.l - c.room : g.l;
    // Sample u metres into the leg and v to its right, with a heading and a curvature of its own
    const put = (u, v, turned, k) => {
      const [cos, sin] = [Math.cos(turned), Math.sin(turned)];
      list.push({
        s,
        x: g.x + g.dx * u - g.dz * v,
        z: g.z + g.dz * u + g.dx * v,
        a: angle(g.dx * cos - g.dz * sin, g.dz * cos + g.dx * sin),
        k,
      });
    };
    const here = stops
      .map(([x, z], k) => ({
        k,
        u: (x - g.x) * g.dx + (z - g.z) * g.dz,
        v: (z - g.z) * g.dx - (x - g.x) * g.dz,
      }))
      .filter(({ u, v }) => Math.abs(v) < 0.1 && u > from - 1e-6 && u < to + 1e-6)
      .sort((p, q) => p.u - q.u);
    for (const { k, u: end } of [...here, { u: to }]) {
      const n = Math.ceil(end - from - 1e-9);
      for (let j = 0; j < n; j++) {
        put(from + ((end - from) * j) / n, 0, 0, 0);
        s += (end - from) / n;
      }
      if (k !== undefined) marks[k] ??= list.length;
      from = end;
    }
    if (!c) {
      put(g.l, 0, 0, 0);
      break;
    }
    const side = Math.sign(a),
      m = c.points.length - 1;
    for (const [x, y, turned, k] of c.points.slice(0, -1)) {
      put(to + x, side * y, side * turned, side * k);
      s += c.length / m;
    }
    from = c.room;
  }
  return stops.every((_, k) => marks[k] !== undefined) ? { list, marks } : null;
}
// Path to the second stop and back from it by other points, without turning round: the machine comes
// back in reverse. `r` is what its wheels have rolled, less what they have rolled backwards.
function shuttled(there, home, stops, kind) {
  const [go, back] = [trail(there, stops, kind), trail(home, [...stops].reverse(), kind)];
  if (!go || !back) return null;
  const far = go.list.pop().s;
  return {
    list: [
      ...go.list,
      ...back.list.map((p) => ({ ...p, s: far + p.s, r: far - p.s, a: p.a + Math.PI, k: -p.k })),
    ],
    marks: [0, go.list.length],
  };
}
// A trip, like trip() in traffic.js, for a machine of `fleet`. The points begin and end at the first
// stop, and `length` is what its wheels roll in the lap. With `home` the points end at the second stop
// and those of `home` go back to the first one. Null when it does not fit.
export function ride(points, stops, kind, home) {
  const path = home ? shuttled(points, home, stops, kind) : trail(points, stops, kind);
  if (!path) return null;
  const { list, marks } = path,
    end = list.pop(), // the first one again
    n = list.length,
    rolled = (p) => p.r ?? p.s,
    // The point that comes after i. After the last one, the first of the next lap.
    after = (i) => list[i + 1] ?? end,
    ds = list.map((p, i) => after(i).s - p.s),
    steer = list.map((p) => -Math.atan(kind.axle * p.k));
  // Fastest that it may go at each point, for the curve and for how fast its wheels turn
  const v = list.map((p, i) => {
    const turned = (steer[i + 1] ?? steer[0]) - (steer[i - 1] ?? steer[n - 1]),
      rate = Math.abs(turned) / (ds[i] + ds[(i + n - 1) % n]);
    return Math.min(
      kind.top,
      Math.sqrt(kind.lateral / (Math.abs(p.k) + 1e-9)),
      wheel / (rate + 1e-9),
    );
  });
  // Pose u metres after sample i. `steer` is the angle of the front wheels, to the same side as in the
  // trucks, and the rear ones go as much the other way. `run` is what they have rolled in the lap, and
  // y the height of the centre of the container that it carries or could carry.
  const pose = (i, u) => {
    const [p, q] = [list[i], after(i)],
      f = Math.min(1, Math.max(0, u / ds[i]));
    return {
      type: kind.type,
      x: p.x + (q.x - p.x) * f,
      y: kind.low,
      z: p.z + (q.z - p.z) * f,
      angle: p.a + wrap(q.a - p.a) * f,
      hitch: 0,
      steer: steer[i] + ((steer[i + 1] ?? steer[0]) - steer[i]) * f,
      run: rolled(p) + (rolled(q) - rolled(p)) * f,
    };
  };
  const plan = timetable({ ds, v, stopAt: marks.map((m) => m % n), loop: true, pose });
  return {
    ...plan,
    length: rolled(end),
    samples: n,
    // Pose at sample i, and the way from sample a to sample b, at rest at both, as { total, at, travel }
    // with the samples counted from a. The last one, n, is the first of the next lap.
    pose: (i) => (i < n ? pose(i, 0) : pose(n - 1, ds[n - 1])),
    leg(a, b) {
      const own = [...ds.slice(a, b), 1],
        { travel, schedule } = timetable({
          ds: own,
          v: [...v.slice(a, b), 0],
          stopAt: [0, b - a],
          loop: false,
          pose: (i, u) => (i < b - a ? pose(a + i, u) : pose(b - 1, ds[b - 1])),
        });
      return { ...schedule(0, []), travel };
    },
    // The end of the lap is the first sample again, but its wheels have rolled the whole of it.
    schedule(first, dwell) {
      const { total, at } = plan.schedule(first, dwell);
      return {
        total,
        // Its place t seconds into the lap. Once the lap is over it stays at its end.
        at(t) {
          const p = at(t);
          if (t >= total) p.run = rolled(end);
          return p;
        },
      };
    },
  };
}

// A shuttle takes a load to the quay and comes back with a discharge. At both ends it leaves its
// container on the ground, backs out of the way of the crane, which changes it for the next one, and
// goes back for that. Seconds and metres of it:
const pair = 300, // from a container ashore to the next one
  work = 8, // to lower the spreader, turn the twistlocks and raise it again
  retreat = 14, // to back out or to go back in
  away = 20, // that it backs: over 8 m are left between it and its container
  lift = 0.5, // of a container off the ground on its way
  most = 4, // shuttles of a crane, or a load would be out of the block too soon for laneCargo()
  // Seconds of the pair at which it stops with a container, from the first to the last one, and at
  // which it leaves with the next one. The hook of the crane is over 11 m up all that time.
  quay = [102, 190, 94],
  yard = [-8, 75, 284];
// Laps of the shuttles of a crane, first the ones with fewer shuttles and with less waiting. They go
// by its place at the quay, the one at the block and another one past it, where they may wait. With
// `home`, the points of the way back from a transfer area, they go slower instead of waiting. `mirror`
// says that they leave the quay towards its first end, and `loose` is that of craneLoops().
export function* shuttleLoops(points, [S, Y, X], kind, { home, mirror, loose } = {}) {
  const laps = [],
    // With the containers of 20 ft one by one, it waits for the second one to be ashore, or brings
    // them in time for the first one
    [soon, late, leaves] =
      [
        [quay[0] + apart, quay[1], quay[2] + apart],
        [quay[0], quay[1] - apart, quay[2]],
      ][loose] ?? quay;
  for (const [stops, top] of home
    ? [1, 0.7, 0.5, 0.36].map((share) => [[S, Y], share * kind.top])
    : [
        [[S, Y], kind.top],
        [[S, Y, X], kind.top],
      ]) {
    const way = ride(points, stops, { ...kind, top }, home);
    if (!way) continue;
    const [s, y, x = s] = way.stopAt,
      go = way.travel(s, y),
      back = way.travel(y, x) + way.travel(x, s);
    for (let n = 2; n <= most; n++)
      for (let at = yard[1]; at >= yard[0]; at -= 5) {
        // Second at which it is back at the quay without waiting
        const soonest = go + yard[2] - at + back + leaves - (n - 1) * pair;
        for (const to of x === s ? [soonest] : [soon, 130, 160, late]) {
          const stay = to - soonest;
          // The next one goes by the waiting place almost a pair later.
          if (to >= soon && to <= late && stay >= 0 && stay <= pair - 30)
            laps.push({ way, go, n, at, to, stay });
        }
      }
  }
  laps.sort((a, b) => a.n - b.n || a.stay - b.stay);
  for (const { way, go, n, at, to, stay } of laps) {
    const plan = way.schedule(way.stopAt[0], [0, yard[2] - at, stay]),
      span = n * pair,
      out = go + yard[2] - at;
    yield {
      trucks: n,
      boxes: 1,
      every: pair,
      turns: 2 * n - 2,
      delay: leaves + go - at,
      start: leaves,
      rest: go + 150 - at,
      hands: [
        [leaves - work / 2, at + work / 2],
        [284 - to - work / 2, 359 - yard[2] + work / 2],
      ],
      loose,
      carrier: kind.type,
      low: kind.low,
      laneZ: kind.laneZ,
      length: way.length,
      mirror,
      // Pose s seconds after it leaves the quay
      at(s) {
        const p = plan.at(s),
          // Seconds since it stopped at an end or until it leaves it, which are alike. Negative on the way
          [there, here] = [Math.min(s - go, out - s), Math.min(s - plan.total, span - s)],
          e = Math.max(there, here),
          // It goes back the way it came. The one that has come in reverse goes forwards.
          m = (home && here > there ? -away : away) * smooth((e - work) / retreat);
        p.x += m * Math.cos(p.angle);
        p.y += lift * (1 - smooth(e / 3) + smooth((e - 5) / 3));
        p.z -= m * Math.sin(p.angle);
        p.run -= m;
        if (home) p.box = p.angle + (mirror ? Math.PI : 0); // as its container looks
        return p;
      },
    };
  }
}
// For the ways of the exchange, which do not close a lap
export { trail };
