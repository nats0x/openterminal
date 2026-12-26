// Ways inside the terminal, from each zone, office and plot of the belt to a street, and what the
// ground left over is for. Boxes are [x0, z0, x1, z1] in metres, and `d` is the side of a gate.
import { pieces, roadBox } from "./drawing.js";
import { aside } from "./gates.js";
import { common, cornersOf } from "./polygon.js";

export const wayWide = 7;
const least = 3.5; // the narrowest way, for a zone of 6 m
// From the edge of the lanes of a gate to the way of its offices, or of the belt when it has none, as
// all the gates but the first one
const beside = (G, gate) => (gate === G.gate ? 71.7 : 14);

// Whether two boxes share more than a hair
export const meet = (a, b) =>
  Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.02 &&
  Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.02;
// The same for a wall, which has a `shape` inside its `box` when it is not square to the front
const hits = (wall, box) =>
  meet(wall.box, box) && (!wall.shape || common(wall.shape, cornersOf(box)).length > 2);
// Ground of a way with its corners, one box for each straight part
export const wayBoxes = ({ points, wide }) =>
  points.slice(1).map(([x1, z1], i) => {
    const [x0, z0] = points[i],
      h = wide / 2,
      flat = z0 === z1,
      // It goes on to the outer edge of the part that it meets, and stops square at both ends.
      [a, b] = [i ? h : 0, i < points.length - 2 ? h : 0],
      s = Math.sign(flat ? x1 - x0 : z1 - z0);
    const [p, q] = flat
      ? [
          [x0 - s * a, z0 - h],
          [x1 + s * b, z0 + h],
        ]
      : [
          [x0 - h, z0 - s * a],
          [x0 + h, z1 + s * b],
        ];
    return [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])];
  });

// The first gate and the ones on the side `d` of it, from there outwards
export const gatesTo = (G, d) =>
  G.gates.filter((g) => g === G.gate || d * (g.x - G.gate.x) > 0).sort((p, q) => d * (p.x - q.x));
// The belt between the fence and the yard on one side of a gate, up to the next one or to the side of
// the terminal, which is `until` metres away: from Z = a to b, and `lane`, the road along its inner
// edge, where the last street is not there. It is null when there is no belt.
export function beltOf(G, d, gate = G.gate) {
  const { rail } = G,
    { x, width, fence, portal } = gate,
    list = gatesTo(G, d),
    next = list[list.indexOf(gate) + 1],
    until = Math.min(G.reach(d, x), next ? d * (next.x - x) - next.width / 2 - aside : Infinity),
    inland = G.inland(d, gate),
    street = gate.rear - gate.rearWidth / 2,
    a = fence + 8,
    own = rail?.dir === d && !next ? rail : null;
  let b = inland - 3,
    lane = null;
  if (own?.yard) {
    // The rail yard has its service road.
    const z = own.trackZ.at(-1) - 9.3;
    lane = { z, from: own.end - d * 6, to: own.curve.x - d * 30, wide: 4.2, made: true };
  } else if (inland < street - 3.5) {
    const z = inland - 4.5,
      // Along the tracks it leaves the way out of the gate, which narrows towards the yard.
      edge = width / 2 + ((G.R - width / 2) * Math.min(38, z - portal - 24)) / 38;
    lane = {
      z,
      from: x + d * (own ? Math.max(G.R, edge - 1) : width / 2 + beside(G, gate)),
      to: own ? own.curve.x : x + d * (until - 8),
      wide: wayWide,
    };
    b = inland - 9.5;
  }
  return b - a < 24 ? null : { d, a, b, until, lane, street, own };
}

