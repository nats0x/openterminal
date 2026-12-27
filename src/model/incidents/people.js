// People on foot and what they put on the ground. Each one goes from a door to a place and stays there,
// always at the same pace, and is out of sight only inside a vehicle or a crane.
const pace = 1.35, // m/s
  turning = 0.5, // seconds to look the other way
  cell = 0.4; // metres between the points that a way on foot may have

// Points of the way on foot from a to b, without the first one, round some circles [x, z, r]. What is
// around its ends does not count there, because somebody comes out of it. Straight if nothing is on the
// way, and also when there is no way round.
export function around(circles, a, b) {
  const own = circles.flatMap(([x, z, r]) => {
      const free = Math.min(r, ...[a, b].map((p) => Math.hypot(p[0] - x, p[1] - z) - 0.02));
      return free > 0 ? [[x, z, free]] : [];
    }),
    // Whether nothing is on the straight line between two points
    clear = ([x, z], [u, w]) => {
      const [dx, dz] = [u - x, w - z],
        long = dx * dx + dz * dz || 1;
      return own.every(([p, q, r]) => {
        const k = Math.min(1, Math.max(0, ((p - x) * dx + (q - z) * dz) / long));
        return Math.hypot(x + k * dx - p, z + k * dz - q) >= r;
      });
    };
  if (clear(a, b)) return [b];
  // Metres to b from each point of a grid that has both and some room around them
  const room = 9,
    [x0, z0] = [0, 1].map((k) => Math.min(a[k], b[k]) - room),
    [w, h] = [0, 1].map((k) => Math.ceil((Math.abs(a[k] - b[k]) + 2 * room) / cell) + 1),
    point = (i) => [x0 + (i % w) * cell, z0 + Math.floor(i / w) * cell],
    nearest = ([x, z]) => Math.round((z - z0) / cell) * w + Math.round((x - x0) / cell),
    far = new Float64Array(w * h).fill(Infinity),
    free = new Int8Array(w * h),
    [start, end] = [nearest(a), nearest(b)],
    open = (i) => {
      free[i] ||= i === start || i === end || clear(point(i), point(i)) ? 1 : -1;
      return free[i] > 0;
    },
    // Calls fn(j, metres) for the points next to i.
    beside = (i, fn) => {
      const [x, z] = [i % w, Math.floor(i / w)];
      for (let dz = -1; dz <= 1; dz++)
        for (let dx = -1; dx <= 1; dx++) {
          const [u, v] = [x + dx, z + dz];
          if ((dx || dz) && u >= 0 && u < w && v >= 0 && v < h)
            fn(v * w + u, cell * Math.hypot(dx, dz));
        }
    };
  far[end] = 0;
  const queue = [end];
  for (let k = 0; k < queue.length && k < 40 * w * h; k++) {
    const i = queue[k];
    beside(i, (j, d) => {
      if (far[i] + d >= far[j] - 1e-9 || !open(j)) return;
      far[j] = far[i] + d;
      queue.push(j);
    });
  }
  if (far[start] === Infinity) return [b];
  const steps = [a];
  for (let i = start; i !== end; ) {
    let next = i;
    beside(i, (j) => {
      if (far[j] < far[next]) next = j;
    });
    i = next;
    steps.push(point(i));
  }
  steps.push(b);
  // Only the corners that it needs
  const list = [];
  for (let i = 0; i < steps.length - 1; ) {
    let k = steps.length - 1;
    while (k > i + 1 && !clear(steps[i], steps[k])) k--;
    list.push(steps[k]);
    i = k;
  }
  return list;
}

// Somebody who comes out at the hour `from` at a point [x, z] and makes some steps, { to: [x, z], wait,
// until, look, arm }: goes there, looks at the point `look` and stays `wait` seconds and at least until
// the hour `until`, with an arm up if `arm`. With `in`, the last one goes into something and is not seen
// any more. `round(a, b, t)` gives the points of the way between two at the hour t, like around(). Gives
// { from, to, at(t) }, with the pose at t or null.
export function person(from, start, steps, round = (_, b) => [b]) {
  const legs = [],
    hours = [];
  let t = from,
    p = start;
  for (const { to, wait = 0, until = 0, look, arm = false } of steps) {
    for (const next of round(p, to, t)) {
      const long = Math.hypot(next[0] - p[0], next[1] - p[1]),
        ends = t + long / pace;
      legs.push({ from: t, ends, a: p, b: next, long, look: next === to && look, arm });
      t = ends;
      p = next;
    }
    hours.push(t);
    t = Math.max(t + wait, until);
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
    hours, // at which it gets to the place of each step
  };
}
// Angle at a share k of the way from one to another, by the short side
function turn(a, b, k) {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + d * Math.min(1, Math.max(0, k));
}
