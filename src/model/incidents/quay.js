// A crane of the quay that breaks down with a container on its hook
import { t } from "../../i18n/index.js";
import { crewOf } from "../calls.js";
import { laneMate, laneUnit } from "../history.ts";
import { place } from "../motion.js";
import { cycleSeconds, jobAt, laneFeet, lines, splitAt, stsAt, unitText } from "../sim.js";
import { sizeOf } from "../sizes.js";
import {
  busyPair,
  figures,
  lanesAt,
  lasting,
  quayEffect,
  quayOf,
  shipRate,
  shipThen,
  shot,
  spare,
} from "./common.js";
import { beat, jam } from "./jam.js";
import { person } from "./people.js";
import { recover } from "./recover.js";
import { flashing, fromQuay, inTime, spotsBy, walking } from "./response.js";

// Name of a crane, as on its machinery house
export const craneName = (i) => `STS-${String(i + 1).padStart(2, "0")}`;
// Cranes of the quay that have traffic, as places for an incident
export const cranes = ({ G, traffic }) =>
  G.cranes.flatMap((_, i) => (traffic.cranes[i] ? [{ id: i, name: craneName(i) }] : []));
// The cranes that work a ship at an hour, the ones in the middle of the ship with more of them first,
// and then the rest
export function busiest(world, now) {
  const { G, port, traffic } = world,
    team = (i) => port.berths[traffic.cranes[i].berth].cranes.map((n) => n - 1),
    // How far it is from the middle of its ship, as a share of its cranes
    aside = (i) => Math.abs(team(i).indexOf(i) / team(i).length - 0.4),
    works = (i) =>
      (busyPair(world, i, now, { at: 0, before: 900, after: 3600 }) ?? Infinity) < now + 600;
  return cranes({ G, traffic })
    .map(({ id }) => id)
    .sort((a, b) => works(b) - works(a) || team(b).length - team(a).length || aside(a) - aside(b));
}

// The ships at work at an hour with their cranes, as [{ name, ids }]: those that begin within half an
// hour and still have work for `after` seconds
export function atWork(world, now, after = 3000) {
  const ships = new Map();
  for (const { id } of cranes(world)) {
    const hour = busyPair(world, id, now, { at: 0, before: 900, after });
    if (hour === null || hour > now + 1800) continue;
    const { berth } = world.traffic.cranes[id];
    if (!ships.has(berth))
      ships.set(berth, { name: shipThen(world, berth, hour).ship.vessel, ids: [] });
    ships.get(berth).ids.push(id);
  }
  return [...ships.values()];
}

// What a crane has on its hook at an hour, as { n, unit, line, size }: its number as laneUnit() gives it and
// as it is written, its carrier and its feet
export function hookOf({ traffic }, i, hour) {
  const lane = traffic.cranes[i],
    cycle = Math.floor((hour + lane.phase) / cycleSeconds),
    n = laneUnit(cycle, i),
    feet = laneFeet(lane, cycle),
    mate = feet === 20 && !splitAt(lane, cycle) ? laneMate(cycle, i) : undefined;
  return { n, unit: unitText(n, mate), line: lines[n % 8], size: sizeOf(feet, mate !== undefined) };
}
// The ones that it has on its hook at the second `at` of each pair of cycles, from half an hour before `now`
// to an hour and a half later, with the hour `at` and the one `from` which make() has to look for it
export function loadsOf(world, i, now, at) {
  const { phase, calls } = world.traffic.cranes[i],
    first = Math.ceil((now - 1800 + phase - at) / beat);
  return Array.from({ length: 24 }, (_, k) => (first + k) * beat - phase + at)
    .filter((hour) => jobAt(Math.floor((hour + phase) / cycleSeconds), calls))
    .map((hour) => ({ at: hour, from: hour - 1, ...hookOf(world, i, hour) }));
}
// Second of a pair of cycles at which a crane breaks down. It is on its way down to a shuttle, which waits
// for the container on the ground. A truck would be under the load, so with trucks it stops on the way up
// from one, once that has left.
const stuck = (lane) => (lane.hands ? 55 : 230);

