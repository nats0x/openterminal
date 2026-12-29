import * as T from "three";
import { elbowOf, placeOn, pointOn, slack, wayOf } from "../model/drawing.js";
import { bend, quayEnds } from "../model/front.js";
import { place } from "../model/motion.js";
import { wayBoxes } from "../model/ways.js";
import { around } from "./around.js";
import { box, cylinder, dark, flush, group, mat, steel, strip, yellow } from "./kit.js";
import { G } from "./plan.js";
import { craneLane, laneSides, quayside } from "./quay.js";
import { shoreline } from "./rocks.js";
import { scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const shuttle = G.plan.carrier?.type === "shuttle";
// Quay deck. With the side berth it runs on to the corner, where both fronts meet.
const { R, half } = G,
  fenceZ = G.gate.fence,
  asphalt = 0x354858,
  concrete = 0x8b979c,
  end = G.side ? G.side.x : half;
// Shape of three.js from a list of points of the ground
const sheet = (points) => new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
// A single solid: two slabs side by side would cast a shadow line along their joint.
const slab = new T.Mesh(
  new T.ExtrudeGeometry(sheet(G.land), { depth: 4, bevelEnabled: false }),
  mat(concrete),
);
slab.rotation.x = -Math.PI / 2;
slab.position.y = -4;
slab.castShadow = slab.receiveShadow = true;
scene.add(slab);
// Corner that comes out between a quay, which ends u metres along its frame, and the next one, that
// turns so many radians inland
function turning(frame, u, turn, lane) {
  // The lane of the trucks, or of the shuttles, goes on along the other one.
  const off = 25 * Math.tan(turn / 2),
    n = Math.round(turn / 0.525);
  if (lane)
    for (const r of laneSides(shuttle).map((v) => 25 + v))
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * turn) / n,
          { x, z } = place(frame, u - off + r * Math.sin(a), r * Math.cos(a) - 25);
        strip(x, z, 3.6, 0.14, yellow).rotation.y = frame.angle + a;
      }
  // Roller fender that shields the corner
  if (turn < 0.2) return;
  const { x, z } = place(frame, u, 0);
  for (const y of [-0.85, -2.05]) box(x, y, z, 2.6, 1, 2.6, dark, null, cylinder);
  for (const y of [-0.3, -1.45]) box(x, y, z, 1.9, 0.2, 1.9, steel, null, cylinder);
}
if (G.stretches) chain(G.stretches);
else {
  quayside(end, -1, end + half, {
    rails: G.side ? 30 : 3,
    bollards: (end + half) % 20 || 20,
  });
  craneLane(10 - half, G.side ? end - 27 : half - 10, shuttle);
  if (G.side) turning({ x: end, z: 0, angle: 0 }, 0, Math.PI / 2, true);
}
// A chain of quays: every one in its own frame, together with the next ones of its kind.
function chain(list) {
  const runs = [],
    ends = quayEnds(G.plan.front, G.line, R),
    over = [G.line[0][1] - ends[0], G.line.at(-1)[1] - ends[1]];
  for (const q of list) {
    const last = runs.at(-1);
    if (last?.dir === q.dir && last.berth === q.berth) {
      last.bollards.push(...q.bollards.map((b) => last.length + b.x));
      last.length += q.length;
    } else runs.push({ ...q, bollards: q.bollards.map((b) => b.x) });
  }
  // A wall at one side of the terminal goes on to the edge of the road behind it. That of a quay at
  // an angle goes down the side.
  for (const [k, dir] of [-1, 1].entries()) {
    if (!over[k] || Number.isInteger(runs.at(-k).dir)) continue;
    const [x, z] = G.line.at(-k),
      wall = { dir, berth: false, length: over[k], bollards: [] };
    if (k) runs.push({ ...wall, frame: { x, z, angle: Math.PI / 2 } });
    else runs.unshift({ ...wall, frame: { x, z: ends[0], angle: -Math.PI / 2 } });
    over[k] = 0;
  }
  // Quarter turns from a run to the next one, or 0 at the ends
  const turn = (i) => (runs[i] && runs[i + 1] ? bend(runs[i].dir, runs[i + 1].dir) : 0);
  for (const [i, { dir, berth, length, frame, bollards }] of runs.entries()) {
    // How the quay begins and ends: at a corner of the land that goes into the water, along
    // the same line as a stretch without berths, or against the land.
    const [from, to] = [i - 1, i + 1].map((j, k) => {
      const by = turn(k ? i : j),
        // The strips of both take more of the corner the sharper it is.
        sharp = Math.tan((Math.abs(by) * Math.PI) / 4),
        // Only one of the two gets to the corner, and by a shore it is the quay.
        second = runs[j]?.berth && (Math.abs(dir) - Math.abs(runs[j].dir) || (k ? 1 : -1));
      return by > 0
        ? {
            deck: (second > 0 ? 18 : 2) * sharp,
            rails: Math.max(3, 30 * sharp),
            coping: (second > 0 ? 0.8 : 0.1) * sharp,
            lane: 25 * sharp + 3,
          }
        : {
            // Two that meet at a corner of the land fill it between them.
            deck: runs[j] ? -18 * Math.min(1, sharp) : 2,
            rails: 3,
            coping: 0.1,
            lane: 10,
          };
    });
    const [before, after] = [i ? 0 : over[0], runs[i + 1] ? 0 : over[1]],
      whole = before + length + after,
      posts = bollards.map((b) => b + before);
    for (let b = posts[0] - 20; before && b > 2; b -= 20) posts.push(b);
    for (let b = posts.at(-1) + 20; after && b < whole - 2; b += 20) posts.push(b);
    const g = group();
    g.position.set(frame.x, 0, frame.z);
    g.rotation.y = frame.angle;
    if (berth) {
      quayside(-before, 1, whole, { ...from, to, bollards: posts });
      craneLane(from.lane - before, length + after - to.lane, shuttle);
    } else {
      // The rocks stay clear of the quays at its sides.
      const [a, b] = [i - 1, i + 1].map((j) => (runs[j]?.berth ? 4 : 0));
      shoreline(a - before, length + after - b);
    }
    flush(g);
  }
  for (const [i, { berth, length, frame }] of runs.entries())
    if (turn(i) > 0 && (berth || runs[i + 1].berth))
      turning(frame, length, (turn(i) * Math.PI) / 2, berth && runs[i + 1].berth);
}

