// How containers fall: rigid boxes that slide, tip over, drop, bounce a little and come to rest on the
// ground, on each other or in the water. It is worked out once, step by step, and kept as a list of
// poses, so at any hour afterwards it only has to be looked up. It gives the same every time.
const gravity = 9.81,
  sub = 1 / 240, // seconds of a step
  every = 8, // steps between two poses that are kept
  passes = 10, // over the contacts in each step
  slop = 0.012, // metres that two bodies may sink into each other
  sea = 1025; // kg of a cubic metre of water
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ],
  sum = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]],
  times = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// The three axes of a box, given its turn as a quaternion [x, y, z, w]
export function axesOf([x, y, z, w]) {
  return [
    [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
    [2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x)],
    [2 * (x * z + w * y), 2 * (y * z - w * x), 1 - 2 * (x * x + y * y)],
  ];
}
// Half of what a box takes along each axis of the world
const extent = (half, axes) =>
  [0, 1, 2].map((i) => axes.reduce((n, axis, k) => n + half[k] * Math.abs(axis[i]), 0));
// Quaternion of a turn around the vertical, as the angle of a mesh
export const upright = (angle) => [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)];
// Quaternion of a turn after another one: first the second one of them
export const after = ([x, y, z, w], [a, b, c, d]) => [
  x * d + w * a + y * c - z * b,
  y * d + w * b + z * a - x * c,
  z * d + w * c + x * b - y * a,
  w * d - x * a - y * b - z * c,
];
// Quaternion of a box that looks to an angle, with one end higher and turned around its long axis
export const leaning = (angle, pitch, roll) =>
  after(after(upright(angle), [0, 0, Math.sin(pitch / 2), Math.cos(pitch / 2)]), [
    Math.sin(roll / 2),
    0,
    0,
    Math.cos(roll / 2),
  ]);
// The eight corners of a box { p, half, axes }
export const cornersOf = ({ p, half, axes }) =>
  Array.from({ length: 8 }, (_, k) =>
    [0, 1, 2].reduce((at, i) => sum(at, axes[i], (k >> i) & 1 ? half[i] : -half[i]), p),
  );

// Where two boxes touch, as [point, normal, depth], with the normal from b to a. Empty when there is
// a gap between them. Of the fifteen directions in which there may be one, the least deep tells how
// they touch: a face against a face, or an edge across another one.
export function contacts(a, b) {
  const d = sum(b.p, a.p, -1);
  let best = Infinity,
    normal,
    kind,
    deep;
  // Whether there is a gap in a direction
  const apart = (axis, k) => {
    const long = Math.hypot(...axis);
    if (long < 1e-4) return false;
    const n = times(axis, 1 / long),
      s = dot(d, n);
    let depth = -Math.abs(s);
    for (let i = 0; i < 3; i++)
      depth += a.half[i] * Math.abs(dot(n, a.axes[i])) + b.half[i] * Math.abs(dot(n, b.axes[i]));
    if (depth < 0) return true;
    // With almost the same depth a face goes first: it gives a steadier contact.
    const cost = depth + (k < 6 ? 0 : 0.02);
    if (cost < best) {
      best = cost;
      normal = times(n, s > 0 ? -1 : 1);
      kind = k;
      deep = depth;
    }
    return false;
  };
  for (let i = 0; i < 3; i++) if (apart(a.axes[i], i) || apart(b.axes[i], 3 + i)) return [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) if (apart(cross(a.axes[i], b.axes[j]), 6 + 3 * i + j)) return [];
  if (kind > 5) {
    // The nearest points of both edges
    const [i, j] = [Math.floor((kind - 6) / 3), (kind - 6) % 3],
      edge = (o, own, way) =>
        [0, 1, 2].reduce(
          (at, k) =>
            k === own
              ? at
              : sum(at, o.axes[k], dot(o.axes[k], normal) * way > 0 ? o.half[k] : -o.half[k]),
          o.p,
        ),
      [p, q] = [edge(a, i, -1), edge(b, j, 1)],
      [u, v, w] = [a.axes[i], b.axes[j], sum(p, q, -1)],
      k = dot(u, v),
      s = (k * dot(v, w) - dot(u, w)) / (1 - k * k || 1);
    return [[sum(p, u, s), normal, deep]];
  }
  // The face that touches of one of them, and that of the other cut to its size
  const [base, other] = kind < 3 ? [a, b] : [b, a],
    out = times(normal, kind < 3 ? -1 : 1),
    own = kind % 3,
    facing = other.axes.map((axis) => dot(axis, out)),
    far = facing.map(Math.abs),
    k = far.indexOf(Math.max(...far)),
    [i, j] = [0, 1, 2].filter((n) => n !== k),
    middle = sum(other.p, other.axes[k], facing[k] > 0 ? -other.half[k] : other.half[k]);
  let points = [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ].map(([s, t]) =>
    sum(sum(middle, other.axes[i], s * other.half[i]), other.axes[j], t * other.half[j]),
  );
  for (const n of [0, 1, 2]) {
    if (n === own) continue;
    for (const way of [-1, 1]) {
      // Metres beyond that side of the face
      const over = (p) => way * dot(sum(p, base.p, -1), base.axes[n]) - base.half[n],
        kept = [];
      for (const [m, p] of points.entries()) {
        const q = points[(m + 1) % points.length],
          [u, v] = [over(p), over(q)];
        if (u <= 0) kept.push(p);
        if (u < 0 !== v < 0 && u !== v) kept.push(sum(p, sum(q, p, -1), u / (u - v)));
      }
      points = kept;
    }
  }
  return points
    .map((p) => [p, normal, base.half[own] - dot(sum(p, base.p, -1), out)])
    .filter(([, , depth]) => depth > 0);
}

