// Streets that the editor lays on its own, with no more than a point of the ground or a warning to go by.
import {
  craneRoom,
  meet,
  overWater,
  pieces,
  pointOn,
  problems,
  quayOf,
  reaches,
  slack,
} from "./drawing.js";
import { heading } from "./front.js";
import { farthest, terminal } from "./layout.js";
import { place as atFrame } from "./motion.js";
import { common, cornersOf, frameOf } from "./polygon.js";

const verge = 1, // metres from a street to what is beside it or past its end
  setback = 9, // and from it to the end of a block, for the trucks to turn
  shortest = 20,
  far = 1e5;

// Boxes around what some pieces take of a box
const inBox = (walls, box) =>
  walls
    .filter((o) => meet(o, { box }))
    .map((o) => (o.shape ? frameOf(common(o.shape, cornersOf(box))) : o.box));
// Where the streets that go across a line are on it. The line is at `at`, along X if it is `flat`.
const crossingsOf = ({ h, v, o }, flat, at) => [
  ...(flat ? v : h).filter((r) => reaches(r, at)).map((r) => r.at),
  ...o.flatMap((r) => {
    const k = flat ? 1 : 0,
      u = (at - (k ? r.z : r.x)) / r.way[k];
    return Math.abs(r.way[k]) > 0.3 && reaches(r, u) ? [pointOn(r, u)[1 - k]] : [];
  }),
];
// The street along X, or along Z without `flat`, that fits at a point, as { street, gap, long, joined }, with
// how many streets it meets. Null without room for it
function seat(G, flat, point, width, { near = 0, exact }) {
  // From the ground to [along, across, along, across] and back
  const turn = ([a, b, c, d]) => (flat ? [a, b, c, d] : [b, a, d, c]),
    [u, v] = flat ? point : point.toReversed(),
    axis = flat ? "h" : "v",
    { portal } = G.gate,
    // It only crosses the streets that go the other way, and the roads of the quays and of the gates.
    // Beside the ends of a block it leaves room for the trucks to turn.
    walls = pieces(G)
      .filter((o) => !["roads", "quay"].includes(o.kind) || o.axis === axis)
      .map((o) => {
        const [a, b, c, d] = turn(o.box),
          by = setback - verge;
        if (o.kind === "blocks" && Boolean(G.plan.blocks[o.index].turn) === flat)
          return { ...o, box: turn([a, b - by, c, d + by]) };
        // The road of a gate ends at the first street behind it, which may be this one.
        if (/^gates?$/.test(o.kind) && flat && b > portal)
          return { ...o, box: [a, b, c, Math.min(d, portal + 84)] };
        return o;
      }),
    site = turn([-G.half, G.gate.fence, G.half, 0]),
    need = width / 2 + verge;
  let [lo, hi] = [site[1], site[3]];
  for (const box of inBox(walls, turn([u - 0.5, -far, u + 0.5, far]))) {
    const [, a, , b] = turn(box);
    if (a < v && b > v) return null;
    if (b <= v) lo = Math.max(lo, b);
    else hi = Math.min(hi, a);
  }
  const corridor = hi - lo < 4 * need,
    across = G.roads[flat ? "v" : "h"];
  let at = v;
  if (!exact) {
    const free = [lo + need, hi - need];
    if (free[1] - free[0] < -0.01) return null;
    // In the middle of a corridor, and in the open by the point. In both it goes on from another street, or
    // through the ends of the ones that it may join, if they are near.
    const wish = corridor ? (lo + hi) / 2 : Math.min(free[1], Math.max(free[0], Math.round(v))),
      [caught] = [...G.roads[axis].map((r) => r.at), ...across.flatMap((r) => [r.from, r.to])]
        .filter((a) => a > free[0] - 0.01 && a < free[1] + 0.01)
        .filter((a) => corridor || Math.abs(a - v) < near)
        .sort((a, b) => Math.abs(a - wish) - Math.abs(b - wish));
    at = caught ?? wish;
  }
  let [from, to] = [Math.ceil(site[0] + verge), Math.floor(site[2] - verge)];
  for (const box of inBox(walls, turn([-far, at - need, far, at + need]))) {
    const [a, , b] = turn(box);
    if (a < u && b > u) return null;
    if (b <= u) from = Math.max(from, Math.ceil(b + verge));
    else to = Math.min(to, Math.floor(a - verge));
  }
  // From the first street that it meets to the last one, and past the point if there is none on that side
  const marks = crossingsOf(G.roads, flat, at)
    .filter((m) => m > from - slack && m < to + slack)
    .sort((a, b) => a - b);
  from = marks.find((m) => m <= u) ?? from;
  to = marks.findLast((m) => m >= u) ?? to;
  // Next to a quay at an angle, only as far as there is land
  const wet = (a, b) => overWater(G, turn([a, at - width / 2, b, at + width / 2]), slack);
  while (to - from >= shortest && wet(from, to))
    if (wet(Math.max(from, to - 10), to)) to -= 10;
    else if (wet(from, Math.min(to, from + 10))) from += 10;
    else return null;
  if (to - from < shortest) return null;
  return {
    street: { ...(flat ? { z: at } : { x: at }), from, to, width },
    // Metres across, only of a corridor, and along it
    gap: corridor ? hi - lo : Infinity,
    long: to - from,
    joined: marks.length,
  };
}
// The street that fits at a point [x, z] of G, from one crossing to another or up to what is in its way: along
// a corridor or, in the open, along its longer side. It is in line with another one that is less than `near`
// metres away. Null without room
export function seatStreet(G, point, width, near) {
  const [best] = [true, false]
    .flatMap((flat) => seat(G, flat, point, width, { near }) ?? [])
    .sort((a, b) => (a.gap === b.gap ? b.long - a.long : a.gap - b.gap));
  return best?.street ?? null;
}

