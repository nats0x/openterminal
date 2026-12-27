// A crane of the quay that breaks down with a container on its hook
import { t } from "../../i18n/index.js";
import { place } from "../motion.js";
import { stsAt } from "../sim.js";
import { busyPair, figures, lanesAt, quayEffect, quayOf, shipRate, shot } from "./common.js";
import { jam } from "./jam.js";
import { person } from "./people.js";
import { flashing, fromQuay, spotsBy, walking } from "./response.js";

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

export const breakdown = {
  key: "sts",
  title: () => t("Grúa STS parada"),
  delay: 900,
  first: busiest,
  places(world) {
    const list = cranes(world);
    return list.length ? { list } : { list, why: t("Hace falta un muelle con grúas") };
  },
  make(world, id, now) {
    const { G, traffic } = world,
      { delay } = this,
      lane = traffic.cranes[id],
      crane = G.cranes[id],
      quay = quayOf(G, crane.ship);
    // On its way down to a shuttle, which waits for it on the ground. A truck would be under the load,
    // so with trucks it stops on the way up from one, once that has left.
    const at = lane.hands ? 55 : 230;
    let stops,
      tries = 0;
    const T = busyPair(world, id, now, { at, before: 900, after: 3000 }, (hour) => {
      stops = jam(world, { at: hour, first: [[`sts ${id}`, { cut: hour, soft: 0.6 }]] });
      return stops || ++tries > 7;
    });
    if (!stops) return null;
    // The crane is a bit to a side when it works with one of two containers of 20 ft.
    const u = crane.x + stsAt(T + lane.phase, lane.calls, lane).dx,
      // The van of maintenance stands by another crane, comes when it is called and stays until this one
      // has worked for a while.
      trip = fromQuay(world, {
        ...{ quay, stops, kind: "van", leaves: Math.ceil(T + 150) },
        near: spotsBy(quay, u, [17, 20, 24, 28, 14, 33]),
        far: [150, 170, 190, 210, 130, 230, 110, 250, 280, 90, 310],
      });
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
      fixed = T + delay - 150,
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
    const window = [T - 120, T + delay + 300],
      effect = quayEffect(world, stops, delay, T),
      lanes = lanesAt(world, stops, delay, { [id]: trial });
    return {
      at: T,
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
        [T, t("La {crane} se para", { crane: craneName(id) })],
        [trip.from, t("Sale mantenimiento")],
        [arrives, t("Llega mantenimiento")],
        [fixed, t("Avería reparada")],
        [tested, t("Prueba con la carga")],
        [ends, t("Vuelve a trabajar")],
      ],
      vehicles: [{ kind: "van", at: trip.at }],
      people: [first, second],
      props: cones.map(([x, z], k) => ({ kind: "cone", x, z, from: second.hours[k] + 1.5 })),
      beacons: [{ crane: id, from: T, to: ends }],
      lamps: flashing("van", trip, trip.from),
      effect: (time) => figures(effect(time)),
      scope: t("Movimientos por hora del barco"),
      rate: shipRate(world, lane.berth, stops, delay, window),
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
