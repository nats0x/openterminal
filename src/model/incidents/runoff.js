// How a train runs off the end of its rails, seen from above: rigid cars that push each other with
// their buffers, the stop at the end of the track, that holds until it gives way, and axles that
// keep each car on the rails until they go past their end or climb over them. After Jeong et al.,
// "Equations of Motion for Train Derailment Dynamics", ASME RTDF2007-46009. Everything is in metres
// from the end of the track, away from it, and to one side. Inside there are only sums, products,
// divisions and square roots, as in tumble.js.
const gravity = 9.81,
  h = 1 / 480, // seconds of a step
  every = 8, // steps between two poses that are kept
  most = 15, // seconds
  brake = 0.1, // rubbing of a wheel that brakes: Jeong gives from 0.075 to 0.225
  // That of the wheels of both sides off the rails: Jeong gives 0.5, from 0.25 to 0.75. That one
  // side finds harder ground is a guess, and what makes a car turn.
  ploughs = [0.35, 0.65],
  rubs = 0.15, // that of two steels, RAIB report 12/2009
  // Side push that takes an axle over its rail, as a share of its load: EN 14363 lets a wheel take
  // 0.8 of its own, and only one of the two has the rail against its flange
  climbs = 0.4,
  wheel = 0.75, // metres from the middle of an axle to each wheel
  flange = 0.07, // metres to the side at which it is over
  // Buffers of EN 15551, category A: 105 mm, 30 kJ each. There is one at each side of both cars.
  [apart, stroke] = [0.875, 0.21],
  spring = 30e3 / 0.105 ** 2,
  solid = 2e8, // N for each metre when they are at their end
  damps = 1.5e5, // N for each m/s that they take, a guess
  // The stop: what it holds and for how many metres, those of a fixed one of Oleo of 336 kJ. What
  // it weighs is a guess.
  [holds, yields, weight] = [700e3, 0.6, 3000],
  creeps = 0.02; // m/s under which something is as good as still

