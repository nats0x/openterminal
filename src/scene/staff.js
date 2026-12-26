import { t } from "../i18n/index.js";
import { boxOf, roadBox } from "../model/drawing.js";
import { noise } from "../model/noise.js";
import { pavement as kerbside } from "../model/outskirts.js";
import { left, wayBoxes } from "../model/ways.js";
import { around } from "./around.js";
import { box, sign, strip } from "./kit.js";
import { G } from "./plan.js";
import { green, works } from "./plots.js";
import { greens } from "./scatter.js";

// The streets of the staff, with their pavements, trees and barriers, the gardens beside them and the
// fence that keeps all of it apart from the yard.
const m = works,
  { staff } = around,
  F = G.gate.fence,
  h = 3, // half of a street
  walk = 2, // width of its pavements
  asphalt = 0x3b4b58,
  slabs = 0xc3c7c1,
  curb = 0xaeb4b0,
  lawn = 0x8ba05e,
  hedge = 0x4c7a55,
  navy = 0x123752,
  steel = 0x597282,
  dark = 0x24323b,
  white = 0xe7eeed;

// Middle of a street with its bends round, as places with their point `at`, the `way` they go and `s`,
// the metres along its points
function trace(points) {
  const legs = points.slice(1).map(([x, z], i) => Math.hypot(x - points[i][0], z - points[i][1])),
    ways = legs.map((l, i) => [0, 1].map((k) => (points[i + 1][k] - points[i][k]) / l)),
    last = legs.length;
  let s = 0;
  return points.flatMap((p, i) => {
    s += legs[i - 1] ?? 0;
    if (!i || i === last) return [{ at: p, way: ways[i ? i - 1 : 0], s }];
    const [a, b] = [ways[i - 1], ways[i]],
      // Half of each part is for the bend at its other end, if there is any.
      r = Math.min(8, legs[i - 1] / (i > 1 ? 2 : 1), legs[i] / (i < last - 1 ? 2 : 1));
    return [0, 1, 2, 3, 4, 5, 6].map((n) => {
      const [c, d] = [Math.cos((n * Math.PI) / 12), Math.sin((n * Math.PI) / 12)];
      return {
        at: p.map((v, k) => v - a[k] * r * (1 - d) + b[k] * r * (1 - c)),
        way: a.map((v, k) => v * c + b[k] * d),
        s: s - r + (r * n) / 3,
        tight: r < h + walk,
      };
    });
  });
}
// The part of it between two places along it
function part(line, from, to) {
  const at = (s) => {
    const i = Math.max(
        1,
        line.findIndex((o) => o.s >= s),
      ),
      [a, b] = [line[i - 1], line[i]],
      k = b.s > a.s ? (s - a.s) / (b.s - a.s) : 0;
    return { ...a, s, at: a.at.map((v, j) => v + (b.at[j] - v) * k) };
  };
  return [at(from), ...line.filter((o) => o.s > from + 0.05 && o.s < to - 0.05), at(to)];
}
// Point `v` metres to the right of a place, at height y
const beside = ({ at: [x, z], way: [dx, dz] }, v, y) => [x - dz * v, y, z + dx * v];
// Runs draw(a, b) for each two places in a row that are not the same
const pairs = (line, draw) =>
  line.slice(1).forEach((b, i) => {
    if (Math.hypot(b.at[0] - line[i].at[0], b.at[1] - line[i].at[1]) > 0.02) draw(line[i], b);
  });
// Flat band from u to v metres to the right of a line
const band = (line, u, v, y, color) =>
  pairs(line, (a, b) =>
    m.face(beside(a, u, y), beside(a, v, y), beside(b, v, y), beside(b, u, y), color),
  );
const flat = ([x0, z0, x1, z1], y, color) =>
  m.face([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], color);

