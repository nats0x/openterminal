// A drawn terminal: streets, blocks, zones, tracks and gate, each one where the user puts it.
// Everything is square to the front, but for the quays, the streets and the blocks, which may go at any
// angle. Metres, with the land on -Z and Z = 0 at the quay, or at the part of it furthest out.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { accesses, styles } from "./buildings.js";
import {
  controlGround,
  groundOf,
  plazaOf,
  soundExit,
  soundPregates,
  soundVia,
  treads,
} from "./circuit.js";
import {
  bend,
  conflicts,
  frontLimits,
  heading,
  landOf,
  outline,
  quayRoads,
  stretches,
  strip,
  widthOf,
} from "./front.js";
import { aside, otherTypes, soundGate, soundPregate } from "./gates.js";
import { limits, misfits } from "./layout.js";
import { soundBlock, soundFleet } from "./makers.js";
import { boxIn, place } from "./motion.js";
import { common, cornersOf, crossed, frameOf, inside, sizeOf } from "./polygon.js";
import { reach, yardCranes, yardTracks } from "./railyard.ts";

export const modes = ["manual", "remote", "auto"];
export const zoneUses = ["apron", "empties", "building", "parking", "reefer", "imo"];
export const drawLimits = {
  quay: [200, 7000],
  depth: [150, 5000],
  side: [100, 800],
  width: [12, 20],
  long: [52, 420], // of a block, without the room to turn at its ends
  rows: [5, 10],
  tiers: [1, 6],
  zone: [6, 800],
  height: [3, 40],
  items: 150,
  skew: [-45, 45], // degrees that a block turns to the left, seen from above
  slope: [-135, 45], // and those of a street from X: past -45 it goes along Z, towards the quay
  gates: 3, // besides the first one
};
// Truck lane, legs and the strip of the light masts, plus three metres per row
export const blockDepth = (rows) => 18.3 + 3 * rows;
// The other way round: rows for so many metres, to the nearest one and without any limit
export const rowsIn = (depth) => Math.round((depth - 18.3) / 3);
export const craneRoom = 58; // from a crane to the street where its trucks come in or go out
export const slack = 0.5; // streets that end this close to another one meet it
// Whether two boxes share more than `by` metres both ways, so that neighbours may touch
export const overlap = ([a, b, c, d], [e, f, g, h], by = 0.3) =>
  Math.min(c, g) - Math.max(a, e) > by && Math.min(d, h) - Math.max(b, f) > by;
// Whether a street gets to u, which is an X if it runs along X and a Z if it runs along Z
export const reaches = (r, u) => u > r.from - slack && u < r.to + slack;

export const corner = 7; // radius of the kerb where two streets meet
export const wideTurn = 12; // and that of the outer one where a street only turns
// Whether the paving of a street goes on past a square crossing c, or anything with its `at` and its `width`,
// towards the side of d
export const leaves = (r, c, d) =>
  d < 0 ? r.lo < c.at - c.width / 2 - slack : r.hi > c.at + c.width / 2 + slack;
// Where a street r along X only turns into one c along Z, because both end there, with the signs of X and Z
// of the outer corner. Not where any of them goes on, by itself or with another one, or a gate comes to it.
export function turnsIn({ roads, gates, side, R }) {
  const only = (r, c) => {
    const ways = [-1, 1].filter((d) => leaves(r, c, d)),
      alone = r.cross.filter((o) => Math.abs(o.at - c.at) < slack).length === 1;
    return ways.length === 1 && alone ? -ways[0] : 0;
  };
  return roads.h.flatMap((r) =>
    r.cross.flatMap((c) => {
      if (side || c.point) return [];
      const [sx, sz] = [only(r, c), only(c, r)],
        gate = gates.some((g) => g.rear === r.at && Math.abs(g.x - c.at) < R + corner);
      return sx && sz && !gate ? [{ r, c, sx, sz }] : [];
    }),
  );
}

