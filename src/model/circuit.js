// The way of the road trucks outside the fence: from the city, across the road of the port and through
// the pre-gates that a plan puts there, to each gate. A place of a way is {x, z, h}, with its heading h,
// [x, z] of length 1.

export const circuitLimits = {
  items: 12,
  out: [14, 600], // metres of a pre-gate from the fence
};
// Metres after the middle of the road of the port where a way may begin to turn
export const leaves = 19;
// Way that the trucks go through a pre-gate: to the quay, to the right of the plan or to the left
export const headings = { 0: [0, 1], 1: [1, 0], "-1": [-1, 0] };
const port = 86, // metres from the fence to the middle of the road of the port, when nothing takes more
  strand = 64, // and from that one to the shore
  water = 270, // and from the shore to the city
  wide = 10, // half of a road
  straight = 30, // metres that a way is straight before the middle of a pre-gate, and after it
  plaza = 76, // metres from the fence where it is already in line with its gate
  apart = 60, // the least between two bridges
  edge = 12, // from the middle of a way to the end of the ground, at the least
  radii = [60, 46, 34, 26],
  usual = 34; // the radius for which it leaves room

const angleOf = ([x, z]) => Math.atan2(z, x),
  // An angle from 0 up to a whole turn. What the rounding leaves short of a whole turn is 0.
  round = (a) => {
    const v = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
    return v > 2 * Math.PI - 1e-9 ? 0 : v;
  };
// Arc, straight and arc from a place to another one, with a radius r. s and e are the sides to which it
// turns first and last, 1 to the right. Null when there is none.
function curve(a, b, r, s, e) {
  const centre = ({ x, z, h }, d) => [x - d * r * h[1], z + d * r * h[0]],
    [c0, c1] = [centre(a, s), centre(b, e)],
    [dx, dz] = [c1[0] - c0[0], c1[1] - c0[1]],
    far = Math.hypot(dx, dz);
  if (s !== e && far < 2 * r) return null;
  const long = s === e ? far : Math.sqrt(far * far - 4 * r * r),
    way = Math.atan2(dz, dx) + (s === e ? 0 : s * Math.atan2(2 * r, long)),
    first = round(s * (way - angleOf(a.h))),
    last = round(e * (angleOf(b.h) - way));
  return { r, long, first, last, c0, c1, s, e, from: angleOf(a.h), way };
}
// Its places, from the first one to the last one, close to each other along the arcs
function placesOf({ r, first, last, c0, c1, s, e, from, way, long }) {
  const on = ([x, z], d, angle) => {
      const h = [Math.cos(angle), Math.sin(angle)];
      return { x: x + d * r * h[1], z: z - d * r * h[0], h };
    },
    arc = (c, d, start, turn) => {
      const n = Math.ceil(turn / 0.16);
      return Array.from({ length: n + 1 }, (_, k) => on(c, d, start + (n && (d * turn * k) / n)));
    };
  // Without a straight part the second arc begins where the first one ends.
  return [...arc(c0, s, from, first), ...arc(c1, e, way, last).slice(long > 0.01 ? 0 : 1)];
}
// The smoothest short way from a place to another one that stays inside the ground, or null
function link(a, b, inside) {
  let best = null;
  for (const r of radii)
    for (const s of [1, -1])
      for (const e of [1, -1]) {
        const c = curve(a, b, r, s, e);
        // Nobody goes round in circles.
        if (!c || c.first > 3.2 || c.last > 3.2) continue;
        const cost = c.long + (r + 25) * (c.first + c.last) + 0.6 * (radii[0] - r);
        if (best && cost >= best.cost) continue;
        const places = placesOf(c);
        if (places.every(inside)) best = { cost, places };
      }
  return best?.places ?? null;
}
// Metres towards the quay that a way takes to go so many to one side and keep its heading
const shift = (aside) =>
  aside >= 2 * usual ? 2 * usual : Math.sqrt(Math.max(0, aside * (4 * usual - aside)));