// Pavement on the side e of a street, -1 on its left, with its kerbs
function pave(line, e) {
  const [u, v] = e > 0 ? [h, h + walk] : [-h - walk, -h],
    [top, low] = [0.17, -0.05];
  band(line, u, v, top, slabs);
  pairs(line, (a, b) => {
    m.face(beside(b, u, low), beside(a, u, low), beside(a, u, top), beside(b, u, top), curb);
    m.face(beside(a, v, low), beside(b, v, low), beside(b, v, top), beside(a, v, top), curb);
  });
  // Its two ends
  for (const [o, s] of [
    [line[0], 1],
    [line.at(-1), -1],
  ]) {
    const [p, q] = s > 0 ? [u, v] : [v, u];
    m.face(beside(o, p, low), beside(o, q, low), beside(o, q, top), beside(o, p, top), curb);
  }
}
// The corners of the pavements where a street comes to another one, `far` metres along it
function corners(line, far) {
  const o = part(line, 0, far).at(-1);
  for (const e of [-1, 1]) {
    const arc = [0, 1, 2, 3, 4].map((k) => {
        const a = (k * Math.PI) / 8,
          { way } = o,
          on = { ...o, at: o.at.map((v, i) => v + way[i] * walk * Math.sin(a)) };
        return beside(on, e * (h + walk - walk * Math.cos(a)), 0.17);
      }),
      tip = beside(o, e * (h + walk), 0.17);
    for (let k = 0; k < 4; k++) {
      const [p, q] = e > 0 ? [arc[k + 1], arc[k]] : [arc[k], arc[k + 1]];
      m.face(tip, p, q, q, slabs);
      const [a, b] = e > 0 ? [arc[k], arc[k + 1]] : [arc[k + 1], arc[k]];
      m.face([a[0], -0.05, a[2]], [b[0], -0.05, b[2]], b, a, curb);
    }
  }
}
// Barrier of the staff before the fence, with the gate behind it open and a door on each pavement
function barrier(x, wide) {
  const z = F - 5;
  for (const e of [-1, 1]) {
    m.block(x + e * (h + 0.5), 0.1, z, 0.5, 1.15, 0.6, 0xf0a423);
    for (let k = 0; k < 5; k++) {
      const [a, b] = [k, k + 1].map((v) => x + e * (h + 0.3 - v * 0.6));
      m.rod([a, 1.15, z], [b, 1.15, z], 0.09, k % 2 ? 0xc8372d : white);
    }
    m.block(x + e * (h + 0.6), 0.1, z - 2.4, 0.24, 1.3, 0.3, dark); // reader of cards
    m.block(x + e * (h + walk + 0.3), 0, F, 0.3, 3.3, 0.3, dark);
    m.block(x + e * (h + 0.15), 0, F, 0.24, 3.3, 0.24, dark);
    for (const y of [0.35, 1.1, 1.85])
      m.block(x + e * (h + 1.2), y, F, 1.8, 0.08, 0.06, 0x2f6f62, { cap: null });
  }
  for (const y of [0.35, 1.35, 2.35])
    m.block(x + 2 * h + walk + 0.2, y, F + 0.4, 2 * h, 0.1, 0.08, 0x2f6f62, { cap: null });
  if (!wide) return;
  const u = x - h - walk - 1.25;
  m.block(u, 0, z - 0.6, 2, 2.8, 3.2, 0xe4e9e7, { style: "ribbon", floor: 2.8, share: 1 });
  m.block(u, 2.8, z - 0.6, 2.7, 0.2, 4, dark);
  sign(t("PERSONAL"), u, 3.35, z - 2.4, 2.6, 0.62, navy, white, Math.PI);
}
// Where the ground is taken: x, z is on something that stands there, or less than `by` metres from it
const plots = [
    ...G.zones.map(boxOf),
    ...staff.offices.map(({ x, end }) => [x - 30.5, F + 8, x + 32, end]),
  ],
  paved = staff.streets.flatMap(({ points }) => wayBoxes({ points, wide: 2 * (h + walk) })),
  // Where anything drives, which no crown can be over
  roadways = [
    ...staff.streets.flatMap(wayBoxes),
    ...[...G.roads.h, ...G.roads.v].map(roadBox),
    ...around.ways.flatMap(wayBoxes),
    ...around.lanes.map(({ z, from, to, wide }) => [
      ...[Math.min(from, to), z - wide / 2],
      ...[Math.max(from, to), z + wide / 2],
    ]),
  ],
  within = (list, x, z, by) =>
    list.some(([a, b, c, d]) => x > a - by && x < c + by && z > b - by && z < d + by);
