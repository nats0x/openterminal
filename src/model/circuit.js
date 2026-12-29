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
// Roundabout between a pre-gate and its gate, for whoever has no appointment to go back: metres from its
// middle to the outer edge, to that of the planted island and to that of the paving around it, and to
// where the lanes of its roads begin to turn. `nose` is the kerb between who comes and who goes, as metres
// from the middle along the road and to the right of who goes, where the front of no truck gets.
export const ring = {
  ...{ edge: 25, island: 7.6, paving: 10.4, reach: 36 },
  nose: [
    [29.5, -0.35],
    [29.5, -0.75],
    [20, -1.3],
    [17.8, -1.3],
    [17.2, -0.7],
    [17.2, 0.1],
    [17.8, 0.5],
    [20, 0.05],
    [24, -0.1],
  ],
};
const port = 86, // metres from the fence to the middle of the road of the port, when nothing takes more
  strand = 64, // and from that one to the shore
  water = 270, // and from the shore to the city
  wide = 10, // half of a road
  straight = 30, // metres that a way is straight before the middle of a pre-gate, and after it
  aligned = 18, // and that its lanes are in their place there
  plaza = 76, // metres from the fence where it is already in line with its gate
  apart = 60, // the least between two bridges
  edge = 12, // from the middle of a way to the end of the ground, at the least
  edgeRoom = 42, // and from the middle of a pre-gate
  radii = [60, 46, 34, 26],
  usual = 34; // the radius for which it leaves room

