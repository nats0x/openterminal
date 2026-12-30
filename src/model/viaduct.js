// The second way to the city: from the circle at the right end of the road of the port, past the control of
// the police and over the water, a wide curve to the left, held by a mast on its inside, and then straight to
// the seafront.

export const viaductHalf = 8.2; // from its middle to the outer edge of its walkways
export const control = 48; // metres of its road on the ground, where the control stands
export const circle = 13; // radius of the place to turn at the end of the road of the port
const bend = 145, // radius of its curve
  ease = 90, // metres in which it takes that radius from the straight, and the same to leave it
  shy = 6, // from the circle to the end of the ground, or to the control
  top = 11, // metres that it is above the ground at its highest
  climb = 215, // metres that it takes to get there
  apart = 250; // least metres between the last avenue and the circle
const curve = (bend * Math.PI) / 2 + ease, // metres of the whole curve
  // Its angle after s metres, which begins and ends little by little
  angleAt = (s) =>
    s <= 0
      ? 0
      : s >= curve
        ? Math.PI / 2
        : s < ease
          ? (s * s) / (2 * ease * bend)
          : s > curve - ease
            ? Math.PI / 2 - (curve - s) ** 2 / (2 * ease * bend)
            : (s - ease / 2) / bend,
  // Metres to the right and towards the city at each one of so many equal steps of it
  steps = 240,
  places = [[0, 0]];
for (let i = 1; i <= steps; i++) {
  const [x, z] = places[i - 1],
    a = angleAt(((i - 0.5) * curve) / steps);
  places.push([x + (Math.cos(a) * curve) / steps, z + (Math.sin(a) * curve) / steps]);
}
const [wide, far] = places[steps];

// It is null without room for it: with a quay on that side, in a small terminal or where the tracks go. `turn` is the X
// of the middle of the circle, `edge` that of the end of the ground, `x` that of its end in the city, `long` its
// metres from the edge, and at(s) its middle there as { x, y, z, angle }, with the angle 0 towards +X. `mast` is
// where its mast stands: `s` along the way, `aside` metres to the left of its middle, and with stays up to
// `reach` metres to each side.
export function viaductOf(G) {
  const { front, city, bridges, half } = G,
    edge = half + 14,
    turn = edge - control - circle - shy;
  if (G.side || turn - Math.max(...bridges) < apart) return null;
  if (G.rail && Math.max(...G.rail.lineX) > turn - circle - 40) return null;
  const long = curve + front - far - city,
    soft = (v) => {
      const u = Math.min(1, Math.max(0, v));
      return u * u * (3 - 2 * u);
    };
  return {
    ...{ turn, edge, long, x: edge + wide },
    mast: { s: curve / 2, aside: 15, reach: 108 },
    at(s) {
      const u = Math.min(1, Math.max(0, s / curve)) * steps,
        i = Math.min(steps - 1, Math.floor(u)),
        [x, z] = [0, 1].map((k) => places[i][k] + (places[i + 1][k] - places[i][k]) * (u - i));
      return {
        x: edge + x + Math.min(0, s),
        y: top * Math.min(soft(s / climb), soft((long - s) / climb)),
        z: front - z - Math.max(0, s - curve),
        angle: angleAt(s),
      };
    },
  };
}
