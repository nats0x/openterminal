import { fleet } from "./carriers.js";
import { apart, grip, half, rest, sizeOf } from "./sizes.js";

export const lines = [
  "MAERSK",
  "MSC",
  "Hapag-Lloyd",
  "ONE",
  "EVERGREEN",
  "CMA CGM",
  "COSCO",
  "OOCL",
];
// First letters of the numbers of each one
export const prefixes = ["MSKU", "MSCU", "HLXU", "ONEU", "EGHU", "CMAU", "CSLU", "OOLU"];
export const colors = [
  0xb3bfc0, 0xe7b647, 0xef6c19, 0xe21371, 0x087258, 0x10285a, 0x06468e, 0xe8e5db,
];
// Of the hulls of their ships and of the tallest band of the funnel
export const hulls = [0x48a7ce, 0x23292f, 0x192f41, ...colors.slice(3)],
  funnels = [0x48a7ce, 0xe2c78a, 0xee7720, colors[3], 0xe7eeed, 0xe7eeed, colors[6], 0xe0b95a];
// Where the numbers of each kind of container start. code() tells eight million apart, and there
// is room up to the next one, so no two containers in sight carry the same.
export const firsts = {
  lane: 0,
  gate: 1920000,
  exchange: 3168000,
  rail: 3200000,
  yard: 3400000,
  deck: 4544000,
};
// ISO 6346 number of a container: the prefix of lines[n % 8], six digits and the check digit.
// n is a whole number from 0 up. Past eight million they start again.
export function code(n) {
  const s =
    prefixes[n % 8] + String((Math.floor(n / 8) * 7919 + 605312) % 1000000).padStart(6, "0");
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const k = s.charCodeAt(i) - 55;
    sum += (k >= 10 ? k + Math.floor((k - 1) / 10) : Number(s[i])) * 2 ** i;
  }
  return s + ((sum % 11) % 10);
}
// Text with the number of one container, or with those of two that go together
export const unitText = (n, mate) => (mate === undefined ? code(n) : `${code(n)} + ${code(mate)}`);
// Metres and seconds. Limits for a single-lift Post Panamax STS.
export const cycleSeconds = 150,
  mph = 3600 / cycleSeconds;
// Two two-deep stacks and a single tier, above three permanent tiers.
export const slots = [
  { row: 0, tier: 5, tonnes: 12 },
  { row: 0, tier: 4, tonnes: 18 },
  { row: 1, tier: 4, tonnes: 17 },
  { row: 2, tier: 5, tonnes: 14 },
  { row: 2, tier: 4, tonnes: 20 },
];
export const deck = 15.57,
  stacked = 6.66,
  chassis = 2.76;
// Z of the trolley over the row of a slot, in the frame of the quay
export const source = (k) => 19.6 + slots[k].row * 2.7,
  // Height of the centre of the container of a slot
  deckAt = (k) => deck + (slots[k].tier - 4) * 2.64,
  // Place k of the block, 0 to 2, in metres from the truck lane, negative towards the stacks
  target = (k) => -15.5 + 3 * k;
// Checks a list of moves, in order, against the containers in each row of the bay.
export function planBay(manifest, heights) {
  const used = new Set();
  for (const job of manifest) {
    const { row, tier, tonnes, load } = job;
    if (
      !Number.isInteger(row) ||
      row < 0 ||
      row >= heights.length ||
      !Number.isInteger(tier) ||
      tier < 4 ||
      tier > 5
    )
      throw Error("Posición fuera del plan");
    if (!job.released) throw Error("Falta autorización de movimiento");
    if (load && (!job.verified || !Number.isFinite(tonnes) || tonnes <= 0))
      throw Error("Falta VGM");
    if (!(tonnes > 0 && tonnes <= 30)) throw Error("Masa fuera del perfil de prueba");
    if (used.has(job.id)) throw Error("Contenedor duplicado");
    if (load && tier !== heights[row] + 1) throw Error("Celda ocupada o sin apoyo");
    if (!load && tier !== heights[row]) throw Error("La unidad no está accesible por arriba");
    used.add(job.id);
    heights[row] += load ? 1 : -1;
  }
  return manifest;
}
// Dual cycling: the STS takes a container ashore in an even cycle and puts another one aboard
// in the next. Twelve cycles, half an hour, leave the bay as it was, and what one move takes
// from the ship or from the block another one brings, so nothing has to be replenished.
export const round = 12;
const ring = 3; // places in the block. The box that arrives first is the first to leave
// Remainder from 0 to k - 1, also when n is negative
const wrap = (n, k) => ((n % k) + k) % k;
// The moves of a round, one per cycle: `slot` is the cell of the ship, `place` the one of the block
// and `mix` chooses the carrier in laneUnit(). planBay checks them as the module loads.
export const jobs = planBay(
  [0, 4, 1, 3, 2, 2, 3, 1, 4, 0, 2, 2].map((slot, id) => ({
    ...slots[slot],
    id,
    slot,
    load: id % 2 === 1,
    place: (id >> 1) % ring,
    // A cell or a place always holds boxes of the same carrier when one takes over from another.
    mix: [0, 1, 0, 1, 2, 3, 1, 0, 1, 0, 3, 2][id],
    verified: true,
    released: true,
  })), // even ones go ashore and odd ones aboard
  [5, 4, 3],
);
// Cycles from a load to the discharge that empties the same cell, and the other way round.
const reach = (id, d) => {
  let k = 1;
  while (jobs[wrap(id + d * k, round)].slot !== jobs[id].slot) k++;
  return k;
};
for (const j of jobs) j.reach = reach(j.id, j.load ? 1 : -1);
const loadingSteps = [
  "Alineación RTG",
  "Bloqueo RTG",
  "Izado en patio",
  "Carro a camión",
  "Descenso al camión",
  "Desbloqueo RTG",
  "Salida del camión",
  "Transporte a muelle",
  "Alineación STS",
  "Bloqueo STS",
  "Izado en muelle",
  "Carro a buque",
  "Estiba a bordo",
  "Desbloqueo STS",
  "A bordo",
];
export const flows = [
  "Aproximación",
  "Bloqueo STS",
  "Izado a bordo",
  "Carro a muelle",
  "Descenso al camión",
  "Desbloqueo STS",
  "Salida del camión",
  "Transporte a patio",
  "Alineación RTG",
  "Bloqueo RTG",
  "Izado en patio",
  "Carro a bloque",
  "Apilado",
  "Desbloqueo RTG",
  "En bloque",
];
// The steps that name a truck, and what they say with another machine
const truckSteps = ["Carro a camión", "Descenso al camión", "Salida del camión"],
  machineSteps = {
    agv: ["Carro a AGV", "Descenso al AGV", "Salida del AGV"],
    shuttle: ["Carro a carril", "Descenso al suelo", "Recogida del shuttle"],
  },
  // Those that name the crane of the yard, and what they say with an automatic one
  ascSteps = {
    "Alineación RTG": "Alineación ASC",
    "Bloqueo RTG": "Bloqueo ASC",
    "Desbloqueo RTG": "Desbloqueo ASC",
  };
