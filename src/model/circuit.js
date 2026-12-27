// The way of the road trucks outside the fence: from the city, across the road of the port and through
// the pre-gates that a plan puts there, to each gate. A place of a way is {x, z, h}, with its heading h,
// [x, z] of length 1.
import { common, sizeOf } from "./polygon.js";

export const circuitLimits = {
  items: 12,
  out: [75, 600], // metres of a pre-gate from the fence
};
// A saved plan may have one nearer, up to here, though there is hardly ever a way to it.
const closest = 14;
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
  edgeRoom = 42, // and from the middle of a pre-gate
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
// `way`, as lists of places from one stop to the next, or null when its avenue is straight. If no way gets to
// its pre-gates, `blocked` has the two between which it fails, by their index: before the first one is the
// bridge, and after the last, the gate. The ground goes from X = `from` to `to`, clear of the tracks.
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
      for (const [n, to] of [...stops, goal(g)].entries()) {
        const last = !stops.includes(to),
          leg = link(from, last ? to : along(to, -straight), inside);
        if (!leg) return { ...straightOn, blocked: [stops[n - 1]?.index, to.index] };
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
// Whether the road of a gate comes back over one of its own pre-gates, apart from going through it
export const treads = ({ stops, way }, node) =>
  way.some((leg, i) =>
    groundOf({ way: [stops[i] === node ? leg.slice(0, -1) : leg] }, wide).some(
      (part) => sizeOf(common(part, controlGround(node))) > 1,
    ),
  );
// Ground before the lanes of a gate, which gets wider towards them
export const plazaOf = ({ x, width, fence }) => [
  [x - wide, fence - plaza],
  [x + wide, fence - plaza],
  [x + width / 2, fence],
  [x - width / 2, fence],
];
// Metres from x, z to the middle of a road, given as a list of places
export function farFrom(line, x, z) {
  let far = Infinity;
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]],
      [dx, dz] = [q.x - p.x, q.z - p.z],
      long = dx * dx + dz * dz,
      k = long ? Math.min(1, Math.max(0, ((x - p.x) * dx + (z - p.z) * dz) / long)) : 0;
    far = Math.min(far, Math.hypot(x - p.x - k * dx, z - p.z - k * dz));
  }
  return far;
}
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
        p.out >= closest &&
        p.out <= circuitLimits.out[1] &&
        (p.turn === undefined || [0, 1, -1].includes(p.turn)),
    ));
export const soundVia = (via, n) =>
  via === undefined ||
  (Array.isArray(via) &&
    via.every((i) => Number.isInteger(i) && i >= 0 && i < n) &&
    new Set(via).size === via.length);

// Whether the gate where the trucks of gate i leave is another one of a plan with `more` gates besides the
// first one
export const soundExit = (exit, i, more) =>
  exit === undefined || (Number.isInteger(exit) && exit >= 0 && exit <= more && exit !== i);

// ---- Changes of a plan

// The gates of a plan, the first one included
export const entriesOf = (plan) => [plan.gate, ...(plan.gates ?? [])];
// Whether the trucks of a gate go through a pre-gate or not, by their places in the lists. A new one goes
// before the first one of that gate that is nearer to the fence.
export function route(plan, gate, index, through) {
  const own = entriesOf(plan)[gate],
    via = (own.via ?? []).filter((i) => i !== index);
  if (through) {
    const { out } = plan.pregates[index],
      at = via.findIndex((i) => plan.pregates[i].out < out);
    via.splice(at < 0 ? via.length : at, 0, index);
  }
  if (via.length) own.via = via;
  else delete own.via;
}
// Adds a pre-gate for the trucks of a gate, and gives its place in the list
export function addPregate(plan, piece, gate) {
  plan.pregates = [...(plan.pregates ?? []), piece];
  route(plan, gate, plan.pregates.length - 1, true);
  return plan.pregates.length - 1;
}
// Takes one away, also from the ways that went through it
export function dropPregate(plan, index) {
  plan.pregates = plan.pregates.filter((_, i) => i !== index);
  if (!plan.pregates.length) delete plan.pregates;
  for (const own of entriesOf(plan)) {
    if (!own.via) continue;
    own.via = own.via.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i));
    if (!own.via.length) delete own.via;
  }
}
// Takes a gate away, by its place in entriesOf(). Without the first one, the next takes its place on the same
// fence. The trucks that left by it leave by their own gate.
export function dropGate(plan, k) {
  const all = entriesOf(plan),
    { z } = plan.gate;
  for (const own of all) {
    if (own.exit === k) delete own.exit;
    if (own.exit > k) own.exit--;
  }
  const [first, ...rest] = all.filter((_, i) => i !== k);
  plan.gate = { ...first, z };
  if (rest.length) plan.gates = rest;
  else delete plan.gates;
  // Nobody leaves by the gate where they came in.
  for (const [i, own] of entriesOf(plan).entries()) if (own.exit === i) delete own.exit;
}
// From where to where a pre-gate can go along X. `ground` is G.outside.
export const widthFor = ({ from, to }) => [Math.ceil(from + edgeRoom), Math.floor(to - edgeRoom)];
// Puts a pre-gate at a place outside the fence, as near to it as it can go
export function movePregate(piece, ground, x, z) {
  const [first, last] = widthFor(ground),
    [least, most] = circuitLimits.out;
  piece.x = Math.round(Math.min(last, Math.max(first, x)));
  piece.out = Math.round(Math.min(most, Math.max(least, ground.fence - z)));
}
// A new pre-gate for a place outside the fence, as { piece, gate, way, node }: for the trucks of the nearest
// gate, or of `gate`, by its place in entriesOf(), and turned so that their road is the shortest. Null where no
// road gets there. `way`, `node` and `shore` are what circuits() gives with it.
export function seatPregate(plan, ground, { x, z }, gate) {
  const all = entriesOf(plan),
    near = all.map((g, i) => [Math.abs(g.x - x), i]).sort((a, b) => a[0] - b[0])[0][1],
    own = gate ?? near,
    piece = {};
  movePregate(piece, ground, x, z);
  let best = null;
  for (const turn of [0, 1, -1]) {
    const { gates, pregates } = plan,
      draft = structuredClone({ gate: plan.gate, gates, pregates }),
      index = addPregate(draft, { ...piece, turn }, own),
      { ways, pregates: nodes, shore } = circuits(draft, ground),
      { way } = ways[own];
    if (!way) continue;
    const line = way.flat(),
      long = line.slice(1).reduce((s, b, i) => s + Math.hypot(b.x - line[i].x, b.z - line[i].z), 0);
    if (!best || long < best.long - 1)
      best = { piece: { ...piece, turn }, gate: own, long, way, node: nodes[index], shore };
  }
  return best;
}
// What a truck of the outer lanes of gate i goes through outside, as points [x, z]: `come` up to its booth,
// `leave` from the gate where it goes out, and `stops`, where it stands
export function tourOf({ gates, city }, i) {
  const gate = gates[i],
    out = gates[gate.exit],
    lane = (g, dir, z) => [g.lane(dir, g.lanes - 1), g.portal + z];
  return {
    come: [...comes(gate, gate.lanes - 1, city), lane(gate, 1, -70), lane(gate, 1, 20)],
    leave: [lane(out, -1, 20), lane(out, -1, -70), ...goes(out, out.lanes - 1, city)],
    stops: checks(gate, gate.lanes - 1),
  };
}