export const breakdown = {
  key: "sts",
  title: () => t("Se paran grúas"),
  asks: "cranes",
  times: [
    lasting("comes", () => t("Mantenimiento en"), [5, 10, 20, 30], 4),
    lasting("mends", () => t("Reparación"), [15, 30, 60, 120], 5),
  ],
  first: busiest,
  places(world) {
    const list = cranes(world);
    return list.length ? { list } : { list, why: t("Hace falta un muelle con grúas") };
  },
  loads: (world, id, now) => loadsOf(world, id, now, stuck(world.traffic.cranes[id])),
  make(world, id, now, { ids = [id], comes, mends } = {}) {
    const { G, traffic } = world,
      lane = traffic.cranes[id],
      crane = G.cranes[id],
      quay = quayOf(G, crane.ship),
      // After the repair they try the brake.
      delay = beat * Math.ceil(((comes ?? 195) + (mends ?? 555) + 150) / beat),
      at = stuck(lane),
      // The other ones stop at that same moment of their own work, within five minutes.
      cutOf = (i, hour) => {
        const wait = (at - traffic.cranes[i].phase - hour) % beat;
        return hour + (wait < 0 ? wait + beat : wait);
      };
    let stops,
      tries = 0;
    const T = busyPair(world, id, now, { at, before: 900, after: delay + 2100 }, (hour) => {
      const first = ids.map((i) => [
        `sts ${i}`,
        { cut: cutOf(i, hour), soft: 0.6, early: i !== id },
      ]);
      stops = jam(world, { at: hour, first, delay });
      return stops || ++tries > 7;
    });
    if (!stops) return null;
    // The crane is a bit to a side when it works with one of two containers of 20 ft.
    const u = crane.x + stsAt(T + lane.phase, lane.calls, lane).dx,
      // The van of maintenance stands by another crane, comes when it is called and stays until this one
      // has worked for a while.
      trip = inTime(
        (leaves) =>
          fromQuay(world, {
            ...{ quay, stops, kind: "van", leaves },
            near: spotsBy(quay, u, [17, 20, 24, 28, 14, 33]),
            far: [150, 170, 190, 210, 130, 230, 110, 250, 280, 90, 310],
          }),
        Math.ceil(T + 150),
        comes && T + comes,
      );
    if (!trip) return null;
    const { spot, to: arrives } = trip,
      // Point of the quay as [x, z]
      point = (u, v) => {
        const p = place(quay.frame, u, v);
        return [p.x, p.z];
      },
      { d } = spot,
      side = Math.sign(spot.u - u), // on which the van is
      leg = u + side * 10.8, // the nearer one of those on the side of the land
      // Beside the van, `far` metres from its middle on the side of the crane
      by = (far, v) => point(spot.u - side * far, spot.v + v),
      doors = [-1.55, 1.55].map((v) => point(spot.u + d * 1.1, spot.v + v)),
      cones = [by(-5.2, 1.3), by(-5.2, -1.6), by(5, -1.6), by(5, 1.3)],
      fixed = Math.min(arrives + (mends ?? delay), T + delay - 150),
      tested = fixed + 45,
      ends = T + delay;
    // One goes to the switchgear at the foot of the crane and the other one marks out the place.
    const round = walking(world, stops, [["van", trip.at]]),
      steps = [
        {
          to: point(leg - side * 0.2, -14.9),
          wait: fixed - arrives - 40,
          look: point(leg, -17),
          arm: true,
        },
        { to: point(leg - side * 2.5, -13.2), look: point(u, -8) },
      ],
      first = person(arrives + 5, doors[0], steps, round),
      marking = [
        ...cones.map((to) => ({ to, wait: 3 })),
        { to: point(leg + side * 1.4, -14.4), look: point(leg, -17) },
      ],
      second = person(arrives + 8, doors[1], marking, round);
    // Once repaired they try the brake: the hook goes up a little and comes back.
    const trial = (time) => {
      const k = (time - tested) / 36;
      return { up: k > 0 && k < 1 ? 1.3 * Math.sin(Math.PI * k) ** 2 : 0 };
    };
    const last = Math.max(...ids.map((i) => cutOf(i, T))) + delay, // when all of them work again
      window = [T - 120, last + 300],
      effect = quayEffect(world, stops, delay, T),
      ships = [...new Set(ids.map((i) => traffic.cranes[i].berth))],
      rates = ships.map((b) => shipRate(world, b, stops, delay, window)),
      lanes = lanesAt(world, stops, delay, { [id]: trial }),
      { unit } = hookOf(world, id, T),
      own = recover(world, stops, delay).find((o) => o.berth === lane.berth),
      // The plan shares the seconds of a stop among all the cranes of the ship.
      down = own
        ? Math.max(0, own.late - spare) *
          crewOf(world.port, world.port.berths[own.berth], own.call).length
        : 0;
    return {
      at: T,
      unit,
      window,
      delay,
      stops,
      lane: lanes,
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", trip.from],
        ["clearing", fixed],
        ["normal", ends],
      ],
      marks: [
        [
          T,
          ids.length > 1
            ? t("Se paran {n} grúas", { n: ids.length })
            : t("La {crane} se para con el {unit}", { crane: craneName(id), unit }),
        ],
        [trip.from, t("Sale mantenimiento")],
        [arrives, t("Llega mantenimiento")],
        [fixed, t("Avería reparada")],
        [tested, t("Prueba con la carga")],
        [ends, t("Vuelve a trabajar")],
      ],
      vehicles: [{ kind: "van", at: trip.at }],
      people: [first, second],
      props: cones.map(([x, z], k) => ({ kind: "cone", x, z, from: second.hours[k] + 1.5 })),
      beacons: ids.map((crane) => ({ crane, from: cutOf(crane, T), to: cutOf(crane, T) + delay })),
      lamps: flashing("van", trip, trip.from),
      effect: (time) => figures(effect(time)),
      scope:
        ships.length > 1
          ? t("Movimientos por hora de los barcos")
          : t("Movimientos por hora del barco"),
      rate: (time) => rates.map((of) => of(time)).reduce(([a, b], [c, d]) => [a + c, b + d]),
      plan: down > 0 && { id: `${lane.berth}/${own.call}`, set: { down } },
      views: [
        {
          key: "wide",
          name: t("General"),
          icon: "wide",
          at: () => shot(quay, [u - side * 50, -118, 50], [u + side * 4, -6, 14]),
        },
        {
          key: "near",
          name: t("De cerca"),
          icon: "near",
          // Along the quay, or the leg of the crane would hide whoever works at its switchgear
          at: () => shot(quay, [u + side * 44, -25, 11], [u + side * 7, -12, 6.5]),
        },
        {
          key: "cab",
          name: t("Cabina"),
          icon: "cab",
          tied: true,
          at(time) {
            const l = lanes(id, time) ?? lane,
              { crane: v, dx } = stsAt(time + l.phase, l.calls, l),
              x = crane.x + dx;
            return shot(quay, [x, v - 7, 29.5], [x, v + 1, 3]);
          },
        },
      ],
    };
  },
};
