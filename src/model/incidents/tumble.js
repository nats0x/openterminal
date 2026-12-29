// How containers fall: rigid boxes that slide, tip over, drop, bounce a little and come to rest on
// the ground, on each other or in the water. It is worked out once, step by step, and kept as a
// list of poses, so at any hour afterwards it only has to be looked up. It gives the same every
// time, in any browser: inside there are only sums, products, divisions and square roots, which all
// of them round alike.
const gravity = 9.81,
  sub = 1 / 120, // seconds of a step, in which it looks for what touches
  parts = 4, // of a step, in which things move and push each other
  h = sub / parts,
  every = 4, // steps between two poses that are kept
  slop = 0.005, // metres that two bodies may sink into each other
  expels = 3, // m/s at which they come out of each other, at most
  bounce = 0.16, // share of its speed that a box keeps after a blow, a guess: nobody publishes it
  soft = 0.8, // m/s of a blow after which nothing bounces
  // Steel on concrete, Rabbat and Russell, J. Struct. Eng. 111(3), 1985: 0.57 on a dry one
  concrete = 0.57,
  // A container on another one, as Kim et al., KSCOE 29(5), 2017, take it for their sliding speeds
  steel = 0.3,
  sea = 1025, // kg of a cubic metre of water
  waves = 3700; // N for each m/s and m² that something loses at the surface by making waves, a guess
// How two bodies that have sunk into each other come apart: as a spring of 60 Hz with a lot of
// damping, for the push to be gone when they are out. Erin Catto, "Soft Step", box2d.org, 2024
const [rate, stiff, loose] = (() => {
  const w = 2 * Math.PI * 60,
    a = 2 * 10 + h * w,
    b = h * w * a;
  return [w / a, b / (1 + b), 1 / (1 + b)];
})();
// Sines and powers may differ in the last figure from one browser to another, and a fall makes that
// grow. This takes those figures off what comes from outside.
const exact = (v) => Math.round(v * 2 ** 30) / 2 ** 30;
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

// Where two boxes touch, as [point, normal, depth], with the normal from b to a. Empty when there
// is more than `gap` metres between them, and with less than that the depth is below zero. Of the
// fifteen directions in which there may be one, the least deep tells how they touch: a face against
// a face, or an edge across another one.
export function contacts(a, b, gap = 0) {
  const d = sum(b.p, a.p, -1),
    // Their middles and the axes of b, as a has them
    [da, db] = [a, b].map(({ axes }) => [dot(axes[0], d), dot(axes[1], d), dot(axes[2], d)]),
    turn = a.axes.map((u) => [dot(u, b.axes[0]), dot(u, b.axes[1]), dot(u, b.axes[2])]),
    [p, q] = [a.half, b.half],
    abs = Math.abs;
  let best = Infinity,
    kind = 0,
    deep = 0,
    far = 0;
  // Keeps a direction when it is the least deep one. Whether there is a gap in it
  const apart = (depth, s, k) => {
    if (depth < -gap) return true;
    // With almost the same depth a face goes first: it gives a steadier contact.
    const cost = depth + (k < 6 ? 0 : 0.02);
    if (cost < best) {
      best = cost;
      kind = k;
      deep = depth;
      far = s;
    }
    return false;
  };
  for (let i = 0; i < 3; i++) {
    const [x, y, z] = turn[i],
      long = q[0] * abs(x) + q[1] * abs(y) + q[2] * abs(z),
      across = p[0] * abs(turn[0][i]) + p[1] * abs(turn[1][i]) + p[2] * abs(turn[2][i]);
    if (apart(p[i] + long - abs(da[i]), da[i], i)) return [];
    if (apart(q[i] + across - abs(db[i]), db[i], 3 + i)) return [];
  }
  for (let i = 0; i < 3; i++) {
    const [m, n] = [(i + 1) % 3, (i + 2) % 3];
    for (let j = 0; j < 3; j++) {
      // An edge of a across one of b
      const long = Math.sqrt(Math.max(0, 1 - turn[i][j] * turn[i][j]));
      if (long < 1e-4) continue;
      const [k, l] = [(j + 1) % 3, (j + 2) % 3],
        s = turn[m][j] * da[n] - turn[n][j] * da[m],
        reach =
          p[m] * abs(turn[n][j]) +
          p[n] * abs(turn[m][j]) +
          q[k] * abs(turn[i][l]) +
          q[l] * abs(turn[i][k]);
      if (apart((reach - abs(s)) / long, s, 6 + 3 * i + j)) return [];
    }
  }
  const axis =
      kind < 3
        ? a.axes[kind]
        : kind < 6
          ? b.axes[kind - 3]
          : cross(a.axes[Math.floor((kind - 6) / 3)], b.axes[(kind - 6) % 3]),
    normal = times(axis, (far > 0 ? -1 : 1) / Math.sqrt(dot(axis, axis)));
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
    sizes = facing.map(Math.abs),
    k = sizes.indexOf(Math.max(...sizes)),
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
  // Two of them at the same corner would push twice.
  return points
    .filter((p, i) =>
      points.slice(0, i).every((q) => {
        const d = sum(p, q, -1);
        return dot(d, d) > 0.01;
      }),
    )
    .map((p) => [p, normal, base.half[own] - dot(sum(p, base.p, -1), out)])
    .filter(([, , depth]) => depth > -gap);
}

