// Rail yard of four tracks or more: trains of up to 700 m, a ladder of turnouts that gathers the
// tracks into two main lines and up to four cranes on the same rails. Each crane has its part of
// the trains, so they never meet. As in rail.ts, every pose is a function of time.
import { noise } from "./noise.js";
import {
  deckY,
  groundY,
  type Pose,
  type RailCrane,
  type RailSite,
  type Train,
  tierHeight,
  travelY,
  type Unit,
} from "./rail.ts";
import { chassis, firsts } from "./sim.js";
import { longOf } from "./sizes.js";

export const yardFrom = 4; // tracks from which it is a yard
export const yardTracks = 10;
export const mouth = 44; // metres from the water to where the line goes underground
export const yardCranes = 4;
export const yardInset = 31; // from the edge of its ground to the first track
export const frontLeg = 4.6; // from the first track to the crane rail on the side of the stack
export const backLeg = 4.6;
export const reach = 27.5; // from the first track to the end of the cantilever
export const lanes = [19.6, 23.6]; // truck lanes, from the first track
export const craneWide = 26; // along the rails, with its buffers
const rows = [7.6, 10.5, 13.4, 16.3]; // stack, from the first track
const behind = 13; // from the last track to the edge of its ground, with the service road
const bend = 75; // radius of the outer main line
const slope = 1 / 6.5, // of the ladder
  angle = Math.atan(slope),
  turnRadius = 130,
  arc = turnRadius * angle,
  tangent = turnRadius * Math.tan(angle / 2);
const throat = 40; // straight of the main lines between the ladder and the curve
const longest = 700; // metres of wagons
const shortest = 60; // least part of a crane, in metres
// Engines that bring the trains, in turns: their name in operators.js and their metres, over the
// buffers and from the middle to a pivot
const six = { long: 22, bogie: 6 };
export const haulers = [
  { name: "Renfe 256", ...six },
  { name: "Medway 335", ...six },
  { name: "Captrain 256", ...six },
  { name: "Renfe 253", long: 19, bogie: 5.2 },
  { name: "Alsa 256", ...six },
  { name: "Continental 335", ...six },
  { name: "Transfesa 256", ...six },
];
export const diesel = { long: 14.8, bogie: 4 }; // that pushes the train, behind it
const hook = 0.1, // between an engine and its wagons
  first = 4 + six.long + hook; // from the buffers to the first wagon
const cruise = 6; // average speed in m/s, 40 km/h at the most

// Wagons by the feet of container that they take: a short one with two axles, a flat one with two
// bogies and two articulated ones, the last with a low deck. `bodies` has the middle of each part
// that turns on its own, half the distance between its pivots and the way it looks, and `loads`
// the middle and the feet of each container. All from the middle of the wagon, in metres.
export const wagonKinds = [
  { name: "40", long: 14, low: 0, bodies: [[0, 4.2, 1]], loads: [[0, 40, 0]] },
  {
    name: "60",
    long: 19.74,
    low: 0,
    bodies: [[0, 7.1, 1]],
    loads: [
      [-3.09, 40, 0],
      [6.14, 20, 0],
    ],
  },
  {
    name: "80",
    long: 26.4,
    low: 0,
    bodies: [
      [-5.45, 5.45, 1],
      [5.45, 5.45, -1],
    ],
    loads: [
      [-6.55, 40, 0],
      [6.55, 40, 1],
    ],
  },
  {
    name: "90",
    long: 29.6,
    low: 0.22,
    bodies: [
      [-6.1, 6.1, 1],
      [6.1, 6.1, -1],
    ],
    loads: [
      [-7.35, 40, 0],
      [7.35, 40, 1],
    ],
  },
];
const mix = [2, 1, 3, 1, 2, 1, 0]; // wagons of a part, in the order in which they are taken

export interface RailYard {
  cranes: number;
  kinds: number[]; // wagons of a part, by their place in wagonKinds
  part: number; // metres of a part
  forties: number; // containers of 40 ft of a part, and then all of them
  count: number;
  first: number; // from the buffers to the wagons
  bays: number; // of the stack, in each part
  runway: [number, number]; // ends of the crane rails, from the buffers
  ladder: number; // from the buffers to where both ladders reach the main lines
  over: number; // seconds of the trolley with a container, or back
  move: number;
  period: number; // seconds between two trains
  stay: number; // periods that a train stands
  start: number[]; // period of its stay in which each crane works it
  way: number; // seconds of a train to come in or to leave
  light: number; // the same for an engine on its own
  paths: Path[];
  // Lane of the road trucks of each of the first cranes, when dispatch() finds a way for them: its Z and
  // the X between which they may stop, from the first one to the last one
  trucks?: { d: number; z: number; near: [number, number] }[];
}
// Way of a track from the buffers. `cuts` are the metres where the straight, the first arc of its
// turnout, the ladder, the second arc, the straight of the main line and the curve end.
interface Path {
  main: number; // Z of its main line
  radius: number;
  side: number; // of the main line on which it is, or 0 when it goes straight into it
  cuts: number[];
}
const offset = (k: number) => 4.8 * k + 1.6 * Math.floor(k / 2); // two by two, with a path between
// Main line of track k: those of the half next to the stack go to the first one.
const half = (tracks: number) => Math.ceil(tracks / 2);
// Metres from the first track to the edge of its ground on the land side
export const yardDepth = (tracks: number) => offset(tracks - 1) + behind;
// Cranes that a yard has when the plan does not say
export const usualCranes = (tracks: number) => Math.min(yardCranes, Math.ceil(tracks / 2.5));