// Road grid. Dashes and arrows are cut at every crossing, and the edge lines where a street or a
// block opens on their side.

// Gives paintDash the middle of each dash that fits between x0 and x1: 4 m long, one every 9 m
function dashes(x0, x1, paintDash) {
  const n = Math.floor((x1 - x0 + 5) / 9),
    first = (x0 + x1 - (n - 1) * 9) / 2;
  for (let i = 0; i < n; i++) paintDash(first + i * 9);
}
// What the gaps leave free between a and b, as [from, to]. They may overlap and come in any order.
function pieces(a, b, gaps) {
  const out = [];
  let from = a;
  for (const [u, v] of gaps.filter(([u, v]) => v > a && u < b).sort((p, q) => p[0] - q[0])) {
    if (u > from) out.push([from, u]);
    from = Math.max(from, v);
  }
  if (b > from) out.push([from, b]);
  return out;
}
const corner = 7; // kerb radius where two roads meet
// Asphalt between two edges at right angles and the kerb that joins them
const round = new T.Shape().moveTo(0, 0).lineTo(corner, 0);
round.absarc(corner, corner, corner, -Math.PI / 2, -Math.PI, true).lineTo(0, 0);
const kerb = new T.ShapeGeometry(round, 10).rotateX(-Math.PI / 2);
// Quarter turns anticlockwise from the corner that opens towards +X and -Z
function rounded(x, z, turn, radius = corner) {
  const k = radius / corner;
  box(x, 0.075, z, k, 1, k, asphalt, null, kerb).rotation.y = (turn * Math.PI) / 2;
}
// The same turn from the signs of X and Z of the quarter where it opens
const quarter = (sx, sz) => (sz < 0 ? (sx > 0 ? 0 : 1) : sx > 0 ? 3 : 2);
// Radius of the kerbs where a way comes out, which a short one does not have room for
const flare = ({ points: [[x0, z0], [x1, z1]] }) =>
  Math.min(4.5, Math.max(1.2, Math.abs(x1 - x0) + Math.abs(z1 - z0) - 0.3));
