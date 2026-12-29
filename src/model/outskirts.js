// What there is around a terminal and no plan says: the plots of the port area, along the frontage
// road, by the shore and inside the fence, the ways to all of it, and what is moored by the city.
import { besides, farFrom, groundOf, plazaOf, ring } from "./circuit.js";
import { spots } from "./gates.js";
import { noise } from "./noise.js";
import { common, cornersOf, frameOf } from "./polygon.js";
import { staffOf } from "./staff.js";
import { circle, viaductOf } from "./viaduct.js";
import { beltOf, gatesTo, inside, meet } from "./ways.js";

// In the order in which they come, so that two alike are far from each other
const roadKinds = [
    "docks",
    "tanks",
    "cold",
    "silos",
    "cars",
    "brick",
    "hub",
    "bulk",
    "offices",
    "timber",
    "isotanks",
    "stop",
  ],
  shoreKinds = ["boatyard", "solar", "market", "sports", "gravel", "sailing", "water", "garden"],
  beltKinds = [
    "workshop",
    "empties",
    "inspection",
    "stop",
    "substation",
    "fire",
    "vehicles",
    "project",
    "domes",
    "laboratory",
    "steel",
    "battery",
  ];

// Where each plot opens to its road: metres from its middle to the middle of each way in, looking from
// the road the way that its drawing has, how wide it is and how far in it stays clear. The third one is
// a function of the depth in the belt, where some buildings stand by the fence.
export const entries = {
  docks: [
    [22.5, 7, 14],
    [-27, 6.5, 5.5],
  ],
  tanks: [
    [-4, 6.5, 11.5],
    [27, 6.5, 11.5],
  ],
  cold: [
    [-24.5, 6.5, 17],
    [26.5, 6.5, 14.5],
  ],
  silos: [
    [4, 7, 8.5],
    [21, 7, 26],
  ],
  cars: [
    [12, 7, 12.5],
    [-24, 7, 12.5],
  ],
  brick: [
    [13.5, 7, 15.5],
    [-14.5, 7, 15.5],
  ],
  hub: [
    [-27.5, 6, 14.5],
    [5, 7, 20.5],
  ],
  bulk: [
    [-7, 7, 3.5],
    [19, 7, 17.5],
  ],
  offices: [[-19, 6.5, 14.5]],
  timber: [
    [-8, 6.5, 22.5],
    [17, 6.5, 12.5],
  ],
  isotanks: [
    [-6, 7, 19.5],
    [13.5, 6.5, 28.5],
  ],
  stop: [
    [-23.5, 6.5, 14.5],
    [0, 6, 30.5],
  ],
  authority: [[-16.5, 6, 14.5]],
  boatyard: [[1.5, 6.5, 21.5]],
  solar: [[27, 5, 4.5]],
  market: [
    [-26, 6.5, 13.5],
    [0, 6, 18.5],
  ],
  sports: [[27, 5.5, 5.5]],
  gravel: [[13, 6.5, 13.5]],
  sailing: [[-24.5, 6, 13.5]],
  water: [[13.5, 5, 15.5]],
  garden: [[2, 5.5, 4.5]],
  waiting: [
    [-22, 7, 12],
    [22, 7, 12],
  ],
};
export const beltEntries = {
  workshop: (deep) => [[24, 6, Math.min(22, deep - 43)]],
  empties: () => [[0, 8, 11]],
  inspection: () => [
    [-14, 7, 20],
    [20, 6, 16],
  ],
  stop: () => [[0, 7, 28]],
  substation: () => [[-5, 7, 15.5]],
  fire: (deep) => [[-24, 6, deep > 78 ? deep - 34 : 19]],
  vehicles: (deep) => [[25, 6, deep - 31]],
  project: (deep) => [[3, 8, deep - 47]],
  domes: () => [[12.5, 6, 17]],
  laboratory: (deep) => [[0, 6, deep - 51]],
  steel: () => [[17.4, 5.4, 24]],
  battery: (deep) => [[-1, 7, deep - 44]],
};
export const roadHalf = 5.5; // of the frontage road
export const pavement = 3; // on both sides of it
const edge = roadHalf + pavement; // from its middle to the plots
const beyond = 200; // metres of ground past the tracks from which the road goes on over them