// Streets with their crossings: `h`, the ones along X, `v`, the ones along Z, and `o`, the ones at another
// angle: a street of the plan with `angle`, in degrees from X towards the land, or the road of a quay. `lo`
// and `hi` are the ends of the paving, which covers the whole crossing. The roads of the quays, which nobody draws, have the indexes -1, -2…
export function network(plan, own) {
  // A road of the plan, with x or with z, in one form for both: `at` and `axis`. One at another angle has
  // both, the point that its `from` and its `to` count from.
  const line = (r, index) => {
    const { from, to, width, inland, way, ends, flow } = r,
      // The only way that trucks may go along it, 1 towards +X or +Z and -1 the other way
      more = flow ? { flow } : {};
    if (r.angle || (way && index < 0))
      return {
        ...{ axis: "o", x: r.x, z: r.z, way: index < 0 ? way : heading(r.angle / 90) },
        ...{ from, to, width, index, ends, ...more, cross: [] },
      };
    return r.z === undefined
      ? { axis: "v", at: r.x, from, to, width, inland, index, ...more }
      : { axis: "h", at: r.z, from, to, width, ...(inland && { inland }), index, ...more };
  };
  const all = [...own.map((r, k) => line(r, -1 - k)), ...plan.roads.map(line)],
    h = all.filter((r) => r.axis === "h"),
    v = all.filter((r) => r.axis === "v"),
    o = all.filter((r) => r.axis === "o");
  for (const r of [...h, ...v])
    r.cross = (r.axis === "h" ? v : h).filter((c) => reaches(r, c.at) && reaches(c, r.at));
  // A crossing with one of these is a place of its own, which both have: the `point`, how far `at`
  // along each one it is, the metres that the other one takes there and whether it is an `elbow`,
  // where both of them end.
  for (const [i, r] of o.entries())
    for (const c of [...h, ...v, ...o.slice(i + 1)]) {
      const point = meeting(r, c);
      if (!point) continue;
      const both = [r, c],
        elbow = both.every((a) => stops(a, placeOn(a, point))),
        [p, q] = both.map((a) => (elbow ? wayFrom(a, point) : wayOf(a))),
        sine = Math.abs(side(p, q)),
        cosine = p[0] * q[0] + p[1] * q[1],
        lean = elbow ? cosine : Math.abs(cosine);
      for (const [a, b] of [both, both.toReversed()])
        a.cross.push({
          at: placeOn(a, point),
          width: (b.width + a.width * lean) / sine,
          point,
          road: b,
          elbow,
        });
    }
  for (const r of all) {
    r.cross.sort((a, b) => a.at - b.at);
    // Edge of the street that crosses at that end, on the side of d, or the end itself if there is none.
    // One at another angle has enough with the middle.
    const edge = (u, d) => {
      const c = r.cross.find((c) => !c.point && Math.abs(c.at - u) < c.width / 2);
      return c ? c.at + (d * c.width) / 2 : u;
    };
    r.lo = edge(r.from, -1);
    r.hi = edge(r.to, 1);
  }
  return { h, v, o };
}
// Unit vector along a street of network()
export const wayOf = ({ axis, way }) => way ?? (axis === "h" ? [1, 0] : [0, 1]);
// Sine of the angle between two of them
const side = ([a, b], [c, d]) => a * d - b * c;
// How far along a street a point is: its X, its Z or, at another angle, the metres from its origin
export const placeOn = ({ axis, x, z, way }, [u, w]) =>
  axis === "h" ? u : axis === "v" ? w : (u - x) * way[0] + (w - z) * way[1];
// The other way round: the point of the middle of a street at a place along it
export const pointOn = ({ axis, at, x, z, way }, u) =>
  axis === "h" ? [u, at] : axis === "v" ? [at, u] : [x + u * way[0], z + u * way[1]];
// Whether a street ends at a place along it
const stops = ({ from, to }, u) => Math.min(Math.abs(u - from), Math.abs(u - to)) < slack;
// Unit vector along a street from the point where it ends
const wayFrom = (r, point) =>
  wayOf(r).map((v) => (2 * placeOn(r, point) < r.from + r.to ? v : 0 - v));
// Ground that an elbow of network() leaves without paving on its outer side, between the ends of the
// two streets
export function elbowOf(r, { point: [x, z], road }) {
  const both = [r, road],
    [a, b] = both.map((o) => wayFrom(o, [x, z])),
    [p, q] = [road, r].map((o) => o.width / 2 / Math.abs(side(a, b))),
    // Where their outer edges meet, from the point
    [u, w] = [0, 1].map((k) => -p * a[k] - q * b[k]),
    [first, last] = [a, b].map((way, i) => {
      const half = (Math.sign(side(way, [u, w])) * both[i].width) / 2;
      return [x - half * way[1], z + half * way[0]];
    });
  return [[x, z], first, [x + u, z + w], last];
}
// Point where a street at an angle meets another one, or null. With the road of the quay
// next to it that is the corner that they share. Two that go almost the same way do not meet.
function meeting(r, c) {
  if (Math.abs(r.index - c.index) === 1 && Math.max(r.index, c.index) < 0)
    return r.ends[c.index < r.index ? 1 : 0];
  const [dx, dz] = r.way,
    sine = side(r.way, wayOf(c));
  if (Math.abs(sine) < 0.17) return null;
  let point;
  if (c.axis === "h") point = [r.x + ((c.at - r.z) * dx) / dz, c.at];
  else if (c.axis === "v") point = [c.at, r.z + ((c.at - r.x) * dz) / dx];
  else point = pointOn(r, side([c.x - r.x, c.z - r.z], c.way) / sine);
  return [r, c].every((q) => reaches(q, placeOn(q, point))) ? point : null;
}
// Paving of a street of network() square to the front, as [x0, z0, x1, z1]
export const roadBox = ({ axis, at, lo, hi, width: w }) =>
  axis === "h" ? [lo, at - w / 2, hi, at + w / 2] : [at - w / 2, lo, at + w / 2, hi];
