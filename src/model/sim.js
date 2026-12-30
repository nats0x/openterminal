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
// Between trucks the RTG drives to another bay, moves a container to the next row and
// comes back. Rows are distances from the truck lane.
export const tripSeconds = 63;
const works = 35; // seconds of a trip in the other bay
export const rowsMoved = [6.5, 9.5],
  cruise = 12.6; // height of the empty hook over stacks of five
// Seconds of the gantry to a bay d metres away, and those of its ramps. The bays next to the working one
// are 14 s away, and to the rest of its half an automatic crane goes at 4 m/s.
export const rideOf = (d) => (Math.abs(d) < 45 ? [14, 3] : [Math.abs(d) / 4 + 6, 6]);
const tripOf = (d) => 2 * rideOf(d)[0] + works;
// How many of the bays of a crane, which go from the nearest one on, have a trip of so many seconds at most
const reachable = (stops, seconds) => stops.filter((d) => tripOf(d) <= seconds).length;
// The same between two vehicles of a crane of the quay
export const nearOf = (stops) => reachable(stops, 118);
// Second of a pair of cycles at which that one sets off to a bay. To one that is far it goes as soon as its
// last vehicle has its container, maybe before the pair begins, and it is always back before the next one.
export const setsOff = (d) => Math.min(5, 88 - tripOf(d));
// What a crane does in a bay with a container of the row `from`, that it takes to the row `to`, w seconds
// after the 14 before it gets there. The hook comes and goes at the height `high` when it is empty, and at
// `top` with the container. It ends at w = 49.
export function swapRow(w, from, to, high, top) {
  // Metres done so far of a move of d between seconds a and b, with ramps of 1.5 seconds
  const travel = (a, b, d) => stroke(w, a, b, 1.5, d);
  return {
    // Trolley and hoist overlap over the low rows, as a driver would do.
    trolley: travel(14, 20.5, from) + travel(29, 34, to - from) - travel(42, 49, to),
    height:
      high +
      travel(18, 24, stacked - high) +
      travel(25.5, 31, top - stacked) -
      travel(32, 38, top - stacked) +
      travel(39.5, 45, high - stacked),
    locked: w >= 25 && w < 39,
  };
}
// Trip number `turn`, u seconds after it sets off. `stops` are the other bays, in metres from the
// working one, and `top` the height of the hook at rest. Before and after it `away` is false, the
// crane rests over the lane and `moved` still has the container of every stop. The trips take turns
// among the bays from number `lo` to the one before `hi`. In each one it moves the container `times` times,
// `every` so many seconds.
function shuffleAt(u, turn, stops, top, lo = 0, hi = stops.length, times = 1, every = works) {
  const n = hi - lo,
    own = wrap(turn, n),
    bay = lo + own,
    [ride, ramp] = rideOf(stops[bay]),
    now = Math.max(0, Math.min(times - 1, Math.floor((u - ride) / every))),
    // Odd moves in a bay undo the previous one.
    side = (moves) => ((moves % 2) + 2) % 2,
    odd = side((times * (turn - own)) / n + now),
    high = ride > 14 ? cruise : top,
    home = ride + (times - 1) * every + works,
    w = u - ride - now * every + 14,
    { trolley, height: hook, locked } = swapRow(w, rowsMoved[odd], rowsMoved[1 - odd], high, top),
    // It goes up as it sets off, and comes down before it stops.
    height =
      hook -
      stroke(6 - u, 0, 6, 1.5, high - top) -
      stroke(u, home + ride - 6, home + ride, 1.5, high - top),
    dx = stroke(u, 0, ride, ramp, stops[bay]) - stroke(u, home, home + ride, ramp, stops[bay]);
  const moved = stops.map((x, i) => {
    if (i === bay && locked) return { dx: x, row: trolley, y: height, held: true };
    const done =
      (i < lo || i >= hi ? 0 : times * Math.ceil((turn - i + lo) / n)) +
      (i === bay ? now + (w >= 39 ? 1 : 0) : 0);
    return { dx: x, row: rowsMoved[side(done)], y: stacked, held: false };
  });
  return { dx, trolley, height, locked, moved, away: u > 0 && u < home + ride, ...rest };
}
// The one of two trips that is on its way, with the containers of both. The bays of the second one are
// those from number `lo` on.
const either = (near, far, lo) => ({
  ...(far.away ? far : near),
  moved: near.moved.map((m, i) => (i < lo ? m : far.moved[i])),
});
// Cycles of a crane between two visits of the same truck, or that go by from when the RTG gives a
// load until the STS takes it
export const turnsOf = ({ trucks, boxes, turns }) => turns ?? trucks * boxes;
// Full state of the RTG that serves a crane, with t the `rtg` of clocks(). The trolley is measured
// from the lane to the stacks. `reach` are the metres that the crane goes from a transfer area to its
// working bay with each container. The load that it gives to a truck is the one of turnsOf(lane) cycles
// later, when the truck is back at the crane.
export function laneRtg(t, stops, lane, reach = 0) {
  const n = Math.floor(t / pair),
    s = t - n * pair,
    // What it puts in the block and what it takes from there in a pair of cycles
    work = (k) => [jobAt(2 * k, lane.calls), jobAt(2 * k + 1 + turnsOf(lane), lane.calls)],
    [put, take] = work(n);
  const next = s < 270 ? n : n + 1,
    near = nearOf(stops),
    begins = setsOff(stops[wrap(next, near)]);
  let trip = shuffleAt(t - next * pair - begins, next, stops, 10.5, 0, near);
  // Without a ship it goes to the bays that are farther, twice to each one, so all is as it was when the
  // next ship comes.
  const more = reachable(stops, 175) - near,
    two = 2 * Math.floor(n / 2);
  if (more > 0 && [...work(two), ...work(two + 1)].every((job) => !job)) {
    const bay = near + wrap(two / 2, more);
    trip = either(trip, shuffleAt(s - 92, n, stops, 10.5, bay, bay + 1), near);
  }
  if (trip.away) return trip;
  // Metres done so far of a move of d between seconds a and b, with ramps of r seconds
  const travel = (a, b, r, d) => stroke(s, a, b, r, d),
    [to, from] = [put, take].map((j) => (j ? -target(j.place) : 0)),
    [low, down] = [stacked, lane.low ?? chassis].map((y) => 10.5 - y);
  let height = 10.5;
  if (put)
    height +=
      travel(89, 99, 1.5, -down) +
      travel(103, 119, 3, down) +
      travel(136, 143, 1, -low) +
      travel(150, 156, 1.5, low);
  if (take)
    height +=
      travel(203, 209, 1.5, -low) +
      travel(216, 223, 1, low) +
      travel(240, 256, 3, -down) +
      travel(260, 270, 1.5, down);
  // With nothing to take it goes back at once, and with nothing to put it goes there in time.
  const [first, second] = [put, take].map((j) => holdOf(j, lane.sizes)),
    [there, back] = [put ? 119 : 180, take ? 223 : 156],
    dx =
      reach && (put || take)
        ? travel(there, there + 17, 3, reach) - travel(back, back + 17, 3, reach)
        : trip.dx;
  return {
    ...trip,
    dx,
    trolley: travel(119, 136, 2, to) + travel(180, 200, 2, from - to) - travel(223, 240, 2, from),
    height,
    locked: Boolean((put && s >= 103 && s < 147) || (take && s >= 212 && s < 256)),
    ...(s < 120
      ? between(rest, first, travel(69, 88, 3, 1))
      : s < 200
        ? between(first, second, travel(157, 177, 3, 1))
        : between(second, rest, travel(272, 298, 3, 1))),
  };
}
// RTG of a block with road trucks, at second e of its station. What a container leaves free of
// `period` goes on trips to other bays: one when it is 150 s, and three or so when it is 300.
// An automatic crane also goes to the ones that are far: in every turn of 300 s, and with 150 only before
// the first truck of ten, the longest wait. `reach` is that of laneRtg() and `places` are those of
// gatePlaces().
export function stationRtg(e, period, stops, reach = 0, places = []) {
  const m = yardAt(e, period),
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
    lasts = first + trips * tripSeconds,
    u = m.s - (m.take ? 35 : 87),
    k = Math.max(0, Math.min(trips - 1, Math.floor((u - first) / tripSeconds))),
    round = (m.cycle - at) / (2 * row),
    turn = round * sum(2 * row) + sum(at) + k;
  // Between two containers it goes to the length of the next one, on its way to the trips and back
  // or, without them, while the empty trolley comes back to the lane.
  const [here, next] = [m.cycle, m.cycle + 1].map((n) => {
      const { feet = 40, twin, aside = 0 } = places[wrap(brought(n), 2 * row)] ?? {};
      return { ...grip(feet, twin), aside };
    }),
    part = (a, b) => stroke(u, a, b, 3, 1),
    [out, home] = lasts
      ? [part(0, 14), part(lasts - 14, lasts)]
      : [0, m.take ? 0 : stroke(m.s, 68, 87, 3, 1)],
    now = (key) =>
      here[key] +
      ((rest[key] ?? 0) - here[key]) * out +
      (next[key] - (lasts ? (rest[key] ?? 0) : here[key])) * home,
    hold = { open: now("open"), twin: now("twin") },
    shift = now("aside");
  let trip = shuffleAt(trips ? u - first - k * tripSeconds : 0, turn, stops, 11, 0, near);
  if (more > 0) {
    const far = shuffleAt(first ? u : 0, often ? m.cycle : round, stops, 11, near, near + more);
    trip = either(trip, far, near);
  }
  return trip.away
    ? { ...trip, dx: trip.dx + shift, ...hold }
    : {
        ...trip,
        ...hold,
        dx: reach * m.over + shift,
        trolley: m.trolley,
        height: m.height,
        locked: m.locked,
      };
}
// RTG with nobody to serve for a while. It makes one short trip in every cycle of 150 s, and rests for what
// is left of it.
export function nearRtg(t, stops) {
  const turn = Math.floor(t / cycleSeconds);
  return shuffleAt(t - turn * cycleSeconds, turn, stops, 11, 0, reachable(stops, tripSeconds));
}
// RTG without orders. Of every 20 minutes, one with bays that are far spends 10 in one of them, and leaves all
// as it was. The two cranes of a block take turns: `second` is the one that goes later, and while one is
// far the other one stays by its end.
export function idleRtg(t, stops, second = false) {
  const near = reachable(stops, tripSeconds),
    more = stops.length - near;
  if (!more) return nearRtg(t, stops);
  const half = 4 * cycleSeconds,
    round = Math.floor(t / (2 * half)),
    s = t - 2 * half * round,
    [away, home] = second ? [s - half, s] : [s, s - half], // seconds in each part of the round
    k = Math.max(0, Math.min(3, Math.floor(home / cycleSeconds))),
    [ride] = rideOf(stops[near + wrap(round, more)]);
  return either(
    shuffleAt(home - k * cycleSeconds, 4 * round + k, stops, 11, 0, near),
    shuffleAt(away, round, stops, 11, near, stops.length, 4, (half - 2 * ride - works) / 3),
    near,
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
    const m = laneRtg(clock.rtg, block.stops, lane, block.reach);
    return { ...base, ...stack(-m.trolley, m.height, m.dx), where: "rtg" };
  }
  if (lane.hands && s < up) return { ...base, ...ship(lane.laneZ, lane.low), where: "quay" };
  if (lane.hands && r >= down) return { ...base, ...stack(0, lane.low), where: "lane" };
  return { ...base, where: "truck", truck: cycle, aside };
}
// Name that the machines of a crane have in the orders and in the log. `carrier` is the one of its
// lane, and `id` the digits of the crane.
export const machineOf = (carrier, id) => `${fleet[carrier]?.tag ?? "CAM"}-${id}`;
// The order of a container as a TOS would give it, for the card and the list. `phase` is the step
// of cargoAt, `id` the digits of the crane, `feet` its size and `mate` the number of the other one
// when two of 20 ft go together. phrase() translates its texts when they are shown.
export function jobOrder({ n, phase, loading, feet = 40, mate }, id, crane) {
  const { ship, block, carrier } = crane,
    step = (loading ? loadingSteps : flows)[phase];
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
      phase === 6 || phase === 7 ? machineOf(carrier, id) : atQuay ? `STS-${id}` : `RTG-${area}`,
    status: phase === 14 ? "Completada" : "En curso",
    stage: machineSteps[carrier]?.[truckSteps.indexOf(step)] ?? step,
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
// The RTG needs 87 s per container, within the turn set by the gate. For one that a truck takes away
// it does the same backwards, and it begins 52 s before the turn to have it ready for the truck: `s`
// is then negative and `cycle` is already that turn. `part` is the share of the move that is done.
export function yardAt(e, period) {
  const now = Math.floor(e / period),
    early = takes(now + 1) && e - now * period >= period - 52,
    cycle = early ? now + 1 : now,
    s = e - cycle * period,
    take = takes(cycle),
    slot = wrap(brought(cycle), 2 * row),
    r = take ? 35 - s : s,
    destination = 18.5 - 3 * slot;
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
        [11, 15, 29, 48, 57, 61, 87],
      ];
  return {
    cycle,
    slot,
    take,
    s,
    height:
      11 -
      lift(0, 11, 2, 8.24) +
      lift(15, 29, 3, 8.24) -
      lift(48, 57, 2, 4.34) +
      lift(61, 68, 2, 4.34),
    trolley: lift(29, 48, 3, destination) - lift(68, 87, 3, destination),
    // Share of the way from the truck to the stack
    over: lift(29, 48, 3, 1) - lift(68, 87, 3, 1),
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