const planted = [];
// A tree that stands clear of everything and of the one before
function tree(x, z, tall = 1) {
  if (within(plots, x, z, 2.2) || within(paved, x, z, 0.9) || within(roadways, x, z, 2.6)) return;
  if (planted.some(([u, v]) => Math.hypot(x - u, z - v) < 5.5)) return;
  planted.push([x, z]);
  const k = noise("árbol", x.toFixed(1), z.toFixed(1));
  green.put("round", x, 0, z, (5.4 + 2.4 * k) * tall, greens[Math.floor(k * 97) % greens.length]);
}
// Fence of steel rails on posts, with a hedge on its side of the garden
function fence([x0, z0, x1, z1]) {
  const [w, d] = [x1 - x0, z1 - z0],
    n = Math.max(1, Math.ceil((w + d) / 5)),
    [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2];
  for (let k = 0; k <= n; k++) box(x0 + (w * k) / n, 1.4, z0 + (d * k) / n, 0.16, 2.8, 0.16, navy);
  for (let y = 0.35; y < 2.8; y += 0.6) box(x, y, z, w || 0.07, 0.08, d || 0.07, steel);
  for (const e of [-1, 1]) {
    const [u, v] = w ? [x, z + 0.8 * e] : [x + 0.8 * e, z],
      free = (p, q) =>
        within(staff.lawns, p, q, -0.5) && !within(plots, p, q, 0.3) && !within(paved, p, q, 0.3);
    if (w + d < 3 || ![-0.45, 0, 0.45].every((k) => free(u + k * w, v + k * d))) continue;
    m.block(u, 0, v, Math.max(0.9, w - 1), 1.1, Math.max(0.9, d - 1), hedge);
  }
}