// Ground of a plot of the belt, from Z = a to b
const plotAt = (x, a, b) => [x - 35, a, x + 35, b];
// Metres on each side of the city, which is centred on `cx` and `wide` metres long. It goes on past the end of
// the viaduct, where the cruise ship moors.
export function cityOf(G) {
  const cx = G.gate.bridge * 0.4,
    wide = Math.max(1500, G.plan.quay * 1.9),
    more = Math.max(0, (viaductOf(G)?.x ?? -1e5) + 340 - cx - wide / 2);
  return { cx: cx + more / 2, wide: wide + more };
}
// Whether a place is on the yard that goes further back than the fence, or less than so many metres from it
export const onWing = ({ wing }, x, z, by) =>
  Boolean(wing) && x > wing[0] - by && x < wing[2] + by && z > wing[1] - by;
// What there is around a terminal: above all lists of plots, each with its `kind`, its middle x, z, its
// `box`, [x0, z0, x1, z1], and its `gates`, with the x of each way in, how wide it is, the z of the edge of
// the road and how `deep` it goes from the edge of the plot.
export function outskirts(G) {
  const { bridge: gx } = G.gate,
    { rail, front, bridges, shore: S, city: C } = G,
    left = -G.half - 14,
    right = G.half + 14 + (G.side ? 45 : 0),
    track = rail && [Math.min(...rail.lineX) - 5, Math.max(...rail.lineX) + 5],
    onTrack = (x, m) => track && x > track[0] - m && x < track[1] + m,
    // Whether x is less than so many metres from any avenue
    near = (x, by) => bridges.some((u) => Math.abs(x - u) < by),
    // The trees beside a gate take 40 m. The places of the plots keep them free by the first one.
    grove = (x) =>
      G.gates.some((g) => Math.abs(x - g.bridge) < g.width / 2 + (g === G.gate ? 40 : 40 + 31)),
    // The ways of the trucks with their verges, and where they wait beside the pre-gates
    ways = G.gates.flatMap((g) => groundOf(g, 13.5)),
    waits = waitsOf(
      G,
      ways,
      [left, front + edge, right, G.gate.fence],
      (x, m) => onTrack(x, m) || onWing(G, x, 0, m),
    ),
    full = [...ways, ...waits.map((w) => w.shape)];
  const road = [],
    byShore = [],
    belt = [],
    viaduct = viaductOf(G),
    // Where the road has to end on the right: the circle of the viaduct, the edge of the land or, with little
    // ground past them, the tracks
    crossed = track && track[0] > gx && right - track[1] > beyond,
    last =
      viaduct?.turn ?? (track && track[0] > gx && !crossed ? track[0] - 4 : right) - circle - 6,
    ends = last - circle - 2;
  // Where a street of the staff may come out to the road, between the avenues
  const stops = [...bridges, ...(crossed ? [(track[0] + track[1]) / 2] : [])].toSorted(
      (a, b) => a - b,
    ),
    staff = staffOf(
      G,
      [left, ...stops.map((x) => x + 10)].flatMap((a, i) => {
        const b = (stops[i] ?? last - circle + 10) - 10;
        return b - a < 30 ? [] : [[a + pavement, front - roadHalf, b - pavement, front + roadHalf]];
      }),
      waits.map((w) => w.shape),
    ),
    // Whether a street of the staff or the trucks of a pre-gate take any of a box
    taken = (box) =>
      staff.boxes.some((o) => meet(o, box)) ||
      full.some((shape) => common(shape, cornersOf(box)).length > 2);
  // Ways in of a plot whose front is on the side of `s`, towards +Z or -Z
  const gates = (kind, x, s) =>
    entries[kind].map(([u, wide, deep]) => ({ x: x + s * u, wide, deep, z: front - s * roadHalf }));
  for (const d of [-1, 1]) {
    const a = d < 0 ? left + 10 : gx + 10,
      b = d < 0 ? gx - 10 : ends - 3;
    if (b - a < 30) continue;
    // The first of the other side is another one.
    let i = d < 0 ? 0 : 6;
    for (let x = d < 0 ? b - 48 : a + 48; x > a + 28 && x < b - 28; x += d * 66) {
      if (grove(x) || onTrack(x, 34)) continue;
      const z = front + 43,
        box = [x - 31, front + edge, x + 31, z + 25];
      if (taken(box)) {
        x -= d * 62; // the next one to try is 4 m further on
        continue;
      }
      const kind = roadKinds[i++ % roadKinds.length];
      road.push({ kind, x, z, box, gates: gates(kind, x, -1) });
    }
  }
  let k = 0;
  for (const d of [1, -1])
    for (let x = gx + d * 66; x > left + 34 && x < ends - 31; x += d * 70) {
      // Clear of the hill of the tunnel and of the other avenues
      if (onTrack(x, 52) || near(x, 60)) continue;
      const kind = k ? shoreKinds[(k - 1) % shoreKinds.length] : "authority";
      byShore.push({
        kind,
        x,
        z: S + 34,
        box: [x - 31, S + 1, x + 31, front - edge],
        gates: gates(kind, x, 1),
      });
      k++;
    }
  // The plot beside a pre-gate, on the side of the lanes that come, is where its trucks wait.
  for (const { bridge } of G.gates.filter((g) => g.pregate)) {
    const by = byShore
      .filter((p) => p.x < bridge && bridge - p.x < 140)
      .reduce((a, p) => (a?.x > p.x ? a : p), null);
    if (by) Object.assign(by, { kind: "waiting", gates: gates("waiting", by.x, 1) });
  }
  k = 0;
  for (const [d, gate] of [-1, 1].flatMap((d) => gatesTo(G, d).map((gate) => [d, gate]))) {
    const side = beltOf(G, d, gate);
    if (!side) continue;
    const { a, b, until } = side,
      // Past the offices of the first gate, or past its exchange. The others have none.
      past = gate !== G.gate ? 53 : G.exchange?.d === d ? spots.far + 36 : 110;
    for (let u = gate.width / 2 + past; u + 36 < until; u += 76) {
      // Past the next street of the staff
      while (u + 36 < until && taken(plotAt(gate.x + d * u, a, b))) u += 4;
      if (u + 36 >= until) break;
      const x = gate.x + d * u;
      // The deepest plot takes 62 m, more than what some drawings leave
      if (b - a < 62 || (rail && onTrack(x, rail.radius[0] + 34))) break;
      const kind = beltKinds[k++ % beltKinds.length];
      belt.push({
        kind,
        d,
        entries: beltEntries[kind](b - a),
        x,
        a,
        b,
        z: (a + b) / 2,
        box: plotAt(x, a, b),
      });
    }
  }
  // The ship keeps to the side of the open sea, past every bridge and the viaduct.
  const { cx, wide } = cityOf(G),
    sides = [cx - wide / 2 + 20, cx + wide / 2 - 60],
    long = 118,
    from = Math.max(Math.max(...bridges) + 88, (viaduct?.x ?? -1e5) + 40) + long,
    cruise =
      from + long < sides[1] ? { x: from, box: [from - long, C, from + long, C + 42] } : null,
    places = [gx - 118, gx - 190, gx + 118, gx - 270],
    fits = (x) =>
      x - 60 > sides[0] &&
      x + 60 < sides[1] &&
      !near(x, 98) &&
      !(viaduct && Math.abs(x - viaduct.x) < 80) &&
      !(cruise && x + 60 > cruise.box[0] - 10 && x - 60 < cruise.box[2] + 10),
    at = places.find(fits),
    marina = at === undefined ? null : { x: at, box: [at - 58, C, at + 58, C + 56] };
  // The road goes past the last avenue only when something there needs it, and then with room for its circle.
  const reached = Math.max(
      ...[...road, ...byShore].map((p) => p.box[2]),
      ...staff.mouths.map((x) => x + 8),
    ),
    avenue = Math.max(...bridges),
    turn =
      viaduct?.turn ??
      (reached > avenue
        ? Math.min(last, Math.max(reached + 4, avenue + 40) + circle)
        : Number.POSITIVE_INFINITY);
  // Whether a place is on the way of some trucks, up to `by` metres from its edge, or where they wait
  const lines = G.gates
      .filter((g) => g.way)
      .map((g) => g.way.flat())
      .map((line) => ({ line, box: frameOf(line.map((p) => [p.x, p.z])) })),
    rings = G.gates.flatMap((g) => g.ring ?? []),
    onWay = (x, z, by = 5) => {
      const m = 10 + by;
      return (
        rings.some((o) => Math.hypot(x - o.x, z - o.z) < ring.edge + by) ||
        lines.some(
          ({ line, box: [a, b, c, d] }) =>
            x > a - m && x < c + m && z > b - m && z < d + m && farFrom(line, x, z) < m,
        ) ||
        waits.some((w) => Math.hypot(x - w.x, z - w.z) < 42)
      );
    },
    // Whether it is on the ground before the lanes of a gate, or by a straight avenue
    byGate = (x, z) =>
      G.gates.some(
        (g) => Math.abs(x - g.x) < (z > g.portal - 128 ? g.width / 2 + 12 : g.way ? 0 : 16),
      ),
    woods =
      lines.length || G.wing
        ? woodsOf(
            G,
            (x, z) =>
              onWay(x, z, 9) ||
              onTrack(x, 9) ||
              byGate(x, z) ||
              onWing(G, x, z, 5) ||
              // The rows of trees on both sides of a straight avenue
              G.gates.some((g) => !g.way && Math.abs(x - g.x) < g.width / 2 + 46),
          )
        : [];
  // `turn` is the X of the middle of the circle where the frontage road ends, on the right, or Infinity when
  // it ends at the last avenue. On the left it goes on. `cruise` and `marina`, by the city, are null without room.
  return {
    ...{ road, shore: byShore, waits, onWay, byGate, woods, turn, viaduct, cruise, marina, staff },
    ...inside(G, belt, staff),
  };
}
// Places [x, z] of the trees on the grass that far pre-gates leave between the plots and the fence, in clumps
// with clearings
function woodsOf({ half, front, gate: { fence } }, busy) {
  const list = [];
  // From the fence, so that a pre-gate that goes further away leaves the trees where they were
  for (let x = 16 - half; x < half - 16; x += 11)
    for (let z = fence - 23; z > front + 78; z -= 11) {
      if (Math.sin(x / 43 + 1.3) * Math.cos(z / 37) + 0.6 * Math.sin((x + z) / 59) < 0.25) continue;
      const [u, w] = [x, z].map((v, k) => v + 7 * (noise("bosque", k, x, z) - 0.5));
      if (!busy(u, w)) list.push([u, w]);
    }
  return list;
}
const deep = [28.9, 21.5]; // metres of the ground where trucks wait from its middle, to the back and front
// That ground beside each pre-gate with a way, on the side of the lanes that come and as far before it as it
// fits, if it does: its middle x, z, its `shape` and the `angle` that turns its front to the road. `ways` is
// the ground of all the ways, and the box goes from the road of the port to the fence.
function waitsOf({ pregates, gates }, ways, [x0, z0, x1, z1], onTrack) {
  const out = [];
  for (const node of pregates) {
    if (!node.gates.length) continue;
    const [a0, b0] = node.h,
      middle = 14 + deep[1];
    for (const u of [-34, -24, -14, -4, 6, 16, 26]) {
      const shape = [
          [14, u - 29],
          [14, u + 29],
          [middle + deep[0], u + 29],
          [middle + deep[0], u - 29],
        ].map(([v, along]) => besides(node, v, along)),
        free = shape.every(
          ([a, b]) => a > x0 + 6 && a < x1 - 6 && b > z0 + 3 && b < z1 - 8 && !onTrack(a, 8),
        ),
        // The ground before the lanes of a gate
        plazas = gates.map((g) => plazaOf({ ...g, width: g.width + 16 }));
      if (!free) continue;
      if ([...ways, ...plazas, ...out.map((o) => o.shape)].some((o) => common(o, shape).length > 2))
        continue;
      const [x, z] = besides(node, middle, u);
      out.push({ x, z, angle: Math.atan2(b0, -a0), shape });
      break;
    }
  }
  return out;
}
