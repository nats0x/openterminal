// The second way to the city: from the circle at the right end of the road of the port, past the control of
// the police and over the water, a curve to the left and then straight to the seafront.

export const viaductHalf = 6.2; // from its middle to the outer side of its parapets
export const control = 48; // metres of its road on the ground, where the control stands
export const circle = 13; // radius of the place to turn at the end of the road of the port
const bend = 120, // radius of its curve
  shy = 6, // from the circle to the end of the ground, or to the control
  top = 9, // metres that it is above the ground at its highest
  climb = 175, // metres that it takes to get there
  apart = 250; // least metres between the last avenue and the circle

// It is null without room for it: with a quay on that side, in a small terminal or where the tracks go. `turn` is the X
// of the middle of the circle, `edge` that of the end of the ground, `x` that of its end in the city, `long` its
// metres from the edge, and at(s) its middle there as { x, y, z, angle }, with the angle 0 towards +X.
export function viaductOf(G) {
  const { front, city, bridges, half } = G,
    edge = half + 14,
    turn = edge - control - circle - shy;
  if (G.side || turn - Math.max(...bridges) < apart) return null;
  if (G.rail && Math.max(...G.rail.lineX) > turn - circle - 40) return null;
  const arc = (bend * Math.PI) / 2,
    long = arc + front - bend - city,
    ease = (v) => {
      const u = Math.min(1, Math.max(0, v));
      return u * u * (3 - 2 * u);
    };
  return {
    ...{ turn, edge, long, x: edge + bend },
    at(s) {
      const a = Math.min(Math.max(s, 0) / bend, Math.PI / 2);
      return {
        x: edge + bend * Math.sin(a) + Math.min(0, s),
        y: top * Math.min(ease(s / climb), ease((long - s) / climb)),
        z: front - bend * (1 - Math.cos(a)) - Math.max(0, s - arc),
        angle: a,
      };
    },
  };
}
