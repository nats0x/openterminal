import * as T from "three";
import { slack } from "../model/drawing.js";
import { quayEnds } from "../model/front.js";
import { wayBoxes } from "../model/ways.js";
import { around } from "./around.js";
import { box, cylinder, dark, flush, group, mat, steel, strip, yellow } from "./kit.js";
import { G } from "./plan.js";
import { craneLane, laneSides, quayside } from "./quay.js";
import { scene } from "./stage.js";
import { arrow } from "./surroundings.js";

const shuttle = G.plan.carrier?.type === "shuttle";
// Quay deck. With the side berth it runs on to the corner, where both fronts meet.
const { R, half } = G,
  fenceZ = G.gate.fence,
  asphalt = 0x354858,
  concrete = 0x8b979c,
  end = G.side ? G.side.x : half;
// A single solid: two slabs side by side would cast a shadow line along their joint.
const outline = [...G.line, [half, fenceZ], [-half, fenceZ]];
const slab = new T.Mesh(
  new T.ExtrudeGeometry(new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z))), {
    depth: 4,
    bevelEnabled: false,
  }),
  mat(concrete),
);
slab.rotation.x = -Math.PI / 2;
slab.position.y = -4;
slab.castShadow = slab.receiveShadow = true;
scene.add(slab);
// Corner between two quays at (x, z), with the terminal towards -d
function turning(x, z, d, lane) {
  // The lane of the trucks, or of the shuttles, goes on along the other one.
  if (lane)
    for (const r of laneSides(shuttle).map((v) => 25 + v))
      for (const a of [0.26, 0.785, 1.31])
        strip(
          x + d * (r * Math.sin(a) - 25),
          z - 25 + r * Math.cos(a),
          3.6,
          0.14,
          yellow,
        ).rotation.y = d * a;
  // Roller fender that shields the corner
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
  if (G.side) turning(end, 0, 1, true);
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
  for (const [i, { dir, berth, length, frame, bollards }] of runs.entries()) {
    // How the quay begins and ends: at a corner of the land that goes into the water, along
    // the same line as a stretch without berths, or against the land.
    const [from, to] = [dir - (runs[i - 1]?.dir ?? dir), (runs[i + 1]?.dir ?? dir) - dir].map(
      (turn, k) =>
        turn > 0
          ? { deck: dir ? 18 : 2, rails: 30, coping: dir ? 0.8 : 0.1, lane: 28 }
          : {
              // Two that meet at a corner of the land fill it between them.
              deck: !runs[k ? i + 1 : i - 1] ? 2 : !turn ? 0 : dir ? -18 : -2,
              rails: 3,
              coping: 0.1,
              lane: 10,
            },
    );
    // A wall at one side of the terminal goes on to the edge of the road behind it.
    const [before, after] = [i ? 0 : over[0], runs[i + 1] ? 0 : over[1]],
      whole = before + length + after,
      posts = bollards.map((b) => b + before);
    for (let b = posts[0] - 20; before && b > 2; b -= 20) posts.push(b);
    for (let b = posts.at(-1) + 20; after && b < whole - 2; b += 20) posts.push(b);
    const g = group();
    g.position.set(frame.x, 0, frame.z);
    g.rotation.y = frame.angle;
    quayside(-before, 1, whole, { ...from, to, bollards: posts, berth });
    if (berth) craneLane(from.lane - before, length + after - to.lane, shuttle);
    flush(g);
  }
  for (const [i, { dir, berth, frame }] of runs.entries())
    if (dir > runs[i - 1]?.dir) turning(frame.x, frame.z, dir ? 1 : -1, berth && runs[i - 1].berth);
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
const bend = new T.Shape().moveTo(0, 0).lineTo(corner, 0);
bend.absarc(corner, corner, corner, -Math.PI / 2, -Math.PI, true).lineTo(0, 0);
const kerb = new T.ShapeGeometry(bend, 10).rotateX(-Math.PI / 2);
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
// Each street is drawn in its own frame: u along it and v across, towards +Z or +X.
const { h: along, v: across } = G.roads;
// Mouths of the blocks on one side of a street
const mouths = (r, side) =>
  G.blocks.flatMap((b) =>
    [b.lo, b.hi].flatMap((end, k) => {
      if (end?.road !== r || !b.open) return [];
      const s = (k ? -1 : 1) * (b.turn ? -1 : 1);
      if (s !== side) return [];
      return [b.end ? [b.top, b.bottom] : [b.lane - 9, b.lane + 9]];
    }),
  );
for (const r of [...along, ...across]) {
  const flat = r.axis === "h",
    { at, width: W, lo, hi } = r,
    // Heading +X keeps to +Z, heading +Z to -X
    right = (s) => (flat ? s : -s) * (W / 4),
    // Paint in those axes, `long` metres along the street and `wide` across it
    put = (u, v, long, wide) =>
      flat ? strip(u, at + v, long, wide) : strip(at + v, u, wide, long),
    entrance = flat && at === G.rear && Math.abs(G.gate.x - (lo + hi) / 2) < (hi - lo) / 2;
  // The crossings of the streets along the quay are paved by them.
  const paving = flat ? [] : r.cross.map((c) => [c.at - c.width / 2, c.at + c.width / 2]);
  for (const [a, b] of pieces(lo, hi, paving))
    if (flat) box((a + b) / 2, 0.04, at, b - a, 0.08, W, asphalt);
    else box(at, 0.04, (a + b) / 2, W, 0.08, b - a, asphalt);
  // Streets that leave from each side
  const leaves = (side) =>
    r.cross.filter((c) => (side < 0 ? c.from < at - slack : c.to > at + slack));
  for (const side of [-1, 1]) {
    const gaps = leaves(side).map((c) => {
      const w = c.width / 2 + corner;
      return [c.at - w, c.at + w];
    });
    gaps.push(...mouths(r, side), ...openings(flat, at + (side * W) / 2, -side));
    if (entrance && side < 0) gaps.push([G.gate.x - R - corner, G.gate.x + R + corner]);
    // Where the road of the shuttles of an exchange comes, and what it adds to the last street
    for (const [k, [x0, z0, x1, z1]] of (G.exchange?.road?.boxes ?? []).entries())
      if (
        flat
          ? !k && side < 0 && z1 === at - W / 2
          : k && (side < 0 ? x1 : x0) === at + (side * W) / 2
      )
        gaps.push(flat ? [x0 - corner, x1 + corner] : [z0, z1 + corner]);
    for (const [a, b] of pieces(lo, hi, gaps))
      if (b - a > 1) put((a + b) / 2, side * (W / 2 - 0.4), b - a, 0.16);
  }
  const cuts = r.cross.map((c) => [c.at - c.width / 2 - 1, c.at + c.width / 2 + 1]);
  if (entrance && !across.some((c) => c.at === G.gate.x && r.cross.includes(c)))
    cuts.push([G.gate.x - R / 2 - 1, G.gate.x + R / 2 + 1]);
  for (const [a, b] of pieces(lo, hi, cuts)) {
    if (b - a < 12) continue;
    for (const s of [-1, 1]) {
      // Stop line before the crossing
      if (s > 0 ? b < hi : a > lo) put(s > 0 ? b - 1.2 : a + 1.2, right(s), 0.5, W / 2 - 1.4);
      const every = flat ? 62 : 40;
      for (let u = a + (flat ? 24 : 20); u < b - 12; u += every) {
        const at2 = s > 0 ? u : a + b - u;
        if (flat) arrow(at2, at + right(s), (s * Math.PI) / 2);
        else arrow(at + right(s), at2, s > 0 ? 0 : Math.PI);
      }
    }
    dashes(a + 5, b - 5, (u) => put(u, 0, 4, 0.18));
  }
  // Round corners, once for each crossing
  if (flat)
    for (const c of r.cross)
      for (const [turn, sx, sz] of [
        [0, 1, -1],
        [1, -1, -1],
        [2, -1, 1],
        [3, 1, 1],
      ]) {
        // Whether the street o goes on past u, towards the side of d
        const goes = (o, u, d) => (d < 0 ? o.from < u - slack : o.to > u + slack);
        if (goes(r, c.at, sx) && goes(c, at, sz))
          rounded(c.at + (sx * c.width) / 2, at + (sz * W) / 2, turn);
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
const rearEdge = G.rear - G.rearWidth / 2;
rounded(G.gate.x + R, rearEdge, 0);
rounded(G.gate.x - R, rearEdge, 1);
flush();

export { asphalt, concrete, corner, dashes, fenceZ, half, pieces, R, rounded };
