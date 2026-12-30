// What the incidents share: the lanes at their own hours, the work that they lose and the places of
// a quay where those who answer may stand.
import { t } from "../../i18n/index.js";
import { currentCall, shipAt, shipOf, timesOf } from "../calls.js";
import { place } from "../motion.js";
import { cycleSeconds, jobAt, splitAt } from "../sim.js";
import { air, discs } from "./crew.js";
import { ownHour, timeOf, waits } from "./hours.js";
import { beat, stationAt } from "./jam.js";
import { recover } from "./recover.js";
import { meet, roadOf, solidOf, wider } from "./road.js";

// A time that can be chosen for an incident: its key in the options of make(), the function that gives its
// name, the usual ones and the least and the most of any other, in minutes or in so many seconds
export const lasting = (key, name, list, least, most = 180, unit = 60) => ({
  ...{ key, name, unit, least: least * unit, most: most * unit },
  list: list.map((n) => n * unit),
});
export const spare = 360; // seconds that a ship has between its last lift and its booms, which go up
// Hours between two at which a crane of a quay finishes a lift, as movesAt() counts them: 73 s after
// a cycle ashore begins, or 121 of one aboard, and one more when the two of 20 ft go one by one
export function lifts(lane, from, to) {
  const list = [],
    last = Math.floor((to + lane.phase) / cycleSeconds);
  for (let n = Math.floor((from + lane.phase) / cycleSeconds) - 1; n <= last; n++) {
    if (!jobAt(n, lane.calls)) continue;
    const ends = n % 2 ? [121] : [73];
    if (splitAt(lane, n)) ends.push(n % 2 ? 34 : 133);
    for (const s of ends) {
      const at = n * cycleSeconds + s - lane.phase;
      if (at > from && at <= to) list.push(at);
    }
  }
  return list.sort((a, b) => a - b);
}
// The lanes of an incident at their own hours, given the stops of jam() and, by the index of a crane,
// what moves its trolley and its hook apart from its work: a function of t that gives { over, up } and,
// as `yard`, the state of its yard crane when it does something else
export function lanesAt({ traffic }, stops, delay, extra = {}) {
  const made = new Map();
  for (const [i, lane] of traffic.cranes.entries()) {
    const names = [`sts ${i}`, `yard ${i}`].concat(
      Array.from({ length: lane?.trucks ?? 0 }, (_, k) => `truck ${i} ${k}`),
    );
    if (names.some((id) => stops.has(id)) || extra[i]) made.set(i, names);
  }
  const known = new Map();
  // Lane i as it is at t, or undefined when the incident does not change it. `own` is the lane of the
  // scene, that has more than the one of the model. The object is the same one on every frame.
  return (i, t, own = traffic.cranes[i]) => {
    const names = made.get(i);
    if (!names) return;
    if (known.get(i)?.own !== own)
      known.set(i, { own, lane: Object.assign(Object.create(own), { late: [] }) });
    const { lane } = known.get(i),
      [sts, yard, ...trucks] = names,
      usual = traffic.cranes[i],
      hour = ownHour(stops.get(sts), delay, t);
    lane.usual = usual;
    lane.pace = usual.pace;
    lane.stuck = usual.stuck;
    lane.phase = usual.phase + hour - t;
    lane.delay = usual.delay + hour - ownHour(stops.get(yard), delay, t);
    for (const [k, id] of trucks.entries()) lane.late[k] = hour - ownHour(stops.get(id), delay, t);
    const { over = 0, up = 0, yard: moves } = extra[i]?.(t) ?? {};
    lane.over = over;
    lane.up = up;
    lane.yard = moves;
    return lane;
  };
}
// What an incident changes of station number j at t, or undefined: the hour of its crane and its trucks,
// as stationTrucks() gives them
export const stationsAt =
  ({ traffic }, stops, delay) =>
  (j, t) =>
    stops.has(`gate ${j}`)
      ? {
          hour: ownHour(stops.get(`gate ${j}`), delay, t),
          trucks: stationAt(traffic.stations[j], j, stops, delay, t),
        }
      : undefined;
