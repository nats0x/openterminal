// Those who answer an incident ashore: where they stand, how they get there and the lights of their
// vehicles
import { place, within } from "../motion.js";
import { clearance } from "../traffic.js";
import { freeSpot, stand } from "./common.js";
import {
  air,
  beside,
  between,
  comeIn,
  discs,
  drive,
  enter,
  goOut,
  poseOn,
  quayRoad,
  way,
} from "./crew.js";
import { crowdOf, roadAt } from "./jam.js";
import { around } from "./people.js";
import { meet, solidOf, wider } from "./road.js";

const never = 8 * 3600, // seconds of a delay that is not known yet, more than what anybody takes to come
  strip = [-13.9, -14.4, -15.2], // V of the free ground between the legs of the cranes, beside the lane
  // Lamps on the roof of each kind, as [colour, metres ahead of its middle, to its side, up]
  roofs = {
    van: [-0.46, 0.46].map((side) => ["amber", 0.92, side, 2.76]),
    ambulance: [
      [1.15, 0.62],
      [-3.1, 0.8],
    ].flatMap(([ahead, side]) => [-side, side].map((s) => ["blue", ahead, s, 2.82])),
    engine: [
      [3.3, 0.85],
      [-4, 0.95],
    ].flatMap(([ahead, side]) => [-side, side].map((s) => ["blue", ahead, s, 3.12])),
    stacker: [["amber", -4, 1.1, 2.62]],
  };
// Places along a quay from one at u, by how far they are: `list` of metres, to both sides or only to
// that of `side`, 1 or -1
export const spotsBy = (quay, u, list, side) =>
  strip
    .flatMap((v) =>
      list.flatMap((far) => (side ? [side] : [-1, 1]).map((d) => ({ u: u + d * far, v }))),
    )
    .filter(({ u }) => u > quay.start + 12 && u < quay.start + quay.length - 12);
// The lamps of a vehicle that flash from an hour until another one
export const flashing = (kind, vehicle, from, to = Infinity) =>
  roofs[kind].map(([color, ahead, side, y]) => ({
    color,
    at(time) {
      const p = time >= from && time < to && vehicle.at(time);
      if (!p) return null;
      const [cos, sin] = [Math.cos(p.angle), Math.sin(p.angle)];
      return [p.x - ahead * cos + side * sin, y, p.z + ahead * sin + side * cos];
    },
  }));
// Whether some bodies are on the road of a quay near u, by which those who answer come: a function for
// jam(), so that nobody waits there
export const roadway =
  ({ frame }, u) =>
  (list) =>
    list.some((b) =>
      // An AGV that comes from its block has only its front there.
      [0, 2, 4, 6].some((i) => {
        const p = within(frame, { x: b[i], z: b[i + 1] });
        return p.z < -19 && p.z > -35 && Math.abs(p.x - u) < 280;
      }),
    );
// The road at any hour with the stops of an incident and the vehicles of `crew`, as [kind, at]
export const crowdWith = (world, stops, crew = [], delay = never) =>
  crowdOf(
    world,
    stops,
    delay,
    crew.map(([kind, at]) => ({ at, discs: (p) => discs(kind, p) })),
  );
// Bodies that a vehicle of the crew has where it stays
export const parked = (quay, kind, spot) => [discs(kind, stand(quay, spot))];
// Bodies of each of those that wait on the road with some stops
export function waiting(world, stops) {
  const last = Math.max(...[...stops.values()].map(({ cut }) => cut));
  return roadAt(world, stops, never, last + 9)
    .filter(([id]) => stops.has(id))
    .map(([, list]) => list);
}
// Whether some bodies touch what never moves or some of those in `taken`, as a function for drive(),
// which leaves the same air around them
export const inWay = (G, taken) => {
  const solid = solidOf(G);
  return (list) => {
    if (solid(list)) return true;
    const more = wider(list, air);
    return taken.some((other) => meet(more, other));
  };
};