// Moves a street of a plan by dx, dz, to whole metres unless `step` is 0, and the ends of the ones that end
// on it come along. With `held`, one that goes from a street to another one only moves sideways.
export function moveStreet({ roads }, index, dx, dz, { step = 1, held = true } = {}) {
  if (roads[index].angle) {
    // One at an angle moves whole, and on its own.
    const one = roads[index];
    [one.x, one.z] = [one.x + dx, one.z + dz].map((v) => (step ? Math.round(v) : v));
    return;
  }
  const one = roads[index],
    axis = one.x === undefined ? "z" : "x",
    [along, aside] = axis === "z" ? [dx, dz] : [dz, dx],
    was = { ...one, at: one[axis] },
    others = roads.filter((r) => r[axis] === undefined),
    to = (v, by) => (step ? Math.round(v + by) : v + by),
    // Whether an end of a street is on the middle of another one, or nearly
    on = (end, r) => Math.abs(end - r) <= was.width / 2 + slack,
    joined = (end) => others.some((r) => on(end, r.x ?? r.z) && reaches(r, was.at));
  one[axis] = to(was.at, aside);
  if (!held || !joined(was.from) || !joined(was.to))
    [one.from, one.to] = [to(was.from, along), to(was.to, along)];
  const by = one[axis] - was.at;
  for (const r of others) {
    if (!reaches(was, r.x ?? r.z)) continue;
    if (on(r.from, was.at) && r.to - r.from - by >= shortest) r.from += by;
    if (on(r.to, was.at) && r.to + by - r.from >= shortest) r.to += by;
  }
}

// Degrees that a street of the plan is off the X or the Z that it goes along, and whether it is along X
export const tiltOf = ({ x, angle = 0 }) =>
  angle < -45
    ? { flat: false, tilt: angle + 90 }
    : { flat: Boolean(angle) || x === undefined, tilt: angle };
