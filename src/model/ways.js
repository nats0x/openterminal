// Ways inside the terminal, from each zone that works with the yard and each plot of the belt to a
// street, and what the ground left over is for. Boxes are [x0, z0, x1, z1] in metres, and `d` is the
// side of a gate.
import { accessOf } from "./buildings.js";
import { boxOf, pieces, roadBox } from "./drawing.js";
import { aside } from "./gates.js";
import { common, cornersOf } from "./polygon.js";

export const wayWide = 7;
const least = 3.5; // the narrowest way, for a zone of 6 m
// From the edge of the lanes of a gate to the way of its belt, past the offices of the first one with
// the street of their staff
const beside = (G, d, gate) => {
  if (gate !== G.gate) return 14;
  return G.offices.includes(d) ? 84 : 71.7;
};

// Whether two boxes share more than a hair
export const meet = (a, b) =>
  Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.02 &&
  Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.02;
// The same for a wall, which has a `shape` inside its `box` when it is not square to the front
export const hits = (wall, box) =>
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
    own = rail?.side === d && !next ? rail : null;
  let b = inland - 3,
    lane = null;
  if (own?.yard) {
    // The rail yard has its service road.
    const z = own.trackZ.at(-1) - 9.3,
      ends = [own.end - own.dir * 6, own.curve.x - own.dir * 30],
      // From the end that is nearer to the gate
      [from, to] = own.dir === d ? ends : ends.reverse();
    lane = { z, from, to, wide: 4.2, made: true };
  } else if (inland < street - 3.5) {
    const z = inland - 4.5,
      // Along the tracks it leaves the way out of the gate, which narrows towards the yard.
      edge = width / 2 + ((G.R - width / 2) * Math.min(38, z - portal - 24)) / 38;
    lane = {
      z,
      from: x + d * (own ? Math.max(G.R, edge - 1) : width / 2 + beside(G, d, gate)),
      to: own ? own.curve.x : x + d * (until - 8),
      wide: wayWide,
    };
    b = inland - 9.5;
  }
  return b - a < 24 ? null : { d, a, b, until, lane, street, own };
}
// Way from the beginning of the road of a belt to the last street or, where that one does not get
// there, to the way out of the gate, from its side. Without that road, or by the tracks, it has none.
export function linkOf(G, d, gate, belt) {
  if (!belt?.lane || belt.own) return null;
  const { lane, street } = belt,
    at = lane.from,
    there = G.roads.h.map(roadBox).some(([a, b, c]) => {
      return a < at - 3 && c > at + 3 && Math.abs(b - street) < 0.01;
    });
  return [
    [at, lane.z + lane.wide / 2],
    ...(there
      ? [[at, street]]
      : [
          [at, street - 10],
          [gate.x + d * G.R, street - 10],
        ]),
  ];
}