// The same for a zone, or for anything with a centre, w metres along X and d along Z
export const boxOf = ({ x, z, w, d }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
// and for a block, whose w goes along its bays. When it is turned, that is along Z.
export const blockBox = ({ x, z, w, rows, turn }) =>
  boxOf(turn ? { x, z, w: blockDepth(rows), d: w } : { x, z, w, d: blockDepth(rows) });
// Ground of a block or of a street at an angle, as part of its piece: the `shape` and the `box` around it
const slanted = (shape) => ({ shape, box: frameOf(shape) });
export const blockGround = (b) =>
  b.angle
    ? slanted(
        cornersOf(blockBox({ ...b, x: 0, z: 0 })).map(([u, v]) => {
          const { x, z } = place({ x: b.x, z: b.z, angle: (b.angle * Math.PI) / 180 }, u, v);
          return [x, z];
        }),
      )
    : { box: blockBox(b) };
// The same for a street of network(), and for one of the plan at an angle, up to its ends
export const streetGround = (r) =>
  roadGround({ ...r, axis: "o", way: heading(r.angle / 90), lo: r.from, hi: r.to });
export function roadGround(r) {
  if (!r.way) return { box: roadBox(r) };
  const [dx, dz] = r.way.map((v) => (v * r.width) / 2);
  return slanted(
    [
      [r.lo, 1],
      [r.hi, 1],
      [r.hi, -1],
      [r.lo, -1],
    ].map(([u, s]) => {
      const [x, z] = pointOn(r, u);
      return [x - s * dz, z + s * dx];
    }),
  );
}

// Ground of the tracks: the straight along the yard, with its stacks, and the way inland from the
// curve to the fence. The cranes of a big one reach further out, and it has a path behind the buffers.
function railBoxes({ dir, end, curve, trackZ, lineX, bottom, yard }, fence) {
  const far = [curve.x - dir * 2, Math.max(...lineX.map((x) => dir * x)) * dir + dir * 3];
  return [
    yard
      ? [
          Math.min(end - dir * 6, curve.x),
          bottom,
          Math.max(end - dir * 6, curve.x),
          trackZ[0] + reach + 3,
        ]
      : [Math.min(end, curve.x), bottom, Math.max(end, curve.x), trackZ[0] + 17],
    [Math.min(...far), fence, Math.max(...far), trackZ[0] + 3],
  ];
}
// Strip of quay and road along every stretch, and the square of land behind the corners that
// go into the terminal, where any street may come in.
function quayBoxes(G) {
  const { stretches: list, R } = G,
    deep = strip(R),
    quay = { kind: "quay", name: t("el vial del muelle") };
  if (list.some((s) => !Number.isInteger(s.dir))) return quayShapes(G, deep, quay);
  return list.flatMap(({ dir, length, frame }, i) => {
    // A box of the terminal from two corners in the frame of the stretch
    const flat = (u0, v0, u1, v1) => {
        const [x0, , z0, x1, , z1] = boxIn(frame, [u0, 0, v0, u1, 0, v1]);
        return [x0, z0, x1, z1];
      },
      turn = list[i + 1] ? bend(dir, list[i + 1].dir) : -dir,
      out = [{ ...quay, axis: dir % 2 ? "v" : "h", box: flat(0, -deep, length, 0) }];
    if (turn < 0) out.push({ ...quay, box: flat(length, -deep, length + deep, 0) });
    if (dir < 0 && !i) out.push({ ...quay, box: flat(-deep, -deep, 0, 0) });
    return out;
  });
}
// The same with quays at any angle, `deep` metres from their edge: a piece for each one, cut where it
// meets the next one when the corner comes out, and another one for the land behind the corners that
// go in and behind a wall at a side
function quayShapes({ stretches: list, line, half }, deep, quay = {}) {
  const from = ([x, z], ...by) => [
      x + by.reduce((sum, v) => sum + v[0], 0),
      z + by.reduce((sum, v) => sum + v[1], 0),
    ],
    ways = list.map(({ dir }) => heading(dir).map((v) => v * deep)),
    // From the edge of a quay to the inner side of its strip
    inward = ways.map(([dx, dz]) => [dz, -dx]),
    // Where the inner sides of two stretches in a row meet, behind corner k
    inner = (k) => {
      const [[u, w], [p, q]] = [inward[k - 1], inward[k]],
        share = 1 + (u * p + w * q) / deep ** 2;
      return from(line[k], [(u + p) / share, (w + q) / share]);
    },
    // Nothing goes past the sides of the terminal.
    [, top, , bottom] = frameOf(line),
    sides = cornersOf([-half, top - 2 * deep, half, bottom + deep]);
  return list.flatMap(({ dir }, i) => {
    const [before, after] = [list[i - 1], list[i + 1]].map((s) => s && bend(dir, s.dir)),
      [a, b] = [line[i], line[i + 1]],
      [on, land] = [ways[i], inward[i]],
      back = on.map((v) => -v),
      shapes = [
        [a, b, after > 0 ? inner(i + 1) : from(b, land), before < 0 ? inner(i) : from(a, land)],
      ];
    if (after < 0) shapes.push([b, from(b, land), inner(i + 1), from(b, inward[i + 1])]);
    if (!i && dir < 0) shapes.push([a, from(a, land), from(a, land, back), from(a, back)]);
    if (!list[i + 1] && dir > 0) shapes.push([b, from(b, on), from(b, on, land), from(b, land)]);
    return shapes
      .map((s) => common(s, sides))
      .filter((s) => s.length > 2)
      .map((shape, k) => ({
        ...quay,
        ...(!k && { stretch: i, ...(Number.isInteger(dir) && { axis: dir % 2 ? "v" : "h" }) }),
        shape,
        box: frameOf(shape),
      }));
  });
}
// Ground that each piece takes, to keep them apart and to leave the surroundings clear. One that is not
// square has its `shape` as well as the `box` around it.
export function pieces(G) {
  const { plan, gate, gates, half, R, rail } = G,
    out = [
      ...(G.stretches
        ? quayBoxes(G)
        : [
            {
              kind: "quay",
              axis: "h",
              name: t("el vial del muelle"),
              box: [-half, G.apronZ - R / 2, half + 90, 0],
            },
          ]),
      {
        kind: "gate",
        name: t("la puerta"),
        box: [gate.x - gate.width / 2, gate.fence, gate.x + gate.width / 2, gate.portal + 24],
      },
      {
        kind: "gate",
        name: t("la puerta"),
        box: [gate.x - R, gate.portal + 24, gate.x + R, G.rear - G.rearWidth / 2],
      },
    ];
  for (const [index, { x, width, fence, portal, rear, rearWidth }] of gates.slice(1).entries())
    for (const [w, z0, z1] of [
      [width / 2 + aside, fence, portal + 24],
      [R, portal + 24, rear - rearWidth / 2],
    ])
      out.push({
        kind: "gates",
        index,
        name: t("la puerta {n}", { n: index + 2 }),
        box: [x - w, z0, x + w, z1],
      });
  for (const box of G.exchange?.boxes ?? [])
    out.push({ kind: "gate", name: t("la zona de intercambio"), box });
  for (const r of [...G.roads.h, ...G.roads.v, ...G.roads.o])
    if (r.index >= 0)
      out.push({
        kind: "roads",
        index: r.index,
        axis: r.axis,
        way: r.way,
        name: t("la calle"),
        ...roadGround(r),
      });
  for (const [index, b] of plan.blocks.entries())
    out.push({ kind: "blocks", index, name: b.name, ...blockGround(b) });
  for (const [index, z] of plan.zones.entries())
    out.push({ kind: "zones", index, name: z.name, box: boxOf(z) });
  if (rail)
    for (const box of railBoxes(rail, gate.fence))
      out.push({ kind: "rail", name: t("las vías"), box });
  return out;
}
// Whether two pieces share ground
export function meet(a, b) {
  if (!overlap(a.box, b.box)) return false;
  if (!a.shape && !b.shape) return true;
  const part = common(...[a, b].map((p) => p.shape ?? cornersOf(p.box)));
  if (part.length < 3 || !overlap(frameOf(part), a.box)) return false;
  // Two at an angle that only touch may share a sliver, long and with no width.
  const [x0, z0, x1, z1] = frameOf(part);
  return !a.shape || !b.shape || sizeOf(part) > 0.3 * Math.hypot(x1 - x0, z1 - z0);
}
// Whether nothing of the plan stands on a box. `except` lists the kinds that may.
export const clear = (G, box, except = []) =>
  !pieces(G).some((p) => !except.includes(p.kind) && meet(p, { box }));

// Whether trucks can come to some cranes from a street before them and leave by the next one
export const reached = (joints, xs) =>
  joints.some(({ u }) => u <= Math.min(...xs) - craneRoom) &&
  joints.some(({ u }) => u >= Math.max(...xs) + craneRoom);

// Whether a box, or a `shape` in it, goes more than `by` metres past the edge of a chain of quays. Never
// without one
export function overWater(
  { stretches: chain, line, land, half, gate },
  [x0, z0, x1, z1],
  by,
  shape = null,
) {
  if (!chain) return false;
  // Its inner part has a corner of the quay in it, or crosses the edge, or is all of it on one side.
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2],
    // A shape comes in from its corners.
    inner =
      shape?.map(([u, w]) => {
        const k = 1 - (Math.SQRT2 * by) / Math.hypot(u - x, w - z);
        return [x + k * (u - x), z + k * (w - z)];
      }) ?? cornersOf([x0 + by, z0 + by, x1 - by, z1 - by]),
    edges = inner.map((p, i, all) => [p, all[(i + 1) % all.length]]);
  for (const [i, p] of line.entries()) {
    if (inside(inner, ...p)) return true;
    if (i && edges.some((e) => crossed(e, [line[i - 1], p]))) return true;
  }
  return Math.abs(x) < half && z > gate.fence && !inside(land, x, z);
}