// How those on foot go from a place to another one, for person(): round the traffic with some stops, the
// vehicles of `crew`, as [kind, at], and the circles [x, z, r] that `more` gives at an hour
export const walking = (world, stops, crew, more) => (a, b, t) => {
  const circles = (list, less) =>
    list.flatMap((p) => [0, 2, 4, 6].map((i) => [p[i], p[i + 1], (p[8] ?? clearance / 2) - less]));
  // The discs of the traffic have more air than what somebody needs to go by.
  return around(
    [
      ...circles(
        roadAt(world, stops, never, t).flatMap(([, list]) => list),
        0.7,
      ),
      ...crew.flatMap(([kind, at]) => {
        const p = at(t);
        return p ? circles([discs(kind, p)], 0.05) : [];
      }),
      ...(more?.(t) ?? []),
    ].filter(([x, z]) => Math.abs(x - a[0]) + Math.abs(z - a[1]) < 120),
    a,
    b,
  );
};

// The trip of somebody who gets there at the hour `to`, or as soon as possible without one or when it takes
// longer. trip(leaves) gives it from the hour at which it leaves, and `soonest` is the first one.
export function inTime(trip, soonest, to = 0) {
  const first = trip(soonest),
    late = first ? Math.floor(to - first.to) : 0;
  if (late <= 0) return first;
  // The road may not be free at that hour. After some rounds of the traffic it is as at the first one.
  return trip(soonest + late) ?? trip(soonest + 600 * Math.floor(late / 600));
}
// Those who come go round the bodies of `taken`, a list for each one of what stands still.

// Some places of a quay for a vehicle, first those that are free for ever and then, as `brief`, those
// that are free while the stops last
function free(world, { quay, kind, near, stops, taken }) {
  const [long, rest] = [[], []];
  for (const spot of near)
    if (freeSpot(world, quay, kind, [spot], taken)) long.push(spot);
    else if (freeSpot(world, quay, kind, [spot], taken, stops)) rest.push({ ...spot, brief: true });
  return [...long, ...rest];
}
// A vehicle of the terminal that stands somewhere else along a quay and comes to one of the places
// `near` when it is called, at the hour `leaves`. `far` are the metres from there to the places where
// it may be waiting. With `inside`, those of `near` are in what is closed, where nobody else goes.
// `soft` and `plain` are those of beside(), and `road` that of quayRoad(). Its `spot` is `brief` when it
// has to leave before the others go on. Null without a place or a way.
export function fromQuay(world, given) {
  const { quay, kind, near, far, leaves, stops, crew, taken = [], inside, soft, plain } = given,
    { road = quayRoad(world.G, quay) } = given,
    crowd = crowdWith(world, stops, crew),
    solid = inWay(world.G, taken);
  // The best places first, and by the other lane when somebody waits in its own. Going little by little from
  // one place to the next, a place that nobody can get to does not take long.
  const ways = (inside ? near : free(world, { ...given, taken }))
    .flatMap((spot, i) =>
      spotsBy(quay, spot.u, far).flatMap((home, j) =>
        [road.off, -road.off].map((off, k) => ({ spot, home, off, cost: i + j / 6 + k })),
      ),
    )
    .sort((a, b) => a.cost - b.cost);
  let tries = 0;
  for (const { spot, home, off } of ways) {
    const d = Math.sign(spot.u - home.u),
      [a, b] = [home, spot].map((s) => ({ ...s, d }));
    // One that has to look to a side comes from the other one.
    if ((spot.d && spot.d !== d) || !freeSpot(world, quay, kind, [a], taken)) continue;
    if (++tries > 300) break;
    const points = between({ ...road, off }, a, b, soft, plain),
      trip = drive(way(points), kind, leaves, crowd, { most: 240, solid });
    if (trip) return { ...trip, spot: b };
  }
  return null;
}
// A vehicle that comes from the city to one of the places `near` of a quay, and leaves the city at the
// hour `leaves`. Null when it cannot get there in some minutes. Its `spot` is as that of fromQuay().
export function fromCity(world, given) {
  const { quay, taken = [] } = given,
    { G } = world,
    ways = free(world, { ...given, taken }).flatMap((place, k) =>
      [1, -1].flatMap((d) =>
        [false, true].map((wrong) => {
          const spot = { ...place, d };
          return {
            spot,
            more: 15 * k + (wrong ? 150 : 0),
            path: (gate, lane) => comeIn(G, quay, spot, gate, lane, wrong),
          };
        }),
      ),
    );
  return arrive(world, given, ways);
}
// The same to one of some `doors`, as those of toYard(), the best ones first, with the `streets` that go
// there
export const toDoors = (world, given) =>
  arrive(
    world,
    given,
    given.doors.map(({ on, h, off, rest }, k) => ({
      ...{ spot: rest.at(-1), more: 25 * k },
      path(gate, lane) {
        const to = { streets: given.streets, to: on, h, off },
          points = enter(world.G, to, gate, lane);
        return points && [...points, ...rest];
      },
    })),
  );
