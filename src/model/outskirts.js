// What there is around a terminal and no plan says: the plots of the port area, along the frontage
// road, by the shore and inside the fence, the ways to all of it, and what is moored by the city.
import { spots } from "./gates.js";
import { staffOf } from "./staff.js";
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
export const circle = 13; // radius of the place to turn at its end

// Ground of a plot of the belt, from Z = a to b
const plotAt = (x, a, b) => [x - 35, a, x + 35, b];
// Metres on each side of the city, which is centred on `cx` and `wide` metres long
export const cityOf = (G) => ({
  cx: G.gate.x * 0.4,
  wide: Math.max(1500, G.plan.quay * 1.9),
});
// Lists of plots, each with its `kind`, its middle x, z, its `box`, [x0, z0, x1, z1], and its `gates`,
// with the x of each way in, how wide it is, the z of the edge of the road and how `deep` it goes from
// the edge of the plot. Those of the belt go from `a`, by the fence, to `b`. `turn` is the X of the
// middle of the circle where the frontage road ends, on the right. On the left it goes on. `cruise` and
// `marina`, by the city, are null without room. `staff` has the streets of the staff, as staffOf()
// gives them, and the rest is what inside() gives.
export function outskirts(G) {
  const { x: gx, fence: F } = G.gate,
    { rail, shore: S, city: C } = G,
    left = -G.half - 14,
    right = G.half + 14 + (G.side ? 45 : 0),
    front = F - 86,
    track = rail && [Math.min(...rail.lineX) - 5, Math.max(...rail.lineX) + 5],
    onTrack = (x, m) => track && x > track[0] - m && x < track[1] + m,
    // Whether x is less than so many metres from the avenue of any gate
    near = (x, by) => G.gates.some((g) => Math.abs(x - g.x) < by),
    // The trees beside a gate take 40 m. The places of the plots keep them free by the first one.
    grove = (x) =>
      G.gates.some((g) => Math.abs(x - g.x) < g.width / 2 + (g === G.gate ? 40 : 40 + 31));
  const road = [],
    byShore = [],
    belt = [],
    // Where the road has to end on the right: the edge of the land, or the hill of the tunnel
    last = (track && track[0] > gx ? track[0] - 4 : right) - circle - 6,
    ends = last - circle - 2;
  // Where a street of the staff may come out to the road, between the avenues
  const avenues = G.gates.map((g) => g.x).sort((a, b) => a - b),
    staff = staffOf(
      G,
      [left, ...avenues.map((x) => x + 10)].flatMap((a, i) => {
        const b = (avenues[i] ?? last - circle + 10) - 10;
        return b - a < 30
          ? []
          : [[a + pavement, G.front - roadHalf, b - pavement, G.front + roadHalf]];
      }),
    ),
    taken = (box) => staff.boxes.some((o) => meet(o, box));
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
  for (const g of G.gates.filter((g) => g.pregate)) {
    const by = byShore
      .filter((p) => p.x < g.x && g.x - p.x < 140)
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
  // The ship keeps to the side of the open sea, past every bridge.
  const { cx, wide } = cityOf(G),
    sides = [cx - wide / 2 + 20, cx + wide / 2 - 60],
    long = 118,
    from = Math.max(...G.gates.map((g) => g.x)) + 88 + long,
    cruise =
      from + long < sides[1] ? { x: from, box: [from - long, C, from + long, C + 42] } : null,
    places = [gx - 118, gx - 190, gx + 118, gx - 270],
    fits = (x) =>
      x - 60 > sides[0] &&
      x + 60 < sides[1] &&
      !near(x, 98) &&
      !(cruise && x + 60 > cruise.box[0] - 10 && x - 60 < cruise.box[2] + 10),
    at = places.find(fits),
    marina = at === undefined ? null : { x: at, box: [at - 58, C, at + 58, C + 56] };
  // The road goes at least past the avenue of the last gate.
  const reached = [
      ...[...road, ...byShore].map((p) => p.box[2]),
      ...G.gates.slice(1).map((g) => g.x + 12),
      ...staff.mouths.map((x) => x + 8),
    ],
    turn = Math.min(last, Math.max(...reached) + circle + 4);
  return { road, shore: byShore, turn, cruise, marina, staff, ...inside(G, belt, staff) };
}