// What is wrong with a drawing. The ones with `stop` have to be solved before the 3D view, with `mend` there
// is a street missing, which mended() may lay, and with `out` the piece is off the ground of the terminal.
export function problems(G) {
  const { plan, gate, half } = G,
    // Whether two streets at an angle go different ways
    cross = (p, q) => p && q && Math.abs(side(p, q)) > 0.17,
    list = [],
    all = pieces(G);
  // Only the first problem with `stop` of each piece stays. Warnings, all of them.
  const say = (piece, text, stop, more) =>
    list.some((p) => p.kind === piece.kind && p.index === piece.index && p.stop && stop) ||
    list.push({ kind: piece.kind, index: piece.index, text, stop, ...more });
  for (const kind of ["roads", "blocks", "zones"])
    if (plan[kind].length > drawLimits.items)
      say({ kind }, t("Caben {n} piezas de cada clase.", { n: drawLimits.items }), true);
  const site = [-half, gate.fence, half, 0],
    // Whether a piece goes further back than its ground, which on one side may be behind the fence
    past = ({ box, shape }) => {
      if (box[1] > site[1] - slack) return false;
      if (!G.wing) return true;
      const beyond = cornersOf([-1e5, -1e5, 1e5, site[1]]),
        [a, b, c] = frameOf(common(shape ?? cornersOf(box), beyond));
      return a < G.wing[0] - slack || b < G.wing[1] - slack || c > G.wing[2] + slack;
    };
  for (const a of all) {
    if (a.kind === "quay") continue;
    const [x0, , x1, z1] = a.box;
    if (overWater(G, a.box, slack, a.shape))
      say(a, t("Encima del agua: {a}", { a: a.name }), true, { out: true });
    else if (
      a.kind !== "gate" &&
      (x0 < site[0] - slack || past(a) || x1 > site[2] + slack || z1 > slack)
    )
      say(a, t("Fuera de la terminal: {a}", { a: a.name }), true, { out: true });
  }
  for (const [i, a] of all.entries()) {
    for (const b of all.slice(i + 1)) {
      if (a.kind === b.kind && a.index === b.index) continue;
      if (a.kind === "roads" && b.kind === "roads" && (a.axis !== b.axis || cross(a.way, b.way)))
        continue;
      if (a.kind === "quay" && b.kind === "quay") continue;
      // A street may reach the one of the quay, and stop there.
      if (a.kind === "quay" && b.kind === "roads" && b.axis !== a.axis) continue;
      if (meet(a, b)) say(b, t("Se pisan: {a} y {b}", { a: b.name, b: a.name }), true);
    }
  }
  for (const b of G.blocks) {
    const own = { kind: "blocks", index: b.index };
    if (b.bays.some((u) => u - 6 < b.x0 || u + 6 > b.x1))
      say(
        own,
        b.transfer
          ? t("{a} es corto para sus zonas de transferencia", { a: b.name })
          : t("{a} es corto para tantas filas de reefer", { a: b.name }),
        true,
      );
    if (!b.open)
      say(
        own,
        b.transfer
          ? t("{a} no tiene calle en su zona de transferencia", { a: b.name })
          : t("{a} no tiene calle en los dos extremos", { a: b.name }),
        false,
        { mend: true },
      );
    // An exchange has shuttles of its own for its blocks.
    const served = G.exchange?.doors.some((o) => o.b === b);
    if (b.transfer === "shuttle" && !plan.carrier && !served)
      say(own, t("{a} necesita shuttles o AGV del muelle al patio", { a: b.name }), false);
    for (const end of [b.lo, b.hi])
      if (end && end.gap < 8)
        say(own, t("{a} necesita 9 m hasta la calle de su extremo", { a: b.name }), true);
  }
  for (const [i, { x, portal, rear, rearWidth }] of G.gates.entries()) {
    const own = i ? { kind: "gates", index: i - 1 } : { kind: "gate" };
    if (!G.roads.h.some((r) => r.at === rear && reaches(r, x)))
      say(
        own,
        i
          ? t("La puerta {n} no llega a ninguna calle", { n: i + 1 })
          : t("La puerta no llega a ninguna calle"),
        false,
      );
    else if (portal > rear - rearWidth / 2 - 84)
      say(
        own,
        i
          ? t("La puerta {n} necesita 85 m hasta la calle", { n: i + 1 })
          : t("La puerta necesita 85 m hasta la calle"),
        true,
      );
  }
  if (plan.gate.type === "exchange" && !G.exchange)
    say({ kind: "gate" }, t("La zona de intercambio no cabe junto a la puerta"), true);
  if (G.exchange?.doors.length === 0)
    say({ kind: "gate" }, t("Los shuttles del intercambio no llegan a dos bloques"), false);
  if (plan.rail.tracks && !G.rail)
    say({ kind: "rail" }, t("Las vías no caben en ese lado de la puerta"), true);
  // The curve of a yard ends before the fence, which only opens for the two main lines.
  const short = G.rail?.yard ? Math.ceil(gate.fence + 4 - G.rail.curve.z) : 0;
  if (short > 0)
    say(
      { kind: "rail" },
      t("A la curva de las vías le faltan {n} m hasta la valla", { n: short }),
      true,
    );
  outside(G, say);
  const idle = G.cranes.filter((c) => c.wanted && !c.block).length;
  if (idle)
    say({ kind: "ships" }, t("{n} STS sin bloque: faltan bloques con calle", { n: idle }), false);
  if (G.stretches) afloat(G, say);
  // Trucks come to the cranes of a ship from the street before them and leave by the next one. The
  // shuttles of a transfer area do not need them.
  for (const [index, ship] of plan.ships.entries()) {
    const { joints } = G.quays[0].index === undefined ? G.quays[0] : quayOf(G, ship),
      own = G.cranes
        .filter((c) => c.on && c.ship.name === ship.name && !c.block.transfer)
        .map((c) => c.x);
    if (own.length && !reached(joints, own))
      say(
        { kind: "ships", index },
        t("{a} necesita una calle a cada lado de sus grúas", { a: ship.name }),
        false,
        { mend: true },
      );
  }
  const names = new Set();
  for (const [kind, items] of Object.entries({
    ships: plan.ships,
    blocks: plan.blocks,
    zones: plan.zones,
  }))
    for (const [index, { name }] of items.entries()) {
      const code = name.trim().toUpperCase();
      if (names.has(code))
        say({ kind, index }, t("El nombre {a} está repetido", { a: name }), true);
      names.add(code);
    }
  return list.sort((a, b) => b.stop - a.stop);
}
// Faults of the pre-gates, and of the roads that go through them
function outside(G, say) {
  const { pregates, gates, half, rail, front, gate } = G,
    name = (i) => t("el pre-gate {n}", { n: i + 1 }),
    gateName = (i) => (gates.length > 1 ? t("la puerta {n}", { n: i + 1 }) : t("la puerta")),
    // The road of a gate, with its straight avenue when it has no other one
    roadOf = (g) =>
      g.way ? groundOf(g, 10) : [cornersOf([g.x - 10, front, g.x + 10, gate.fence])],
    share = (a, b) => common(a, b).length > 2,
    vias = [G.plan.gate, ...(G.plan.gates ?? [])].map((g) => g.via ?? []);
  for (const [i, node] of pregates.entries()) {
    const shape = controlGround(node),
      a = name(i),
      fault = (text, stop = true) => say({ kind: "pregates", index: i }, text, stop);
    if (shape.some(([x]) => Math.abs(x) > half + slack))
      fault(t("Fuera de la terminal: {a}", { a }));
    if (
      rail &&
      share(shape, cornersOf([Math.min(...rail.lineX) - 5, -1e5, Math.max(...rail.lineX) + 5, 0]))
    )
      fault(t("Se pisan: {a} y {b}", { a, b: t("las vías") }));
    for (const [k, other] of pregates.slice(0, i).entries())
      if (share(shape, controlGround(other))) fault(t("Se pisan: {a} y {b}", { a, b: name(k) }));
    for (const [k, g] of gates.entries()) {
      const b = gateName(k),
        own = vias[k].includes(i);
      if (share(shape, plazaOf(g))) fault(t("Se pisan: {a} y {b}", { a, b }));
      // The road of its own trucks is only a warning, so that the plans that had it still open.
      if (own ? g.way && treads(g, node) : roadOf(g).some((o) => share(shape, o)))
        fault(t("La carretera de {a} pisa {b}", { a: b, b: a }), !own);
    }
    if (!vias.some((via) => via.includes(i)))
      say({ kind: "pregates", index: i }, t("Ninguna puerta usa {a}", { a }), false);
  }
  for (const [i, g] of gates.entries()) {
    const at = i ? { kind: "gates", index: i - 1 } : { kind: "gate" };
    for (const [k, other] of gates.entries())
      if (k !== i && groundOf(g, 10).some((o) => sizeOf(common(o, plazaOf(other))) > 1))
        say(at, t("La carretera de {a} pisa {b}", { a: gateName(i), b: gateName(k) }), false);
    if (!g.blocked) continue;
    const [from, to] = g.blocked,
      a = from === undefined ? t("el puente") : name(from),
      b = to === undefined ? gateName(i) : name(to),
      // Its trucks go straight on, which stops the plan if one of its own pre-gates is there.
      over = vias[i].some((k) => share(controlGround(pregates[k]), roadOf(g)[0]));
    say(at, t("Los camiones no tienen sitio para girar entre {a} y {b}", { a, b }), over);
  }
}
// The quay of a ship of the plan, along a chain
export const quayOf = (G, ship) => G.quays.find((q) => q.index === ship.quay);
// Faults of a chain of quays: ships and cranes that do not fit along the quays or in the water
// between them, a quay that gets to the fence and a pier that is too narrow
function afloat(G, say) {
  const { plan } = G,
    // A ship of misfits() or conflicts() as a piece for `say`, found by its name
    ship = (s) => ({ kind: "ships", index: plan.ships.findIndex((o) => o.name === s.name) }),
    { narrow, corner } = conflicts(G.berths, G.parts);
  if (Math.min(...G.line.map((p) => p[1])) - strip(G.R) < G.gate.fence)
    say({ kind: "gate" }, t("El muelle llega hasta la valla"), true);
  for (const s of misfits(plan))
    say(ship(s), t("{a} no cabe en {b}", { a: s.name, b: phrase(quayOf(G, s).name) }), true);
  for (const [s, n] of narrow)
    say(
      ship(s),
      t("Dársena estrecha: a {a} le faltan {n} m para maniobrar", { a: s.name, n }),
      true,
    );
  for (const [a, b] of corner)
    say(ship(b), t("{a} y {b} se tocan en la esquina", { a: a.name, b: b.name }), true);
  for (const [index, n] of thin(G))
    say({ kind: "front", index }, t("Un muelle saliente necesita {n} m de ancho", { n }), true);
  // Its road goes on at every corner, so it has to fit between the quay and the side of the terminal.
  for (const { first, ends } of quayRoads(plan.front, G.R).slice(1))
    if (Math.abs(ends[0][0]) > G.half - 4 - G.R / 2 + slack)
      say(
        { kind: "front", index: first },
        t("Entre el muelle y el lado de la terminal hacen falta {n} m", { n: strip(G.R) + 4 }),
        true,
      );
}
// Stretches that leave less land behind them than what the quays and the roads of both sides take, as
// pairs of their index and the metres that they need.
function thin(G) {
  const list = G.stretches,
    deep = frontLimits.pier / 2,
    // Metres of a stretch that the corner with the next one takes, at that depth. Less than 0 when
    // the corner goes in
    lost = (i) =>
      list[i] && list[i + 1]
        ? deep * Math.tan((bend(list[i].dir, list[i + 1].dir) * Math.PI) / 4)
        : 0,
    out = [];
  for (const [i, { length }] of list.entries()) {
    const n = lost(i - 1) + lost(i);
    if (length < n - 0.01) out.push([i, Math.ceil(n - 0.01)]);
  }
  // Two that are not neighbours only come close when one of them goes back.
  if (out.length || list.every((s) => Math.abs(s.dir) < 2 && Number.isInteger(s.dir))) return out;
  const strips = quayShapes(G, deep).filter((s) => s.stretch >= 0);
  for (const a of strips)
    for (const b of strips)
      if (b.stretch - a.stretch > 1 && meet(a, b)) out.push([b.stretch, frontLimits.pier]);
  return out;
}
// Square metres of each thing, and the TEU of the blocks. `track` is in metres: the straight part
// of all the tracks.
export function surfaces(G) {
  const { plan } = G,
    // Square metres of a box
    size = ([a, b, c, d]) => (c - a) * (d - b),
    { h, v, o } = G.roads,
    // Square metres that a street shares with the ones that cross it. Of those at an angle only half
    // counts when the other one ends there, and none in an elbow, which takes as much outside.
    shared = (r) =>
      r.cross.reduce((sum, { width, point, road, elbow }) => {
        if (!point) return sum + width * r.width;
        if (!r.way || elbow || (road.way && road.index > r.index)) return sum;
        const ground = (r.width * road.width) / Math.abs(side(r.way, wayOf(road)));
        return sum + ground / ([r, road].some((o) => stops(o, placeOn(o, point))) ? 2 : 1);
      }, 0),
    crossings = [...h, ...o].reduce((sum, r) => sum + shared(r), 0);
  const out = {
    total: G.stretches
      ? 1e4 * G.area
      : plan.quay * -G.gate.fence + (G.side ? 45 * G.side.length : 0),
    roads: [...h, ...v, ...o].reduce((s, r) => s + (r.hi - r.lo) * r.width, 0) - crossings,
    blocks: Object.fromEntries(modes.map((m) => [m, { count: 0, area: 0, teu: 0 }])),
    zones: Object.fromEntries(zoneUses.map((u) => [u, { count: 0, area: 0 }])),
    track: G.rail ? G.rail.trackZ.length * Math.abs(G.rail.curve.x - G.rail.end) : 0,
  };
  for (const b of plan.blocks) {
    const sum = out.blocks[b.mode];
    sum.count++;
    sum.area += size(blockBox(b));
  }
  for (const b of G.blocks) out.blocks[b.mode].teu += capacity(b);
  for (const z of plan.zones) {
    out.zones[z.use].count++;
    out.zones[z.use].area += z.w * z.d;
  }
  return out;
}
// TEU with the block full: a 40 ft container, two TEU, for every 13 m, row and tier. Of the `extra`
// rows of a transfer area, the bays of reefers do not have the one with the stairs of their racks.
export const capacity = (b) => {
  const bays = b.bays?.length ?? Math.floor(b.w / 13),
    cold = b.face?.filter((f) => f !== undefined).length ?? 0,
    extra = b.extra ?? 0;
  return 2 * (bays * (b.rows + extra) - cold * (extra - (b.fore ?? 0))) * b.tiers;
};

