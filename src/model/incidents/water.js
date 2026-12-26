// The craft that answer an incident on the water: where they can go, the way that they take and what
// they do one thing after the other. The pose of a craft is that of its mesh, with the bow at +X.

import { shipsAt, tugsAt } from "../calls.js";
import { coastOf } from "../coast.js";
import { place, smooth } from "../motion.js";
import { ride, tugBase } from "../tugs.js";
import { shipThen } from "./common.js";
import { way } from "./crew.js";

export const level = -2.6; // of the sea
const cell = 8; // metres of the squares in which a way is looked for
// Shapes in the water: convex, with their corners in order
const rect = (frame, u0, v0, u1, v1) =>
  [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ].map(([u, v]) => {
    const p = place(frame, u, v);
    return [p.x, p.z];
  });
// Metres from a point to a convex shape, or 0 inside it
function away([x, z], points) {
  let inside = true,
    least = Infinity,
    turn = 0;
  for (const [i, [a, b]] of points.entries()) {
    const [c, d] = points[(i + 1) % points.length],
      [u, w] = [c - a, d - b],
      side = u * (z - b) - w * (x - a),
      k = Math.min(1, Math.max(0, ((x - a) * u + (z - b) * w) / (u * u + w * w || 1)));
    if (side) {
      if (turn && Math.sign(side) !== turn) inside = false;
      turn ||= Math.sign(side);
    }
    least = Math.min(least, Math.hypot(x - a - k * u, z - b - k * w));
  }
  return inside ? 0 : least;
}
// The water of a terminal at an hour. Returns whether there are r metres of it around a point [x, z],
// clear of the land, of the breakwater, of the pontoons and of the ships at their berths.
export function waterOf(world, t) {
  const { G, port } = world,
    base = tugBase(G),
    land = coastOf(G),
    out = G.sea?.tip ?? 276,
    wide = (G.sea?.wide ?? Math.max(416, G.half + 106)) + 12,
    flat = { x: 0, z: 0, angle: 0 },
    shapes = [
      ...G.parts.map((p) => p.points),
      rect(flat, -wide, out - 13, wide, out + 13),
      rect(flat, base.x - 13, base.z0 - 8, base.x + 38, base.z1 - 4),
      ...port.berths.flatMap((_, i) => {
        const { ship, pose } = shipThen(world, i, t);
        if (!pose) return [];
        const { stern, bow, centre, beam } = ship.design;
        return [rect(pose, stern, centre - beam / 2, bow, centre + beam / 2)];
      }),
    ];
  // With the circle around each one, that leaves out most of them
  const rounds = shapes.map((s) => {
    const [x, z] = [0, 1].map((k) => s.reduce((sum, p) => sum + p[k], 0) / s.length);
    return { s, x, z, r: Math.max(...s.map((p) => Math.hypot(p[0] - x, p[1] - z))) };
  });
  return ([x, z], r) => {
    if (z < G.city || x - r < land(z) || z > out) return false;
    return rounds.every((o) => Math.hypot(x - o.x, z - o.z) >= o.r + r || away([x, z], o.s) >= r);
  };
}
// Points of a way over the water between two of them, r metres clear of everything, or null when
// there is none. It looks for it from square to square, the most promising ones first, and then it
// leaves out the points that are not needed.
export function overWater(free, from, to, r) {
  const at = ([i, j]) => [from[0] + i * cell, from[1] + j * cell],
    end = to.map((v, k) => Math.round((v - from[k]) / cell)),
    key = (i, j) => (i + 2048) * 4096 + j + 2048,
    seen = new Map([[key(0, 0), { p: [0, 0], g: 0, back: null, shut: false }]]),
    left = (i, j) => Math.hypot(i - end[0], j - end[1]),
    heap = [[left(0, 0), key(0, 0)]],
    // A heap in an array: the least one is always the first.
    push = (item) => {
      let k = heap.push(item) - 1;
      while (k && heap[(k - 1) >> 1][0] > heap[k][0]) {
        const up = (k - 1) >> 1;
        [heap[k], heap[up]] = [heap[up], heap[k]];
        k = up;
      }
    },
    pop = () => {
      const first = heap[0],
        last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ; ) {
          const [a, b] = [2 * k + 1, 2 * k + 2];
          let least = k;
          if (a < heap.length && heap[a][0] < heap[least][0]) least = a;
          if (b < heap.length && heap[b][0] < heap[least][0]) least = b;
          if (least === k) break;
          [heap[k], heap[least]] = [heap[least], heap[k]];
          k = least;
        }
      }
      return first;
    };
  let found = null;
  for (let n = 0; heap.length && n < 60000; n++) {
    const o = seen.get(pop()[1]);
    if (o.shut) continue;
    o.shut = true;
    const [i, j] = o.p;
    if (i === end[0] && j === end[1]) {
      found = o;
      break;
    }
    for (let a = -1; a < 2; a++)
      for (let b = -1; b < 2; b++) {
        if (!a && !b) continue;
        const p = [i + a, j + b],
          k = key(...p),
          g = o.g + Math.hypot(a, b),
          was = seen.get(k);
        if (was && was.g <= g) continue;
        // Both ends may be nearer to something than the rest of the way.
        const near = Math.min(Math.hypot(...p), left(...p)) * cell;
        if (!was && !free(at(p), Math.min(r, Math.max(3, near * 0.8)))) continue;
        seen.set(k, { p, g, back: o, shut: false });
        push([g + left(...p), k]);
      }
  }
  if (!found) return null;
  const list = [];
  for (let o = found; o; o = o.back) list.unshift(at(o.p));
  list[list.length - 1] = to;
  // Straight on as far as the water lets it
  const straight = (a, b) => {
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6);
      for (let i = 1; i < n; i++) {
        const p = [0, 1].map((k) => a[k] + ((b[k] - a[k]) * i) / n);
        if (!free(p, Math.min(r, 3 + Math.min(i, n - i) * 5))) return false;
      }
      return true;
    },
    kept = [list[0]];
  for (let i = 0; i < list.length - 1; ) {
    let k = list.length - 1;
    while (k > i + 1 && !straight(list[i], list[k])) k--;
    kept.push(list[k]);
    i = k;
  }
  return kept;
}
// Heading of the mesh of a craft that goes from a point to another one
export const course = (a, b) => Math.atan2(a[1] - b[1], b[0] - a[0]);
// Trip of a craft from a pose to another one, r metres clear, no faster than `most`: it sets off
// ahead, as it lies, and comes to the end by its stern. `bend` is the radius of its turns. Gives
// { from, to, at(t) } or null.
export function sail(free, a, b, { r, most, pull, leaves, ahead = 24, astern = 30, bend = 26 }) {
  const step = ({ x, z, angle }, d) => [x + d * Math.cos(angle), z - d * Math.sin(angle)],
    [out, back] = [step(a, ahead), step(b, -astern)],
    middle = overWater(free, out, back, r);
  if (!middle) return null;
  const line = way([[a.x, a.z], ...middle.map(([x, z]) => [x, z, bend]), [b.x, b.z]]),
    go = ride(line.long, 0, 0, most, pull);
  return {
    from: leaves,
    to: leaves + go.time,
    at(t) {
      const s = go.at(Math.min(go.time, Math.max(0, t - leaves))),
        [p, q] = [line.at(Math.max(0, s - 5)), line.at(Math.min(line.long, s + 5))],
        [x, z] = line.at(s);
      return { x, z, angle: course(p, q) };
    },
  };
}
// Angle at a share k of the way from one to another, by the short side
export const swing = (a, b, k) => a + k * Math.atan2(Math.sin(b - a), Math.cos(b - a));
// What a craft does, as [hour, seconds, pose(t)]: from that hour it goes in so many seconds from what
// it was doing to the new thing, which may move too.
export function acts(list) {
  return (t) => {
    const i = Math.max(
        0,
        list.findLastIndex(([hour]) => hour <= t),
      ),
      [hour, seconds, pose] = list[i],
      next = pose(t),
      k = i && seconds ? smooth((t - hour) / seconds) : 1;
    if (k === 1) return next;
    const last = list[i - 1][2](t);
    return {
      x: last.x + (next.x - last.x) * k,
      z: last.z + (next.z - last.z) * k,
      angle: swing(last.angle, next.angle, k),
    };
  };
}
// A value that goes softly through some others, [hour, value], and stays at the last one
export function track(keys) {
  return (t) => {
    const i = keys.findLastIndex(([hour]) => hour <= t);
    if (i < 0) return keys[0][1];
    if (i === keys.length - 1) return keys[i][1];
    const [[a, u], [b, v]] = [keys[i], keys[i + 1]];
    return u + (v - u) * smooth((t - a) / (b - a));
  };
}
// Whether no ship nor tug is under way between two hours. While an incident lasts, the harbour is
// closed to them.
export function calm({ G, port }, from, to) {
  const base = tugBase(G);
  for (let t = from; t <= to; t += 60) {
    if (port.berths.some((b) => shipsAt(port, b, t).some((s) => s.state !== "moored")))
      return false;
    if (tugsAt(port, t).some((p) => Math.abs(p.x - base.x) > 12 || p.z > base.z1)) return false;
  }
  return true;
}
