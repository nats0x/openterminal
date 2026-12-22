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
export const colors = [
  0xb3bfc0, 0xe7b647, 0xef6c19, 0xe21371, 0x087258, 0x10285a, 0x06468e, 0xe8e5db,
];
export function code(n) {
  const s =
    ["MSKU", "MSCU", "HLXU", "ONEU", "EGHU", "CMAU", "CSLU", "OOLU"][n % 8] +
    String((n * 7919 + 605312) % 1000000).padStart(6, "0");
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const k = s.charCodeAt(i) - 55;
    sum += (k >= 10 ? k + Math.floor((k - 1) / 10) : Number(s[i])) * 2 ** i;
  }
  return s + ((sum % 11) % 10);
}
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
export const source = (k) => 19.6 + slots[k].row * 2.7,
  deckAt = (k) => deck + (slots[k].tier - 4) * 2.64,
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
const wrap = (n, k) => ((n % k) + k) % k;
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
  })),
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
export const ends = [9, 13, 25, 42, 69, 73, 76, 95, 99, 103, 119, 136, 143, 147];
// Integrate a trapezoidal speed profile. Smooth acceleration and braking
// with zero velocity at both ends, including the final contact.
function stroke(t, start, end, ramp, dist) {
  const u = t - start,
    duration = end - start;
  if (u <= 0) return 0;
  if (u >= duration) return dist;
  const top = dist / (duration - ramp);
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
export function spanOf(call, { weekly, list }) {
  const n = list.length,
    [first, count] = list[wrap(call, n)];
  return [first + weekly * Math.floor(call / n), count];
}
// Ships start and finish work a quarter of an hour, six cycles, from the half hour.
export function jobAt(cycle, calls) {
  if (calls) {
    const [first, count] = spanOf(callOf(cycle, calls), calls);
    if (cycle >= first + count) return;
  }
  return jobs[wrap(cycle + 6, round)];
}
// Trolley and hook at a time of the crane clock. A pair of moves takes 300 s: ashore up to 73,
// and back from the next truck between 211 and 271. Without a job it waits over the truck lane.
const pair = 2 * cycleSeconds;
export function stsAt(t, calls) {
  const n = Math.floor(t / pair),
    s = t - n * pair,
    [before, job, next] = [-1, 0, 2].map((k) => jobAt(2 * n + k, calls)),
    load = jobAt(2 * n + 1, calls),
    travel = (a, b, r, d) => stroke(s, a, b, r, d),
    lane = -10,
    over = (j) => (j ? source(j.slot) - lane : 0);
  if (!job)
    return {
      crane:
        lane + over(before) - travel(2, 22, 3.5, over(before)) + travel(270, 295, 3.5, over(next)),
      hook: 23,
      locked: false,
    };
  const [level, stow] = [job, load].map((j) => deckAt(j.slot));
  return {
    crane:
      lane +
      over(job) -
      travel(25, 42, 3.5, over(job)) +
      travel(242, 259, 3.5, over(load)) +
      (next ? travel(284, 299, 3, over(next) - over(load)) : 0),
    hook:
      23 +
      travel(0, 9, 3, level - 23) +
      travel(13, 25, 3, 23 - level) +
      travel(42, 69, 5, chassis - 23) +
      travel(73, 86, 3, 23 - chassis) +
      travel(198, 211, 3, chassis - 23) +
      travel(215, 242, 5, 23 - chassis) +
      travel(259, 271, 3, stow - 23) +
      travel(275, 284, 3, 23 - stow),
    locked: (s >= 13 && s < 73) || (s >= 211 && s < 271),
  };
}
// Between trucks the RTG drives to another bay, moves a container to the next row and
// comes back. Rows are distances from the truck lane.
export const tripSeconds = 63;
const rowsMoved = [6.5, 9.5];
function shuffleAt(u, turn, stops, top) {
  const n = stops.length,
    bay = ((turn % n) + n) % n,
    // Odd visits to a bay undo the previous one.
    side = (visits) => ((visits % 2) + 2) % 2,
    from = rowsMoved[side((turn - bay) / n)],
    to = rowsMoved[1 - side((turn - bay) / n)];
  const travel = (a, b, r, d) => stroke(u, a, b, r, d),
    drop = stacked - top;
  const dx = travel(0, 14, 3, stops[bay]) - travel(49, 63, 3, stops[bay]),
    // Trolley and hoist overlap over the low rows, as a driver would do.
    trolley =
      travel(14, 20.5, 1.5, from) + travel(29, 34, 1.5, to - from) - travel(42, 49, 1.5, to),
    height =
      top +
      travel(18, 24, 1.5, drop) -
      travel(25.5, 31, 1.5, drop) +
      travel(32, 38, 1.5, drop) -
      travel(39.5, 45, 1.5, drop),
    locked = u >= 25 && u < 39;
  const moved = stops.map((x, i) => {
    if (i === bay && locked) return { dx: x, row: trolley, y: height, held: true };
    const done = Math.ceil((turn - i) / n) + (i === bay && u >= 39 ? 1 : 0);
    return { dx: x, row: rowsMoved[side(done)], y: stacked, held: false };
  });
  return { dx, trolley, height, locked, moved, away: u > 0 && u < tripSeconds };
}
// Turns of the trucks of a crane between two visits to the same place
export const turnsOf = ({ trucks, boxes }) => trucks * boxes;
// Full state of each kind of RTG. The trolley is measured from the lane to the stacks. The
// truck of a load leaves the block one round before its cycle at the crane.
export function laneRtg(t, stops, lane) {
  const n = Math.floor(t / pair),
    s = t - n * pair,
    put = jobAt(2 * n, lane.calls),
    take = jobAt(2 * n + 1 + turnsOf(lane), lane.calls),
    trip = shuffleAt(s - 5, n, stops, 10.5);
  if (trip.away) return trip;
  const travel = (a, b, r, d) => stroke(s, a, b, r, d),
    [to, from] = [put, take].map((j) => (j ? -target(j.place) : 0)),
    [low, down] = [stacked, chassis].map((y) => 10.5 - y);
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
  return {
    ...trip,
    trolley: travel(119, 136, 2, to) + travel(180, 200, 2, from - to) - travel(223, 240, 2, from),
    height,
    locked: Boolean((put && s >= 103 && s < 147) || (take && s >= 212 && s < 256)),
  };
}
export function stationRtg(e, period, stops) {
  const m = yardAt(e, period),
    trips = Math.floor((period - 87) / tripSeconds),
    k = Math.max(0, Math.min(trips - 1, Math.floor((m.s - 87) / tripSeconds)));
  const trip = shuffleAt(m.s - 87 - k * tripSeconds, m.cycle * trips + k, stops, 11);
  return trip.away ? trip : { ...trip, trolley: m.trolley, height: m.height, locked: m.locked };
}
export function idleRtg(t, stops) {
  const turn = Math.floor(t / cycleSeconds);
  return shuffleAt(t - turn * cycleSeconds, turn, stops, 11);
}
// The two clocks differ by the driving time between the quay and the block.
export const clocks = (t, { phase, delay }) => ({ sts: t + phase, rtg: t + phase - delay });
// Where the container of a given cycle is, and in which of the fifteen steps.
export function cargoAt(t, lane, crane, cycle) {
  const { block } = crane,
    { slot, place, load } = jobs[wrap(cycle + 6, round)],
    clock = clocks(t, lane),
    a = clock.sts - cycle * cycleSeconds,
    b = clock.rtg - cycle * cycleSeconds;
  // Loading runs the steps of a discharge backwards.
  const s = load ? 134 - a : a,
    r = load ? 209 - b - turnsOf(lane) * cycleSeconds : b;
  const step = (v, i) => ends.slice(...i).filter((e) => v >= e).length;
  const stack = (k, y) => ({
      x: block.x,
      y,
      z: block.lane - block.dir * k,
      angle: 0,
    }),
    ship = (z, y) => ({ x: crane.x, y, z, angle: 0 });
  // With loading, the crane part comes last.
  const atShip = s < 73,
    atYard = r >= 103,
    phase = atShip ? step(s, [0, 6]) : atYard ? 9 + step(r, [9, 14]) : s < 76 ? 6 : r < 95 ? 7 : 8;
  const base = { slot, cycle, phase: load ? 14 - phase : phase };
  if (atShip) {
    if (s < 13) return { ...base, ...ship(source(slot), deckAt(slot)), where: "ship" };
    const m = stsAt(clock.sts, lane.calls);
    return { ...base, ...ship(m.crane, m.hook), where: "sts" };
  }
  if (atYard) {
    if (r >= 147) return { ...base, ...stack(target(place), stacked), where: "block" };
    const m = laneRtg(clock.rtg, block.stops, lane);
    return { ...base, ...stack(-m.trolley, m.height), where: "rtg" };
  }
  return { ...base, where: "truck", truck: cycle };
}
export function jobOrder({ n, phase, loading }, id, crane) {
  const { ship, block } = crane;
  const atQuay = loading ? phase > 7 : phase <= 5;
  const area = block.name.trim();
  return {
    id: `JO-${String(n % 100000).padStart(5, "0")}`,
    type: loading ? "Carga" : "Descarga",
    container: code(n),
    operator: lines[n % 8],
    vessel: ship.vessel,
    vesselLengthM: ship.vesselLengthM,
    quay: ship.quay,
    quayLengthM: ship.quayLengthM,
    bollardFrom: ship.bollardFrom,
    bollardTo: ship.bollardTo,
    origin: loading ? area : ship.vessel,
    destination: loading ? ship.vessel : area,
    equipment: phase === 6 || phase === 7 ? `CAM-${id}` : atQuay ? `STS-${id}` : `RTG-${area}`,
    status: phase === 14 ? "Completada" : "En curso",
    stage: (loading ? loadingSteps : flows)[phase],
  };
}

// Road trucks. The RTG needs 87 s per truck, within the turn set by the gate.
export function yardAt(e, period) {
  const cycle = Math.floor(e / period),
    s = e - cycle * period;
  const slot = ((cycle % 5) + 5) % 5,
    destination = 18.5 - 3 * slot;
  const lift = (a, b, r, d) => stroke(s, a, b, r, d);
  return {
    cycle,
    slot,
    s,
    height:
      11 -
      lift(0, 11, 2, 8.24) +
      lift(15, 29, 3, 8.24) -
      lift(48, 57, 2, 4.34) +
      lift(61, 68, 2, 4.34),
    trolley: lift(29, 48, 3, destination) - lift(68, 87, 3, destination),
    locked: s >= 15 && s < 61,
    stage: [
      "Aproximación",
      "Bloqueo",
      "Izado",
      "Traslado",
      "Apilado",
      "Desbloqueo",
      "Retorno",
      "En espera",
    ][[11, 15, 29, 48, 57, 61, 87].filter((end) => s >= end).length],
  };
}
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