// Remainder from 0 to k - 1, also when n is negative
const mod = (n: number, k: number) => ((n % k) + k) % k;
// Soft start and end from 0 to 1, still outside of them
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * u * (u * (6 * u - 15) + 10);
};

interface Ends {
  gate: { x: number };
  dir?: 1 | -1;
  ends?: [number, number];
}
// Way of the tracks from their buffers, when the plan gives it
export const headingOf = ({ dir, ends }: Ends) => (ends ? (ends[1] > ends[0] ? 1 : -1) : dir);
// Side of the gate on which they are
export const sideOf = ({ gate, ends }: Ends, dir: 1 | -1) =>
  ends ? (ends[0] + ends[1] > 2 * gate.x ? 1 : -1) : dir;
// Geometry of the yard, as railSite() gives it, or null when there is no room for its trains
export function yardSite(
  tracks: number,
  cranes: number | undefined,
  site: {
    half: number;
    edge: number;
    gate: { x: number; width: number };
    side: boolean;
    dir?: 1 | -1;
    ends?: [number, number];
    shore: number;
  },
): RailSite | null {
  const { gate, edge, shore, ends } = site,
    z0 = edge - 22.5,
    trackZ = Array.from({ length: tracks }, (_, k) => z0 - offset(k)),
    mains = [trackZ[half(tracks) - 1], trackZ[half(tracks)]],
    radius = [bend, bend - (mains[0] - mains[1])];
  // Metres from the buffers to the curve on one side of the gate
  const room = (d: number) => site.half - 10 - bend - (d * gate.x + gate.width / 2 + 14);
  const dir = headingOf(site) ?? (site.side || room(-1) >= room(1) ? -1 : 1),
    straight = ends ? dir * (ends[1] - ends[0]) : room(dir),
    ladder = straight - throat,
    widest = Math.max(trackZ[0] - mains[0], mains[1] - trackZ[tracks - 1]),
    // From the first wagon to the last one, clear of the first turnout and with the diesel behind
    free = Math.min(longest, ladder - widest / slope - tangent - diesel.long - 4 - first);
  const wanted = cranes ?? usualCranes(tracks),
    n = Math.min(wanted, Math.floor(free / shortest));
  if (n < 1) return null;
  const kinds: number[] = [];
  let part = 0;
  // Puts one more wagon in the part if it fits
  const add = (kind: number) => {
    if (part + wagonKinds[kind].long > free / n) return false;
    kinds.push(kind);
    part += wagonKinds[kind].long;
    return true;
  };
  while (add(mix[kinds.length % mix.length]));
  while (add(1) || add(0));
  const loads = kinds.flatMap((k) => wagonKinds[k].loads),
    count = loads.length,
    end = ends ? ends[0] : gate.x + dir * (gate.width / 2 + 14),
    curve = { x: end + dir * straight, z: mains[0] - bend },
    tunnel = shore + mouth;
  const paths = trackZ.map((z, k) => {
    const main = k < half(tracks) ? 0 : 1,
      d = mains[main] - z,
      cuts = [ladder + tangent];
    if (d) {
      cuts[0] = ladder - Math.abs(d) / slope - tangent;
      cuts.push(cuts[0] + arc);
      cuts.push(cuts[1] + Math.abs(d) / Math.sin(angle) - 2 * tangent);
      cuts.push(cuts[2] + arc);
    } else cuts.push(cuts[0], cuts[0], cuts[0]);
    cuts.push(cuts[3] + straight - ladder - tangent);
    cuts.push(cuts[4] + (radius[main] * Math.PI) / 2);
    return { main: mains[main], radius: radius[main], side: Math.sign(d), cuts };
  });
  // The furthest track is that far from the stack, and the place there some 14 m to one side.
  const over = Math.min(40, Math.round((offset(tracks - 1) + rows[3] + 14) / 1.8)),
    move = 72 + over,
    // Until the buffers' end of a train is inside the tunnel, and until an engine at its tail is
    far = Math.max(...paths.map((p) => p.cuts[5])) + curve.z - tunnel + 24,
    way = Math.round(far / cruise),
    light = Math.round((far - part * n) / (cruise + 1)),
    stay = Math.min(tracks - 1, Math.max(3, tracks - 2)),
    turns = [0, 2, 1, 3].filter((k) => k < n);
  return {
    tracks,
    wagons: kinds.length * n,
    dir,
    side: sideOf(site, dir),
    end,
    curve,
    trackZ,
    radius,
    rows: rows.map((d) => z0 + d),
    legs: [z0 + frontLeg, trackZ[tracks - 1] - backLeg],
    lineX: radius.map((r) => curve.x + dir * r),
    tunnel,
    bottom: z0 - yardDepth(tracks),
    spur: null,
    yard: {
      cranes: n,
      kinds,
      part,
      forties: loads.filter(([, feet]) => feet === 40).length,
      count,
      first,
      bays: Math.floor(part / 13),
      runway: [2, first + part * n + 16],
      ladder,
      over,
      move,
      period: Math.max(reset + 2 * count * move, 2 * way + 2 * light + 240) + 20,
      stay,
      start: turns.map((k) => Math.floor((k * stay) / n)),
      way,
      light,
      paths,
    },
  };
}