// What is outside the fence, at Z = `fence`: the Z of the road of the port, the shore and the city, the X of
// the bridges and the pre-gates of the plan, with the `gates` whose trucks go through each one. `ways` has
// what each gate adds to its own: the X of its bridge, its `stops`, which are the pre-gates in order, and its
// `way`, as lists of places from one stop to the next, or null when its avenue is straight. `blocked` tells
// that no way gets to its pre-gates. The ground goes from X = `from` to `to`, clear of the tracks.
export function circuits({ gate, gates = [], pregates = [] }, { from: x0, to: x1, fence }) {
  const nodes = pregates.map(({ x, out, turn = 0 }, index) => ({
      ...{ index, x, z: fence - out, h: headings[turn], gates: [] },
    })),
    all = [gate, ...gates],
    // A place some metres further along the heading of another one
    along = ({ x, z, h }, m) => ({ x: x + m * h[0], z: z + m * h[1], h }),
    goal = (g) => ({ x: g.x, z: fence - plaza, h: headings[0] }),
    plans = all.map((g) => ({ g, stops: (g.via ?? []).map((i) => nodes[i]) })),
    // The gates with a straight avenue have their bridge in front.
    bridges = plans.filter((p) => !p.stops.length).map(({ g }) => g.x),
    keep = (x) => Math.min(x1 - 30, Math.max(x0 + 30, x));
  // The road of the port leaves room for all the pre-gates, also for the ones that nobody uses.
  let front = Math.min(
    fence - port,
    ...nodes.map(({ z, h }) => z - (h[1] ? straight : wide + 1) - leaves),
  );
  for (const p of plans) {
    if (!p.stops.length) continue;
    const first = along(p.stops[0], -straight),
      [ahead] = first.h,
      wish = keep(first.x - ahead * usual),
      near = bridges
        .filter((x) => Math.abs(x - wish) < apart)
        .sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish))[0];
    p.bridge = near ?? wish;
    if (near === undefined) bridges.push(wish);
    // Before the first one of a gate, also for the turns
    const aside = Math.abs(p.bridge - first.x),
      deep = ahead
        ? ahead * (first.x - p.bridge) >= usual - 0.01
          ? usual
          : 3 * usual
        : shift(aside);
    front = Math.min(front, first.z - deep - leaves);
  }
  const inside = ({ x, z }) =>
      x > x0 + edge && x < x1 - edge && z > front + leaves - 1 && z < fence - edge,
    ways = plans.map(({ g, stops, bridge = g.x }) => {
      const straightOn = { bridge: g.x, stops: [], way: null };
      if (!stops.length) return straightOn;
      const way = [];
      let from = { x: bridge, z: front + leaves, h: headings[0] };
      for (const to of [...stops, goal(g)]) {
        const last = !stops.includes(to),
          leg = link(from, last ? to : along(to, -straight), inside);
        if (!leg) return { ...straightOn, blocked: true };
        from = along(to, straight);
        way.push(last ? leg : [...leg, from]);
      }
      return { bridge, stops, way };
    });
  for (const [i, { stops }] of ways.entries()) for (const s of stops) s.gates.push(i);
  // A bridge that nobody uses in the end, because the way after it was not possible, is not there.
  return {
    ...{ front, shore: front - strand, city: front - strand - water },
    ...{ bridges: [...new Set(ways.map((w) => w.bridge))], pregates: nodes, ways },
  };
}
// The point v metres to the right of a place, and u after it
export const besides = ({ x, z, h }, v, u = 0) => [
  x + u * h[0] - v * h[1],
  z + u * h[1] + v * h[0],
];
// Ground of the way of a gate from the road of the port up to it, `by` metres to each side of its middle, as
// convex shapes of points [x, z], one for each part. Empty with a straight avenue
export const groundOf = ({ way }, by) => {
  const line = way?.flat() ?? [];
  return line.slice(1).flatMap((b, i) => {
    const a = line[i];
    return Math.hypot(b.x - a.x, b.z - a.z) < 0.01
      ? []
      : [[besides(a, by), besides(b, by), besides(b, -by), besides(a, -by)]];
  });
};
// Ground of a pre-gate, with the road that is straight at both sides of it
export const controlGround = (node) =>
  [
    [wide + 1, -straight],
    [wide + 1, straight],
    [-wide - 1, straight],
    [-wide - 1, -straight],
  ].map(([v, u]) => besides(node, v, u));
// Ground before the lanes of a gate, which gets wider towards them
export const plazaOf = ({ x, width, fence }) => [
  [x - wide, fence - plaza],
  [x + wide, fence - plaza],
  [x + width / 2, fence],
  [x - width / 2, fence],
];
// Points [x, z, early] of the lane that goes `off` metres to the right of the middle of a way. A truck
// turns little by little along its arcs, `early` metres before each point.
const laneOf = (way, off) => way.flat().map((p) => [...besides(p, off), 10]);
// Points of a truck of lane k of a gate from Z = `far`, in the city, to the lanes of the gate, and the ones
// from there to the city
export const comes = ({ x, way, bridge, avenue }, k, far) => {
  const to = avenue(1, k),
    off = x - to[0];
  return way ? [[bridge - off, far], ...laneOf(way, off), to] : [[to[0], far], to];
};
export const goes = ({ x, way, bridge, avenue }, k, far) => {
  const from = avenue(-1, k),
    off = from[0] - x;
  return way ? [from, ...laneOf(way, -off).reverse(), [bridge + off, far]] : [from, [from[0], far]];
};
// Points [x, z] where a truck stops on its way in through a lane: at each pre-gate and at the booth
export const checks = (gate, k) => {
  const off = gate.x - gate.avenue(1, k)[0];
  return [
    ...(gate.pregate ? [[gate.bridge - off, gate.pregate]] : []),
    ...gate.stops.map((p) => besides(p, off)),
    [gate.lane(1, k), gate.portal - 6],
  ];
};
// Whether v is a list of pre-gates, and whether the list `via` of a gate says some of n of them, in order
export const soundPregates = (v, quay) =>
  v === undefined ||
  (Array.isArray(v) &&
    v.length <= circuitLimits.items &&
    v.every(
      (p) =>
        p &&
        Number.isFinite(p.x) &&
        Math.abs(p.x) <= quay &&
        Number.isFinite(p.out) &&
        p.out >= circuitLimits.out[0] &&
        p.out <= circuitLimits.out[1] &&
        (p.turn === undefined || [0, 1, -1].includes(p.turn)),
    ));
export const soundVia = (via, n) =>
  via === undefined ||
  (Array.isArray(via) &&
    via.every((i) => Number.isInteger(i) && i >= 0 && i < n) &&
    new Set(via).size === via.length);