// Nearest street straight ahead of x, z, as the point where the way meets it, or null when there is
// none or something stands in between
function ahead([x, z], [dx, dz], wide, streets, walls) {
  const h = wide / 2,
    [u, v, s] = dx ? [z, x, dx] : [x, z, dz],
    [lo, hi] = dx ? [1, 0] : [0, 1]; // places in a box of the edges across it and along it
  let far = Infinity;
  for (const r of streets) {
    if (r[lo] > u - h + 0.01 || r[lo + 2] < u + h - 0.01) continue;
    const t = (r[s > 0 ? hi : hi + 2] - v) * s;
    if (t > -0.01) far = Math.min(far, t);
  }
  if (far === Infinity) return null;
  const end = [x + dx * far, z + dz * far],
    box = [
      Math.min(x, end[0]) - (dx ? 0 : h),
      Math.min(z, end[1]) - (dx ? h : 0),
      Math.max(x, end[0]) + (dx ? 0 : h),
      Math.max(z, end[1]) + (dx ? h : 0),
    ];
  return walls.some((w) => hits(w, box)) ? null : { end, far };
}
const ways4 = { front: [0, 1], back: [0, -1], right: [1, 0], left: [-1, 0] };
// Shortest way out of a box, straight or with one bend. `sides` gives how many metres more each side
// counts as, and `places` where it may leave along the sides that look to X and along the others.
function route(box, sides, places, streets, walls) {
  let best = null;
  const [x, z] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  for (const [side, extra] of Object.entries(sides)) {
    const [dx, dz] = ways4[side],
      long = dx ? box[3] - box[1] : box[2] - box[0],
      wide = Math.min(wayWide, long - 1);
    if (wide < least) continue;
    for (const u of places(long, dx !== 0)) {
      if (Math.abs(u) + wide / 2 > long / 2) continue;
      const from = dx ? [dx > 0 ? box[2] : box[0], z + u] : [x + u, dz > 0 ? box[3] : box[1]],
        // Keeps the shortest one
        keep = (points, cost) => {
          if (!best || cost < best.cost) best = { points, wide, cost };
        },
        more = extra + 0.15 * Math.abs(u);
      if (best && more >= best.cost) continue;
      const straight = ahead(from, [dx, dz], wide, streets, walls);
      if (straight) keep([from, straight.end], more + straight.far);
      for (const out of [wide / 2 + 0.6, 9, 15, 24]) {
        if (best && more + 15 + out >= best.cost) break;
        const turn = [from[0] + dx * out, from[1] + dz * out],
          h = wide / 2,
          first = wayBoxes({ points: [from, [turn[0] + dx * h, turn[1] + dz * h]], wide })[0];
        if (walls.some((w) => hits(w, first))) break;
        for (const s of [-1, 1]) {
          const on = ahead(turn, dx ? [0, s] : [s, 0], wide, streets, [...walls, { box }]);
          if (on) keep([from, turn, on.end], more + 15 + out + on.far);
        }
      }
    }
  }
  return best && { points: best.points, wide: best.wide };
}
// Along a side of so many metres: its middle and then further out
const anywhere = (long) => [0, 0.2, -0.2, 0.36, -0.36].map((k) => k * long);
// Middles of the aisles of a car park, `d` metres deep
export const aisles = (d) => {
  const n = Math.floor(Math.max(d - 1, 17) / 17);
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * 17);
};
// How a zone opens: a building by its front, which it turns to the right when it is deeper than wide,
// and the rest by the end of its aisles
function exits({ use, w, d }) {
  if (use === "building")
    return d > w * 1.15
      ? { right: 0, front: 30, back: 30, left: 60 }
      : { front: 0, right: 30, left: 30, back: 60 };
  if (use === "parking" || use === "apron") return { right: 0, left: 0, front: 25, back: 25 };
  return { front: 0, right: 0, left: 0, back: 0 };
}

const uses = ["trailers", "solar", "pond", "stock", "garden"];
// Lots for a strip of ground between two distances from the gate and from Z = a to b. A `green` one only
// takes gardens. `count` goes on from one strip to the next, so that two alike are far from each other.
function parcels(gx, d, [from, to, a, b, green], count) {
  const long = to - from,
    n = Math.max(1, Math.round(long / 150));
  if (long < 7 || b - a < 5) return [];
  return Array.from({ length: n }, (_, i) => {
    const [u, v] = [from + (long * i) / n + 1, from + (long * (i + 1)) / n - 1],
      x = gx + (d * (u + v)) / 2,
      small = green || v - u < 40 || b - a < 34;
    return {
      kind: small ? "garden" : uses[count.n++ % uses.length],
      d,
      x,
      a,
      b,
      box: [x - (v - u) / 2, a, x + (v - u) / 2, b],
    };
  });
}