// Seconds of a period before the first container, for the cranes to go to the next train
const reset = 70;
// A crane starts this long after the one before it, so that they do not move as one.
const lag = 37;
const yardOf = (r: RailSite) => r.yard as RailYard;

// Point of track k at u metres from the buffers
export function yardPoint(r: RailSite, k: number, u: number) {
  const { main, radius, side, cuts } = yardOf(r).paths[k],
    z0 = r.trackZ[k];
  // On the straight, in the ladder and on the main line: metres along X and from the track
  let x = u,
    z = z0;
  if (u > cuts[0] && side) {
    // Along an arc of the turnout: how far it goes and how far it leaves its line
    const go = (a: number) => turnRadius * Math.sin(a),
      off = (a: number) => turnRadius * (1 - Math.cos(a));
    if (u < cuts[1]) {
      const a = (u - cuts[0]) / turnRadius;
      x = cuts[0] + go(a);
      z = z0 + side * off(a);
    } else if (u < cuts[2]) {
      const v = u - cuts[1];
      x = cuts[0] + go(angle) + v * Math.cos(angle);
      z = z0 + side * (off(angle) + v * Math.sin(angle));
    } else {
      const a = Math.max(0, cuts[3] - u) / turnRadius;
      x = yardOf(r).ladder + tangent - go(a) + Math.max(0, u - cuts[3]);
      z = main - side * off(a);
    }
  }
  if (u <= cuts[4]) return { x: r.end + r.dir * x, z };
  const a = Math.min(u - cuts[4], cuts[5] - cuts[4]) / radius;
  return {
    x: r.curve.x + r.dir * radius * Math.sin(a),
    z: main - radius + radius * Math.cos(a) - Math.max(0, u - cuts[5]),
  };
}
// Pose of something that rests on two pivots, `pivot` metres to each side of u
export function yardPose(r: RailSite, k: number, u: number, pivot: number): Pose {
  const a = yardPoint(r, k, u - pivot),
    b = yardPoint(r, k, u + pivot);
  return {
    x: (a.x + b.x) / 2,
    z: (a.z + b.z) / 2,
    angle: Math.atan2(-(b.z - a.z) * r.dir, (b.x - a.x) * r.dir),
  };
}
// Whether something at u, on track k, is still to be seen: the tunnel takes the rest.
const inSight = (r: RailSite, k: number, u: number) =>
  u < yardOf(r).paths[k].cuts[5] + r.curve.z - r.tunnel + 26;