// What the checks do with the first fault. Its text reaches the screen, so it comes translated.
const stop = (text) => {
  throw Error(text);
};
// A quay never crosses itself nor turns back on the spot, and it begins and ends at the sides of the
// terminal, with the land behind it.
export function checkFront({ front, quay, side }, fail = stop) {
  const { stretches: most, length } = frontLimits;
  if (
    side ||
    !Array.isArray(front) ||
    !front.length ||
    !front.every(
      (s) =>
        s &&
        Number.isFinite(s.dir) &&
        Math.abs(s.dir) <= 2 &&
        typeof s.berth === "boolean" &&
        (s.name === undefined || (typeof s.name === "string" && s.name.length <= 20)),
    ) ||
    !(Math.abs(widthOf(front) - quay) < 0.01)
  )
    fail(t("Formato de plano incorrecto."));
  if (front.length > most) fail(t("Caben {n} tramos de muelle.", { n: most }));
  if (
    !front.every(
      (s) => Number.isInteger(s.length) && s.length >= length[0] && s.length <= length[1],
    )
  )
    fail(t("Cada tramo de muelle debe medir entre {a} y {b} m.", { a: length[0], b: length[1] }));
  if ([front[0].dir, -front.at(-1).dir].some((d) => d >= 1 || d === -2))
    fail(t("El muelle no puede salirse por los lados de la terminal."));
  if (tangled(front)) fail(t("El muelle no puede volver sobre sí mismo."));
  if (!front.some((s) => s.berth)) fail(t("Hace falta al menos un tramo donde atracar."));
  const names = stretches(front, 16)
    .filter((q) => q.berth)
    .map((q) => q.name.toUpperCase());
  if (new Set(names).size < names.length) fail(t("Hay dos muelles con el mismo nombre."));
}
// Whether a chain turns right round at a corner, or the outline of its land crosses itself
function tangled(front) {
  if (front.some((s, i) => i && bend(front[i - 1].dir, s.dir) === -2)) return true;
  const line = outline(front),
    land = landOf(line, Math.min(...line.map((p) => p[1])) - 100),
    edges = land.map((p, i) => [p, land[(i + 1) % land.length]]);
  return edges.some((a, i) =>
    edges.some((b, k) => k > i + 1 && !(i === 0 && k === edges.length - 1) && crossed(a, b)),
  );
}
// Shape and limits of a drawn plan, both when it is opened and when the editor changes it
export function checkShape(p, fail = stop) {
  const L = drawLimits,
    // Truthy for an object, and not for a list or null
    object = (v) => v && typeof v === "object" && !Array.isArray(v),
    // Whether all of them are finite numbers. A missing one is not.
    real = (...v) => v.every(Number.isFinite),
    // A number between two limits, with 0.01 to spare for the rounding
    within = (v, [a, b]) => Number.isFinite(v) && v >= a - 0.01 && v <= b + 0.01,
    // The same for an integer
    whole = (v, range) => Number.isInteger(v) && within(v, range),
    // Truthy with a name of 20 letters at most that is not only spaces
    named = (v) => typeof v.name === "string" && v.name.trim() && v.name.length <= 20;
  const wrong = t("Formato de plano incorrecto.");
  if (
    ![p.roads, p.blocks, p.zones, p.ships].every((l) => Array.isArray(l) && l.every(object)) ||
    ![p.gate, p.rail].every(object) ||
    ![p.double, p.duo].every((v) => v === undefined || typeof v === "boolean") ||
    !soundFleet(p) ||
    !soundGate(p) ||
    !soundPregates(p.pregates, p.quay) ||
    !soundVia(p.gate.via, p.pregates?.length ?? 0) ||
    !soundExit(p.gate.exit, 0, p.gates?.length ?? 0)
  )
    fail(wrong);
  if ([p.roads, p.blocks, p.zones].some((l) => l.length > L.items))
    fail(t("Caben {n} piezas de cada clase.", { n: L.items }));
  // At an angle a chain does not measure whole metres across.
  if (!(p.front ? within : whole)(p.quay, L.quay))
    fail(t("El muelle debe medir entre {a} y {b} m.", { a: L.quay[0], b: L.quay[1] }));
  if (p.side && !within(p.side, L.side)) fail(wrong);
  if (p.front !== undefined) checkFront(p, fail);
  if (!within(62 - p.gate.z, L.depth))
    fail(t("El fondo debe medir entre {a} y {b} m.", { a: L.depth[0], b: L.depth[1] }));
  if (
    !within(p.road, L.width) ||
    !within(p.gate.x, [-p.quay, p.quay]) ||
    !whole(p.gate.lanes, limits.lanes)
  )
    fail(wrong);
  if (
    p.gates !== undefined &&
    !(
      Array.isArray(p.gates) &&
      p.gates.length <= L.gates &&
      p.gates.every(
        (g, i) =>
          object(g) &&
          soundExit(g.exit, i + 1, p.gates.length) &&
          within(g.x, [-p.quay, p.quay]) &&
          whole(g.lanes, limits.lanes) &&
          (g.type === undefined || otherTypes.includes(g.type)) &&
          soundPregate(g) &&
          soundVia(g.via, p.pregates?.length ?? 0),
      )
    )
  )
    fail(wrong);
  if (!whole(p.queue, [0, 3]) || !whole(p.rail.tracks, [0, yardTracks])) fail(wrong);
  if (p.rail.cranes !== undefined && !whole(p.rail.cranes, [1, yardCranes])) fail(wrong);
  if (p.rail.tracks && (!real(p.rail.z) || ![1, -1].includes(p.rail.dir))) fail(wrong);
  if (![p.rail.from, p.rail.to].every((v) => v === undefined) && !real(p.rail.from, p.rail.to))
    fail(wrong);
  if (p.back !== undefined && !(object(p.back) && real(p.back.x) && within(-p.back.z, L.depth)))
    fail(wrong);
  for (const r of p.roads)
    if (
      !real(r.from, r.to, r.x ?? r.z) ||
      (r.angle === undefined
        ? (r.x === undefined) === (r.z === undefined)
        : !real(r.x, r.z) || !within(r.angle, L.slope) || !(r.angle % 90)) ||
      r.to - r.from < 5 ||
      !within(r.width, L.width) ||
      ![undefined, 1, -1].includes(r.flow)
    )
      fail(t("Hay una calle no válida."));
  const long = [L.long[0] - slack, L.long[1]];
  for (const b of p.blocks)
    if (
      !named(b) ||
      !real(b.x, b.z) ||
      !within(b.w, long) ||
      !whole(b.rows, L.rows) ||
      !whole(b.tiers, L.tiers) ||
      ![1, -1].includes(b.dir) ||
      ![0, 1].includes(b.turn) ||
      !(b.angle === undefined || within(b.angle, L.skew)) ||
      !modes.includes(b.mode) ||
      !soundBlock(b, b.mode)
    )
      fail(t("Hay un bloque no válido."));
  for (const z of p.zones)
    if (
      !named(z) ||
      !real(z.x, z.z) ||
      !within(z.w, L.zone) ||
      !within(z.d, L.zone) ||
      !within(z.h, L.height) ||
      !zoneUses.includes(z.use) ||
      !(z.style === undefined || styles.includes(z.style)) ||
      !(z.access === undefined || accesses.includes(z.access))
    )
      fail(t("Hay una zona no válida."));
  if (!p.ships.every(named)) fail(t("Hay un nombre vacío o de más de 20 letras."));
}
