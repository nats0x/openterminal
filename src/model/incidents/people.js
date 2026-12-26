// People on foot and what they put on the ground. Each one goes from a door to a place and stays there,
// always at the same pace, and is out of sight only inside a vehicle or a crane.
const pace = 1.35, // m/s
  turning = 0.5; // seconds to look the other way

// Somebody who comes out at the hour `from` at a point [x, z] and makes some steps, { to: [x, z], wait,
// look, arm }: goes there, looks at the point `look` and waits `wait` seconds, with an arm up if `arm`.
// With `in`, the last one goes into something and is not seen any more. Gives { from, to, at(t) }, with
// the pose at t or null.
export function person(from, start, steps) {
  const legs = [];
  let t = from,
    p = start;
  for (const { to, wait = 0, look, arm = false } of steps) {
    const long = Math.hypot(to[0] - p[0], to[1] - p[1]),
      ends = t + long / pace;
    legs.push({ from: t, ends, a: p, b: to, long, look, arm });
    t = ends + wait;
    p = to;
  }
  const gone = steps.at(-1).in ? t : Infinity;
  // Heading from a point to another one, as that of the vehicles
  const heading = ([x, z], [u, w]) => Math.atan2(w - z, x - u);
  for (const [i, l] of legs.entries()) {
    l.way = l.long > 0.05 ? heading(l.a, l.b) : (legs[i - 1]?.rest ?? 0);
    l.rest = l.look ? heading(l.b, l.look) : l.way;
  }
  return {
    from,
    to: gone,
    at(t) {
      if (t < from || t >= gone) return null;
      const i = legs.findLastIndex((l) => l.from <= t),
        l = legs[i],
        k = l.long ? Math.min(1, (t - l.from) / (l.ends - l.from)) : 1,
        walks = t < l.ends,
        // It turns a little before it stands still, and when it sets off again.
        before = legs[i - 1]?.rest ?? l.way,
        angle = walks
          ? turn(before, l.way, (t - l.from) / turning)
          : turn(l.way, l.rest, (t - l.ends) / turning);
      return {
        x: l.a[0] + (l.b[0] - l.a[0]) * k,
        z: l.a[1] + (l.b[1] - l.a[1]) * k,
        angle,
        // Metres walked in this leg, for the legs, or null when it stands
        stride: walks ? l.long * k : null,
        arm: l.arm && !walks,
      };
    },
    // Hour at which it gets to the place of each step
    hours: legs.map((l) => l.ends),
  };
}
// Angle at a share k of the way from one to another, by the short side
function turn(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * Math.min(1, Math.max(0, k));
}
