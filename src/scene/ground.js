import * as T from "three";
import { slack } from "../model/drawing.js";
import { box, cylinder, dark, flush, group, mat, steel, strip, yellow } from "./kit.js";
import { G } from "./plan.js";
import { craneLane, quayside } from "./quay.js";
import { scene } from "./stage.js";
import { arrow } from "./surroundings.js";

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
  // The truck lane goes on along the other one.
  if (lane)
    for (const r of [12.9, 17.1])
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
  craneLane(10 - half, G.side ? end - 27 : half - 10);
  if (G.side) turning(end, 0, 1, true);
}
// A chain of quays: every one in its own frame, together with the next ones of its kind.
function chain(list) {
  const runs = [];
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
          : { deck: !turn && runs[k ? i + 1 : i - 1] ? 0 : 2, rails: 3, coping: 0.1, lane: 10 },
    );
    const g = group();
    g.position.set(frame.x, 0, frame.z);
    g.rotation.y = frame.angle;
    quayside(0, 1, length, { ...from, to, bollards, berth });
    if (berth) craneLane(from.lane, length - to.lane);
    flush(g);
  }
  for (const [i, { dir, berth, frame }] of runs.entries())
    if (dir > runs[i - 1]?.dir) turning(frame.x, frame.z, dir ? 1 : -1, berth && runs[i - 1].berth);
}

// Road grid. Lines and arrows are cut at every crossing and block entrance.
function dashes(x0, x1, paintDash) {
  const n = Math.floor((x1 - x0 + 5) / 9),
    first = (x0 + x1 - (n - 1) * 9) / 2;
  for (let i = 0; i < n; i++) paintDash(first + i * 9);
}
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
function rounded(x, z, turn) {
  box(x, 0.075, z, 1, 1, 1, asphalt, null, kerb).rotation.y = (turn * Math.PI) / 2;
}
// Each street is drawn in its own frame: u along it and v across, towards +Z or +X.
const { h: along, v: across } = G.roads;
// Mouths of the blocks on one side of a street
const mouths = (r, side) =>
  G.blocks.flatMap((b) =>
    [b.lo, b.hi].flatMap((end, k) => {
      if (end?.road !== r || !b.open) return [];
      const s = (k ? -1 : 1) * (b.turn ? -1 : 1);
      return s === side ? [[b.lane - 9, b.lane + 9]] : [];
    }),
  );
for (const r of [...along, ...across]) {
  const flat = r.axis === "h",
    { at, width: W, lo, hi } = r,
    // Heading +X keeps to +Z, heading +Z to -X
    right = (s) => (flat ? s : -s) * (W / 4),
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
    gaps.push(...mouths(r, side));
    if (entrance && side < 0) gaps.push([G.gate.x - R - corner, G.gate.x + R + corner]);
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
        const goes = (o, u, d) => (d < 0 ? o.from < u - slack : o.to > u + slack);
        if (goes(r, c.at, sx) && goes(c, at, sz))
          rounded(c.at + (sx * c.width) / 2, at + (sz * W) / 2, turn);
      }
}
const rearEdge = G.rear - G.rearWidth / 2;
rounded(G.gate.x + R, rearEdge, 0);
rounded(G.gate.x - R, rearEdge, 1);
flush();

export { asphalt, concrete, corner, dashes, fenceZ, half, pieces, R };
