// How a train goes through the buffers at the end of its track: it does not brake in time, its engine
// leaves the rails, the first wagons cross and their containers stay behind and fall between the tracks.
// All of it is a function of the hour, in a terminal of a few tracks and in a yard.
import { smooth } from "../motion.js";
import { deckY, inSight, locoPose, trainPeriod, trains, wagonPose, wagonX } from "../rail.ts";
import {
  bodyPose,
  consist,
  trackOf,
  wagonKinds,
  yardEngines,
  yardPose,
  yardTrains,
} from "../railyard.ts";
import { longOf } from "../sizes.js";
import { box } from "../stowage.js";
import { leaning, tumble } from "./tumble.js";

const fast = 5.2, // m/s at which it should begin to brake
  hits = 4.2, // and that it still has at the buffers, some 15 km/h
  half = 11, // metres of half an engine
  aside = 2.9, // to the side of the track, where the first two parts of the wagons meet
  off = 2, // wagons that leave the rails
  ground = 0.12, // height of the gravel between the tracks
  sunk = 0.26, // metres that a wheel goes down when it leaves its rail
  jolt = 6, // m/s that the blow gives a container in a second, to the side
  // How far down each part of those wagons ends up and how much it leans
  leans = [
    [0.7 * sunk, 0.055],
    [0.6 * sunk, -0.045],
    [0.3 * sunk, 0.02],
    [0.2 * sunk, 0],
  ];
// What a yard and a terminal of a few tracks have different: metres from the buffers to the middle of an
// engine, to what it touches first and to where its nose ends up, those that the buffers come down when
// they leave the rails, the hour at which a train should stop, the pose of its engine and of each part of
// its wagons, or null in the tunnel, and those parts
export const lineOf = (r) =>
  r.yard
    ? {
        ...{ engine: r.yard.first - half - 0.1, face: 1.47, nose: -8, falls: 0.36 },
        trackOf: (turn) => trackOf(r, turn),
        stops: (turn) => turn * r.yard.period - 40,
        train: (turn, t) => yardTrains(r, t).find((n) => n.turn === turn),
        body: (n, b) => bodyPose(r, n, b),
        bogie: (n, u) => yardPose(r, n.track, u + n.shift, 0.9),
        head: (n) => yardEngines(r, n)[0],
        parts(turn) {
          const { bodies, loads } = consist(r, turn);
          return bodies.map((b, i) => {
            const { long, bodies: own } = wagonKinds[b.kind],
              two = own.length > 1,
              // Two parts of a wagon meet in its middle.
              middle = two ? b.u + b.look * b.pivot : b.u;
            return {
              ...{ ...b, piece: `wagon${b.kind}` },
              from: two && b.look < 0 ? middle : middle - long / 2,
              to: two && b.look > 0 ? middle : middle + long / 2,
              // The bogie that they share goes with the first one.
              bogies: b.kind ? (b.look > 0 ? [-b.pivot, b.pivot] : [b.pivot]) : [],
              loads: loads.filter((l) => l.body === i && l.full),
            };
          });
        },
      }
    : {
        ...{ engine: 44 - half, face: -0.25, nose: -4.5, falls: 0.1 },
        trackOf: (turn) => ((turn % r.tracks) + r.tracks) % r.tracks,
        stops: (turn) => turn * trainPeriod(r),
        train: (turn, t) => trains(r, t).find((n) => n.turn === turn),
        body(n, { wagon }) {
          const p = wagonPose(r, n, wagon);
          return inSight(r, p.z) ? p : null;
        },
        head(n) {
          const p = locoPose(r, { ...n, s: -1 });
          return inSight(r, p.z) ? p : null;
        },
        parts: () =>
          Array.from({ length: r.wagons }, (_, wagon) => {
            const u = Math.abs(wagonX(r, wagon) - r.end);
            return {
              ...{ u, wagon, look: 1, piece: "flat", from: u - 7.3, to: u + 7.3, bogies: [] },
              loads: [{ u, feet: 40, y: deckY }],
            };
          }),
      };