// Works out the fall of some boxes from the hour `from` until all of them are still, or for `most`
// seconds, but not before `least`. Each one is { size, at, angle, mass, speed, spin }: long, high
// and wide, in metres; where its middle is; its angle and its kg. What does not move is `fixed`, a
// list of { size, at, angle }, and `movers` are the boxes that push them, { size, at(t) } with { x,
// y, z, angle }. `floor` is the height of the ground and `water` { level, flow }, that of the sea
// and the metres per second, along X and Z, at which it carries what floats. push(t, act, bodies)
// runs in each step for all that pulls from outside: act(o, force, at) puts some newtons on a body,
// at a point or at its middle. Returns { ends, at(i, t), hits }: when they are still,
// the pose { x, y, z, q } of box i at t and the first time that each one touches the ground or the
// water, as { i, t, x, z, speed, wet }.
export function tumble({
  boxes,
  fixed = [],
  movers = [],
  floor = -Infinity,
  water,
  push,
  from,
  least = 0,
  most = 30,
}) {
  // All of them have the same things, also the ground and what never moves, whose `light` is 0: it
  // is what makes this fast. `fast` is the speed of a body before what it touches slows it down,
  // `gone` and `turned` its metres and its turn since the step began, and `force` and `torque` what
  // pulls from outside.
  const body = ({ size, at, angle = 0, q = upright(angle), mass = Infinity, speed, spin }) => {
      const [l, high, w] = size.map(exact),
        turn = q.map(exact),
        axes = axesOf(turn),
        half = [l / 2, high / 2, w / 2],
        still = () => new Float64Array(3);
      return {
        p: Float64Array.from(at, exact),
        ...{ q: turn, half, axes, reach: extent(half, axes), light: 1 / mass },
        v: speed ? Float64Array.from(speed, exact) : still(),
        w: spin ? Float64Array.from(spin, exact) : still(),
        // Its inertia as that of a full box, around each of its axes
        inertia: [high * high + w * w, l * l + w * w, l * l + high * high].map(
          (k) => 12 / (mass * k),
        ),
        ...{ gone: still(), turned: still(), force: still(), torque: still() },
        ...{ round: Math.sqrt(dot(half, half)), wide: exact(((l * high * w) / 24) ** (2 / 3)) },
        ...{ heavy: 1, wet: null, fast: 0, far: 0 },
      };
    },
    bodies = boxes.map(body),
    walls = fixed.map(body),
    pushers = movers.map((m) => ({ ...m, body: null, next: null })),
    ground = body({ size: [1, 1, 1], at: [0, 0, 0] }),
    keys = [],
    hits = [],
    dry = [new Float64Array(3), new Float64Array(3)], // what the water does out of it
    seen = new Set();
  let known = new Map(); // what each two of them pushed each other in the last step, by their numbers
  // What a turning push does to a body: its inertia, along the axes of the world
  const yields = (o, x) => {
    const { axes, inertia } = o,
      out = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      const axis = axes[i],
        k = inertia[i] * (axis[0] * x[0] + axis[1] * x[1] + axis[2] * x[2]);
      out[0] += axis[0] * k;
      out[1] += axis[1] * k;
      out[2] += axis[2] * k;
    }
    return out;
  };
  // Puts in a row of numbers how two bodies push each other at a point along a direction s: s, how
  // it turns each of them, what each push does to their spins, how much it takes to give them 1 m/s
  // and, at `all`, the sum of what they push in a part of the step
  const [takes, all] = [15, 16];
  const pushing = (row, a, b, ra, rb, s) => {
    const p = cross(ra, s),
      q = cross(rb, s),
      ta = yields(a, p),
      tb = yields(b, q);
    for (let i = 0; i < 3; i++) {
      row[i] = s[i];
      row[3 + i] = p[i];
      row[6 + i] = q[i];
      row[9 + i] = ta[i];
      row[12 + i] = tb[i];
    }
    row[takes] = 1 / (a.light + b.light + dot(p, ta) + dot(q, tb));
  };
  // How fast they go away from each other along it, given the speeds and the spins of both, or how
  // far they have gone, given metres and turns. This and give() run some million times in a fall,
  // hence no loops.
  const along = (row, v, w, u, x) =>
    row[0] * (v[0] - u[0]) +
    row[1] * (v[1] - u[1]) +
    row[2] * (v[2] - u[2]) +
    row[3] * w[0] +
    row[4] * w[1] +
    row[5] * w[2] -
    row[6] * x[0] -
    row[7] * x[1] -
    row[8] * x[2];
  const apart = (row, a, b) => along(row, a.v, a.w, b.v, b.w);
  const give = (row, a, b, j) => {
    const v = a.v,
      w = a.w,
      u = b.v,
      x = b.w,
      k = j * a.light,
      m = j * b.light;
    v[0] += row[0] * k;
    v[1] += row[1] * k;
    v[2] += row[2] * k;
    w[0] += row[9] * j;
    w[1] += row[10] * j;
    w[2] += row[11] * j;
    u[0] -= row[0] * m;
    u[1] -= row[1] * m;
    u[2] -= row[2] * m;
    x[0] -= row[12] * j;
    x[1] -= row[13] * j;
    x[2] -= row[14] * j;
  };
  const near = (a, b, gap) => {
    for (let i = 0; i < 3; i++)
      if (Math.abs(a.p[i] - b.p[i]) > a.reach[i] + b.reach[i] + gap) return false;
    return true;
  };
  // Keeps the first time that a box touches the ground or the water.
  const hit = (i, wet, t) => {
    const key = 2 * i + (wet ? 1 : 0);
    if (seen.has(key)) return;
    seen.add(key);
    const { p, fast } = bodies[i];
    hits.push({ i, t, x: p[0], z: p[2], speed: fast, wet });
  };
  // Water around a body for half a step: what lifts it and what slows it down, at 24 cells of it,
  // and how much heavier it is because of the water that it has to move: as much as it takes the
  // place of (DNV-RP-C205, appendix D, 1.19 times for a long square bar)
  function swim(o, i, t) {
    o.wet = null;
    o.heavy = 1;
    if (o.p[1] - o.reach[1] > water.level) return;
    const [ax, ay, az] = o.axes,
      [l, high, w] = [o.half[0] / 3, o.half[1], o.half[2]],
      volume = l * high * w,
      tall = Math.abs(ax[1]) * l + Math.abs(ay[1]) * high + Math.abs(az[1]) * w,
      force = [0, 0, 0],
      turn = [0, 0, 0];
    let sunk = 0;
    for (let n = 0; n < 24; n++) {
      const u = ((n % 6) + 0.5) * l - o.half[0],
        v = ((Math.floor(n / 6) % 2) + 0.5) * high - o.half[1],
        z = (Math.floor(n / 12) + 0.5) * w - o.half[2],
        r0 = ax[0] * u + ay[0] * v + az[0] * z,
        r1 = ax[1] * u + ay[1] * v + az[1] * z,
        r2 = ax[2] * u + ay[2] * v + az[2] * z,
        under = Math.min(1, Math.max(0, (water.level - o.p[1] - r1) / tall + 0.5));
      if (!under) continue;
      hit(i, true, t);
      sunk += under;
      const v0 = o.v[0] + o.w[1] * r2 - o.w[2] * r1 - water.flow[0],
        v1 = o.v[1] + o.w[2] * r0 - o.w[0] * r2,
        v2 = o.v[2] + o.w[0] * r1 - o.w[1] * r0 - water.flow[1],
        fast = Math.sqrt(v0 * v0 + v1 * v1 + v2 * v2),
        // Newtons for each m/s
        drag = under * o.wide * (260 + 0.5 * sea * 1.05 * fast),
        f0 = -drag * v0,
        f1 =
          sea * gravity * volume * under - (drag + (under < 1 ? (waves * volume) / tall : 0)) * v1,
        f2 = -drag * v2;
      force[0] += f0;
      force[1] += f1;
      force[2] += f2;
      turn[0] += r1 * f2 - r2 * f1;
      turn[1] += r2 * f0 - r0 * f2;
      turn[2] += r0 * f1 - r1 * f0;
    }
    o.wet = [force, turn];
    o.heavy = 1 / (1 + sea * volume * sunk * o.light);
  }
  // What pulls from outside on a body, at a point of the world or at its middle
  const act = (o, f, at) => {
    const x = exact(f[0]),
      y = exact(f[1]),
      z = exact(f[2]);
    o.force[0] += x;
    o.force[1] += y;
    o.force[2] += z;
    if (!at) return;
    const [a, b, c] = [at[0] - o.p[0], at[1] - o.p[1], at[2] - o.p[2]];
    o.torque[0] += b * z - c * y;
    o.torque[1] += c * x - a * z;
    o.torque[2] += a * y - b * x;
  };
  // Takes all that pulls on a body for a part of a step.
  const pull = (o) => {
    const { v, w, force, torque, light, heavy, wet } = o;
    const [lifts, turning] = wet ?? dry,
      turns = yields(
        o,
        [0, 1, 2].map((i) => torque[i] + turning[i]),
      );
    for (let i = 0; i < 3; i++) {
      v[i] += ((force[i] + lifts[i]) * light - (i === 1 ? gravity : 0)) * heavy * h;
      w[i] += turns[i] * heavy * h;
    }
    o.fast = Math.sqrt(dot(v, v));
  };
  // Moves a body for a part of a step. What it keeps when nothing touches it is not its spin but
  // its spin times its inertia, so a long box that turns askew wobbles.
  const move = (o) => {
    const { p, q, v, w, gone, turned, axes, inertia } = o,
      carries = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      p[i] += v[i] * h;
      gone[i] += v[i] * h;
      const k = dot(axes[i], w) / inertia[i];
      for (let n = 0; n < 3; n++) carries[n] += axes[i][n] * k;
    }
    // Its turn, from the spin in the middle of this part
    const half = spun(q, w, h / 2);
    o.axes = axesOf(half);
    const middle = yields(o, carries);
    o.q = spun(q, middle, h);
    o.axes = axesOf(o.q);
    o.w.set(yields(o, carries));
    for (let i = 0; i < 3; i++) turned[i] += middle[i] * h;
  };
  // A point at which two bodies touch
  const fresh = (a, b, rub, i) => {
    const [main, e, f] = [0, 0, 0].map(() => new Float64Array(17));
    return { a, b, main, e, f, rub, i, depth: 0, into: 0, most: 0, at: null };
  };
  // Solves all that touches once. With `out` they also come out of each other, for the next move.
  const solve = (list, out) => {
    for (const c of list) {
      const { a, b, main, e, f, rub, depth } = c,
        gap = along(main, a.gone, a.turned, b.gone, b.turned) - depth;
      let wish = 0,
        k = 1,
        l = 0;
      if (gap > 0) wish = -gap / h;
      else if (out && gap < -slop) {
        wish = Math.min(expels, -rate * (gap + slop));
        k = stiff;
        l = loose;
      }
      const old = main[all],
        n = Math.max(0, old + (wish - apart(main, a, b)) * main[takes] * k - l * old);
      give(main, a, b, n - old);
      main[all] = n;
      if (n > c.most) c.most = n;
      // Both directions along the face together, so it rubs the same whichever way it slides
      const both = Math.min(e[takes], f[takes]),
        limit = rub * n;
      let x = e[all] - apart(e, a, b) * both,
        y = f[all] - apart(f, a, b) * both;
      const long = Math.sqrt(x * x + y * y);
      if (long > limit) {
        x *= limit / long;
        y *= limit / long;
      }
      give(e, a, b, x - e[all]);
      give(f, a, b, y - f[all]);
      e[all] = x;
      f[all] = y;
    }
  };
  const keep = () => {
    const row = new Float64Array(7 * bodies.length);
    for (const [i, { p, q }] of bodies.entries()) row.set([...p, ...q], 7 * i);
    keys.push(row);
  };
  let quiet = 0;
  keep();
  for (let step = 1; step * sub <= most; step++) {
    const begins = from + (step - 1) * sub,
      t = from + step * sub;
    for (const m of pushers) {
      const { x, y, z, angle = 0 } = m.at(t),
        next = body({ size: m.size, at: [x, y, z], angle });
      m.body = m.next ?? next;
      for (let i = 0; i < 3; i++) m.body.v[i] = (next.p[i] - m.body.p[i]) / sub;
      m.body.far = Math.sqrt(dot(m.body.v, m.body.v)) * sub;
      m.next = next;
    }
    const list = [],
      now = new Map();
    for (const o of bodies) {
      o.gone.fill(0);
      o.turned.fill(0);
      // Metres that a point of it may go in this step
      o.far = (Math.sqrt(dot(o.v, o.v)) + Math.sqrt(dot(o.w, o.w)) * o.round + gravity * sub) * sub;
    }
    // Two bodies that touch, or that may do it in this step, with a number for both of them
    const touch = (a, b, key, found, rub, i) => {
      if (!found.length) return;
      const old = known.get(key),
        own = [];
      for (const [p, n, depth] of found) {
        const ra = sum(p, a.p, -1),
          rb = sum(p, b.p, -1),
          at = [dot(a.axes[0], ra), dot(a.axes[1], ra), dot(a.axes[2], ra)],
          // Two directions along the face
          u = Math.abs(n[0]) < 0.7 ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0]),
          e = times(u, 1 / Math.sqrt(dot(u, u))),
          f = cross(n, e),
          // The same point of its box in the last step, with what it pushed there
          was = old?.findIndex((o) => {
            const x = at[0] - o.at[0],
              y = at[1] - o.at[1],
              z = at[2] - o.at[2];
            return x * x + y * y + z * z < 0.02;
          }),
          c = was >= 0 ? old.splice(was, 1)[0] : fresh(a, b, rub, i);
        // What it rubbed, along the new directions
        const [g, k] = [c.e, c.f],
          rubs = [0, 1, 2].map((v) => g[v] * g[all] + k[v] * k[all]);
        pushing(c.main, a, b, ra, rb, n);
        pushing(g, a, b, ra, rb, e);
        pushing(k, a, b, ra, rb, f);
        g[all] = dot(rubs, e);
        k[all] = dot(rubs, f);
        c.b = b;
        c.depth = depth;
        c.into = apart(c.main, a, b);
        c.most = 0;
        c.at = at;
        own.push(c);
        list.push(c);
      }
      now.set(key, own);
    };
    const count = bodies.length;
    for (const [i, o] of bodies.entries()) {
      if (o.p[1] - o.reach[1] - o.far < floor) {
        const found = cornersOf(o)
          .filter((c) => c[1] - o.far < floor)
          .map((c) => [c, [0, 1, 0], floor - c[1]]);
        touch(o, ground, -1 - i, found, concrete, i);
      }
      const meet = (b, k) => {
        const gap = o.far + b.far;
        if (near(o, b, gap)) touch(o, b, i * 1000 + k, contacts(o, b, gap), steel);
      };
      for (let k = i + 1; k < count; k++) meet(bodies[k], k);
      for (const [k, b] of walls.entries()) meet(b, count + k);
      for (const [k, { body }] of pushers.entries()) meet(body, count + walls.length + k);
    }
    known = now;
    for (const o of bodies) {
      o.force.fill(0);
      o.torque.fill(0);
    }
    push?.(begins, act, bodies);
    for (let part = 0; part < parts; part++) {
      for (const [i, o] of bodies.entries()) {
        if (water && part % 2 === 0) swim(o, i, begins + part * h);
        pull(o);
      }
      // It begins with what they pushed before, which is nearly what they are going to push now.
      for (const { a, b, main, e, f } of list)
        if (main[all]) for (const row of [main, e, f]) give(row, a, b, row[all]);
      solve(list, true);
      for (const o of bodies) move(o);
      for (const { body } of pushers) for (let i = 0; i < 3; i++) body.gone[i] += body.v[i] * h;
      solve(list, false);
      for (const { i, most } of list)
        if (i !== undefined && most) hit(i, false, begins + (part + 1) * h);
    }
    // What has had a blow bounces.
    const blows = list.filter((c) => c.into < -soft && c.most);
    for (let k = 0; k < 4; k++)
      for (const { a, b, main, into } of blows) {
        const n = Math.max(0, main[all] - (apart(main, a, b) + bounce * into) * main[takes]);
        give(main, a, b, n - main[all]);
        main[all] = n;
      }
    let still = true;
    for (const o of bodies) {
      o.reach = extent(o.half, o.axes);
      if (dot(o.v, o.v) > 0.0025 || dot(o.w, o.w) > 0.0009) still = false;
    }
    if (step % every === 0) keep();
    quiet = still ? quiet + sub : 0;
    // Still for a second, and nobody is going to push them any more
    if (quiet > 1 && step * sub > least && !water && !pushers.some((m) => m.until > t)) break;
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
// Quaternion of something that has turned at w, in radians a second along the axes of the world,
// for some seconds
function spun([x, y, z, w], [a, b, c], seconds) {
  const k = seconds / 2,
    q = [
      x + k * (a * w + b * z - c * y),
      y + k * (b * w + c * x - a * z),
      z + k * (c * w + a * y - b * x),
      w - k * (a * x + b * y + c * z),
    ],
    long = 1 / Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]);
  return [q[0] * long, q[1] * long, q[2] * long, q[3] * long];
}
// Metres that the end of a container goes in with a blow, { speed }, for its kg: until its two
// corner posts have taken all of its energy, with 848 kN each, what ISO 1496-1 tests them with
export const dent = ({ speed }, mass) => (mass * speed * speed) / 2 / (2 * 848000);
// When and where each end of the box i of a fall, `long` metres long and `high` metres high, first
// hits the ground at a height, as { t, x, z, speed }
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