export interface Body {
  kind: number; // of wagonKinds
  u: number; // from the buffers, with the train at rest
  pivot: number;
  look: number;
  wagon: number; // from the buffers, from 0
}
export interface Load {
  u: number;
  feet: number;
  y: number;
  wagon: number;
  body: number;
  full: boolean; // whether the train brings something there
  cargo: "dry" | "reefer" | "tank";
}
export interface Consist {
  bodies: Body[];
  loads: Load[]; // by the number of the container in the train
  order: number[][]; // for each crane, the numbers of its part from the buffers on
}
// Carriers whose containers may be reefers, for the scene to need only three more skins
export const coldLines = [0, 2, 5];
const consists = new WeakMap<RailSite, Map<number, Consist>>();
// Wagons and containers of a train. Every one has the same wagons in each part, in another order,
// so what a crane takes from a train fits on the next one. It is kept while the yard uses it.
export function consist(r: RailSite, turn: number): Consist {
  const known = consists.get(r) ?? new Map<number, Consist>();
  consists.set(r, known);
  const old = known.get(turn);
  if (old) return old;
  if (known.size > 60) known.clear();
  const { cranes, kinds, part, count, forties } = yardOf(r),
    bodies: Body[] = [],
    loads: Load[] = [],
    order: number[][] = [];
  let wagon = 0;
  for (let j = 0; j < cranes; j++) {
    const list = kinds
      // They only change places with the ones near them, so no container has to go far.
      .map((kind, i) => ({ kind, at: i + 2.6 * noise("wagon", turn, j, i) }))
      .sort((a, b) => a.at - b.at);
    let u = first + j * part,
      big = 0,
      small = forties;
    order.push([]);
    for (const { kind } of list) {
      const { long, low, bodies: own, loads: seats } = wagonKinds[kind],
        // A wagon may go either way round.
        way = noise("way", turn, wagon) < 0.5 ? 1 : -1,
        middle = u + long / 2,
        from = bodies.length;
      for (const [at, pivot, look] of own)
        bodies.push({ kind, u: middle + at, pivot, look, wagon });
      for (const [at, feet, body] of way > 0 ? seats : [...seats].reverse()) {
        const id = j * count + (feet === 40 ? big++ : small++),
          luck = noise("cargo", turn, id);
        loads[id] = {
          u: middle + (own.length > 1 ? at : way * at),
          feet,
          y: deckY - low,
          wagon,
          body: from + body,
          full: noise("full", turn, id) > 0.09,
          cargo:
            feet === 20
              ? luck < 0.4
                ? "tank"
                : "dry"
              : luck < 0.3 && coldLines.includes(yardUnit(turn, id) % 8)
                ? "reefer"
                : "dry",
        };
        order[j].push(id);
      }
      u += long;
      wagon++;
    }
    order[j].sort((a, b) => loads[a].u - loads[b].u);
  }
  const made = { bodies, loads, order };
  known.set(turn, made);
  return made;
}

// Track of a train. The two halves of the yard take turns.
export const trackOf = (r: RailSite, turn: number) => {
  const i = mod(turn, r.tracks);
  return i % 2 ? half(r.tracks) + (i >> 1) : i >> 1;
};
export interface YardTrain extends Train {
  // Metres of the diesel from its place behind the train, or null while it is away
  diesel: number | null;
  moving: boolean;
}
// Trains at time t: `s` counts from the start of their stay and `shift` is how far they are from
// their place. Of all the trains and engines only one moves at a time.
export function yardTrains(r: RailSite, time: number): YardTrain[] {
  const { held } = r,
    t = held?.hour(time) ?? time,
    { period, stay, way, light, paths, part, cranes } = yardOf(r),
    now = Math.floor(t / period),
    list: YardTrain[] = [],
    // Seconds at which the diesel comes back and at which the train leaves
    back = stay * period + 20 + light + 30,
    away = back + light + 60;
  for (let turn = now - stay - 1; turn <= now + 1; turn++) {
    const s = t - turn * period;
    if (s < -40 - way || s > away + way) continue;
    const track = trackOf(r, turn),
      out = paths[track].cuts[5] + r.curve.z - r.tunnel + 24,
      tail = out - part * cranes,
      shift = s < 0 ? out * (1 - smooth(1 + (s + 40) / way)) : out * smooth((s - away) / way);
    let own: number | null = shift;
    if (s > 20 && s < back) own = s < 20 + light ? tail * smooth((s - 20) / light) : null;
    else if (s >= back && s < away) own = tail * (1 - smooth((s - back) / light));
    const moving = shift > 0 || (own !== null && own > 0);
    list.push({ turn, track, shift, s, loading: false, diesel: own, moving });
  }
  return held ? list.map((n) => held.train(n, time)) : list;
}
// Place in haulers of the engine that brings a train
export const haulerOf = (turn: number) => mod(turn, haulers.length);
// Poses of the engines of a train: the one that brings it and the diesel. Null when it is not in
// sight.
export function yardEngines(r: RailSite, n: YardTrain): [Pose | null, Pose | null] {
  const { part, cranes } = yardOf(r),
    { long, bogie } = haulers[haulerOf(n.turn)],
    tail = first + part * cranes + hook + diesel.long / 2,
    // Pose at u metres from the buffers
    at = (u: number, pivot: number) =>
      inSight(r, n.track, u) ? yardPose(r, n.track, u, pivot) : null;
  return [
    at(first - hook - long / 2 + n.shift, bogie),
    n.diesel === null ? null : at(tail + n.diesel, diesel.bogie),
  ];
}
// Pose of a part of a wagon of a train, or null in the tunnel
export function bodyPose(r: RailSite, n: YardTrain, b: Body): Pose | null {
  return inSight(r, n.track, b.u + n.shift) ? yardPose(r, n.track, b.u + n.shift, b.pivot) : null;
}

