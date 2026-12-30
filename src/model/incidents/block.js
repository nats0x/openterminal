// A block of the yard, as an incident sees it: metres from where its crane gives and takes, and how a
// vehicle of the terminal gets there from a quay
import { corners, lanesOf, route } from "../traffic.js";
import { freeSpot } from "./common.js";
import { along, beside, drive, quayRoad, way } from "./crew.js";
import { blocked, crowdWith, inWay, spotsBy } from "./response.js";

// Frame of the work of the crane of a block: at(u, w) is the pose of a point `u` metres ahead of where it
// gives and takes, by the way of its trucks, and `w` from their lane towards the stacks. from(p) is the
// way back, as [u, w].
export function workOf(b) {
  const at = (u, w) => b.at(b.x + b.heading * u, b.lane + b.dir * w),
    [o, p, q] = [at(0, 0), at(1, 0), at(0, 1)],
    share = (x, z, k) => x * (k.x - o.x) + z * (k.z - o.z);
  return {
    at,
    from: ({ x, z }) => [share(x - o.x, z - o.z, p), share(x - o.x, z - o.z, q)],
    point(u, w) {
      const { x, z } = at(u, w);
      return [x, z];
    },
  };
}
// Ways into a transfer area, for toYard(): the places at `list` metres from the lane of its shuttles, that
// look to the stacks
export const intoTransfer = (b, list) =>
  list.map((w) => {
    const { point } = workOf(b),
      { x, z } = b.at(b.entry.u, b.lane + b.dir * w);
    return { on: [x, z], h: b.way, off: 0, rest: [point(-2, w)] };
  });
// Ways to stop beside the street by which the trucks of a block go out, off the road and with the block on
// the right, at `list` metres from their lane
export function besideExit(b, list) {
  const { u, road } = b.exit,
    { at, from, point } = workOf(b),
    [far] = from(b.at(u, b.lane)), // from the crane to the middle of the street
    side = Math.sign(far),
    [a, c] = [at(0, 0), at(0, 1)],
    across = [c.x - a.x, c.z - a.z],
    ahead = b.way.map((v) => v * side),
    // To the right of a heading [x, z] is [-z, x], and the block is behind.
    turn = -across[1] * ahead[0] + across[0] * ahead[1] < 0 ? 1 : -1,
    off = road.width / 4,
    edge = far - side * (road.width / 2 + 2.4);
  return list.map((w) => ({
    on: point(far, w - turn * 34),
    h: across.map((v) => Math.round(v * turn) + 0),
    off,
    rest: [point(far - side * off, w - turn * 15), point(edge, w - turn * 6), point(edge, w)],
  }));
}
// A vehicle of the terminal that stands beside a quay, `far` metres from a place of it at u, and comes by
// the streets when it is called, at the hour `leaves`, by the shortest of some `doors`: the point `on` of
// the middle of a street where it goes on with the heading `h`, `off` metres to the right, and the `rest`
// of its way. Null when it does not get there.
export function toYard(world, { quay, kind, u, far, doors, leaves, stops, crew = [], taken = [] }) {
  const { G } = world,
    road = quayRoad(G, quay),
    keep = lanesOf(road.streets),
    crowd = crowdWith(world, stops, crew),
    solid = inWay(G, taken),
    ways = spotsBy(quay, u, far)
      .flatMap((home) =>
        [1, -1].flatMap((d) =>
          doors.flatMap(({ on, h, off, rest }, k) => {
            const from = road.point(home.u + 34 * d),
              own = along(quay.frame, d),
              legs = route(road.streets, [from, on], from, own, on, h);
            if (!legs) return [];
            const points = [
                ...beside(road, { ...home, d }, 1),
                ...corners([
                  { x: from[0], z: from[1], h: own, off: road.off },
                  ...legs.map(keep),
                  { x: on[0], z: on[1], h, off },
                ]),
                ...rest,
              ],
              w = way(points);
            // Not from next to it: they are called and take a while.
            return [{ home: { ...home, d }, w, k, cost: Math.abs(w.long - 450) + 25 * k }];
          }),
        ),
      )
      .sort((a, b) => a.cost - b.cost);
  // From one side a queue of AGVs may be in the way.
  const tries = { [-1]: 0, 1: 0 };
  for (const { home, w, k } of ways) {
    if (tries[home.d] === 6 || !freeSpot(world, quay, kind, [home], taken)) continue;
    if (blocked(w, kind, solid)) continue;
    tries[home.d]++;
    const trip = drive(w, kind, leaves, crowd, { most: 300, solid });
    if (trip) return { ...trip, door: k };
  }
  return null;
}