const angleOf = ([x, z]) => Math.atan2(z, x),
  // An angle from 0 up to a whole turn. What the rounding leaves short of a whole turn is 0.
  full = (a) => {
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
    first = full(s * (way - angleOf(a.h))),
    last = full(e * (angleOf(b.h) - way));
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
// The way from a pre-gate through a roundabout at `c` to its gate, which is on the side `s` of who comes
function around(from, c, to, s, inside) {
  const r = 26,
    middle = [c.x - s * r, c.z + r],
    turn = { r, s, e: s, c0: middle, c1: middle, from: angleOf(from.h), way: angleOf(to.h) },
    places = [from, ...placesOf({ ...turn, first: Math.PI / 2, last: 0, long: 0 }), to],
    sides = [-15, 15].flatMap((v) => [
      { x: c.x + v, z: c.z },
      { x: c.x, z: c.z + v },
    ]);
  return [...places, ...sides].every(inside) ? places : null;
}
// Metres towards the quay that a way takes to go so many to one side and keep its heading
const shift = (aside) =>
  aside >= 2 * usual ? 2 * usual : Math.sqrt(Math.max(0, aside * (4 * usual - aside)));

// What is outside a fence at Z = `fence`, on the ground from X = `from` to `to`: the Z of the road of the
// port, of the shore and of the city, the X of the bridges, the pre-gates with the `gates` whose trucks go
// through each one, and in `ways` what each gate adds to its own. Beside that ground the yard may go as far
// back as `deep`.
export function circuits({ gate, gates = [], pregates = [] }, outside) {
  const { from: x0, to: x1, fence, deep = fence } = outside;
  const nodes = pregates.map(({ x, out, turn = 0, round }, index) => ({
      ...{ index, x, z: fence - out, h: headings[turn], round, gates: [] },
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
    deep - port,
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
  // The middle of the roundabout before a gate, where the road of its last pre-gate meets its own, or
  // undefined. That pre-gate asks for it with `round`, looks aside and is of no other gate.
  const ringOf = (g, node) =>
    node?.round &&
    plans.filter((p) => p.stops.includes(node)).length === 1 &&
    node.h[0] * (g.x - node.x) >= straight + ring.reach &&
    goal(g).z - node.z >= ring.reach
      ? { x: g.x, z: node.z }
      : undefined;
  const inside = ({ x, z }) =>
      x > x0 + edge && x < x1 - edge && z > front + leaves - 1 && z < fence - edge,
    // The X of its bridge, its `stops`, which are its pre-gates in order, its `way`, as lists of places from
    // one stop to the next, null when its avenue is straight, and the middle of its `ring`, if it has one,
    // with its `arms`: the heading of each road from there and the metres to where it goes on as usual. If
    // no way gets there, `blocked` has the indexes of the two between which it fails: undefined for the
    // bridge, and for the gate.
    ways = plans.map(({ g, stops, bridge = g.x }) => {
      const straightOn = { bridge: g.x, stops: [], way: null };
      if (!stops.length) return straightOn;
      const way = [],
        middle = ringOf(g, stops.at(-1));
      let from = { x: bridge, z: front + leaves, h: headings[0] };
      for (const [n, to] of [...stops, goal(g)].entries()) {
        const last = !stops.includes(to),
          leg =
            last && middle
              ? around(from, middle, to, from.h[0], inside)
              : link(from, last ? to : along(to, -straight), inside);
        if (!leg) return { ...straightOn, blocked: [stops[n - 1]?.index, to.index] };
        if (last && middle)
          middle.arms = [
            { h: from.h.map((v) => -v), long: Math.abs(middle.x - from.x) },
            { h: to.h, long: to.z - middle.z },
          ];
        from = along(to, straight);
        way.push(last ? leg : [...leg, from]);
      }
      return { bridge, stops, way, ...(middle && { ring: middle }) };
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
export const groundOf = ({ way, ring: middle }, by) => {
  const line = way?.flat() ?? [],
    parts = line.slice(1).flatMap((b, i) => {
      const a = line[i];
      return Math.hypot(b.x - a.x, b.z - a.z) < 0.01
        ? []
        : [[besides(a, by), besides(b, by), besides(b, -by), besides(a, -by)]];
    });
  if (middle) {
    const r = (ring.edge + by - wide) / Math.cos(Math.PI / 16);
    parts.push(
      Array.from({ length: 16 }, (_, k) => {
        const a = (-k * Math.PI) / 8;
        return [middle.x + r * Math.cos(a), middle.z + r * Math.sin(a)];
      }),
    );
  }
  return parts;
};
// Edge of a roundabout from each of its roads to the next one, as lists of points [x, z]. Its roads take `by`
// metres to each side and open towards it, and `less` takes so many metres off all round.
export function edgesOf({ x, z, arms }, by, less = 0) {
  const r = ring.edge - less,
    w = by - less,
    q = 14 + less, // radius with which a road opens
    far = Math.sqrt((r + q) ** 2 - (w + q) ** 2),
    beside = Math.atan2(w + q, far),
    angles = arms
      .map(({ h, long }) => ({ long, angle: angleOf(h) }))
      .toSorted((a, b) => a.angle - b.angle),
    // Points at so many metres of the middle of a road and to its side `s`
    on = (angle, s) => (list) =>
      list.map(([u, v]) => [
        x + u * Math.cos(angle) - s * v * Math.sin(angle),
        z + u * Math.sin(angle) + s * v * Math.cos(angle),
      ]),
    // An arc that begins along the edge of a road and turns so much away from it, and the one that goes on
    // to a road at a right angle, for who takes the first way out
    arc = (u, radius, turn) =>
      Array.from({ length: 9 }, (_, k) => {
        const a = -Math.PI / 2 - (turn * k) / 8;
        return [u + radius * Math.cos(a), w + radius + radius * Math.sin(a)];
      }),
    opening = arc(far, q, Math.PI / 2 - beside),
    corner = arc(w + 25.2 + less, 25.2 + less, Math.PI / 2);
  // A road may go on as usual right where its opening ends.
  const distinct = (line) =>
    line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 0.01);
  return angles.map(({ angle, long }, i) => {
    const next = angles[(i + 1) % angles.length],
      gap = full(next.angle - angle),
      from = angle + beside,
      turn = gap - 2 * beside,
      n = Math.ceil(turn / 0.12);
    if (gap < 1.6)
      return distinct([
        ...on(angle, 1)([[long, w], ...corner]),
        ...on(next.angle, -1)([[next.long, w]]),
      ]);
    return distinct([
      ...on(angle, 1)([[long, w], ...opening]),
      ...Array.from({ length: n - 1 }, (_, k) => {
        const a = from + (turn * (k + 1)) / n;
        return [x + r * Math.cos(a), z + r * Math.sin(a)];
      }),
      ...on(next.angle, -1)([...opening.toReversed(), [next.long, w]]),
    ]);
  });
}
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
// Points [x, z] of a lane through a roundabout with its middle at `c`: it comes with the heading `a` and
// goes on with `b`, `off` metres to the right of the middle of both roads. Everybody keeps the island on
// the left, and who takes the first way out does not go round it.
function round(c, a, b, off) {
  const [from, to] = [a, b].map((h) => angleOf(h)),
    // The place u metres after the middle along a heading and v to its right, and an arc of radius r that
    // begins with a heading there and turns so much, to the right when that is over 0
    place = (angle, u, v) => ({ ...c, h: [Math.cos(angle), Math.sin(angle)], u, v }),
    arc = ({ u, v, ...at }, r, start, turn) => {
      const [x, z] = besides(at, v, u),
        n = Math.ceil(Math.abs(turn) / 0.16);
      return Array.from({ length: n + 1 }, (_, k) => {
        const angle = start + (turn * k) / n,
          h = [Math.cos(angle), Math.sin(angle)];
        return besides({ x, z, h }, turn > 0 ? -r : r);
      });
    },
    turn = to - from,
    near = 21 + off; // radius of a turn to the first way out
  if (Math.abs(full(turn) - Math.PI / 2) < 0.01)
    return arc(place(from, -off - near, off + near), near, from, Math.PI / 2);
  const lane = 9.5 + 1.27 * off, // radius with which it goes round
    open = 6 + 3.2 * off, // and the one with which it comes in and goes out
    far = Math.sqrt((lane + open) ** 2 - (off + open) ** 2),
    into = Math.atan2(far, off + open);
  return [
    ...arc(place(from, -far, off + open), open, from, into),
    ...arc(place(from, 0, 0), lane, from + into, -full(2 * into - turn)),
    ...arc(place(to, far, off + open), open, to - into, into),
  ];
}
// Points [x, z, early] of the lane that goes `off` metres to the right of the middle of a way, or the other
// way round with `back`. A truck turns little by little along its arcs, `early` metres before each point. The
// lanes go further apart where the road turns, as a tractor goes round outside its trailer, and they are back
// in their place at each pre-gate and before the road of the port.
function laneOf({ way, ring: middle }, off, back = false) {
  const wider = 1.2 * off - 0.1,
    from = way[0][0],
    line = [
      { ...from, z: from.z - 2 * leaves, off },
      ...way.flatMap((leg, i) => {
        const places = leg.map((p) => ({ ...p, off: wider })),
          { x, z, h } = leg.at(-1);
        if (i === way.length - 1) return places;
        // Beside the pre-gate, which is in the middle of the last part of its way
        const beside = [straight + aligned, straight - aligned].map((u) => ({
          ...{ x: x - u * h[0], z: z - u * h[1], h, off },
        }));
        return [...places.slice(0, -1), ...beside, places.at(-1)];
      }),
    ];
  if (back) {
    line.reverse();
    for (const p of line) p.h = p.h.map((v) => -v);
  }
  const lane = line.map((p) => besides(p, p.off));
  if (middle) {
    const near = ({ x, z }) => Math.hypot(x - middle.x, z - middle.z) < ring.reach - 0.01,
      [first, last] = [line.findIndex(near), line.findLastIndex(near)],
      [a, b] = [line[first - 1].h, line[last + 1].h];
    lane.splice(first, last + 1 - first, ...round(middle, a, b, wider));
  }
  return lane.map((p) => [...p, 10]);
}
// Points of a truck of lane k of a gate from Z = `far`, in the city, to the lanes of the gate, and the ones
// from there to the city
export const comes = ({ x, way, ring, bridge, avenue }, k, far) => {
  const to = avenue(1, k),
    off = x - to[0];
  return way ? [[bridge - off, far], ...laneOf({ way, ring }, off), to] : [[to[0], far], to];
};
export const goes = ({ x, way, ring, bridge, avenue }, k, far) => {
  const from = avenue(-1, k),
    off = from[0] - x;
  return way
    ? [from, ...laneOf({ way, ring }, off, true), [bridge + off, far]]
    : [from, [from[0], far]];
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
        (p.turn === undefined || [0, 1, -1].includes(p.turn)) &&
        (p.round === undefined || typeof p.round === "boolean"),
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