// Number for code() of a container: the train that brings it and its place there. They are mixed so
// that the colours of a train do not come one after another.
export const yardUnit = (turn: number, id: number) => {
  const i = (id * 45 + mod(turn, 128) * 27) & 127;
  return firsts.rail + mod(turn, 1250) * 128 + (i ^ (i >> 3));
};
// The container `id` that train `turn` brought, wherever it is
export function yardLoad(r: RailSite, turn: number, id: number) {
  const { feet, cargo } = consist(r, turn).loads[id];
  return {
    n: yardUnit(turn, id),
    ...(feet === 20 && { feet }),
    ...(cargo !== "dry" && { cargo }),
  };
}
interface Place {
  x: number;
  z: number;
  y: number;
}
// Bay and row where a container waits for the next train. Those of two trains in a row have
// different places. `id` is its number and `odd` that of its train, 0 or 1.
function slotOf(r: RailSite, id: number, odd: number): Place {
  const { count, forties, bays, part } = yardOf(r),
    j = Math.floor(id / count),
    i = id % count,
    big = i < forties,
    b = big
      ? Math.floor(((i + 0.5) * bays) / forties)
      : Math.floor(((i - forties + 0.5) * bays) / (count - forties)),
    row = rowOf(j, b, big ? 2 * odd : 1),
    x = first + j * part + ((b + 0.5) * part) / bays + (big ? 0 : odd ? 3.05 : -3.05);
  return {
    x: r.end + r.dir * x,
    z: r.rows[row],
    y: groundY + baseOf(j, b, row) * tierHeight,
  };
}
// Rows of a bay change places from one to the next.
const rowOf = (j: number, b: number, i: number) => (b * 3 + j + i) % 4;
// Containers that never move, under the ones that wait
const baseOf = (j: number, b: number, row: number) => (b * 5 + row * 3 + j) % 3;
export interface Column {
  x: number;
  z: number;
  feet: number;
  tiers: number; // that never move
}
// Every place of the stack on the ground
export function yardColumns(r: RailSite): Column[] {
  const { cranes, count, forties, bays, part } = yardOf(r),
    // Bays where the n containers of a size wait
    used = (n: number) =>
      new Set(Array.from({ length: n }, (_, i) => Math.floor(((i + 0.5) * bays) / n))),
    [big, small] = [used(forties), used(count - forties)],
    list: Column[] = [];
  for (let j = 0; j < cranes; j++)
    for (let b = 0; b < bays; b++)
      for (let i = 0; i < 4; i++) {
        const row = rowOf(j, b, i),
          twenty = i === 1 && small.has(b),
          busy = twenty || (big.has(b) && i % 2 === 0),
          tiers = busy ? baseOf(j, b, row) : Math.floor(noise("pile", j, b, row) * 4),
          x = first + j * part + ((b + 0.5) * part) / bays;
        for (const at of twenty ? [-3.05, 3.05] : [0])
          list.push({ x: r.end + r.dir * (x + at), z: r.rows[row], feet: twenty ? 20 : 40, tiers });
      }
  return list;
}
const piles = new WeakMap<RailSite, Unit[]>();
// The containers of the stack that never move. The same list on every call.
export function yardStack(r: RailSite): Unit[] {
  let list = piles.get(r);
  if (list) return list;
  let n = firsts.rail + 160000;
  list = yardColumns(r).flatMap(({ x, z, feet, tiers }) =>
    Array.from({ length: tiers }, (_, l) => ({
      x,
      y: groundY + l * tierHeight,
      z,
      angle: 0,
      n: n++,
      place: "Pila del tren",
      ...(feet === 20 && { feet }),
    })),
  );
  piles.set(r, list);
  return list;
}
// By hand only one crane works, and the others wait at both ends of their rails: `own` is its
// number, `parked` the X of each of the others and `span` how far it goes, from the buffers.
export function yardManual(r: RailSite) {
  const { cranes, runway } = yardOf(r),
    own = (cranes - 1) >> 1,
    at = (j: number) =>
      j < own ? runway[0] + craneWide * (j + 0.5) : runway[1] - craneWide * (cranes - 1 - j + 0.5),
    span = [
      runway[0] + craneWide * (own + 0.5) + 1,
      runway[1] - craneWide * (cranes - own - 0.5) - 1,
    ],
    parked = Array.from({ length: cranes }, (_, j) => (j === own ? null : r.end + r.dir * at(j)));
  return { own, parked, span };
}