export const ends = [9, 13, 25, 42, 69, 73, 76, 95, 99, 103, 119, 136, 143, 147];
// Integrate a trapezoidal speed profile. Smooth acceleration and braking
// with zero velocity at both ends, including the final contact.
export function stroke(t, start, end, ramp, dist) {
  const u = t - start,
    duration = end - start;
  if (u <= 0) return 0;
  if (u >= duration) return dist;
  const top = dist / (duration - ramp);
  // Metres run in the first x seconds of a ramp that ends at 1 m/s
  const acc = (x) => (x * x * x * (1 - x / (2 * ramp))) / (ramp * ramp);
  if (u < ramp) return top * acc(u);
  if (u > duration - ramp) return dist - top * acc(duration - u);
  return top * (u - ramp / 2);
}
// The work of a crane, in its own cycles: calls = { weekly, list: [[first, count], …] }.
export function callOf(cycle, { weekly, list }) {
  const w = Math.floor(cycle / weekly),
    at = cycle - w * weekly;
  return w * list.length + list.findLastIndex(([first]) => first <= at);
}
// First cycle and number of cycles of a call. callOf is the way back, and gives the last call that
// has begun, even when its work is over. Both number the calls from week 0 of 1970. The lane of a crane
// also has `cuts`, a function that gives its own part of a call as [cycles that it comes later, cycles],
// with 0 cycles for one that it does not work.
export function spanOf(call, { weekly, list, cuts }) {
  const n = list.length,
    [first, count] = list[wrap(call, n)],
    [late, own] = cuts?.(call) ?? [0, count];
  return [first + late + weekly * Math.floor(call / n), own];
}
// Ships start and finish work a quarter of an hour, six cycles, from the half hour.
export function jobAt(cycle, calls) {
  if (calls) {
    const [first, count] = spanOf(callOf(cycle, calls), calls);
    if (cycle < first || cycle >= first + count) return;
  }
  return jobs[wrap(Math.floor(cycle) + 6, round)];
}
// Feet of the container of a cycle of a lane of dispatch(). Those of 20 ft are two.
export const laneFeet = ({ sizes }, cycle) => sizes?.[jobAt(cycle).mix] ?? 40;
// Whether the quay crane of a lane takes the two of 20 ft of a job one by one. The first one of a
// discharge, which is the last one of a load, has the front half of its place, and in what goes by
// cycles the other one has half a cycle more.
const single = ({ loose, sizes }, job) =>
  Boolean(job) && loose === Number(job.load) && sizes?.[job.mix] === 20;