// What the ways that come out at `edge` leave open along it, on the edge of a road along X or, without
// `flat`, along Z. `way` is the sign of those that come out there: 1 when they go towards +.
const openings = (flat, edge, way) =>
  around.ways.flatMap((w) => {
    const [[x0, z0], [x, z]] = w.points.slice(-2),
      [at, from, u] = flat ? [z, z0, x] : [x, x0, z];
    if (Math.abs(at - edge) > 0.1 || Math.sign(at - from) !== way) return [];
    const h = w.wide / 2 + flare(w);
    return [[u - h, u + h]];
  });
// Each street is drawn in its own frame: u along it and v across, towards +Z or +X. That of a quay at
// an angle goes on turned with it.
const { h: along, v: across, o: oblique } = G.roads,
  angleOf = ({ way: [dx, dz] }) => Math.atan2(-dz, dx);
// Unit vector across a street, towards +v
const beside = (r) => (r.axis === "v" ? [1, 0] : [0 - wayOf(r)[1], wayOf(r)[0]]);
// Point of a street in the scene
const spot = (r, u, v) => pointOn(r, u).map((p, k) => p + v * beside(r)[k]);
// Draws a piece on a street with draw(x, z, w, d), `long` metres along it and `wide` across.
function lay(r, u, v, long, wide, draw) {
  const [x, z] = spot(r, u, v);
  if (r.axis === "v") return draw(x, z, wide, long);
  const piece = draw(x, z, long, wide);
  if (r.way) piece.rotation.y = angleOf(r);
  return piece;
}
const asphalted = (x, z, w, d) => box(x, 0.04, z, w, 0.08, d, asphalt);
// Mouths of the blocks on one side of a street, as [from, to] along that edge
function mouths(r, side) {
  const [way, out] = [wayOf(r), beside(r)],
    edge = spot(r, 0, (side * r.width) / 2);
  return G.blocks.flatMap((b) =>
    [b.lo, b.hi].flatMap((end) => {
      if (end?.road !== r || !b.open) return [];
      const k = b.turn ? 0 : 1,
        sides = b.end ? [b.top, b.bottom] : [b.lane - 9, b.lane + 9],
        // Where a line along a block at an angle comes to that edge
        met = (v) => {
          const [a, c] = [b.x0, b.x1].map((u) => b.at(u, v)),
            [p, q] = [a, c].map((o) => (o.x - edge[0]) * out[0] + (o.z - edge[1]) * out[1]),
            f = p / (p - q);
          return placeOn(r, [a.x + f * (c.x - a.x), a.z + f * (c.z - a.z)]);
        },
        ends = sides
          .map((v) => (b.angle ? met(v) : (v - (r.way ? edge[k] : 0)) / way[k]))
          .sort((p, q) => p - q),
        { x, z } = b.at((b.x0 + b.x1) / 2, b.lane);
      return ((x - edge[0]) * out[0] + (z - edge[1]) * out[1]) * side > 0 ? [ends] : [];
    }),
  );
}
// Whether a street goes on more than a hair past a place along it, towards the side of d
const goes = (r, u, d) => (d < 0 ? r.from < u - slack : r.to > u + slack);
// The same with the paving of a square crossing c, or of anything with its `at` and its `width`
const leaves = (r, c, d) =>
  d < 0 ? r.lo < c.at - c.width / 2 - slack : r.hi > c.at + c.width / 2 + slack;