export interface YardCrane extends RailCrane {
  track: number;
  feet: number; // of the container that it has or goes for
  open: number; // metres between the ends of its spreader
  job: number; // how many places of the train it has finished
}
// Seconds of a move: over the container, down, lock, up, over its place, down, release and up
const go = 16,
  low = go + 12,
  high = low + 16;
// What crane j does at second t. `back` is whether the container goes to the train
function jobAt(r: RailSite, j: number, t: number) {
  const { period, start, move, count } = yardOf(r),
    at = (r.held?.hour(t, j) ?? t) - lag * j,
    p = Math.floor(at / period),
    s = at - p * period - reset,
    turn = p - start[j],
    m = Math.min(count, Math.max(0, Math.floor(s / (2 * move))));
  return { p, turn, m, s, u: s - 2 * m * move };
}
// Number of the container of job m of a period. The cranes go to one end and come back.
const idOf = (r: RailSite, j: number, p: number, turn: number, m: number) => {
  const { count } = yardOf(r);
  return consist(r, turn).order[j][mod(p, 2) ? count - 1 - m : m];
};
// Place of a container on its wagon, with the train at rest
export const seatOf = (r: RailSite, turn: number, id: number): Place => {
  const { u, y } = consist(r, turn).loads[id];
  return { x: r.end + r.dir * u, z: r.trackZ[trackOf(r, turn)], y };
};
// A container that goes between a wagon and a road truck instead of the stack, in job `m` of a crane. With
// `leaves` the truck takes away the one of this train, and otherwise it brings one for an empty place of it.
// From the hour `from` to `to` the truck has to be there, and `at` is when the container changes hands. No
// two have the same `n`.
export interface RoadJob {
  n: number;
  m: number;
  id: number;
  turn: number;
  leaves: boolean;
  x: number;
  from: number;
  to: number;
  at: number;
}
const apart = 6; // jobs of a crane between two trucks, for one to be gone when the next one comes
const jobsByRoad = new WeakMap<RailYard, Map<number, RoadJob[]>>();
// Those of crane j in its period p, one after another
export function roadJobs(r: RailSite, j: number, p: number): RoadJob[] {
  const yard = yardOf(r),
    { trucks, count, start, period, move, over } = yard,
    lane = trucks?.[j];
  if (!lane) return [];
  const known = jobsByRoad.get(yard) ?? new Map<number, RoadJob[]>();
  jobsByRoad.set(yard, known);
  const old = known.get(8 * p + j);
  if (old) return old;
  if (known.size > 200) known.clear();
  const turn = p - start[j],
    list: RoadJob[] = [];
  // First the empty places of this train, which are few, and then those that leave
  for (const leaves of [false, true])
    for (let m = 3; m < count - 3; m++) {
      const id = idOf(r, j, p, turn, m),
        { x } = seatOf(r, turn, id);
      if (consist(r, turn).loads[id].feet !== 40) continue;
      if (consist(r, leaves ? turn : turn - 1).loads[id].full !== leaves) continue;
      if (lane.d * (x - lane.near[0]) < 0 || lane.d * (lane.near[1] - x) < 0) continue;
      if (list.some((o) => Math.abs(o.m - m) < apart)) continue;
      const own = p * period + lag * j + reset + 2 * m * move + (leaves ? high + over : move);
      list.push({
        ...{ n: 8 * (p * count + m) + j, m, id, turn, leaves, x },
        ...(leaves
          ? { from: own - 4, at: own + 13.5, to: own + 19 }
          : { from: own + go - 4, at: own + low + 2, to: own + low + 14 }),
      });
    }
  list.sort((a, b) => a.m - b.m);
  known.set(8 * p + j, list);
  return list;
}
// The one of the container `id` of a train, if any: the crane finds a truck instead of the stack.
function byRoad(r: RailSite, turn: number, id: number) {
  const { count, start } = yardOf(r),
    j = Math.floor(id / count);
  return roadJobs(r, j, turn + start[j]).find((o) => o.id === id);
}
// Whether the crane has a container to put on the place `id` of a train: the one that the train before left
// in the stack or that of a truck
const waitsFor = (r: RailSite, turn: number, id: number) =>
  consist(r, turn - 1).loads[id].full
    ? !byRoad(r, turn - 1, id)?.leaves
    : byRoad(r, turn, id)?.leaves === false;
