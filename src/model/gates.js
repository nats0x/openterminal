// The kinds of gate, the styles of the buildings and the ground of the exchange, where shuttle
// carriers serve road trucks inside the fence.

// Without a type the gate has booths under a canopy.
export const gateTypes = ["booths", "portal", "canopy", "exchange"];
// Of a building zone. Without one it is a plain hall.
export const styles = [
  "headquarters",
  "terraces",
  "tower",
  "workshop",
  "cfs",
  "store",
  "substation",
  "customs",
  "battery",
];
// Of the offices beside the gate, which stand on a plot of 61 by 55 m
export const officeStyles = ["headquarters", "terraces", "tower", "customs"];
// Whether v is in a list, or missing
const within = (list, v) => v === undefined || list.includes(v);
// Whether a gate says well if it has a pre-gate
export const soundPregate = ({ pregate }) => within([true, false], pregate);
// Whether a plan says well what its gate and the offices beside it are like
export const soundGate = ({ gate, offices }) =>
  within(gateTypes, gate.type) && soundPregate(gate) && within(officeStyles, offices);
// What the gates besides the first one may be: only that one has an exchange
export const otherTypes = gateTypes.filter((type) => type !== "exchange");
// Metres along X of a gate with so many lanes to go in and as many to go out
export const gateWidth = (lanes) => 20 + 20 * lanes;
export const aside = 10; // metres that a gate leaves free on each side, for the roofs of two in a row
// Metres from a gate out to its pre-gate, the control on its avenue between the shore and the road of
// the port where the trucks that come stop first
export const early = 180;
// Points [x, z] where a truck stops on its way in through a lane: at the pre-gate, if there is one, and
// at the booth
export const checks = (gate, k) => [
  ...(gate.pregate ? [[gate.avenue(1, k)[0], gate.pregate]] : []),
  [gate.lane(1, k), gate.portal - 6],
];
// The ground of some gates along X as if they were only one. The tracks stay outside of all of them.
export function across(gates) {
  if (gates.length === 1) return gates[0];
  const [a, b] = [
    Math.min(...gates.map((g) => g.x - g.width / 2)),
    Math.max(...gates.map((g) => g.x + g.width / 2)),
  ];
  return { x: (a + b) / 2, width: b - a };
}

// Metres of the exchange from the edge of the lanes of the gate outwards: where trucks go up the aisle
// and come down it, the ends of the islands between its bays, the centre of a container on a truck in
// its bay, where the bays end, the middle of the road of the shuttles, which has a lane at `aside`
// metres on each side, the far edge and the safety cabins of the drivers. The aisle is almost twice as
// wide as a truck is long, because they back into the bays from it.
export const spots = {
  up: 13,
  down: 24.8,
  tip: 30.8,
  bay: 44,
  mouth: 50.5,
  road: 70,
  aside: 4.4,
  far: 85,
  cabin: 36.6,
};
export const bayPitch = 7.5;
const bays = 8,
  first = 28, // from the middle of the gate to the first bay, towards the yard
  [low, high] = [-53, 64], // ends of its ground, from the middle of the gate
  half = 10.2, // of the road of the shuttles
  twice = 22; // metres between two turns of a shuttle to the same side