export const splitAt = (lane, cycle) => single(lane, jobAt(cycle));
// Lifts of a quay crane in a round of jobs
export const liftsOf = (lane) => round + jobs.filter((job) => single(lane, job)).length;
// What the spreader of a lane does for a job, or for none
const holdOf = (job, sizes) => {
  const feet = (job && sizes?.[job.mix]) ?? 40;
  return grip(feet, feet === 20);
};
// Between two grips, at a share k of the way
const between = (a, b, k) => ({
  open: a.open + (b.open - a.open) * k,
  twin: a.twin + (b.twin - a.twin) * k,
});
// Trolley and hook at a time of the crane clock. A pair of moves takes 300 s: ashore up to 73,
// and back from the next truck between 211 and 271. Without a job it waits over the truck lane.
// The second one of 20 ft that comes ashore by itself is down at 133, and the first one that goes
// aboard so leaves its truck at 151.
const pair = 2 * cycleSeconds;
// `crane` is the Z of the trolley in the frame of the quay and `hook` the height of the centre of
// the container, held or not. t is the `sts` of clocks(). Without `calls` the crane never stops.
// The third one is the lane of dispatch(), for where its machines take the containers. Without it
// they are trucks. `open` is how long the spreader is, in metres, and `twin` goes from 0 to 1 as
// its middle twistlocks come down for two of 20 ft. Both change only while it is empty and up.
// `dx` are the metres along the quay from the crane to its usual place.
// A simulated incident gives the lane two more: `over`, the metres that the trolley is beyond its
// place, and `up`, those of the hook above it.
export function stsAt(t, calls, own = {}) {
  const { laneZ: lane = -10, low = chassis, sizes } = own;
  const n = Math.floor(t / pair),
    s = t - n * pair,
    [before, job, next] = [-1, 0, 2].map((k) => jobAt(2 * n + k, calls)),
    load = jobAt(2 * n + 1, calls),
    // Metres done so far of a move of d between seconds a and b, with ramps of r seconds
    travel = (a, b, r, d) => stroke(s, a, b, r, d),
    // Metres from the truck lane to the row of a job, or 0 without one
    over = (j) => (j ? source(j.slot) - lane : 0),
    // Metres along the quay for a job that begins or ends with the front one of two of 20 ft
    aside = (j) => (single(own, j) ? half : 0),
    [was, first, second, then] = [before, job, load, next].map((j) =>
      single(own, j) ? grip(20) : holdOf(j, sizes),
    );
  if (!job)
    return {
      crane:
        lane + over(before) - travel(2, 22, 3.5, over(before)) + travel(270, 295, 3.5, over(next)),
      dx: aside(before) - travel(2, 22, 3.5, aside(before)) + travel(270, 295, 3.5, aside(next)),
      hook: 23,
      locked: false,
      ...(s < 150
        ? between(was, rest, travel(2, 22, 3.5, 1))
        : between(rest, then, travel(270, 295, 3.5, 1))),
    };
  const [level, stow] = [job, load].map((j) => deckAt(j.slot)),
    [ashore, aboard] = [job, load].map((j) => single(own, j)),
    turn = ashore ? 148 : 88; // when it opens or closes for the load
  let crane =
      lane +
      over(job) -
      travel(25, 42, 3.5, over(job)) +
      travel(242, 259, 3.5, over(load)) +
      (next ? travel(284, 299, 3, over(next) - over(load)) : 0),
    hook =
      23 +
      travel(0, 9, 3, level - 23) +
      travel(13, 25, 3, 23 - level) +
      travel(42, 69, 5, low - 23) +
      travel(73, 86, 3, 23 - low) +
      travel(198, 211, 3, low - 23) +
      travel(215, 242, 5, 23 - low) +
      travel(259, 271, 3, stow - 23) +
      travel(275, 284, 3, 23 - stow),
    dx = aside(job) + (next ? travel(284, 299, 3, aside(next) - aside(load)) : 0);
  // Back to the ship for the second one, while the crane goes from one half to the other
  if (ashore) {
    crane += travel(77, 91, 3.5, over(job)) - travel(106, 120, 3.5, over(job));
    hook +=
      travel(88, 96, 2.5, level - 23) +
      travel(100, 110, 3, 23 - level) +
      travel(112, 129, 4, low - 23) +
      travel(133, 146, 3, 23 - low);
    dx += travel(77, 91, 3, -2 * half) + travel(146, 166, 3.5, half);
  }
  // The same backwards
  if (aboard) {
    crane += travel(164, 178, 3.5, over(load)) - travel(193, 207, 3.5, over(load));
    hook +=
      travel(138, 151, 3, low - 23) +
      travel(155, 172, 4, 23 - low) +
      travel(174, 184, 3, stow - 23) +
      travel(188, 196, 2.5, 23 - stow);
    dx += travel(118, 138, 3.5, -half) + travel(193, 207, 3, 2 * half);
  }
  return {
    crane: crane + (own.over ?? 0),
    dx,
    hook: hook + (own.up ?? 0),
    locked:
      (s >= 13 && s < 73) ||
      (s >= 211 && s < 271) ||
      (ashore && s >= 100 && s < 133) ||
      (aboard && s >= 151 && s < 184),
    ...(s < 200
      ? between(first, second, travel(turn, turn + 20, 3.5, 1))
      : between(second, next ? then : second, travel(284, 299, 3, 1))),
  };
}
// Between trucks the RTG drives to another bay and moves a container to the next row there. Rows are
// distances from the truck lane.
export const tripSeconds = 63; // with the way there and back
const works = 35; // seconds of a trip in the other bay
export const rowsMoved = [6.5, 9.5],
  cruise = 12.6; // height of the empty hook over stacks of five
// What a crane keeps of an order while it waits for the next one: the bay, the row where it has left the
// container and, if it is not the one of its work, the height of its hook.
export const keeps = {
  // On tyres it goes along its block with the trolley over the lane.
  tyres: { bay: 1, row: 0 },
  // An automatic crane, with its empty spreader over stacks of five and the boards of their racks
  rails: { bay: 1, row: 1, high: 13.2 },
  // The same with stacks of six, which its hook only goes past over the lane
  lane: { bay: 1, row: 0, high: 13.2 },
  // And with a rack of six across the lane. It goes back to its vehicles after each order.
  none: { bay: 0, row: 0 },
};
// Whether the hook of a crane is up: at the height `top` with a container, and at that of its rest without one
export const isUp = ({ height, locked }, top, { high = top }) =>
  height >= (locked ? top : high) - 0.5;