// Whether what has a name in the stops is a vehicle, and one that is in the terminal when it stops
const queues = ({ traffic }, [id, { cut }]) => {
  const [kind, j, k] = id.split(" ");
  if (kind !== "turn") return kind === "truck";
  const { phase, period, start } = traffic.stations[j];
  return cut + phase - k * period - start >= 0;
};
// Figures of the cranes of a quay and their vehicles at t: how many cranes wait, how many vehicles,
// the lifts that they would have done by then and have not, and the seconds that the ship will leave
// later, but for the ones that it had to spare: `sails` when its cranes share what is left, and `alone`
// when each one goes on with its own work. `lost` are the hours of the lifts that nobody does.
// Whoever has to wait before the hour `at` of the incident does not count until then.
export function quayEffect(world, stops, delay, at, lost = []) {
  const { traffic } = world,
    cranes = [...stops.keys()].filter((id) => id.startsWith("sts")),
    vehicles = [...stops].filter((stop) => queues(world, stop)).map(([id]) => id),
    ships = recover(world, stops, delay),
    queue = cranes.map((id) => {
      const lane = traffic.cranes[Number(id.split(" ")[1])],
        stop = stops.get(id);
      return { id, stop, list: lifts(lane, at - 1800, stop.cut + 2 * delay + 3600) };
    });
  return (t) => {
    // Seconds that the last move of each ship is late if its cranes work again at once
    const alone = ships.map(({ slack }) =>
        Math.max(...[...slack].map(([i, s]) => t - ownHour(stops.get(`sts ${i}`), delay, t) - s)),
      ),
      later = (list) => Math.max(0, Math.max(0, ...list) - spare),
      waiting = (list) => (t < at ? 0 : list.filter((id) => waits(stops.get(id), delay, t)).length);
    return {
      cranes: waiting(cranes),
      vehicles: waiting(vehicles),
      moves: queue.reduce(
        (sum, { stop, list }) =>
          sum +
          list.filter((at) => at <= t).length -
          list.filter((at) => !lost.includes(at) && timeOf(stop, delay, at) <= t).length,
        0,
      ),
      sails: later(ships.map(({ late }, k) => Math.min(late, alone[k]))),
      alone: later(alone),
    };
  };
}
// Moves per hour at t, given the hours of all of them: those of the last `span` seconds, five minutes for
// a crane of the quay, in which one that works always does the same
export function rate(hours, t, span = beat) {
  let n = 0;
  for (const at of hours) if (at <= t && at > t - span) n++;
  return (n * 3600) / span;
}
// Moves per hour of the ship at a berth, as a function of t that gives [without, within]: as its cranes
// always go and with the stops of an incident and without the lifts that are `lost`
export function shipRate({ port, traffic }, berth, stops, delay, [from, to], lost = []) {
  const work = port.berths[berth].cranes.map((n) => [
      stops.get(`sts ${n - 1}`),
      lifts(traffic.cranes[n - 1], from - 900, to + 900),
    ]),
    usual = work.flatMap(([, list]) => list),
    real = work.flatMap(([stop, list]) =>
      list.filter((at) => !lost.includes(at)).map((at) => timeOf(stop, delay, at)),
    );
  return (t) => [rate(usual, t), rate(real, t)];
}
// What quayEffect() counts, with its words, as [number, words]
export function figures({ cranes, vehicles, moves, sails, alone }) {
  const [late, n] = [sails, alone].map((s) => Math.round(s / 60));
  return [
    [cranes, cranes === 1 ? t("grúa parada") : t("grúas paradas")],
    [vehicles, vehicles === 1 ? t("vehículo en cola") : t("vehículos en cola")],
    [moves, moves === 1 ? t("movimiento sin hacer") : t("movimientos sin hacer")],
    [late, n > late ? t("min de retraso, {n} sin reparto", { n }) : t("min de retraso")],
  ];
}

// The quay of a crane or a ship
export const quayOf = (G, { quay }) => G.quays.find((q) => q.name === quay);
// A camera beside a quay, from a point to another one, both as [u, v, y]
export function shot({ frame }, eye, look) {
  const point = ([u, v, y]) => {
    const { x, z } = place(frame, u, v);
    return [x, y, z];
  };
  return { eye: point(eye), look: point(look) };
}
// Pose of a vehicle at a place { u, v, d } of a quay, d is 1 when it looks towards +u
export function stand({ frame }, { u, v, d }) {
  const { x, z } = place(frame, u, v);
  return { x, z, angle: frame.angle + (d > 0 ? Math.PI : 0) };
}
// First of some places of a quay where a vehicle may stay without being in anybody's way, now or
// ever, nor near the bodies in `taken`. With `stops` it may be in that of those who wait, so it has to
// go before they do. Undefined without one.
export const freeSpot = (world, quay, kind, list, taken = [], stops = undefined) =>
  list.find((spot) => {
    const own = [discs(kind, stand(quay, spot))],
      body = wider(own, air);
    return (
      !solidOf(world.G)(own) &&
      !roadOf(world.traffic).busy(body, stops && ((mover) => stops.has(mover.id))) &&
      !taken.some((other) => meet(body, other))
    );
  });
// First pair of cycles of a lane from the hour `now` on whose second `at` falls while its ship is at
// work, from `before` seconds earlier to `after` seconds later, as the hour of its beginning. Null
// when there is none in a week. fits(hour) can refuse some of them.
export function busyPair(world, i, now, { at, before, after }, fits = () => true) {
  const lane = world.traffic.cranes[i],
    pair = 2 * cycleSeconds,
    works = (t) => Boolean(jobAt(Math.floor((t + lane.phase) / cycleSeconds), lane.calls));
  let n = Math.ceil((now + lane.phase - at) / pair);
  for (let k = 0; k < 2016; k++, n++) {
    const hour = n * pair - lane.phase + at;
    let all = true;
    for (let t = hour - before; t <= hour + after && all; t += cycleSeconds) all = works(t);
    if (all && works(hour + after) && fits(hour)) return hour;
  }
  return null;
}
// The ship at a berth, by its number, at an hour: its call, its place then and when it leaves
export function shipThen({ port }, berth, t) {
  const own = port.berths[berth],
    call = currentCall(port, own, t);
  return {
    call,
    ship: shipOf(own, call),
    pose: shipAt(port, own, call, t),
    ...timesOf(own, call),
  };
}