// Where a street along X only turns into one along Z, because both end there: the signs of X and Z of the
// outer corner. Undefined if any of them goes on, by itself or with another one, or a gate comes to it.
function bent(r, c) {
  const ways = (a, b) => [-1, 1].filter((d) => leaves(a, b, d)),
    [x, z] = [ways(r, c), ways(c, r)],
    alone = (a, b) => a.cross.filter((o) => Math.abs(o.at - b.at) < slack).length === 1;
  if (x.length === 1 && z.length === 1 && alone(r, c) && alone(c, r))
    if (!G.gates.some((g) => g.rear === r.at && Math.abs(g.x - c.at) < R + corner))
      return [-x[0], -z[0]];
}
// Corners of a crossing that is not square, one for each way of both streets that leaves it: `i` is
// that of the first one. The kerb goes round `tip`, where the edges meet, `from` one edge `to` the
// other.
const cornersOf = (r, { point: [x, z], road }) =>
  [-1, 1].flatMap((i) =>
    [-1, 1].flatMap((j) => {
      if (!goes(r, placeOn(r, [x, z]), i) || !goes(road, placeOn(road, [x, z]), j)) return [];
      const [a, b] = [wayOf(r).map((v) => i * v), wayOf(road).map((v) => j * v)],
        turn = Math.acos(a[0] * b[0] + a[1] * b[1]),
        [p, q] = [road, r].map((o) => o.width / 2 / Math.sin(turn)),
        long = Math.min(12, corner / Math.tan(turn / 2)),
        at = (u, w) => [x + u * a[0] + w * b[0], z + u * a[1] + w * b[1]];
      return [{ i, tip: at(p, q), from: at(p + long, q), to: at(p, q + long) }];
    }),
  );
// Asphalt of the crossings that are not square, in one piece
const skewed = [];
for (const r of oblique)
  for (const c of r.cross) {
    if (c.road.way && c.road.index > r.index) continue;
    if (c.elbow) skewed.push(sheet(elbowOf(r, c)));
    for (const { tip, from, to } of cornersOf(r, c)) {
      const [a, b, d] = [from, tip, to].map(([x, z]) => new T.Vector2(x, -z));
      skewed.push(
        new T.Shape().moveTo(b.x, b.y).lineTo(a.x, a.y).quadraticCurveTo(b.x, b.y, d.x, d.y),
      );
    }
  }
// That of the ones that only turn, with their outer corner round
const wideTurn = 12;
const turnsOf = new Map(along.map((r) => [r, []]));
for (const r of along)
  for (const c of r.cross) {
    const out = !c.point && !G.side && bent(r, c);
    if (!out) continue;
    const [sx, sz] = out,
      [h, k] = [c.width / 2, r.width / 2],
      at = (u, w) => [c.at + sx * u, -(r.at + sz * w)];
    turnsOf.get(r).push({ c, sx, sz });
    skewed.push(
      new T.Shape()
        .moveTo(...at(-h, -k))
        .lineTo(...at(h, -k))
        .lineTo(...at(h, k - wideTurn))
        .bezierCurveTo(
          ...at(h, k - 0.45 * wideTurn),
          ...at(h - 0.45 * wideTurn, k),
          ...at(h - wideTurn, k),
        )
        .lineTo(...at(-h, k)),
    );
  }
