// Shoreline of the land to the west of the terminal, which the hills and the tugs' jetty share.

// Keeps v from 0 to 1
const clamp = (v) => Math.min(1, Math.max(0, v));
// From 0 at a to 1 at b, softly, with a above or below b. The hills use it too.
export const ease = (a, b, v) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
// X below which there is land, for each Z. F, S and C are the Z of the fence, of the shore
// behind it and of the city, `left` the X where the green belt ends and `west` the metres that a
// quay on that side takes from the land.
export function coast({ F, S, C, left, west = 0 }) {
  const shore = [
    [C - 60, left - 60],
    [C + 40, left - 75],
    [S - 45, left - 55],
    [S + 10, left + 40],
    [F - 12, left + 40],
    [F + 50, left - 45 - west],
    [F * 0.5, left - 190 - west],
    [-30, left - 470 - west],
    [110, left - 1500],
  ];
  // Between two points of the shore the line bends softly. South of the last one there is only sea.
  return (z) => {
    if (z <= shore[0][0]) return shore[0][1];
    for (let i = 1; i < shore.length; i++) {
      const [z1, b] = shore[i],
        [z0, a] = shore[i - 1];
      if (z <= z1) return a + (b - a) * ease(z0, z1, z);
    }
    return -1e5;
  };
}
// The coast of a terminal, for the jetty of the tugs. harbour.js gives these same values to the
// hills, so a change goes in both.
export const coastOf = (G) =>
  coast({ F: G.gate.fence, S: G.shore, C: G.city, left: -G.half - 14, west: G.west });

export const serviceRoad = 4.5; // half the width of the road to the harbour services
export const roundabout = 13; // radius of the one at its end, beside the yard
const deep = 58, // metres of their yard inland
  inland = 24; // from the shore to the middle of the road
// The yard of the harbour services, [x0, z0, x1, z1], on the coast next to the pontoons of the tugs and
// the pilots, and the middle of the road that joins it with the one in front of the port, as points
// from the yard to there. `base` is that of the tugs, whose jetty comes ashore at `z`. What it has in
// the water, as more boxes: its `mole` to the north, the `basin` between it and the jetty, where the other
// boats lie, and what stands out of its `quay` to the south.
export function serviceOf(G, base) {
  const land = coastOf(G),
    z = base.z[1] - 52,
    x1 = land(z),
    box = [x1 - deep, z - 90, x1, z + 34],
    along = box[0] - 3 - serviceRoad,
    left = -G.half - 14,
    end = G.front;
  // It leaves the yard straight and then stays inland of the shore.
  const n = Math.ceil((box[1] - end) / 4),
    at = (k) => box[1] - k * ((box[1] - end) / n),
    shore = (k) =>
      Math.min(left - 26, ...[-6, -4, -2, 0, 2, 4, 6].map((i) => land(at(k + i)) - inland));
  let coastal = Array.from({ length: n + 1 }, (_, k) => shore(k));
  for (let i = 0; i < 60; i++)
    coastal = coastal.map((x, k) =>
      k > n - 3 ? x : (coastal[Math.max(0, k - 1)] + 2 * x + coastal[k + 1]) / 4,
    );
  // Metres that it may be to a side of its start, s metres after it, with a wide bend. The steepness is the
  // least that takes it to the other road.
  const bend = 75,
    aside = (s) => Math.hypot(s, bend) - bend,
    steep = Math.max(1.5, (1.5 * Math.abs(coastal[n] - along)) / aside(box[1] - end)),
    way = coastal.map((x, k) => {
      const d = x - along,
        most = steep * aside(Math.max(0, box[1] - at(k) - 4)) || 1e-6;
      return [along + d / (1 + Math.abs(d / most) ** 8) ** (1 / 8), at(k)];
    });
  // It ends in a roundabout, which goes inland so as not to come into the yard.
  const round = [along - roundabout + serviceRoad, box[3] - roundabout - 3];
  way.unshift([along, round[1]]);
  const south = box[1] + 24;
  return {
    ...{ box, way, z, round },
    mole: [x1, box[1], x1 + 46, south],
    basin: [x1, south, x1 + 58, z - 3],
    quay: [x1, z + 3, x1 + 4, box[3]],
  };
}