// Turns a street of the plan round its middle, up to so many degrees off its axis
export function tiltStreet(one, tilt) {
  const { flat } = tiltOf(one),
    half = (one.to - one.from) / 2,
    [x, z] = placeIn(one, (one.from + one.to) / 2);
  delete one.angle;
  if (tilt) Object.assign(one, { x, z, angle: flat ? tilt : tilt - 90, from: -half, to: half });
  else if (flat) {
    delete one.x;
    Object.assign(one, { z, from: x - half, to: x + half });
  } else {
    delete one.z;
    Object.assign(one, { x, from: z - half, to: z + half });
  }
}
// Point of the middle of a street of the plan, u metres along it
export function placeIn({ x, z, angle }, u) {
  if (!angle) return x === undefined ? [u, z] : [x, u];
  const [dx, dz] = heading(angle / 90);
  return [x + u * dx, z + u * dz];
}

// Points where a street is missing for a block, by its ends, or for the cranes of a ship, on both sides of
// them, as { ways, points, exact }: any of the points will do, or the corridor where it is without `exact`.
// `ways` says if it goes along X, first with what suits it best.
function missing(G, kind, index) {
  const { road: width } = G.plan;
  if (kind === "blocks")
    return G.blocks
      .filter((b) => b.index === index && !b.open)
      .flatMap((b) =>
        [
          [b.lo, b.x0, -1, b.transfer && b.end > 0],
          [b.hi, b.x1, 1, b.transfer && b.end < 0],
        ]
          .filter(([way, , , closed]) => !closed && !(way?.gap <= farthest))
          .map(([, u, d]) => {
            const { x, z } = b.at(u + d * (setback + width / 2), b.lane);
            return { ways: [Boolean(b.turn)], exact: true, points: [[x, z]] };
          }),
      );
  const ship = G.plan.ships[index],
    { joints, frame, start, length } =
      G.quays[0].index === undefined ? G.quays[0] : quayOf(G, ship),
    xs = G.cranes.filter((c) => c.on && c.ship.name === ship.name).map((c) => c.x);
  if (!xs.length) return [];
  // It has to go across the quay.
  const across = [Math.abs(Math.cos(frame.angle)), Math.abs(Math.sin(frame.angle))],
    ways = [false, true]
      .filter((flat) => across[+flat] > 0.3)
      .sort((a, b) => across[+b] - across[+a]);
  return [-1, 1].flatMap((d) => {
    const edge = (d < 0 ? Math.min : Math.max)(...xs) + d * craneRoom,
      room = d < 0 ? edge - start : start + length - edge;
    if (joints.some(({ u }) => (u - edge) * d >= 0)) return [];
    // Behind the road of the quay, or between the first blocks, from the crane to where that road may
    // end: past the last bollard
    const count = Math.ceil(Math.max(room, 0) / 5) + 12,
      points = Array.from({ length: 2 * count }, (_, k) => {
        const u = edge + d * (1 + 5 * (k >> 1)),
          { x, z } = atFrame(frame, u, G.apronZ - G.R / 2 - (k % 2 ? 24 : 6));
        return [x, z];
      });
    return [{ ways, points }];
  });
}
// A plan with the streets that one of its warnings with `mend` asks for, or null when they do not fit
export function mended(plan, { kind, index }) {
  const next = structuredClone(plan),
    stops = (G) => problems(G).filter((f) => f.stop).length;
  let G = terminal(plan),
    asked = missing(G, kind, index);
  const most = stops(G),
    // Whether a street by a point is one of those that are missing and spoils nothing. Then it stays.
    lay = (flat, exact, point) => {
      const made = seat(G, flat, point, plan.road, { exact });
      // One that no other street gets to is of no use.
      if (!made?.joined) return false;
      next.roads.push(made.street);
      const site = terminal(next),
        left = missing(site, kind, index);
      if (stops(site) > most || left.length >= asked.length) {
        next.roads.pop();
        return false;
      }
      [G, asked] = [site, left];
      return true;
    };
  while (asked.length) {
    const [{ ways, points, exact }] = asked;
    if (!ways.some((flat) => points.some((point) => lay(flat, exact, point)))) return null;
  }
  return next.roads.length > plan.roads.length ? next : null;
}