// The crane takes the container of the train to the stack and brings the one that the train before
// left there. `y` is the height of the centre of the container.
export function yardCrane(r: RailSite, j: number, t: number): YardCrane {
  const { move, count, over } = yardOf(r),
    { p, turn, m, s, u } = jobAt(r, j, t),
    track = trackOf(r, turn),
    waiting = { y: travelY, locked: false, stage: "En espera", move: m, job: m, turn, track };
  // Where it finished with the container before. For the first one it is already over it.
  const [q, done] =
      m || s >= 0
        ? [turn, idOf(r, j, p, turn, Math.max(0, m - 1))]
        : [turn - 1, idOf(r, j, p - 1, turn - 1, count - 1)],
    last = seatOf(r, q, done),
    was = consist(r, q).loads[done].feet;
  if (m === count) return { ...waiting, x: last.x, z: last.z, feet: was, open: longOf(was) };
  const id = idOf(r, j, p, turn, m),
    seat = seatOf(r, turn, id),
    { feet, full } = consist(r, turn).loads[id],
    odd = mod(turn, 2),
    brings = full,
    takes = waitsFor(r, turn, id),
    road = byRoad(r, turn, id),
    // On the trailer of a truck
    bed = road && { x: road.x, z: (yardOf(r).trucks ?? [])[j].z, y: chassis };
  // Share done of the part of the move between seconds a and b
  const share = (v: number, a: number, b: number) => smooth((v - a) / (b - a)),
    // From a, when k is 0, to b, when it is 1
    mixed = (a: number, b: number, k: number) => a + (b - a) * k,
    // On its way to a container it opens for it.
    spread = (k: number) => mixed(longOf(was), longOf(feet), k);
  if (s < 0) {
    // To the next train, along the time that there is before the first container
    const k = share(s + reset, 0, reset);
    return {
      ...waiting,
      x: mixed(last.x, seat.x, k),
      z: mixed(last.z, seat.z, k),
      stage: "Aproximación",
      feet,
      open: spread(k),
    };
  }
  const second = u >= move,
    v = second ? u - move : u,
    [first, other] = [slotOf(r, id, odd), slotOf(r, id, 1 - odd)].map((slot, i) =>
      bed && road.leaves === !i ? bed : slot,
    ),
    [from, to, before] = second ? [other, seat, first] : [seat, first, last],
    works = second ? takes : brings;
  // With nothing to bring or to take it waits over the wagon.
  if (!brings && !takes) {
    const k = second ? 1 : share(v, 0, go);
    return {
      ...waiting,
      x: mixed(last.x, seat.x, k),
      z: mixed(last.z, seat.z, k),
      feet,
      open: spread(k),
    };
  }
  const near = share(v, 0, go),
    far = share(v, high, high + over),
    ends = [
      [go, "Aproximación"],
      [low, "Descenso"],
      [low + 4, "Bloqueo"],
      [high, "Izado"],
      [high + over, "Traslado"],
      [high + over + 12, "Descenso"],
      [high + over + 15, "Desbloqueo"],
      [move, "Retorno"],
    ] as const;
  return {
    x: mixed(mixed(before.x, from.x, near), to.x, far),
    z: mixed(mixed(before.z, from.z, near), to.z, far),
    y: works
      ? travelY +
        (from.y - travelY) * (share(v, go, low) - share(v, low + 4, high)) +
        (to.y - travelY) *
          (share(v, high + over, high + over + 12) - share(v, high + over + 15, move - 1))
      : travelY,
    locked: works && v >= low + 2 && v < high + over + 13.5,
    stage: works ? (ends.find(([end]) => v < end)?.[1] ?? "") : "En espera",
    move: m,
    job: m,
    turn,
    track,
    feet,
    open: spread(second ? 1 : near),
  };
}
export const yardWork = (r: RailSite, t: number) =>
  Array.from({ length: yardOf(r).cranes }, (_, j) => yardCrane(r, j, t));