// `cars` go from the buffers on: { from, to, mass, axles, pinned }, with the metres of their ends
// when the first one touches the stop, whether they turn on a pin of the one before and their
// axles, as [metres from the middle of the car to where their bogie turns, kg, metres from there to
// the axle]. `speed` is that of the train then, `rails` where these end and `side`, 1 or -1, that
// of the harder ground. Gives the seconds until it is still, `lost`, those at which each axle of
// each car leaves the rails, and at(i, t), the middle of a car, [u, w], and the way it looks, [c,
// s], from front to back.
export function runOff({ cars, speed, rails, side, stop = holds }) {
  const all = cars.map(({ from, to, mass, axles, pinned }) => {
      const long = to - from;
      return {
        ...{ u: (from + to) / 2, w: 0, c: 1, s: 0, vu: -speed, vw: 0, spin: 0 },
        ...{ fu: 0, fw: 0, turn: 0, mass, half: long / 2, pinned },
        inertia: (mass * long * long) / 12,
        axles: axles.map(([d, kg, off = 0]) => ({ d, off, load: kg * gravity, lost: Infinity })),
      };
    }),
    [head] = all,
    face = head.u - head.half,
    keys = [];
  // Speed of a point of a car, `d` metres along it and `b` across it
  const goes = (o, d, b) => [
    o.vu - o.spin * (d * o.s + b * o.c),
    o.vw + o.spin * (d * o.c - b * o.s),
  ];
  // Pushes that point
  const push = (o, d, b, fu, fw) => {
    o.fu += fu;
    o.fw += fw;
    o.turn += (d * o.c - b * o.s) * fw - (d * o.s + b * o.c) * fu;
  };
  // What there is between a car and the next one, along them: buffers that push, or a hook that
  // pulls
  const join = (a, b) => {
    const at = (k) => [
      b.u - b.half * b.c - k * b.s - (a.u + a.half * a.c - k * a.s),
      b.w - b.half * b.s + k * b.c - (a.w + a.half * a.s + k * a.c),
    ];
    if (b.pinned) {
      const [du, dw] = at(0),
        [p, q] = goes(a, a.half, 0),
        [r, s] = goes(b, -b.half, 0),
        [fu, fw] = [solid * du + 5 * damps * (r - p), solid * dw + 5 * damps * (s - q)];
      push(a, a.half, 0, fu, fw);
      push(b, -b.half, 0, -fu, -fw);
      return;
    }
    for (const k of [-apart, apart]) {
      const [du, dw] = at(k),
        [p, q] = goes(a, a.half, k),
        [r, s] = goes(b, -b.half, k),
        [vu, vw] = [r - p, s - q],
        deep = -(du * a.c + dw * a.s),
        opens = vu * a.c + vw * a.s,
        slides = vw * a.c - vu * a.s;
      let n = spring * deep;
      if (deep > stroke) n += solid * (deep - stroke);
      if (deep > 0) n = Math.max(0, n - damps * opens);
      const f = deep > 0 ? (-rubs * n * slides) / Math.max(creeps, Math.abs(slides)) : 0,
        [fu, fw] = [n * a.c - f * a.s, n * a.s + f * a.c];
      push(a, a.half, k, -fu, -fw);
      push(b, -b.half, k, fu, fw);
    }
  };
  const keep = () => keys.push(all.map(({ u, w, c, s }) => [u, w, c, s]));
  keep();
  let time = 0;
  for (let step = 1; time < most; step++) {
    time = step * h;
    // The stop
    const gone = face - (head.u - head.half * head.c);
    if (gone > 0 && head.vu < 0)
      push(head, -head.half, 0, gone < yields ? stop : 0.5 * weight * gravity, 0);
    for (let i = 1; i < all.length; i++) join(all[i - 1], all[i]);
    let fastest = 0;
    for (const o of all) {
      for (const a of o.axles) {
        const [vu, vw] = goes(o, a.d, 0),
          w = o.w + a.d * o.s;
        if (a.lost > time && (o.u + a.d * o.c + a.off < rails || Math.abs(w) > flange))
          a.lost = time;
        if (a.lost > time) {
          const most = climbs * a.load,
            f = -2e7 * w - 2e5 * vw;
          push(
            ...[o, a.d, 0, (-brake * a.load * vu) / Math.max(creeps, Math.abs(vu))],
            Math.max(-most, Math.min(most, f)),
          );
        } else {
          for (const [n, rub] of ploughs.entries()) {
            const b = (n ? side : -side) * wheel,
              [x, y] = goes(o, a.d, b),
              k = (-rub * a.load) / 2 / Math.max(creeps, Math.sqrt(x * x + y * y));
            push(o, a.d, b, k * x, k * y);
          }
        }
      }
      o.vu += (o.fu / o.mass) * h;
      o.vw += (o.fw / o.mass) * h;
      o.spin += (o.turn / o.inertia) * h;
      o.fu = o.fw = o.turn = 0;
      o.u += o.vu * h;
      o.w += o.vw * h;
      const [c, s] = [o.c - o.s * o.spin * h, o.s + o.c * o.spin * h],
        long = Math.sqrt(c * c + s * s);
      o.c = c / long;
      o.s = s / long;
      fastest = Math.max(fastest, Math.abs(o.vu), Math.abs(o.vw), Math.abs(o.spin) * o.half);
    }
    if (step % every === 0) keep();
    if (fastest < 1.5 * creeps) break;
  }
  keep();
  const tick = every * h;
  return {
    still: (keys.length - 1) * tick,
    lost: all.map(({ axles }) => axles.map((a) => a.lost)),
    at(i, t) {
      const x = Math.min(keys.length - 1, Math.max(0, t / tick)),
        k = Math.min(keys.length - 2, Math.floor(x));
      return keys[k][i].map((v, n) => v + (keys[k + 1][i][n] - v) * (x - k));
    },
  };
}