// The crash of the train `turn`, whose wagons go to the `side` of its track, 1 or -1 along Z. `beside` is
// what stands on the other side, as { w, wide, high, from, to }: metres from the track to its middle, and
// from the buffers to its ends. Gives the hours at which it should brake, at which it hits and at which it
// is still, `off`, the wagons that leave the rails, at(u, w), a point at u metres from the buffers and w to
// that side, shift(t), how far the rest of the train is from its place, `lies`, the points at which the
// engine and each part end up, as [u, w], and what the scene has to draw, with its pose at t: the
// `engine`, the `buffer`, the pieces of those wagons and their containers.
export function crash(r, turn, side, beside) {
  const line = lineOf(r),
    z0 = r.trackZ[line.trackOf(turn)],
    at = (u, w) => [r.end + r.dir * u, z0 + side * w],
    usual = (t) => line.train(turn, t)?.shift ?? Infinity;
  // The last second at which it still goes fast, and how it goes from then on
  let brakes = line.stops(turn);
  while (2 * (usual(brakes - 0.5) - usual(brakes)) < fast) brakes -= 0.25;
  const begins = usual(brakes),
    speed = 10 * (usual(brakes - 0.05) - usual(brakes + 0.05)),
    T = brakes + (2 * (begins + line.engine - half - line.face)) / (speed + hits),
    lasts = (2 * (line.face - line.nose)) / hits, // seconds until the engine stands still
    still = T + lasts + 0.2,
    run = (t) => {
      if (t < brakes) return usual(t);
      const s = Math.min(t, T) - brakes,
        e = Math.min(Math.max(0, t - T), lasts),
        gone = speed * s + ((hits - speed) * s * s) / (2 * (T - brakes));
      return begins - gone - hits * e + (hits * e * e) / (2 * lasts);
    },
    share = (t) => smooth((t - T - 0.2) / lasts),
    parts = line.parts(turn).filter((b) => b.wagon < off),
    // Metres to the side of each joint at the end, from that of the engine to the last one, on the rails
    joints = [0.5, aside, ...[0.4, 1.2].slice(0, parts.length - 2), 0],
    // The joints at t, as [u, w]: each part begins where the one before it ends.
    chain = (t) => {
      const f = share(t),
        list = [[parts[0].from + run(t), joints[0] * f]];
      for (const [i, { from, to }] of parts.entries()) {
        const [u, w] = list[i],
          v = joints[i + 1] * f;
        list.push([u + Math.sqrt((to - from) ** 2 - (v - w) ** 2), v]);
      }
      return list;
    },
    back = r.dir < 0 ? Math.PI : 0,
    // Pose of something from a joint to another one, `f` of the way between them
    between = (p, q, f) => {
      const [[x, z], [a, b]] = [at(...p), at(...q)];
      return { x: x + (a - x) * f, z: z + (b - z) * f, angle: Math.atan2(z - b, a - x) };
    },
    // The train before it hits, as the usual functions want it
    comes = (t) => ({ ...line.train(turn, t), shift: run(t) }),
    level = (p) => p && { ...p, y: 0, angle: p.angle + back, pitch: 0, roll: 0 },
    // Pose of part i, that looks away from the buffers
    bodyAt = (i) => (t) => {
      const b = parts[i];
      if (t < T) return level(line.body(comes(t), b));
      const joint = chain(t),
        f = share(t),
        [down, roll] = leans[i];
      return {
        ...between(joint[i], joint[i + 1], (b.u - b.from) / (b.to - b.from)),
        ...{ y: -down * f, pitch: 0, roll: -roll * f * side * r.dir },
      };
    },
    // A point `d` metres along the pose of a part
    onto = (p, d) => ({
      ...p,
      x: p.x + d * Math.cos(p.angle),
      z: p.z - d * Math.sin(p.angle),
    });

  // The containers of the first two parts, on their wagon until the hour `loose`. The blow throws them to
  // the other side, and what the wagons still move pushes them.
  const loose = T + 0.5,
    loads = parts.flatMap((b, i) => b.loads.map((l) => ({ ...l, i, d: l.u - b.u }))),
    ride =
      ({ i, d, y }) =>
      (t) => {
        const p = bodyAt(i)(t);
        if (!p) return null;
        const { x, z } = onto(p, d);
        return { x, y: y + p.y, z, q: leaning(p.angle, 0, p.roll) };
      },
    falling = loads
      .filter((l) => l.i < 2)
      .map((l) => {
        const [p, q] = [loose, loose - 0.05].map(ride(l)),
          mass = l.feet === 40 ? 14000 : 9000;
        return {
          ...{ load: l, mass, at: [p.x, p.y, p.z], q: p.q },
          size: [longOf(l.feet), box.height, box.width],
          speed: [(p.x - q.x) / 0.05, 0, (p.z - q.z) / 0.05],
        };
      }),
    fall = tumble({
      boxes: falling,
      // The rails and what stands next to the track
      fixed: [
        ...[-0.72, 0.72].map((w) => ({ w, wide: 0.12, high: 0.43, from: -1, to: 120 })),
        ...beside,
      ].map(({ w, wide, high, from, to }) => {
        const [x, z] = at((from + to) / 2, w);
        return { size: [to - from, high, wide], at: [x, high / 2, z] };
      }),
      // The decks
      movers: parts.map((b, i) => ({
        size: [b.to - b.from - 1.3, 1, 2.6],
        until: still,
        at: (t) => ({ ...onto(bodyAt(i)(t), (b.from + b.to) / 2 - b.u), y: 0.67 }),
      })),
      push: (t, i) => [0, 0, t < loose + 0.55 ? -side * jolt * falling[i].mass : 0],
      ...{ floor: ground, from: loose, most: 12 },
    }),
    // The engine and what there is between it and the first wagon
    ahead = parts[0].from - line.engine + half,
    nose = (t) => {
      const [u, w] = chain(t)[0];
      return [u - ahead, w - 1.15 * share(t)];
    };
  return {
    ...{ T, brakes, still, off, at, nose, lies: [nose(still), ...chain(still)] },
    shift: (t) => (t < T ? run(t) : chain(t).at(-1)[0] - parts.at(-1).to),
    engine(t) {
      if (t < T) return level(line.head(comes(t)));
      const f = share(t);
      return {
        ...between(nose(t), chain(t)[0], 0.5),
        ...{ y: -0.62 * sunk * f, pitch: 0.021 * f, roll: 0.03 * f * side * r.dir },
      };
    },
    // The buffers of its track, that it pushes off the end of the rails, a bit askew
    buffer(t) {
      if (t < T) return null;
      const f = share(t),
        [u] = nose(t),
        [x, z] = at(u - 0.47, 0.3 * f),
        y = -line.falls * smooth((-1 - u) / 2);
      return { x, y, z, angle: back + 0.2 * f, pitch: 0.05 * f, roll: 0 };
    },
    pieces: parts.flatMap((b, i) => {
      const own = bodyAt(i),
        turned = b.look < 0;
      return [
        {
          kind: b.piece,
          at(t) {
            const p = own(t);
            return p && turned ? { ...p, angle: p.angle + Math.PI, roll: -p.roll } : p;
          },
        },
        // Off the rails they do not look as their wagon does.
        ...b.bogies.map((d, k) => ({
          kind: "bogie",
          at(t) {
            const p = own(t);
            if (!p) return null;
            if (t < T) return level(line.bogie(comes(t), b.u + d));
            return { ...onto(p, d), angle: p.angle + (k ? 0.16 : -0.1) * share(t) };
          },
        })),
      ];
    }),
    boxes: loads.map((l) => {
      const own = ride(l),
        k = falling.findIndex(({ load }) => load === l);
      return {
        feet: l.feet,
        at: (t) => (k < 0 || t < loose ? own(t) : fall.at(k, t)),
        hit: k < 0 ? null : (fall.hits.find((h) => h.i === k) ?? null),
      };
    }),
  };
}