// Works out the fall of some boxes from the hour `from` until all of them are still, or for `most`
// seconds. Each one is { size, at, angle, mass, speed, spin }: long, high and wide, in metres; where its
// middle is; its angle and its kg. What does not move is `fixed`, a list of { size, at, angle },
// and `movers` are the boxes that push them, { size, at(t) } with { x, y, z, angle }. `floor` is the
// height of the ground and `water` { level, flow }, that of the sea and the metres per second, along X
// and Z, at which it carries what floats. push(t, box) gives the newtons of the wind on one of them.
// Returns { ends, at(i, t), hits }: when they are still, the pose { x, y, z, q } of box i at t and
// the first time that each one touches the ground or the water, as { i, t, x, z, speed, wet }.
export function tumble({
  boxes,
  fixed = [],
  movers = [],
  floor = -Infinity,
  water,
  push,
  from,
  most = 30,
}) {
  const bodies = boxes.map(({ size, at, angle = 0, q = upright(angle), mass, speed, spin }) => {
      const [l, h, w] = size;
      return {
        p: [...at],
        q: [...q],
        half: [l / 2, h / 2, w / 2],
        axes: axesOf(q),
        v: speed ? [...speed] : [0, 0, 0],
        w: spin ? [...spin] : [0, 0, 0],
        light: 1 / mass,
        // Its inertia as that of a full box, around each of its axes
        inertia: [h * h + w * w, l * l + w * w, l * l + h * h].map((k) => 12 / (mass * k)),
        reach: extent([l / 2, h / 2, w / 2], axesOf(q)),
      };
    }),
    // What nothing moves
    solid = ({ size, at, angle = 0 }) => {
      const half = size.map((v) => v / 2),
        axes = axesOf(upright(angle));
      return {
        ...{ p: at, half, axes, reach: extent(half, axes) },
        ...{ v: [0, 0, 0], w: [0, 0, 0], light: 0 },
      };
    },
    walls = fixed.map(solid),
    pushers = movers.map(({ size, at, until }) => ({ size, at, until, body: null })),
    ground = { p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], light: 0 },
    keys = [],
    hits = [],
    seen = new Set();
  // What a turning push does to a body: its inertia, along the axes of the world
  const turned = (o, x) => {
    const out = [0, 0, 0];
    if (!o.light) return out;
    for (let i = 0; i < 3; i++) {
      const k = o.inertia[i] * dot(o.axes[i], x);
      for (let n = 0; n < 3; n++) out[n] += o.axes[i][n] * k;
    }
    return out;
  };
  // How two bodies push each other at a point along a direction s: what each push does to them and how
  // much it takes to give them 1 m/s. `sum` is all that they have pushed in the step.
  const pushing = (a, b, ra, rb, s) => {
    const [p, q] = [cross(ra, s), cross(rb, s)],
      [ta, tb] = [turned(a, p), turned(b, q)];
    return {
      ...{ a, b, s, p, q, ta, tb, sum: 0 },
      inverse: 1 / (a.light + b.light + dot(p, ta) + dot(q, tb)),
    };
  };
  const apart = ({ a, b, s, p, q }) => dot(s, a.v) - dot(s, b.v) + dot(p, a.w) - dot(q, b.w);
  const give = ({ a, b, s, ta, tb }, j) => {
    for (let i = 0; i < 3; i++) {
      a.v[i] += s[i] * j * a.light;
      a.w[i] += ta[i] * j;
      b.v[i] -= s[i] * j * b.light;
      b.w[i] -= tb[i] * j;
    }
  };
  const near = (a, b) => {
    for (let i = 0; i < 3; i++)
      if (Math.abs(a.p[i] - b.p[i]) > a.reach[i] + b.reach[i]) return false;
    return true;
  };
  // Keeps the first time that a box touches the ground or the water.
  const hit = (i, wet, t) => {
    const key = 2 * i + (wet ? 1 : 0);
    if (seen.has(key)) return;
    seen.add(key);
    const { p, v } = bodies[i];
    hits.push({ i, t, x: p[0], z: p[2], speed: Math.hypot(...v), wet });
  };
  // Water around a body: what lifts it and what slows it down, at 24 cells of it
  function swim(o, i, t) {
    if (o.p[1] - o.reach[1] > water.level) return;
    const [ax, ay, az] = o.axes,
      [l, h, w] = o.half.map((v, k) => (2 * v) / [6, 2, 2][k]),
      volume = l * h * w,
      high = Math.abs(ax[1]) * l + Math.abs(ay[1]) * h + Math.abs(az[1]) * w,
      area = volume ** (2 / 3),
      force = [0, 0, 0],
      turn = [0, 0, 0];
    for (let n = 0; n < 24; n++) {
      const u = ((n % 6) + 0.5) * l - o.half[0],
        v = ((Math.floor(n / 6) % 2) + 0.5) * h - o.half[1],
        z = (Math.floor(n / 12) + 0.5) * w - o.half[2],
        r0 = ax[0] * u + ay[0] * v + az[0] * z,
        r1 = ax[1] * u + ay[1] * v + az[1] * z,
        r2 = ax[2] * u + ay[2] * v + az[2] * z,
        under = Math.min(1, Math.max(0, (water.level - o.p[1] - r1) / high + 0.5));
      if (!under) continue;
      hit(i, true, t);
      const v0 = o.v[0] + o.w[1] * r2 - o.w[2] * r1 - water.flow[0],
        v1 = o.v[1] + o.w[2] * r0 - o.w[0] * r2,
        v2 = o.v[2] + o.w[0] * r1 - o.w[1] * r0 - water.flow[1],
        fast = Math.sqrt(v0 * v0 + v1 * v1 + v2 * v2),
        // Newtons for each m/s
        drag = under * area * (260 + 0.5 * sea * 1.05 * fast),
        f0 = -drag * v0,
        f1 = sea * gravity * volume * under - drag * v1,
        f2 = -drag * v2;
      force[0] += f0;
      force[1] += f1;
      force[2] += f2;
      turn[0] += r1 * f2 - r2 * f1;
      turn[1] += r2 * f0 - r0 * f2;
      turn[2] += r0 * f1 - r1 * f0;
    }
    const w3 = turned(o, turn);
    for (let k = 0; k < 3; k++) {
      o.v[k] += force[k] * o.light * sub;
      o.w[k] += w3[k] * sub;
    }
  }
  const keep = () => {
    const row = new Float64Array(7 * bodies.length);
    for (const [i, { p, q }] of bodies.entries()) row.set([...p, ...q], 7 * i);
    keys.push(row);
  };
  let quiet = 0;
  keep();
  for (let step = 1; step * sub <= most; step++) {
    const t = from + step * sub;
    for (const m of pushers) {
      const { x, y, z, angle = 0 } = m.at(t),
        body = solid({ size: m.size, at: [x, y, z], angle });
      if (m.body) body.v = times(sum(body.p, m.body.p, -1), 1 / sub);
      m.body = body;
    }
    const list = [];
    // Two bodies that touch
    const touch = (a, b, found, rub) => {
      for (const [p, n, depth] of found) {
        const [ra, rb] = [sum(p, a.p, -1), sum(p, b.p, -1)],
          main = pushing(a, b, ra, rb, n),
          into = apart(main),
          // Two directions along the face
          u = Math.abs(n[0]) < 0.7 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]),
          e = times(u, 1 / Math.hypot(...u));
        // It goes away a bit after a blow, and slowly out of what it has sunk in.
        main.wish = Math.max(
          into < -0.8 ? -0.16 * into : 0,
          Math.min(2, (0.15 * (depth - slop)) / sub),
        );
        list.push({ main, rub, sides: [e, cross(n, e)].map((s) => pushing(a, b, ra, rb, s)) });
      }
    };
    for (const [i, o] of bodies.entries()) {
      o.v[1] -= gravity * sub;
      if (push) o.v = sum(o.v, push(t, i, o), sub * o.light);
      if (water) swim(o, i, t);
    }
    for (const [i, o] of bodies.entries()) {
      if (o.p[1] - o.reach[1] < floor) {
        const found = cornersOf(o)
          .filter((c) => c[1] < floor)
          .map((c) => [c, [0, 1, 0], floor - c[1]]);
        if (found.length) hit(i, false, t);
        touch(o, ground, found, 0.5);
      }
      for (const b of walls) if (near(o, b)) touch(o, b, contacts(o, b), 0.35);
      for (const { body } of pushers) if (near(o, body)) touch(o, body, contacts(o, body), 0.3);
      for (let k = i + 1; k < bodies.length; k++)
        if (near(o, bodies[k])) touch(o, bodies[k], contacts(o, bodies[k]), 0.35);
    }
    for (let k = 0; k < passes; k++)
      for (const { main, rub, sides } of list) {
        const all = Math.max(0, main.sum + (main.wish - apart(main)) * main.inverse);
        give(main, all - main.sum);
        main.sum = all;
        for (const side of sides) {
          const limit = rub * main.sum,
            f = Math.min(limit, Math.max(-limit, side.sum - apart(side) * side.inverse));
          give(side, f - side.sum);
          side.sum = f;
        }
      }
    let still = true;
    for (const o of bodies) {
      for (let i = 0; i < 3; i++) o.p[i] += o.v[i] * sub;
      const [a, b, c] = o.w,
        [x, y, z, w] = o.q,
        k = sub / 2,
        q = [
          x + k * (a * w + b * z - c * y),
          y + k * (b * w + c * x - a * z),
          z + k * (c * w + a * y - b * x),
          w - k * (a * x + b * y + c * z),
        ],
        long = Math.hypot(...q);
      o.q = q.map((v) => v / long);
      o.axes = axesOf(o.q);
      o.reach = extent(o.half, o.axes);
      if (Math.hypot(...o.v) > 0.05 || Math.hypot(...o.w) > 0.03) still = false;
    }
    if (step % every === 0) keep();
    quiet = still ? quiet + sub : 0;
    // Still for a second, and nobody is going to push them any more
    if (quiet > 1 && !water && !pushers.some((m) => m.until > t)) break;
  }
  const tick = every * sub,
    ends = from + (keys.length - 1) * tick;
  return {
    ends,
    hits,
    // Between two of the poses it goes straight from one to the other.
    at(i, t) {
      const u = Math.min(keys.length - 1, Math.max(0, (t - from) / tick)),
        k = Math.min(keys.length - 2, Math.floor(u)),
        f = keys.length < 2 ? 0 : u - k,
        [a, b] = [keys[Math.max(0, k)], keys[Math.max(0, k) + 1] ?? keys[0]],
        way =
          a[7 * i + 3] * b[7 * i + 3] +
            a[7 * i + 4] * b[7 * i + 4] +
            a[7 * i + 5] * b[7 * i + 5] +
            a[7 * i + 6] * b[7 * i + 6] <
          0
            ? -1
            : 1,
        mix = (n, s = 1) => a[7 * i + n] + (s * b[7 * i + n] - a[7 * i + n]) * f,
        q = [mix(3, way), mix(4, way), mix(5, way), mix(6, way)],
        long = Math.hypot(...q);
      return { x: mix(0), y: mix(1), z: mix(2), q: q.map((v) => v / long) };
    },
  };
}
// When and where each end of the box i of a fall, `long` metres long and `high` metres high, first hits
// the ground at a height, as { t, x, z, speed }
export function thuds(fall, i, { from, floor, long, high }) {
  const list = [];
  for (const end of [-1, 1])
    for (let t = from, last = null; t < fall.ends; t += 0.02) {
      const { x, y, z, q } = fall.at(i, t),
        [ahead, up] = axesOf(q),
        // Middle of the lower edge of this end
        [a, b, c] = [x, y, z].map(
          (v, k) => v + (end * long * ahead[k]) / 2 - (Math.sign(up[1]) * high * up[k]) / 2,
        );
      if (b < floor + 0.12) {
        list.push({ t, x: a, z: c, speed: last === null ? 0 : (last - b) / 0.02 });
        break;
      }
      last = b;
    }
  return list;
}