// Seconds of the gantry to a bay d metres away, and those of its ramps. The bays next to the working one
// are 14 s away, and to the rest of its half an automatic crane goes at 4 m/s.
export const rideOf = (d) => (Math.abs(d) < 45 ? [14, 3] : [Math.abs(d) / 4 + 6, 6]);
// The same from one place to another. Between the two bays at the sides of the working one it goes at 2.4 m/s,
// from one half of a trailer to the other it takes 11 s, and any of the halves is as far as its middle.
function rideFrom(a, b) {
  const d = Math.abs(b - a),
    far = Math.max(Math.abs(a), Math.abs(b));
  if (d > 0 && d < 7) return [11, 3];
  if (Math.min(Math.abs(a), Math.abs(b)) < 4) return rideOf(far);
  return d < 45 || far >= 45 ? rideOf(d) : [d / 2.4 + 3, 3];
}
const tripOf = (d) => 2 * rideOf(d)[0] + works;
// How many of the bays of a crane, which go from the nearest one on, have a trip of so many seconds at most
const reachable = (stops, seconds) => stops.filter((d) => tripOf(d) <= seconds).length;
// The same between two vehicles of a crane of the quay
export const nearOf = (stops) => reachable(stops, 118);
// Second of a pair of cycles at which the trip of that one to a bay begins, 14 before it gets there. It has
// time to come from its vehicles, once the last one has its container, and to be back for the next one.
const tripAt = (d) => Math.min(5, 88 - tripOf(d)) + rideOf(d)[0] - 14;
// What a crane does in a bay with a container of the row `from`, that it takes to the row `to`, w seconds
// after the 14 before it gets there. The hook comes and goes at the height `high` when it is empty, and at
// `top` with the container. The trolley comes from the row `at` and goes back to the lane, unless it `stays`
// over the last one. It ends at w = 49.
export function swapRow(w, from, to, high, top, stays = 0, at = 0) {
  // Metres done so far of a move of d between seconds a and b, with ramps of 1.5 seconds
  const travel = (a, b, d) => stroke(w, a, b, 1.5, d);
  return {
    // Trolley and hoist overlap over the low rows, as a driver would do.
    trolley:
      at +
      travel(stays ? 0 : 14, 20.5, from - at) +
      travel(29, 34, to - from) -
      travel(42, 49, stays ? 0 : to),
    height:
      high +
      travel(18, 24, stacked - high) +
      travel(25.5, 31, top - stacked) -
      travel(32, 38, top - stacked) +
      travel(39.5, high > cruise ? 45.5 : 45, high - stacked),
    locked: w >= 25 && w < 39,
  };
}
const home = { dx: 0, row: 0 }, // where a crane gives to its vehicles and takes from them
  // Odd moves in a bay undo the previous one.
  side = (moves) => ((moves % 2) + 2) % 2,
  // Second of swapRow() at which a trip is over, with the way back if the crane does not stay there
  overAt = (keep, ride = 14) => 49 + (keep.bay ? 0 : ride);