// How far crane j is with train `turn` and its container `id`: 0 before taking it off, 1 with it on
// the hook, 2 with it in the stack, 3 with the other one on the hook and 4 with that one on the
// wagon.
function stepOf(r: RailSite, turn: number, id: number, jobs: ReturnType<typeof jobAt>[]) {
  const { count, move, over } = yardOf(r),
    j = Math.floor(id / count),
    now = jobs[j];
  if (turn !== now.turn) return turn < now.turn ? 4 : 0;
  if (now.s < 0) return 0;
  const p = consist(r, turn).order[j].indexOf(id),
    m = mod(now.p, 2) ? count - 1 - p : p;
  if (m !== now.m) return m < now.m ? 4 : 0;
  const v = now.u % move,
    k = v < low + 2 ? 0 : v < high + over + 13.5 ? 1 : 2;
  return now.u < move ? k : 2 + k;
}
// Which containers hang or are on a train that moves, as text: while it is the same, only those
// have another pose.
export function yardKey(r: RailSite, t: number) {
  const cranes = yardWork(r, t).map((c, j) => {
    const { u, m, turn } = jobAt(r, j, t);
    return `${turn} ${m} ${c.locked} ${u >= yardOf(r).move}`;
  });
  const trains = yardTrains(r, t).map((n) => {
    // Of one that moves, also how much of it is out of the tunnel
    const { bodies, loads } = consist(r, n.turn),
      out = (list: { u: number }[]) =>
        list.filter(({ u }) => inSight(r, n.track, u + n.shift)).length;
    return n.moving ? `${n.turn} ${out(bodies)} ${out(loads)}` : n.turn;
  });
  return `${cranes.join()} ${trains}`;
}
// Every container of the yard at time t, first the ones that never move. It makes about a thousand
// objects, so what draws it calls it only when yardKey() changes. `ride` is the train that carries
// each one, and `crane` the crane from which it hangs.
export function yardCargo(r: RailSite, t: number): Unit[] {
  const list = [...yardStack(r)],
    { count, cranes } = yardOf(r),
    jobs = Array.from({ length: cranes }, (_, j) => jobAt(r, j, t)),
    work = yardWork(r, t);
  const unit = (turn: number, id: number) => yardLoad(r, turn, id);
  for (const train of yardTrains(r, t)) {
    const { turn, track } = train,
      { loads } = consist(r, turn);
    for (const [id, load] of loads.entries()) {
      const step = stepOf(r, turn, id, jobs),
        own = step === 0 && load.full,
        other = step === 4 && waitsFor(r, turn, id);
      if ((!own && !other) || !inSight(r, track, load.u + train.shift)) continue;
      if (load.wagon < (train.off ?? 0)) continue;
      list.push({
        ...ridePose(r, train, id),
        ...unit(own ? turn : turn - 1, id),
        place: `Vía ${track + 1}`,
        ride: { turn, id },
      });
    }
  }
  for (const [j, { turn }] of jobs.entries())
    for (let id = j * count; id < (j + 1) * count; id++) {
      const step = stepOf(r, turn, id, jobs),
        c = work[j],
        road = byRoad(r, turn, id);
      // The one of this train, and the one of the train before. Those of the trucks are in trainroad.js.
      for (const [q, held, there] of [
        [turn, step === 1, step >= 2 && !road?.leaves],
        [turn - 1, step === 3, step < 3 && !(road && !road.leaves)],
      ] as const) {
        if (!(q === turn ? consist(r, q).loads[id].full : waitsFor(r, turn, id))) continue;
        if (!held && !there) continue;
        list.push({
          ...(held ? { x: c.x, y: c.y, z: c.z } : slotOf(r, id, mod(q, 2))),
          angle: 0,
          ...unit(q, id),
          place: held ? "Grúa del tren" : "Pila del tren",
          ...(held && { crane: j }),
        });
      }
    }
  return list;
}
// Pose of the container `id` of a train on its wagon
export function ridePose(r: RailSite, n: YardTrain, id: number) {
  const { loads, bodies } = consist(r, n.turn),
    load = loads[id],
    b = bodies[load.body],
    off = load.u - b.u,
    p = yardPose(r, n.track, b.u + n.shift, b.pivot);
  return {
    x: p.x + r.dir * off * Math.cos(p.angle),
    y: load.y,
    z: p.z - r.dir * off * Math.sin(p.angle),
    angle: p.angle,
  };
}
export interface YardMove {
  at: number;
  crane: number;
  n: number;
  feet: number;
  loading: boolean;
  road: boolean; // to a truck or from it, and not to the stack
  track: number;
  wagon: number; // from 1
}
// Containers that the cranes let go of in period p, for the log
export function yardMoves(r: RailSite, p: number): YardMove[] {
  const { cranes, count, period, start, move, over } = yardOf(r),
    list: YardMove[] = [];
  for (let j = 0; j < cranes; j++)
    for (let m = 0; m < count; m++) {
      const turn = p - start[j],
        id = idOf(r, j, p, turn, m),
        at = p * period + lag * j + reset + 2 * m * move + high + over + 13.5,
        { full, wagon, feet } = consist(r, turn).loads[id],
        road = byRoad(r, turn, id),
        more = { feet, crane: j, track: trackOf(r, turn), wagon: wagon + 1 };
      if (full)
        list.push({
          ...{ at, n: yardUnit(turn, id), loading: false, road: Boolean(road?.leaves), ...more },
        });
      if (waitsFor(r, turn, id))
        list.push({
          ...{ at: at + move, n: yardUnit(turn - 1, id), loading: true, ...more },
          road: road?.leaves === false,
        });
    }
  return list;
}