// `lamp` is the one of harbour()
export function staffStreets(lamp) {
  for (const o of staff.lawns) flat(o, 0.05, lawn);
  const { streets } = staff;
  for (const [i, { points, room, of }] of streets.entries()) {
    const line = trace(points),
      total = line.at(-1).s,
      out = staff.mouths.includes(points.at(-1)[0]) && points.at(-1)[1] < F,
      // The streets that come to this one, as [metres along it, side]
      joins = streets.flatMap((o, k) => {
        if (k === i) return [];
        const [x, z] = o.points.at(-1);
        let s = 0;
        for (const [n, [u, v]] of points.slice(1).entries()) {
          const [a, b] = points[n],
            long = Math.hypot(u - a, v - b),
            way = [(u - a) / long, (v - b) / long],
            on = (x - a) * way[0] + (z - b) * way[1],
            off = (z - b) * way[0] - (x - a) * way[1];
          if (on > 0 && on < long && Math.abs(Math.abs(off) - h) < 0.05)
            return [[s + on, Math.sign(off)]];
          s += long;
        }
        return [];
      }),
      onto = streets.some((o, k) => k !== i && within(wayBoxes(o), ...points.at(-1), 0.05)),
      end = total - (out ? kerbside : onto ? walk : 0);
    band(line, -h, h, 0.08, asphalt);
    if (total - end) band(part(line, end, total), -h - total + end, h + total - end, 0.07, asphalt);
    if (onto && !out) corners(line, end);
    const bends = line.filter((o) => o.tight).map((o) => o.s);
    for (const e of [-1, 1]) {
      const cuts = joins
        .filter(([, side]) => side === e)
        .map(([s]) => [s - h - walk, s + h + walk]);
      if (bends.length) cuts.push([Math.min(...bends) - 0.5, Math.max(...bends) + 0.5]);
      for (const [a, b] of left(0, end, cuts)) pave(part(line, a, b), e);
    }
    // Paint, trees and lamps along each straight part
    let s = 0;
    for (const [n, [x, z]] of points.slice(1).entries()) {
      const [a, b] = points[n],
        long = Math.hypot(x - a, z - b),
        way = [(x - a) / long, (z - b) / long],
        at = (u, v) => [a + way[0] * u - way[1] * v, b + way[1] * u + way[0] * v],
        clear = (u, v, by) => {
          const [, q] = at(u, v);
          return Math.abs(q - F) > by && !joins.some(([k]) => Math.abs(k - s - u) < h + walk + 2);
        };
      for (let u = 9; u < long - 7; u += 9)
        if (clear(u, 0, 7)) strip(...at(u, 0), way[0] ? 4 : 0.14, way[0] ? 0.14 : 4);
      if (room > 6)
        for (let u = 6; u < long - 9; u += 9)
          for (const e of [-1, 1]) if (clear(u, 0, 9)) tree(...at(u, 6.5 * e), 0.85);
      for (let u = 13, k = 0; u < long - 9; u += 27, k++) {
        const e = k % 2 ? -1 : 1,
          [p, q] = at(u, e * (h + walk + 0.4));
        if (clear(u, 0, 5)) lamp(p, q, way[0] ? 0 : Math.sign(p - a), 7);
      }
      s += long;
    }
    if (of !== "office" || total > 10) {
      const [o] = part(line, end - 0.8, end);
      const [x, , z] = beside(o, h / 2, 0);
      if (out || onto) strip(x, z, o.way[0] ? 0.4 : h - 0.6, o.way[0] ? h - 0.6 : 0.4);
    }
  }
  for (const x of staff.doors) {
    const wide = staff.boxes.some(
      ([a, b, , d]) => b < F && d > F - 9 && Math.abs(x - a - 7.4) < 0.1,
    );
    barrier(x, wide);
  }
  // Trees all over the gardens
  for (const [x0, z0, x1, z1] of staff.lawns)
    for (let x = x0 + 3; x < x1 - 2; x += 8.5)
      for (let z = z0 + 3; z < z1 - 2; z += 8.5) {
        const [p, q] = ["x", "z"].map((k) => 3 * noise("jardín", k, x.toFixed(1), z.toFixed(1)));
        if (x + p < x1 - 1.8 && z + q < z1 - 1.8) tree(x + p, z + q);
      }
  for (const o of staff.fences) fence(o);
  // The paths to what has no street, with their crossing
  for (const path of staff.paths) {
    for (const [x0, z0, x1, z1] of wayBoxes(path))
      m.block((x0 + x1) / 2, -0.05, (z0 + z1) / 2, x1 - x0, 0.22, z1 - z0, curb, { cap: slabs });
    if (!path.crossing) continue;
    const [x0, z0, x1, z1] = path.crossing,
      [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2],
      [a, b] = path.points.at(-1),
      along = Math.abs(a - x) > Math.abs(b - z), // it goes along X
      long = along ? x1 - x0 : z1 - z0;
    for (let u = 0.7 - long / 2; u < long / 2 - 0.4; u += 1)
      strip(...(along ? [x + u, z, 0.5, 3] : [x, z + u, 3, 0.5]));
    // The pavement on the other side
    const k = Math.sign(along ? x - a : z - b) * (long / 2 + 1);
    m.block(...(along ? [x + k, -0.05, z, 2] : [x, -0.05, z + k, 4]), 0.22, along ? 4 : 2, curb, {
      cap: slabs,
    });
  }
}