// Where a crane is after trip number `turn` of shuffleAt(), as { dx, row }
function endOf(turn, stops, keep, lo, hi, times = 1) {
  const n = hi - lo,
    own = wrap(turn, n);
  return {
    dx: keep.bay * stops[lo + own],
    row: keep.row * rowsMoved[side(times * ((turn - own) / n + 1))],
  };
}
// Trip number `turn`, at second w of swapRow(). `stops` are the other bays, in metres from the working
// one, and `top` the height of the hook with a container. Until it sets off the crane is at `from`, as
// { dx, row }, and afterwards it stays where the trip ends. `away` is only true in between, and `moved`
// always has the container of every stop. The trips take turns among the bays from number `lo` to the one
// before `hi`. In each one it moves the container `times` times, `every` so many seconds.
function shuffleAt(w, turn, stops, top, from, keep, lo, hi, times = 1, every = works) {
  const n = hi - lo,
    own = wrap(turn, n),
    bay = lo + own,
    [ride, ramp] = rideFrom(from.dx, stops[bay]),
    now = Math.max(0, Math.min(times - 1, Math.floor((w - 14) / every))),
    odd = side((times * (turn - own)) / n + now),
    was = rowsMoved[odd],
    // Without a height of its own it goes up to cross other bays, and comes down before it stops.
    high = keep.high ?? (Math.abs(stops[bay]) < 45 ? top : cruise),
    more = keep.high ? 0 : high - top,
    last = 49 + (times - 1) * every,
    over = last + (keep.bay ? 0 : ride),
    v = w - now * every,
    swap = swapRow(
      v,
      was,
      rowsMoved[1 - odd],
      high,
      top,
      keep.row,
      now ? keep.row * was : from.row,
    ),
    { trolley, locked } = swap,
    height =
      swap.height -
      stroke(20 - ride - w, 0, 6, 1.5, more) -
      stroke(w, last + ride - 6, last + ride, 1.5, more),
    dx =
      from.dx +
      stroke(w, 14 - ride, 14, ramp, stops[bay] - from.dx) -
      (keep.bay ? 0 : stroke(w, last, over, ramp, stops[bay]));
  const moved = stops.map((x, i) => {
    if (i === bay && locked) return { dx: x, row: trolley, y: height, held: true };
    const done =
      (i < lo || i >= hi ? 0 : times * Math.ceil((turn - i + lo) / n)) +
      (i === bay ? now + (v >= 39 ? 1 : 0) : 0);
    return { dx: x, row: rowsMoved[side(done)], y: stacked, held: false };
  });
  return { dx, trolley, height, locked, moved, away: w > 14 - ride && w < over, ...rest };
}
// The trip to a bay that is far when `on`, or the one to a bay that is near, with the containers of both.
// The bays that are far are those from number `lo` on.
const either = (near, far, lo, on) => ({
  ...(on ? far : near),
  moved: near.moved.map((m, i) => (i < lo ? m : far.moved[i])),
});
// An empty crane on its way from one place to another, where it is at second `due`
function rideTo(t, due, from, to) {
  const [ride, ramp] = rideFrom(from.dx, to.dx);
  return {
    dx: from.dx + stroke(t, due - ride, due, ramp, to.dx - from.dx),
    trolley: from.row + stroke(t, due - 14, due, 3, to.row - from.row),
    away: from.dx !== to.dx && t > due - ride && t < due,
  };
}
// Cycles of a crane between two visits of the same truck, or that go by from when the RTG gives a
// load until the STS takes it
export const turnsOf = ({ trucks, boxes, turns }) => turns ?? trucks * boxes;
// Full state of the RTG that serves a crane, with t the `rtg` of clocks(). The trolley is measured
// from the lane to the stacks. `reach` are the metres that the crane goes from a transfer area to its
// working bay with each container, and `keep` is one of `keeps`. The load that it gives to a truck is the
// one of turnsOf(lane) cycles later, when the truck is back at the crane.
export function laneRtg(t, stops, lane, reach = 0, keep = keeps.tyres) {
  const n = Math.floor(t / pair),
    s = t - n * pair,
    // What it puts in the block and what it takes from there in a pair of cycles
    work = (k) => [jobAt(2 * k, lane.calls), jobAt(2 * k + 1 + turnsOf(lane), lane.calls)],
    near = nearOf(stops),
    more = reachable(stops, 175) - near,
    // Number of the bay that is farther where it goes in a pair without a ship, or 0. It goes twice to each
    // one, so all is as it was when the next ship comes.
    farIn = (k) => {
      const two = 2 * Math.floor(k / 2);
      return more > 0 && [...work(two), ...work(two + 1)].every((job) => !job)
        ? near + wrap(two / 2, more)
        : 0;
    },
    // Where it is after the trip of a pair to a bay that is near, and after all that it does in the pair
    visited = (k) => endOf(k, stops, keep, 0, near),
    after = (k) => {
      const [put, take] = work(k),
        bay = farIn(k);
      if (take) return home;
      if (put) return { dx: keep.bay * reach, row: -keep.row * target(put.place) };
      return bay ? endOf(k, stops, keep, bay, bay + 1) : visited(k);
    },
    // That trip of a pair, for a crane that comes from a place
    visit = (k, from) => {
      const w = t - k * pair - tripAt(stops[wrap(k, near)]);
      return shuffleAt(w, k, stops, 10.5, from, keep, 0, near);
    };
  const [put, take] = work(n),
    bay = farIn(n),
    here = stops[wrap(n, near)],
    [ride] = rideOf(stops[bay]),
    // Seconds of the pair from the end of that trip to that of its work
    begins = tripAt(here) + overAt(keep, rideOf(here)[0]),
    ends = take ? 270 : put ? 200 : bay ? 78 + ride + overAt(keep, ride) : begins,
    busy = s >= begins && s < ends;
  let trip = busy ? visit(n, home) : s < begins ? visit(n, after(n - 1)) : visit(n + 1, after(n));
  if (bay) {
    const far = shuffleAt(s - 78 - ride, n, stops, 10.5, visited(n), keep, bay, bay + 1);
    trip = either(trip, far, near, busy);
  }
  // Metres done so far of a move of d between seconds a and b, with ramps of r seconds
  const travel = (a, b, r, d) => stroke(s, a, b, r, d),
    [first, second] = [put, take].map((j) => holdOf(j, lane.sizes)),
    hold =
      s < 120
        ? between(rest, first, travel(69, 88, 3, 1))
        : s < 200
          ? between(first, second, travel(157, 177, 3, 1))
          : between(second, rest, travel(272, 298, 3, 1));
  if (!busy || bay) return { ...trip, ...hold };
  const high = keep.high ?? 10.5,
    floor = lane.low ?? chassis;
  let height = high;
  if (put)
    height +=
      travel(89, 99, 1.5, floor - high) +
      travel(103, 119, 3, 10.5 - floor) +
      travel(136, 143, 1, stacked - 10.5) +
      travel(150, 156, 1.5, high - stacked);
  if (take)
    height +=
      travel(203, 209, 1.5, stacked - high) +
      travel(216, 223, 1, 10.5 - stacked) +
      travel(240, 256, 3, floor - 10.5) +
      travel(260, 270, 1.5, high - floor);
  // It is with its vehicles in time or, with nothing to put, over what it takes.
  const from = visited(n),
    way = put
      ? rideTo(s, 88, from, home)
      : rideTo(s, keep.row ? 197 : 180, from, { dx: keep.bay * reach, row: from.row }),
    [there, back] = [put ? 119 : 180, take ? 223 : 156],
    to = put ? -target(put.place) : from.row,
    then = take ? -target(take.place) : keep.row * to;
  return {
    ...trip,
    ...hold,
    away: way.away,
    dx:
      way.dx +
      (put || !keep.bay ? travel(there, there + 17, 3, reach) : 0) -
      (take || !keep.bay ? travel(back, back + 17, 3, reach) : 0),
    trolley:
      way.trolley +
      (put ? travel(119, 136, 2, to) : 0) +
      travel(180, 200, 2, then - to) -
      (take ? travel(223, 240, 2, then) : 0),
    height,
    locked: Boolean((put && s >= 103 && s < 147) || (take && s >= 212 && s < 256)),
  };
}
// RTG of a block with road trucks, at second e of its station. What a container leaves free of
// `period` goes on trips to other bays: one when it is 150 s, and three or so when it is 300.
// An automatic crane also goes to the ones that are far: in every turn of 300 s, and with 150 only before
// the first truck of ten, the longest wait. `reach` and `keep` are those of laneRtg() and `places` are
// those of gatePlaces().
export function stationRtg(e, period, stops, reach = 0, places = [], keep = keeps.tyres) {
  const m = yardAt(e, period, keep),
    often = period > cycleSeconds,
    long = period - (often ? 87 + 52 : 35), // seconds that there are at least for a far one
    near = reachable(stops, tripSeconds),
    more = reachable(stops, long) - near,
    // Seconds that a turn leaves for the far one, and trips that fit between it and the next turn
    kept = (turn) => (more > 0 && (often || turn === 2 * row - 1) ? long : 0),
    fit = (turn) =>
      Math.floor(
        (period - (takes(turn) ? 35 : 87) - (takes(turn + 1) ? 52 : 0) - kept(turn)) / tripSeconds,
      ),
    // Trips that fit in the first n turns
    sum = (n) => Array.from({ length: n }, (_, k) => fit(k)).reduce((a, b) => a + b, 0),
    at = wrap(m.cycle, 2 * row),
    [first, trips] = [kept(at), fit(at)],
    u = m.s - (m.take ? 35 : 87),
    k = Math.max(0, Math.min(trips, Math.floor((u - first - overAt(keep)) / tripSeconds) + 1)),
    round = (m.cycle - at) / (2 * row),
    turn = round * sum(2 * row) + sum(at), // number of the first trip of this turn
    visit = often ? m.cycle : round, // and of the one to a bay that is far
    [ride] = more > 0 ? rideOf(stops[near + wrap(visit, more)]) : [0],
    far = first > 0 && u < ride - 14 + overAt(keep, ride);
  // Where it has the container of a turn: with its truck or, with `inside`, in the block. One of 20 ft on
  // its own is `aside` from the middle of the trailer.
  const placeOf = (n) => places[wrap(brought(n), 2 * row)] ?? {},
    place = (n, inside) => ({
      dx: (placeOf(n).aside ?? 0) + (inside ? keep.bay * reach : 0),
      row: inside ? keep.row * rowOf(n) : 0,
    }),
    done = place(m.cycle, !m.take),
    // Where it is before trip number i of this turn to a bay that is near
    before = (i) => {
      if (i) return endOf(turn + i - 1, stops, keep, 0, near);
      return first ? endOf(visit, stops, keep, near, near + more) : done;
    },
    i = Math.max(0, Math.min(k, trips - 1)),
    w = trips ? u - first - i * tripSeconds : -Infinity;
  let trip = shuffleAt(w, turn + i, stops, 11, before(i), keep, 0, near);
  if (more > 0) {
    const w = first ? u - ride + 14 : -Infinity;
    trip = either(trip, shuffleAt(w, visit, stops, 11, done, keep, near, near + more), near, far);
  }
  // Between two containers it goes to the length of the next one, on its way to the trips and in the last
  // seconds before it is due there.
  const next = m.cycle + 1,
    due = period - (takes(next) ? readyAt(keep) : 0),
    [here, then] = [m.cycle, next].map((n) => {
      const { feet = 40, twin } = placeOf(n);
      return grip(feet, twin);
    }),
    opened = between(here, first + trips ? rest : here, stroke(u, 0, 14, 3, 1)),
    hold = between(opened, then, stroke(m.s, due - 14, due, 3, 1));
  if (m.s < (m.take ? 35 : keep.row ? 68 : 87))
    return {
      ...trip,
      ...hold,
      dx: place(m.cycle).dx + reach * m.over,
      trolley: m.trolley,
      height: m.height,
      locked: m.locked,
    };
  const way = far || k < trips ? {} : rideTo(m.s, due, before(trips), place(next, takes(next)));
  return { ...trip, ...hold, ...way };
}
// RTG with nobody to serve for a while. It makes one short trip in every cycle of 150 s, and rests for what
// is left of it.
export function nearRtg(t, stops, keep = keeps.tyres) {
  const near = reachable(stops, tripSeconds),
    turn = Math.floor((t - overAt(keep)) / cycleSeconds) + 1,
    from = endOf(turn - 1, stops, keep, 0, near);
  return shuffleAt(t - turn * cycleSeconds, turn, stops, 11, from, keep, 0, near);
}
// One of those trips from its vehicles, at second w of swapRow(), and back with them at second `due`
export function tripRtg(w, turn, stops, due, keep) {
  const near = reachable(stops, tripSeconds),
    trip = shuffleAt(w, turn, stops, 11, home, keep, 0, near);
  if (w < overAt(keep)) return trip;
  return { ...trip, ...rideTo(w, due, endOf(turn, stops, keep, 0, near), home) };
}
// RTG without orders. Of every 20 minutes, one with bays that are far spends 10 in one of them, and leaves all
// as it was. The two cranes of a block take turns: `second` is the one that goes later. Each one is again in
// a bay by its end when the other one gets to those that are far.
export function idleRtg(t, stops, second = false, keep = keeps.tyres) {
  const near = reachable(stops, tripSeconds),
    more = stops.length - near;
  if (!more) return nearRtg(t, stops, keep);
  const half = 4 * cycleSeconds,
    u = t - (second ? half : 0),
    round = Math.floor(u / (2 * half)),
    s = u - 2 * half * round,
    turn = 4 * (round + (second ? 1 : 0)), // number of its next trip to a bay that is near
    k = Math.max(0, Math.min(3, Math.floor((s - half - overAt(keep)) / cycleSeconds) + 1)),
    [ride] = rideOf(stops[near + wrap(round, more)]),
    every = (half - 2 * ride - works) / 3,
    visited = (i) => endOf(i, stops, keep, 0, near),
    from = k ? visited(turn + k - 1) : endOf(round, stops, keep, near, stops.length, 4);
  return either(
    shuffleAt(s - half - k * cycleSeconds, turn + k, stops, 11, from, keep, 0, near),
    shuffleAt(
      s - ride + 14,
      round,
      stops,
      11,
      visited(turn - 1),
      keep,
      near,
      stops.length,
      4,
      every,
    ),
    near,
    s < half - (keep.bay ? ride : 0),
  );
}
// A quay crane with a `pace` does not keep time: pace(n) are the seconds that it is late in the pair n of
// its cycles, from its second idle[1] - 300 to idle[0]. It works at its usual speed, and what gets longer or
// shorter is its rest between both, with the hook up and empty.
const pairAt = (v, idle) => Math.floor((v + pair - idle[1]) / pair);
// Seconds that a crane is late when its clock gets to v
export function lateAt({ pace, idle }, v) {
  if (!pace) return 0;
  const n = pairAt(v, idle),
    over = (v - n * pair - idle[0]) / (idle[1] - idle[0]),
    late = pace(n);
  return over > 0 ? late + (pace(n + 1) - late) * over : late;
}
// The clock of a crane when that of one that kept time would be at u
function clockAt(lane, u) {
  const { pace, idle } = lane;
  if (!pace) return u;
  let n = pairAt(u, idle);
  while (u < n * pair + idle[1] - pair + pace(n)) n--;
  while (u >= n * pair + idle[1] + pace(n + 1)) n++;
  const late = pace(n),
    rests = n * pair + idle[0],
    long = idle[1] - idle[0],
    s = u - late - rests;
  return s > 0 ? rests + (s * long) / (long + pace(n + 1) - late) : u - late;
}
// The clock of the RTG is `delay` seconds behind: the drive from the quay to the block less 20 s,
// and one cycle more with doubles.
export const clocks = (t, lane) => ({
  sts: clockAt(lane, t + lane.phase),
  rtg: t + lane.phase - lane.delay,
});
// Seconds at which the second one of two of 20 ft goes by the first six steps of `ends`
const later = [96, 100, 110, 120, 129, 133];
// Where the container of a given cycle is, and in which of the fifteen steps. With shuttles it is
// on the ground, at the `quay` or in the `lane` of the block, between a crane and a shuttle. On a
// truck it only says how many metres `aside` it is from the middle, along its own axis. `key` is a
// cycle or, for the other one of two of 20 ft of splitAt(), half a cycle more.
export function cargoAt(t, lane, crane, key) {
  const { block } = crane,
    cycle = Math.floor(key),
    { slot, place, load } = jobAt(cycle),
    second = key > cycle,
    aside = splitAt(lane, cycle) ? (second ? half : -half) : 0,
    clock = clocks(t, lane),
    a = clock.sts - cycle * cycleSeconds,
    b = clock.rtg - cycle * cycleSeconds;
  // Loading runs the steps of a discharge backwards.
  const s = load ? 134 - a : a,
    r = load ? 209 - b - turnsOf(lane) * cycleSeconds : b;
  // How many of the ends of some steps have gone by at second v
  const step = (v, list) => list.filter((e) => v >= e).length,
    atQuay = second ? later : ends.slice(0, 6),
    [, taken, , , , left] = atQuay;
  // Point of the block in the world, `dx` metres from where its crane gives and takes. k goes from
  // the lane, negative over the stacks. In the block and on the ship a container looks the same way as
  // on the truck, as no crane turns it. A shuttle that comes from the other side brings it turned round.
  const stack = (k, y, dx = 0) => {
      const { x, z, angle } = block.at(block.x + dx, block.lane - block.dir * k),
        turned = block.heading > 0 !== Boolean(lane.mirror);
      return beside({ x, y, z, angle: angle + (turned ? Math.PI : 0) });
    },
    // A place, moved to that of a container of 20 ft on its own
    beside = (p) => ({
      ...p,
      x: p.x + aside * Math.cos(p.angle),
      z: p.z - aside * Math.sin(p.angle),
    }),
    // Point of the bay of the ship in the frame of its quay, which the caller takes to the world
    ship = (z, y) => beside({ x: crane.x, y, z, angle: Math.PI });
  // Seconds, of s and of r, at which a truck leaves the crane and gets to the other one, or at which
  // a shuttle takes the container from the ground and leaves it there. A truck waits for the two of
  // 20 ft of splitAt() also when it has something else.
  const wait = lane.loose === Number(load) ? apart : 0,
    [up, down] = lane.hands?.[load ? 1 : 0] ?? [76 + wait, 95];
  // With loading, the crane part comes last.
  const atShip = s < left,
    atYard = r >= 103,
    phase = s < up ? step(s, atQuay) : r < down ? 7 : 8 + step(r, ends.slice(8));
  const base = { slot, cycle, phase: load ? 14 - phase : phase };
  if (atShip) {
    if (s < taken) return { ...base, ...ship(source(slot), deckAt(slot)), where: "ship" };
    const m = stsAt(clock.sts, lane.calls, lane);
    return { ...base, ...ship(m.crane, m.hook), where: "sts" };
  }
  if (atYard) {
    if (r >= 147) return { ...base, ...stack(target(place), stacked, block.reach), where: "block" };
    const m = laneRtg(clock.rtg, block.stops, lane, block.reach, block.keep);
    return { ...base, ...stack(-m.trolley, m.height, m.dx), where: "rtg" };
  }
  if (lane.hands && s < up) return { ...base, ...ship(lane.laneZ, lane.low), where: "quay" };
  if (lane.hands && r >= down) return { ...base, ...stack(0, lane.low), where: "lane" };
  return { ...base, where: "truck", truck: cycle, aside };
}
// Name that the machines of a crane have in the orders and in the log. `carrier` is the one of its
// lane, and `id` the digits of the crane.
export const machineOf = (carrier, id) => `${fleet[carrier]?.tag ?? "CAM"}-${id}`;
// What the crane of a block is, and its name. An automatic one is an ASC, and the others are RTG.
export const craneKind = ({ mode }) => (mode === "auto" ? "ASC" : "RTG");
export const yardCrane = (block) => `${craneKind(block)}-${block.name.trim()}`;
// The order of a container as a TOS would give it, for the card and the list. `phase` is the step
// of cargoAt, `id` the digits of the crane, `feet` its size and `mate` the number of the other one
// when two of 20 ft go together. phrase() translates its texts when they are shown.
export function jobOrder({ n, phase, loading, feet = 40, mate }, id, crane) {
  const { ship, block, carrier } = crane,
    step = (loading ? loadingSteps : flows)[phase],
    yardStep = (craneKind(block) === "ASC" && ascSteps[step]) || step;
  const atQuay = loading ? phase > 7 : phase <= 5;
  const area = block.name.trim();
  return {
    id: `JO-${String(n % 100000).padStart(5, "0")}`,
    type: loading ? "Carga" : "Descarga",
    container: unitText(n, mate),
    size: sizeOf(feet, mate !== undefined),
    operator: lines[n % 8],
    vessel: ship.vessel,
    vesselLengthM: ship.vesselLengthM,
    quay: ship.quay,
    quayLengthM: ship.quayLengthM,
    bollardFrom: ship.bollardFrom,
    bollardTo: ship.bollardTo,
    origin: loading ? area : ship.vessel,
    destination: loading ? ship.vessel : area,
    equipment:
      phase === 6 || phase === 7 ? machineOf(carrier, id) : atQuay ? `STS-${id}` : yardCrane(block),
    status: phase === 14 ? "Completada" : "En curso",
    stage: machineSteps[carrier]?.[truckSteps.indexOf(step)] ?? yardStep,
  };
}

