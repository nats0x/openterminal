// A crane of the quay that breaks down with a container on its hook
import { t } from "../../i18n/index.js";
import { place } from "../motion.js";
import { stsAt } from "../sim.js";
import {
  busyPair,
  figures,
  freeSpot,
  lanesAt,
  quayEffect,
  quayOf,
  shipRate,
  shot,
} from "./common.js";
import { between, drive, way } from "./crew.js";
import { crowdOf, jam } from "./jam.js";
import { person } from "./people.js";

const strip = [-13.9, -14.4], // V of the free ground between the legs of the cranes, beside the lane
  spare = 360; // seconds that a ship has between its last lift and its booms, which go up
// Name of a crane, as on its machinery house
export const craneName = (i) => `STS-${String(i + 1).padStart(2, "0")}`;
// Cranes of the quay that have traffic, as places for an incident
export const cranes = ({ G, traffic }) =>
  G.cranes.flatMap((_, i) => (traffic.cranes[i] ? [{ id: i, name: craneName(i) }] : []));
// Places along the quay from one at u, by how far they are: `list` of metres, to both sides
const beside = (quay, u, list) =>
  strip
    .flatMap((v) => list.flatMap((far) => [-far, far].map((far) => ({ u: u + far, v }))))
    .filter(({ u }) => u > quay.start + 12 && u < quay.start + quay.length - 12);
// The van of maintenance: it stands by another crane, comes when it is called and stays until the
// crane has worked for a while. Null without a place or a way.
function mechanics(world, { quay, u, stops, delay, leaves }) {
  const near = beside(quay, u, [17, 20, 24, 28, 14, 33]),
    far = beside(quay, u, [150, 170, 190, 210, 130, 230, 110, 250, 280, 90, 310]),
    crowd = crowdOf(world, stops, delay);
  for (const spot of near) {
    if (!freeSpot(world, quay, "van", [spot])) continue;
    for (const home of far) {
      const d = Math.sign(spot.u - home.u),
        [a, b] = [home, spot].map((s) => ({ ...s, d }));
      if (Math.abs(spot.u - home.u) < 70 || !freeSpot(world, quay, "van", [a])) continue;
      const trip = drive(way(between(world.G, quay, a, b)), "van", leaves, crowd, { most: 240 });
      if (trip) return { trip, spot: b };
    }
  }
  return null;
}
// The lamps on the roof of a vehicle: `list` of [colour, metres ahead of its middle, to its side, up]
export const roof = (vehicle, list, from, to) =>
  list.map(([color, ahead, side, y]) => ({
    color,
    at(time) {
      const p = time >= from && time < to && vehicle.at(time);
      if (!p) return null;
      const [cos, sin] = [Math.cos(p.angle), Math.sin(p.angle)];
      return [p.x - ahead * cos + side * sin, y, p.z + ahead * sin + side * cos];
    },
  }));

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
    let stops;
    const T = busyPair(world, id, now, { at, before: 900, after: 3000 }, (hour) => {
      stops = jam(world, { at: hour, first: [[`sts ${id}`, { cut: hour, soft: 0.6 }]] });
      return stops;
    });
    if (T === null) return null;
    // The crane is a bit to a side when it works with one of two containers of 20 ft.
    const u = crane.x + stsAt(T + lane.phase, lane.calls, lane).dx,
      van = mechanics(world, { quay, u, stops, delay, leaves: Math.ceil(T + 150) });
    if (!van) return null;
    const { trip, spot } = van,
      arrives = trip.to,
      // Point of the quay as [x, z]
      point = (u, v) => {
        const p = place(quay.frame, u, v);
        return [p.x, p.z];
      },
      { d } = spot,
      side = Math.sign(spot.u - u), // on which the van is
      leg = u + side * 10.8, // the nearer one of those on the side of the land
      doors = [point(spot.u + d * 1.1, spot.v - 1.55), point(spot.u + d * 1.1, spot.v + 1.55)],
      cones = [
        [spot.u - d * 5.2, spot.v + 0.9],
        [spot.u - d * 5.2, spot.v - 1.1],
        [spot.u + d * 5, spot.v - 1.1],
        [spot.u + d * 5, spot.v + 0.9],
      ].map(([u, v]) => point(u, v)),
      fixed = T + delay - 150,
      tested = fixed + 45,
      ends = T + delay;
    const // One goes to the switchgear at the foot of the crane and the other one marks out the place.
      first = person(arrives + 5, doors[0], [
        {
          to: point(leg - side * 0.2, -14.9),
          wait: fixed - arrives - 40,
          look: point(leg, -17),
          arm: true,
        },
        { to: point(leg - side * 2.5, -13.2), wait: 4000, look: point(u, -8) },
      ]),
      second = person(arrives + 8, doors[1], [
        ...cones.map((to) => ({ to, wait: 3 })),
        { to: point(leg + side * 1.4, -14.4), wait: 4000, look: point(leg, -17) },
      ]);
    // Once repaired they try the brake: the hook goes up a little and comes back.
    const trial = (time) => {
      const k = (time - tested) / 36;
      return { up: k > 0 && k < 1 ? 1.3 * Math.sin(Math.PI * k) ** 2 : 0 };
    };
    const window = [T - 120, T + delay + 300],
      effect = quayEffect(world, stops, delay, T - 1800, spare),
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
      lamps: [
        ...roof(
          trip,
          [
            ["amber", 0.92, 0.46, 2.76],
            ["amber", 0.92, -0.46, 2.76],
          ],
          trip.from,
          Infinity,
        ),
      ],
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
          at: () => shot(quay, [u + side * 14, -66, 17], [u + side * 7, -10, 8]),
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