// Nearest street straight ahead of x, z, as the point where the way meets it, or null when there is
// none or something stands in between
export function ahead([x, z], [dx, dz], wide, streets, walls) {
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
// counts as, `places` where it may leave along the sides that look to X and along the others, and `most`
// the width of the way.
function route(box, sides, places, streets, walls, most = wayWide) {
  let best = null;
  const [x, z] = [(box[0] + box[2]) / 2, (box[1] + box[3]) / 2];
  for (const [side, extra] of Object.entries(sides)) {
    const [dx, dz] = ways4[side],
      long = dx ? box[3] - box[1] : box[2] - box[0],
      wide = Math.min(most, long - 1);
    if (wide < Math.min(least, most)) continue;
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
const aisles = (d) => {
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

// Streets where the cranes and the trucks work, as boxes, with the way out of each gate
export function yardOf(G) {
  const list = [...G.roads.h, ...G.roads.v].map(roadBox),
    from = G.gate.portal + 62;
  for (const { x, rear, rearWidth } of G.gates)
    if (from < rear - rearWidth / 2) list.push([x - G.R, from, x + G.R, rear - rearWidth / 2]);
  return list;
}
// Way from a zone to the nearest of some streets, up to `most` metres wide, or null
export function zoneWay(z, streets, walls, most) {
  const box = boxOf(z);
  return route(
    box,
    exits(z),
    (long, across) => (z.use === "parking" && across ? aisles(long) : anywhere(long)),
    streets,
    walls.filter((o) => o.box.some((v, i) => Math.abs(v - box[i]) > 0.01)),
    most,
  );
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

// What some cuts leave of the stretch from a to b, as [from, to], in order. It drops what is under a step.
export function left(a, b, cuts) {
  const out = [];
  let from = a;
  for (const [u, v] of [...cuts].sort((p, q) => p[0] - q[0])) {
    if (u > from) out.push([from, Math.min(u, b)]);
    from = Math.max(from, v);
  }
  if (b > from) out.push([from, b]);
  return out.filter(([u, v]) => v - u > 0.6);
}
// What the ground of the staff leaves of a strip of parcels()
function besides(boxes, gx, d, [from, to, a, b, green]) {
  const cuts = boxes
    .filter(([, z0, , z1]) => z0 < b && z1 > a)
    .map(([x0, , x1]) => [d * (x0 - gx), d * (x1 - gx)].sort((p, q) => p - q))
    .map(([u, v]) => [u - 1, v + 1]);
  return left(from, to, cuts).map(([u, v]) => [u, v, a, b, green]);
}

// What gives access to all that stands inside and works with the yard. `staff` is what staffOf() gives,
// for the rest, and `belt` has the plots of the service belt with where they open, `entries` as [metres
// from the middle, width, depth]. Those that no street reaches stay out of the `belt` that it returns.
// Each way has what it is `of` and its `points`, the last one on the edge of a street, and `lanes` are
// the roads of the belts.
export function inside(G, belt, staff) {
  const { half } = G,
    { fence: F } = G.gate,
    out = 1e4, // beyond everything
    streets = yardOf(G),
    grounds = [...staff.grounds, ...staff.paths.flatMap(wayBoxes)].map((box) => ({ box })),
    solid = pieces(G).filter((p) => p.kind !== "roads"),
    walls = [
      ...solid,
      ...grounds,
      ...[
        [-out, -out, -half, out],
        [half, -out, out, out],
        [-out, -out, out, F],
      ].map((box) => ({ box })),
    ],
    list = [],
    lanes = [],
    lots = [],
    plots = [],
    count = { n: 0 };
  for (const [d, gate] of [-1, 1].flatMap((d) => gatesTo(G, d).map((gate) => [d, gate]))) {
    const { x: gx } = gate,
      w = gate.width / 2,
      street = gate.rear - gate.rearWidth / 2,
      side = beltOf(G, d, gate);
    if (!side) continue;
    const { a, b, until, lane, own: rail } = side,
      up = [0, 1],
      office = gate === G.gate && G.offices.includes(d),
      link = linkOf(G, d, gate, side),
      strips = [],
      own = [], // how far along the road of the belt the ways that come to it are
      // That road, which stops before the first street of the staff
      road = lane && [lane.from, lane.to].map((x) => d * (x - gx));
    if (road && !lane.made)
      for (const [x0, z0, x1, z1] of staff.grounds) {
        const near = d * ((d > 0 ? x0 : x1) - gx);
        if (Math.abs(lane.z - (z0 + z1) / 2) < (z1 - z0 + lane.wide) / 2 + 1 && near > road[0])
          road[1] = Math.min(road[1], near - 1);
      }
    // Its ground, as one more street
    const paved = () => {
      const [x0, x1] = road.map((u) => gx + d * u).sort((p, q) => p - q);
      return [x0, lane.z - lane.wide / 2, x1, lane.z + lane.wide / 2];
    };
    const open = Boolean(road) && road[1] - road[0] > 20,
      at = streets.length;
    if (open) streets.push(paved());
    // Its service road lies on the ground of the rail yard.
    const before =
      open && lane.made ? [...solid.filter((p) => p.kind !== "rail"), ...grounds] : walls;
    // The way inland from a place, or null
    const enter = (from, wide) => {
      const on = ahead(from, up, wide, streets, before);
      if (on && open && Math.abs(on.end[1] - lane.z + lane.wide / 2) < 0.01)
        own.push(d * (from[0] - gx) + wide / 2);
      return on;
    };
    let end = w + (office ? (link ? 88 : 80) : gate === G.gate ? 28 : 18),
      filling = office || gate !== G.gate; // whether nothing stands from there on
    for (const p of belt) {
      const u = d * (p.x - gx);
      if (p.d !== d || u < 0 || u > until) continue;
      const reached = p.entries.map(([v, wide]) => ahead([p.x + v, b], up, wide, streets, before)),
        shut = reached.some((on) => !on);
      // What the streets of the staff leave free before it
      if (filling && !shut) strips.push([end, u - 38, a, b, u - 38 - end < 60]);
      if (!filling || !shut) end = u + 38;
      filling = true;
      if (shut) continue;
      const gates = p.entries.map(([v, wide, deep]) => {
        const from = [p.x + v, b],
          { end } = enter(from, wide);
        list.push({ of: p.kind, d, wide, points: [from, end] });
        return { x: p.x + v, wide, deep, z: end[1] };
      });
      plots.push({ ...p, gates });
    }
    // The rest of the belt, up to the edge of the terminal or the curve of the tracks, which is a
    // circle around `curve`
    const turn = rail && d * (rail.curve.x - gx),
      // Tracks that turn away from the gate cross the belt before their curve.
      crossed = rail && rail.dir !== d;
    strips.push([
      end,
      crossed ? Math.min(...rail.lineX.map((x) => d * (x - gx))) - 5 : rail ? turn : until - 5,
      a,
      b,
    ]);
    if (rail) {
      const r = Math.min(...rail.radius) - 4,
        deep = Math.min(b, rail.curve.z + r * 0.6);
      strips.push([Math.max(end, crossed ? turn - r * 0.8 : turn), turn + r * 0.8, a, deep, true]);
    }
    // Between the zones that stand behind the last street
    if (lane && !rail) {
      const free = solid
        .filter((p) => p.kind === "zones" && p.box[1] < street && d * (p.box[0] - gx) > 0)
        .filter((p) => d * (p.box[0] - gx) < until)
        .map(({ box: [x0, , x1] }) => [d * (x0 - gx), d * (x1 - gx)].sort((p, q) => p - q))
        .sort((p, q) => p[0] - q[0]);
      let from = w + beside(G, d, gate) + 5;
      for (const [u, v] of [...free, [until - 1, 0]]) {
        strips.push([from, u - 4, lane.z + 6, street - 6]);
        from = v + 4;
      }
    }
    for (const strip of strips.flatMap((s) => besides(staff.grounds, gx, d, s)))
      for (const lot of parcels(gx, d, strip, count)) {
        // Past a street of the staff the ways of the belt go on to the last street.
        if (list.some((o) => wayBoxes(o).some((box) => meet(box, lot.box)))) continue;
        const reach = lot.box[2] - lot.box[0];
        // A garden has only grass, so it needs no way.
        for (const k of lot.kind === "garden" ? [] : [0, -0.2, 0.2, -0.36, 0.36]) {
          const from = [lot.x + k * reach, lot.b],
            on = enter(from, wayWide);
          if (!on) continue;
          lot.gate = from[0];
          list.push({ of: lot.kind, d, wide: wayWide, points: [from, on.end] });
          break;
        }
        if (lot.gate === undefined) lot.kind = "garden";
        lots.push(lot);
      }
    // The road of the belt ends where the last way leaves it. Without any there is no road.
    if (!open) continue;
    if (!lane.made) road[1] = own.length ? Math.max(...own) : road[0];
    if (road[1] - road[0] < 1) {
      streets.splice(at, 1);
      continue;
    }
    streets[at] = paved();
    lanes.push({ ...lane, from: gx + d * road[0], to: gx + d * road[1] });
    if (link) list.push({ of: "lane", d, wide: 6, points: link });
  }
  for (const [zone, z] of G.zones.entries()) {
    const way = accessOf(z) === "yard" && zoneWay(z, streets, walls);
    if (way) list.push({ of: z.use, zone, ...way });
  }
  return { belt: plots, lanes, lots, ways: list };
}