// Road trucks. Five in a row leave a container each, one per row of the bay, and the next five take
// them away, the last one first. So the bay is as it was after ten turns.
const row = 5;
// Tells whether the truck of a turn comes to take a container away.
export const takes = (turn) => wrap(turn, 2 * row) >= row;
// Turn of the truck that brought the container that a turn moves: itself, or the one that left it.
export const brought = (turn) =>
  takes(turn) ? turn - 2 * wrap(turn, 2 * row) + 2 * row - 1 : turn;
// Row of the container of a turn, in metres from the lane
const rowOf = (turn) => 18.5 - 3 * wrap(brought(turn), 2 * row),
  // Seconds before the hour of a truck that takes one away at which its crane begins to get it ready. One that
  // stays over its rows goes straight to that one.
  readyAt = (keep) => (keep.row ? 33 : 52);
// The RTG needs 87 s per container, within the turn set by the gate. For one that a truck takes away
// it does the same backwards, and it begins 52 s before the turn to have it ready for the truck: `s`
// is then negative and `cycle` is already that turn. `part` is the share of the move that is done. What it
// does before and after depends on `keep`, as in laneRtg().
export function yardAt(e, period, keep = keeps.tyres) {
  const now = Math.floor(e / period),
    early = takes(now + 1) && e - now * period >= period - readyAt(keep),
    cycle = early ? now + 1 : now,
    s = e - cycle * period,
    take = takes(cycle),
    slot = wrap(brought(cycle), 2 * row),
    r = take ? 35 - s : s,
    destination = rowOf(cycle),
    high = keep.high ?? 11;
  // Metres done so far of a move of d between seconds a and b, with ramps of r seconds
  const lift = (a, b, ramp, d) => stroke(r, a, b, ramp, d);
  const [stages, ends] = take
    ? [
        [
          "Aproximación",
          "Bloqueo",
          "Izado",
          "Traslado",
          "Descenso al camión",
          "Desbloqueo",
          "Retorno",
          "En espera",
        ],
        [-26, -22, -13, 6, 20, 24, 35],
      ]
    : [
        [
          "Aproximación",
          "Bloqueo",
          "Izado",
          "Traslado",
          "Apilado",
          "Desbloqueo",
          "Retorno",
          "En espera",
        ],
        [11, 15, 29, 48, 57, 61, keep.row ? 68 : 87],
      ];
  return {
    cycle,
    slot,
    take,
    s,
    height:
      high +
      lift(0, 11, 2, chassis - high) +
      lift(15, 29, 3, 11 - chassis) +
      lift(48, 57, 2, stacked - 11) +
      lift(61, 68, 2, high - stacked),
    trolley: lift(29, 48, 3, destination) - (keep.row ? 0 : lift(68, 87, 3, destination)),
    // Share of the way of the gantry from the truck to the stack
    over: lift(29, 48, 3, 1) - (keep.bay ? 0 : lift(68, 87, 3, 1)),
    // It takes hold at the end of the pause that it makes when it is down.
    locked: take ? s >= -22 && s < 24 : s >= 15 && s < 61,
    part: Math.min(1, take ? (s + 52) / 76 : s / 61),
    stage: stages[ends.filter((end) => s >= end).length],
  };
}
// Light at a local hour, 0 to 24 with decimals. The sun rises at 7 and sets at 19: `warmth` is 1 at
// both and `day` goes from 0 at night to 1. `altitude` is the sine of `angle`, in radians.
export function daylight(hour) {
  const angle = ((hour - 7) * Math.PI) / 12;
  const altitude = Math.sin(angle);
  const k = Math.max(0, Math.min(1, (altitude + 0.22) / 0.54));
  const day = k * k * (3 - 2 * k);
  return {
    day,
    altitude,
    angle,
    warmth: Math.max(0, 1 - Math.abs(altitude) / 0.39),
  };
}