if (skewed.length) {
  const mesh = new T.Mesh(new T.ShapeGeometry(skewed, 6), mat(asphalt));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.08;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
for (const r of [...along, ...across, ...oblique]) {
  const flat = r.axis === "h",
    { at, width: W, lo, hi } = r,
    // Heading +X keeps to +Z, heading +Z to -X
    right = (s) => (r.axis === "v" ? -s : s) * (W / 4),
    // Paint in those axes, `long` metres along the street and `wide` across it
    put = (u, v, long, wide) => lay(r, u, v, long, wide, strip),
    // The gates whose road comes to it
    doors = flat
      ? G.gates.filter((g) => at === g.rear && Math.abs(g.x - (lo + hi) / 2) < (hi - lo) / 2)
      : [],
    square = r.cross.filter((c) => !c.point),
    skew = r.cross.filter((c) => c.point).map((c) => ({ ...c, corners: cornersOf(r, c) }));
  // Where this one only turns: the other street and the side of its outer corner, along this one and across
  const turns = flat
    ? turnsOf.get(r).map(({ c, sx, sz }) => ({ c, end: sx, out: sz }))
    : square.flatMap((c) =>
        (turnsOf.get(c) ?? [])
          .filter((o) => o.c === r)
          .map(({ sx, sz }) => ({ c, end: sz, out: sx })),
      );
  // The crossings of the streets along the quay are paved by them, but for those.
  const paving = (flat ? turns.map(({ c }) => c) : r.axis === "v" ? square : []).map((c) => [
    c.at - c.width / 2,
    c.at + c.width / 2,
  ]);
  for (const [a, b] of pieces(lo, hi, paving)) lay(r, (a + b) / 2, 0, b - a, W, asphalted);
  for (const side of [-1, 1]) {
    const gaps = square
      .filter((c) => leaves(c, r, side))
      .map((c) => {
        const w = c.width / 2 + corner;
        return [c.at - w, c.at + w];
      });
    // The outer line stops where the corner begins.
    for (const { c, end, out } of turns)
      if (out === side) {
        const edge = c.at + (end * c.width) / 2;
        gaps.push([edge - end * wideTurn, edge + end].sort((a, b) => a - b));
      }
    // The outer edge of two roads that end at the same corner goes on up to where both meet.
    let [first, last] = [lo, hi];
    for (const c of skew) {
      const [dx, dz] = beside(r),
        here = c.corners.filter(
          ({ tip }) => ((tip[0] - c.point[0]) * dx + (tip[1] - c.point[1]) * dz) * side > 0,
        ),
        // Where the kerb of the way i of this street begins
        end = (i) => here.filter((o) => o.i === i).map((o) => placeOn(r, o.from))[0];
      if (here.length) gaps.push([end(-1) ?? lo - 1, end(1) ?? hi + 1]);
      else if (c.elbow && c.at < (lo + hi) / 2) first -= c.width / 2;
      else if (c.elbow) last += c.width / 2;
    }
    gaps.push(...mouths(r, side));
    if (!r.way) gaps.push(...openings(flat, at + (side * W) / 2, -side));
    if (side < 0) for (const { x } of doors) gaps.push([x - R - corner, x + R + corner]);
    // Where the road of the shuttles of an exchange comes, and what it adds to the last street
    for (const [k, [x0, z0, x1, z1]] of (G.exchange?.road?.boxes ?? []).entries())
      if (
        flat
          ? !k && side < 0 && z1 === at - W / 2
          : k && (side < 0 ? x1 : x0) === at + (side * W) / 2
      )
        gaps.push(flat ? [x0 - corner, x1 + corner] : [z0, z1 + corner]);
    for (const [a, b] of pieces(first, last, gaps))
      if (b - a > 1) put((a + b) / 2, side * (W / 2 - 0.4), b - a, 0.16);
  }
  const cuts = r.cross.map((c) => [c.at - c.width / 2 - 1, c.at + c.width / 2 + 1]);
  for (const { x } of doors)
    if (!across.some((c) => c.at === x && r.cross.includes(c)))
      cuts.push([x - R / 2 - 1, x + R / 2 + 1]);
  // Nobody stops where the road only turns.
  const bends = [...skew.filter((c) => c.elbow), ...turns.map(({ c }) => c)].map((c) => [
    c.at - c.width,
    c.at + c.width,
  ]);
  for (const [a, b] of pieces(lo, hi, cuts)) {
    if (b - a < 12) continue;
    for (const s of [-1, 1]) {
      // On a street of one way both lanes go that way.
      const d = r.flow ?? s,
        // Stop line before the crossing
        end = d > 0 ? b : a;
      if ((d > 0 ? b < hi : a > lo) && !bends.some(([u, v]) => end > u - 1 && end < v + 1))
        put(end - d * 1.2, right(s), 0.5, W / 2 - 1.4);
      const every = r.axis === "v" ? 40 : 62;
      for (let u = a + (r.axis === "v" ? 20 : 24); u < b - 12; u += every) {
        const at2 = d > 0 ? u : a + b - u;
        if (flat) arrow(at2, at + right(s), (d * Math.PI) / 2);
        else if (r.way) arrow(...spot(r, at2, right(s)), (d * Math.PI) / 2 + angleOf(r));
        else arrow(at + right(s), at2, d > 0 ? 0 : Math.PI);
      }
    }
    dashes(a + 5, b - 5, (u) => put(u, 0, 4, 0.18));
  }
  // Round corners, once for each crossing
  if (flat)
    for (const c of square)
      for (const [turn, sx, sz] of [
        [0, 1, -1],
        [1, -1, -1],
        [2, -1, 1],
        [3, 1, 1],
      ])
        if (leaves(r, c, sx) && leaves(c, r, sz))
          rounded(c.at + (sx * c.width) / 2, at + (sz * W) / 2, turn);
  // Both lines of a turn: the outer one and the broken one of the middle
  if (flat)
    for (const { c, end, out } of turns) {
      const [h, k] = [c.width / 2, W / 2],
        curve = (x, z, a, b, n, long) => {
          for (let i = 0; i < n; i++) {
            const u = ((i + 0.5) * Math.PI) / 2 / n;
            strip(x + end * a * Math.sin(u), z + out * b * Math.cos(u), long, 0.16).rotation.y =
              Math.atan2(out * b * Math.sin(u), end * a * Math.cos(u));
          }
        };
      curve(
        ...[c.at + end * (h - wideTurn), at + out * (k - wideTurn)],
        ...[wideTurn - 0.4, wideTurn - 0.4, 8, 2.35],
      );
      curve(c.at - end * (h + corner), at - out * (k + corner), h + corner, k + corner, 2, 4);
    }
}
// Ways to the zones, the offices and the belt, with a kerb on both sides. Those of a building or a car
// park have pavements instead, where they come out straight, and a crossing between them.
const pale = 0xc3c9c6;
for (const w of around.ways) {
  const { points, wide } = w,
    h = wide / 2,
    r = flare(w),
    parts = wayBoxes(w);
  for (const [i, [x0, z0, x1, z1]] of parts.entries()) {
    const [[a, b], [c, d]] = [points[i], points[i + 1]],
      flat = b === d,
      s = Math.sign(flat ? c - a : d - b),
      long = Math.abs(flat ? c - a : d - b),
      last = i === parts.length - 1,
      // A piece `u` metres from the beginning of this part and `v` to its right
      put = (u, v, l, k, draw) =>
        flat ? draw(a + s * u, b + s * v, l, k) : draw(a - s * v, b + s * u, k, l),
      walk = points.length === 2 && long > 5 && ["building", "parking"].includes(w.of);
    box((x0 + x1) / 2, 0.04, (z0 + z1) / 2, x1 - x0, 0.08, z1 - z0, asphalt);
    // From the last bend, or its beginning, to the next one or to where the mouth opens
    const [from, to] = [i ? h : 0, long - (last ? r : h)];
    if (to - from > 1.5)
      for (const e of [-1, 1])
        put((from + to) / 2, e * (h + (walk ? 1 : 0.15)), to - from, walk ? 2 : 0.3, (x, z, l, k) =>
          box(x, 0.09, z, l, 0.18, k, pale),
        );
    if (long > 14) for (let u = from + 4; u < to - 4; u += 7) put(u, 0, 3, 0.16, strip);
    if (walk && long > 7)
      for (let v = 0.6 - h; v < h - 0.3; v += 1) put(to - 1.4, v, 2.4, 0.5, strip);
    if (!last) {
      // The inner side of the bend
      const [e, f] = points[i + 2],
        [sx, sz] = flat ? [-s, Math.sign(f - d)] : [Math.sign(e - c), -s];
      rounded(c + sx * h, d + sz * h, quarter(sx, sz), 3);
    } else {
      if (long > 1.5) put(long - 0.9, h / 2, 0.4, h - 0.9, strip);
      for (const e of [-1, 1]) {
        const [sx, sz] = flat ? [-s, e] : [e, -s];
        rounded(flat ? c : c + e * h, flat ? d + e * h : d, quarter(sx, sz), r);
      }
    }
  }
}
// Roads of the belts, but for the one that a rail yard has already
for (const { z, from, to, wide, made } of around.lanes) {
  if (made) continue;
  const [a, b] = [Math.min(from, to), Math.max(from, to)];
  box((a + b) / 2, 0.035, z, b - a, 0.08, wide, asphalt);
  for (const side of [-1, 1])
    for (const [u, v] of pieces(a, b, openings(true, z + (side * wide) / 2, -side)))
      if (v - u > 1) strip((u + v) / 2, z + side * (wide / 2 - 0.3), v - u, 0.14);
  dashes(a + 4, b - 4, (u) => strip(u, z, 4, 0.16));
}
for (const { x, rear, rearWidth } of G.gates) {
  rounded(x + R, rear - rearWidth / 2, 0);
  rounded(x - R, rear - rearWidth / 2, 1);
}
flush();

export { asphalt, concrete, corner, dashes, fenceZ, half, pieces, R, rounded };