// The first trip from the city by some ways, { spot, more, path(gate, lane) }, from the shortest one on
// with `more` metres that count for each one
export function arrive(world, { kind, leaves, stops, crew = [], taken = [] }, list) {
  const { G, traffic } = world,
    crowd = crowdWith(world, stops, crew),
    solid = inWay(G, taken),
    // How many go through a lane of a gate
    busy = (gate, lane) =>
      traffic.stations.filter((s) => s.gate === gate && s.lane === lane).length +
      (gate ? 0 : (traffic.exchange?.trucks ?? []).filter((v) => v.lane === lane).length),
    ways = list
      .flatMap(({ spot, more, path }) =>
        G.gates.flatMap((_, gate) => {
          const points = path(gate, 0);
          return points ? [{ spot, gate, path, points, long: way(points).long + more }] : [];
        }),
      )
      .sort((a, b) => a.long - b.long);
  let tries = 0;
  for (const { spot, gate, path, points } of ways) {
    if (blocked(way(points), kind, solid)) continue;
    if (++tries > 4) break;
    const lanes = Array.from({ length: G.gates[gate].lanes }, (_, lane) => lane).sort(
      (a, b) => busy(gate, a) - busy(gate, b),
    );
    for (const lane of lanes.slice(0, 3)) {
      const trip = go(G, path(gate, lane), kind, leaves, crowd, solid);
      if (trip) return { ...trip, spot };
    }
  }
  return null;
}
// The same one back to the city from the hour `leaves`, ahead or first backwards to the road when
// somebody stands in front of it, or null when it finds no way
export function toCity(world, { quay, kind, spot, leaves, stops, crew, taken = [], delay }) {
  const { G } = world,
    crowd = crowdWith(world, stops, crew, delay),
    solid = inWay(G, taken),
    road = quayRoad(G, quay);
  let tries = 0;
  for (const turned of [false, true])
    for (const wrong of [false, true]) {
      const own = wrong ? { ...road, off: -road.off } : road,
        // By the lane, with room for all of it
        u = spot.u - 40 * spot.d,
        onto = { ...spot, u, v: own.v + spot.d * own.off },
        { x, z } = place(quay.frame, u, onto.v),
        back = turned && way([...beside(own, spot, -1).reverse(), [x, z]]);
      if (back && blocked(back, kind, solid)) continue;
      const first = back && drive(back, kind, leaves, crowd, { most: 300, back: true });
      if (back && !first) continue;
      const from = first ? Math.ceil(first.to + 2) : leaves;
      for (const [gate, { lanes }] of G.gates.entries())
        for (let k = 0; k < Math.min(2, lanes) && tries < 6; k++) {
          const lane = lanes - 1 - k,
            points = goOut(G, quay, turned ? onto : spot, gate, lane, wrong);
          if (!points || blocked(way(points), kind, solid)) break;
          tries++;
          const trip = go(G, points, kind, from, crowd, solid);
          if (!trip) continue;
          return {
            ...{ from: leaves, to: trip.to },
            at: (time) => (time < from && first ? first.at(time) : trip.at(time)),
          };
        }
    }
  return null;
}
// A trip through a gate
export const go = (G, points, kind, leaves, crowd, solid) =>
  drive(way(points), kind, leaves, crowd, { fence: G.gate.fence, most: 480, solid });
// Whether something that stands still is in a way
export const blocked = (w, kind, solid) => {
  for (let s = w.long; s > 0; s--) if (solid([discs(kind, poseOn(w, kind, s))])) return true;
  return false;
};