// Ground of an exchange on the side d of a gate, as boxes [x0, z0, x1, z1]: the yard itself and the
// way to it from the lanes
function ground({ x, portal: P, width }, R, d) {
  // Box between two distances from the middle of the gate
  const flat = (a, z0, b, z1) => [
    Math.min(x + d * a, x + d * b),
    P + z0,
    Math.max(x + d * a, x + d * b),
    P + z1,
  ];
  return [flat(width / 2, low, width / 2 + spots.far, high), flat(R, 24, width / 2, high)];
}
// Road of the shuttles from there to the last street, which goes on up to it when it ends before:
// its middle and its boxes. Null without a street or without room.
function outlet({ x, portal, width }, d, { street, free }) {
  if (!street) return null;
  const { at, width: w, lo, hi, cross } = street,
    own = x + d * (width / 2 + spots.road),
    // It faces the street that begins there, if there is one.
    middle = cross.find((c) => Math.abs(c.at - own) <= 3)?.at ?? own,
    boxes = [[middle - half, portal + high, middle + half, at - w / 2]];
  if (middle + half > hi) boxes.push([hi, at - w / 2, middle + half, at + w / 2]);
  if (middle - half < lo) boxes.push([middle - half, at - w / 2, lo, at + w / 2]);
  return boxes.every(free) ? { x: middle, z: at, edge: at - w / 2, boxes } : null;
}
// The exchange of a gate, or null where it does not fit. free(box) tells whether nothing stands there
// and `street` is the one that the gate comes to. at(u, v) takes metres outwards from the lanes and
// towards the yard to the scene. Without a `road` nothing moves in it.
export function exchangeSite(gate, { half, R, street, free }) {
  const { x, portal, width } = gate,
    sides = [-1, 1].filter(
      (d) =>
        Math.abs(x + d * (width / 2 + spots.far)) <= half &&
        ground(gate, R, d).every((b) => free(b)),
    ),
    // The side with a way out for its shuttles goes first.
    d = sides.find((d) => outlet(gate, d, { street, free })) ?? sides[0];
  if (!d) return null;
  const road = outlet(gate, d, { street, free });
  return {
    d,
    boxes: [...ground(gate, R, d), ...(road?.boxes ?? [])],
    road,
    low,
    high,
    at: (u, v) => ({ x: x + d * (width / 2 + u), z: portal + v }),
    // Of each bay: its distance towards the yard
    bays: Array.from({ length: bays }, (_, k) => first - bayPitch * k),
  };
}
// Fences of an exchange, which keep people and trucks away from the shuttles, as lines of points [x, z]:
// one from each end of the row of bays, around the ground of the shuttles and up to the street, which
// is the way out.
export function fences({ exchange: { at, bays, road, high } }) {
  if (!road) return [];
  const p = (u, v) => Object.values(at(u, v)),
    aside = bayPitch / 2 + 1,
    [top, bottom] = [bays[0] + aside, bays.at(-1) - 21],
    u = Math.abs(road.x - at(0, 0).x),
    end = road.edge - at(0, 0).z - 2,
    [near, far] = [u - half + 0.4, u + half - 0.4],
    row = spots.mouth - 1;
  return [
    [p(row, top), p(near - 4, top), p(near, top + 9), p(near, end)],
    [p(row, bays.at(-1) - aside), p(row, bottom), p(far, bottom), p(far, high), p(far, end)],
  ];
}
// The two blocks that work with the shuttles of an exchange, out of those of the gate: the nearest one
// by the streets and the best one for going on to it from there. Each one with its `door`, where its
// lane meets the street, and the way in from it. Empty when there are not two.
export function exchangeBlocks({ road }, blocks) {
  if (!road) return [];
  const doors = blocks
      .flatMap((b) =>
        [b.lo, b.hi].flatMap((end) => {
          // They do not go by the road of a quay at an angle.
          if (!end || end.road.way) return [];
          const { x, z } = b.at(end.u, b.lane),
            s = Math.sign(b.x - end.u);
          return {
            b,
            x,
            z,
            street: end.road,
            way: b.turn ? [0, -s] : [s, 0],
            long: Math.abs(b.x - end.u),
          };
        }),
      )
      .filter(({ z, way }) => way[1] || Math.abs(z - road.z) > twice),
    // Metres by the streets, more or less, from a point to a door and into its block
    far = (p) => (q) => Math.abs(p.x - q.x) + Math.abs(p.z - q.z) + q.long,
    nearest = (p, list) => list.sort((a, b) => far(p)(a) - far(p)(b))[0],
    one = nearest(road, doors),
    // One to the other, and from it home
    two =
      one &&
      doors
        .filter((q) => q.b !== one.b)
        .sort((a, b) => far(one)(a) + far(road)(a) - far(one)(b) - far(road)(b))[0];
  return two ? [one, two] : [];
}