// What gives access to all that stands inside. `belt` has the plots of the service belt with where
// they open, `entries` as [metres from the middle, width, depth]. Those that no street reaches stay
// out of the `belt` that it returns. Each way has what it is `of` and its `points`, the last one on
// the edge of a street, and `lanes` are the roads of the belts.
export function inside(G, belt) {
  const { half, R } = G,
    { x: main, portal: P, fence: F } = G.gate,
    out = 1e4, // beyond everything
    streets = [...G.roads.h, ...G.roads.v].map(roadBox),
    solid = pieces(G).filter((p) => p.kind !== "roads"),
    walls = [
      ...solid,
      ...[
        [-out, -out, -half, out],
        [half, -out, out, out],
        [-out, -out, out, F],
        ...G.offices.map((d) => {
          const x = main + d * (G.gate.width / 2 + 38);
          return [x - 30.5, P - 53, x + 30.5, P + 28];
        }),
      ].map((box) => ({ box })),
    ],
    list = [],
    lanes = [],
    lots = [],
    plots = [],
    count = { n: 0 };
  // The way out of each gate
  for (const { x, rear, rearWidth } of G.gates)
    if (P + 62 < rear - rearWidth / 2) streets.push([x - R, P + 62, x + R, rear - rearWidth / 2]);
  for (const [d, gate] of [-1, 1].flatMap((d) => gatesTo(G, d).map((gate) => [d, gate]))) {
    const { x: gx } = gate,
      w = gate.width / 2,
      street = gate.rear - gate.rearWidth / 2,
      side = beltOf(G, d, gate),
      office = gate === G.gate && G.offices.includes(d),
      at = gx + d * (w + beside(G, gate));
    const lane = side?.lane,
      own = [];
    if (lane) {
      const [x0, x1] = [lane.from, lane.to].sort((p, q) => p - q);
      if (x1 - x0 > 20) {
        lanes.push(lane);
        streets.push([x0, lane.z - lane.wide / 2, x1, lane.z + lane.wide / 2]);
      }
    }
    // The end of a way that comes down at `at`: on the last street or, where it does not get there, on
    // the way out of the gate, from its side
    const [x0, x1] = [at - 3, at + 3],
      there = streets.some((s) => s[0] < x0 && s[2] > x1 && Math.abs(s[1] - street) < 0.01),
      home = there
        ? [[at, street]]
        : [
            [at, street - 10],
            [gx + d * G.R, street - 10],
          ];
    // Along the outer side of the offices, to their car parks on the side of the fence and of the yard
    const top = lane && !side.own ? null : lane;
    if (office) {
      const x0 = gx + d * (w + 38);
      list.push({
        of: "office",
        d,
        wide: 6,
        points: [
          [x0 + d * 27, P - 46.4],
          [at, P - 46.4],
          ...(top ? [[at, top.z - top.wide / 2]] : home),
        ],
      });
    } else if (lane && !side.own)
      list.push({
        of: "lane",
        d,
        wide: 6,
        points: [[at, lane.z + lane.wide / 2], ...home],
      });
    if (!side) continue;
    const { a, b, until } = side,
      up = [0, 1],
      // Its service road lies on the ground of the rail yard.
      before = lane?.made ? solid.filter((p) => p.kind !== "rail") : walls;
    let end = w + (office ? 75 : gate === G.gate ? 28 : 18);
    for (const p of belt) {
      if (p.d !== d || d * (p.x - gx) < 0 || d * (p.x - gx) > until) continue;
      const gates = p.entries.map(([u, wide, deep]) => {
        const on = ahead([p.x + u, b], up, wide, streets, before);
        return on && { x: p.x + u, wide, deep, z: on.end[1] };
      });
      end = d * (p.x - gx) + 38;
      if (gates.some((g) => !g)) continue;
      plots.push({ ...p, gates });
      for (const g of gates) {
        own.push(g.x + (d * g.wide) / 2);
        list.push({
          of: p.kind,
          d,
          wide: g.wide,
          points: [
            [g.x, b],
            [g.x, g.z],
          ],
        });
      }
    }
    // The rest of the belt, up to the edge of the terminal or the curve of the tracks, which is a
    // circle around `curve`
    const { own: rail } = side,
      turn = rail && d * (rail.curve.x - gx),
      strips = [[end, rail ? turn : until - 5, a, b]];
    if (rail) {
      const r = Math.min(...rail.radius) - 4,
        deep = Math.min(b, rail.curve.z + r * 0.6);
      strips.push([Math.max(end, turn), turn + r * 0.8, a, deep, true]);
    }
    // Between the zones that stand behind the last street
    if (lane && !rail) {
      const free = solid
        .filter((p) => p.kind === "zones" && p.box[1] < street && d * (p.box[0] - gx) > 0)
        .filter((p) => d * (p.box[0] - gx) < until)
        .map(({ box: [x0, , x1] }) => [d * (x0 - gx), d * (x1 - gx)].sort((p, q) => p - q))
        .sort((p, q) => p[0] - q[0]);
      let from = w + beside(G, gate) + 5;
      for (const [u, v] of [...free, [until - 1, 0]]) {
        strips.push([from, u - 4, lane.z + 6, street - 6]);
        from = v + 4;
      }
    }
    for (const strip of strips)
      for (const lot of parcels(gx, d, strip, count)) {
        const reach = lot.box[2] - lot.box[0];
        // A garden has only grass, so it needs no way.
        for (const k of lot.kind === "garden" ? [] : [0, -0.2, 0.2, -0.36, 0.36]) {
          const from = [lot.x + k * reach, lot.b],
            on = ahead(from, up, wayWide, streets, before);
          if (!on) continue;
          lot.gate = from[0];
          own.push(from[0] + (d * wayWide) / 2);
          list.push({ of: lot.kind, d, wide: wayWide, points: [from, on.end] });
          break;
        }
        if (lot.gate === undefined) lot.kind = "garden";
        lots.push(lot);
      }
    // The road of the belt ends where the last one leaves it.
    if (lanes.at(-1) === lane && lane && !lane.made)
      lane.to = own.length ? d * Math.max(...own.map((x) => d * x)) : lane.from;
  }
  for (const [index, z] of G.zones.entries()) {
    const box = [z.x - z.w / 2, z.z - z.d / 2, z.x + z.w / 2, z.z + z.d / 2],
      places = (long, across) => (z.use === "parking" && across ? aisles(long) : anywhere(long)),
      way = route(
        box,
        exits(z),
        places,
        streets,
        walls.filter((o) => o.box.some((v, i) => Math.abs(v - box[i]) > 0.01)),
      );
    if (way) list.push({ of: z.use, zone: index, ...way });
  }
  return { belt: plots, lanes, lots, ways: list };
}
