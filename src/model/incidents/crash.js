// How a train goes through the buffers at the end of its track: it brakes too late, what goes first
// runs off the end of the rails and the others stop behind it. All of it is a function of the hour,
// in a terminal of a few tracks, where the engine goes first, and in a yard, where it pushes from
// the other end.
import { smooth } from "../motion.js";
import { deckY, inSight, locoPose, trainPeriod, trains, wagonPose, wagonX } from "../rail.ts";
import {
  bodyPose,
  consist,
  haulerOf,
  haulers,
  trackOf,
  wagonKinds,
  yardPose,
  yardTrains,
} from "../railyard.ts";
import { runOff } from "./runoff.js";
import { leaning } from "./tumble.js";

const fast = 5.2, // m/s at which it should begin to brake
  slows = 0.98, // m/s² of all its brakes, those of runoff.js
  half = 11, // metres of half an engine
  sunk = 0.26, // metres that a wheel goes down when it leaves its rail
  // Kilos of an engine of six axles, Euro 6000, and of each of wagonKinds: Sgmmnss of 40 ft and
  // Sggrss and Sggmrss of 80 and 90, by Duro Daković, and Sgnss of 60, by VTG
  engine = 120000,
  tares = [16000, 20000, 26500, 27900],
  // and of a container with its cargo, by its feet, a guess from the 10 t of an average TEU
  cargo = { 20: 9000, 40: 14000 },
  weigh = (loads) => loads.reduce((n, { feet }) => n + cargo[feet], 0);
// Axles of a bogie for runoff.js: metres from the middle of its car, kg that it carries and metres
// from its own middle to each axle
const bogie = (d, kg, offs = [-0.9, 0.9]) => offs.map((o) => [d, kg / offs.length, o]);
// An engine with its front, or its back, at u
const engineCar = (u, { long, bogie: d }) => ({
  ...{ from: u, to: u + long, mass: engine },
  axles: [-d, d].flatMap((k) => bogie(k, engine / 2, [-1.9, 0, 1.9])),
});
// What a yard and a terminal of a few tracks have different: metres from the buffers to the front
// of a train, to what it touches first and to where the rails end, m/s at which it hits, as many as
// let it stop before the street, metres that the buffers come down when they leave the rails, the
// hour at which a train should stop, the pose of its engine, if it goes first, and of each part of
// its wagons, or null in the tunnel, those parts, and all that rolls, from the buffers on, for
// runoff.js
export const lineOf = (r) =>
  r.yard
    ? {
        ...{ front: r.yard.first, face: 1.47, ends: -1.4, hits: 4.5, falls: 0.36 },
        trackOf: (turn) => trackOf(r, turn),
        stops: (turn) => turn * r.yard.period - 40,
        train: (turn, t) => yardTrains(r, t).find((n) => n.turn === turn),
        body: (n, b) => bodyPose(r, n, b),
        bogie: (n, u) => yardPose(r, n.track, u + n.shift, 0.9),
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
              mass: tares[b.kind] / own.length + weigh(loads.filter((l) => l.body === i && l.full)),
              pinned: two && b.look < 0,
            };
          });
        },
        cars(turn) {
          const parts = this.parts(turn);
          return [
            ...parts.map(({ kind, u, pivot, from, to, mass, pinned, look }, i) => {
              const d = u - (from + to) / 2,
                next = parts[i + 1],
                // The bogie in the middle of a wagon carries half of both parts.
                back = look > 0 && next?.pinned ? mass + next.mass : mass;
              return {
                ...{ from, to, mass, pinned },
                axles: !kind
                  ? [-pivot, pivot].map((k) => [k, mass / 2])
                  : [
                      ...(pinned ? [] : bogie(d - pivot, mass / 2)),
                      ...bogie(d + pivot, pinned ? mass / 2 : back / 2),
                    ],
              };
            }),
            engineCar(parts.at(-1).to, haulers[haulerOf(turn)]),
          ];
        },
      }
    : {
        ...{ front: 44 - 2 * half, face: -0.25, ends: -2, hits: 3.6, falls: 0.1 },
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
        cars() {
          const mass = tares[0] + cargo[40];
          return [
            engineCar(this.front, { long: 2 * half, bogie: 6 }),
            ...this.parts().map(({ from, to }) => ({
              ...{ from, to, mass },
              axles: [-4.9, 4.9].flatMap((d) => bogie(d, mass / 2)),
            })),
          ];
        },
      };

// The crash of the train `turn`, that finds the harder ground on the `side` of its track, 1 or -1
// along Z. Gives the hours at which it should brake, at which it hits and at which it is still,
// `off`, the wagons that the rest of the train leaves there, `derailed`, all that has some axle off
// the rails, at(u, w), a point at u metres from the buffers and w to that side, shift(t), how far
// the rest of the train is from its place, `lies`, the ends of all that is off the rails, from the
// first one, as [u, w], `first`, the pose of what goes first and the metres from its middle to its
// nose, and what the scene has to draw, with its pose at t: the `engine`, or null when it is at the
// other end, the `buffer`, the pieces of those wagons and their containers.
export function crash(r, turn, side) {
  const line = lineOf(r),
    z0 = r.trackZ[line.trackOf(turn)],
    at = (u, w) => [r.end + r.dir * u, z0 + side * w],
    usual = (t) => line.train(turn, t)?.shift ?? Infinity;
  // The last second at which it still goes fast. It goes on like that and brakes when it is too
  // late.
  let brakes = line.stops(turn);
  while (2 * (usual(brakes - 0.5) - usual(brakes)) < fast) brakes -= 0.25;
  const begins = usual(brakes),
    speed = 10 * (usual(brakes - 0.05) - usual(brakes + 0.05)),
    { hits, front, face } = line,
    // Seconds that it brakes and those before
    slowing = (speed - hits) / slows,
    waits = (begins + front - face - ((speed + hits) / 2) * slowing) / speed,
    T = brakes + waits + slowing,
    run = (t) => {
      if (t < brakes) return usual(t);
      const s = Math.min(t, T) - brakes,
        b = Math.max(0, s - waits);
      return begins - speed * s + (slows * b * b) / 2;
    },
    // From the hour at which it touches the buffers on
    cars = line.cars(turn).map((c) => ({ ...c, from: c.from + run(T), to: c.to + run(T) })),
    fall = runOff({ cars, speed: hits, rails: line.ends, side }),
    still = T + fall.still,
    own = line.head ? 1 : 0, // cars before the first wagon
    gone = fall.lost.map((axles) => axles.some((t) => t < Infinity)),
    all = line.parts(turn),
    // Wagons up to the last one that has left the rails, with both parts of each one
    off = all.reduce((n, b, i) => (gone[i + own] ? b.wagon + 1 : n), 0),
    parts = all.filter((b) => b.wagon < off),
    // A point at `d` metres from the middle of a car
    point = (i, d, t) => {
      const [u, w, c, s] = fall.at(i, t - T);
      return [u + d * c, w + d * s];
    },
    // Metres that each bogie of a car has gone down at t, as [metres from the middle of the car,
    // metres]: it falls when its middle is off the rails.
    sinks = cars.map(({ axles }, i) =>
      [...new Set(axles.map(([d]) => d))].map((d) => {
        const lost = fall.lost[i].filter((_, k) => axles[k][0] === d),
          n = lost.length - 1,
          when = T + (lost[n >> 1] + lost[(n + 1) >> 1]) / 2;
        return [d, (t) => (t < when ? 0 : Math.min(sunk, 4.905 * (t - when) ** 2))];
      }),
    ),
    // Pose of a car at t, at `d` metres from its middle. A part that has only one bogie leans on
    // the one before.
    lying = (i, d, t) => {
      const [, , c, s] = fall.at(i, t - T),
        [x, z] = at(...point(i, d, t)),
        [[a, p], [b, q]] =
          sinks[i].length > 1
            ? sinks[i]
            : [[(cars[i].from - cars[i].to) / 2, sinks[i - 1].at(-1)[1]], sinks[i][0]],
        slope = (p(t) - q(t)) / (b - a);
      return {
        ...{ x, z, y: -p(t) + slope * (d - a), angle: Math.atan2(-side * s, r.dir * c) },
        ...{ pitch: Math.atan(slope), roll: 0 },
      };
    },
    back = r.dir < 0 ? Math.PI : 0,
    // The train before it hits, as the usual functions want it
    comes = (t) => ({ ...line.train(turn, t), shift: run(t) }),
    level = (p) => p && { ...p, y: 0, angle: p.angle + back, pitch: 0, roll: 0 },
    // Pose of part i, that looks away from the buffers
    bodyAt = (i) => (t) => {
      const b = all[i];
      return t < T ? level(line.body(comes(t), b)) : lying(i + own, b.u - (b.from + b.to) / 2, t);
    },
    // A point of a pose, `d` metres along it and `up` metres over it
    onto = (p, d, up = 0) => {
      const [c, s] = [Math.cos(p.pitch), Math.sin(p.pitch)],
        long = d * c - up * s;
      return {
        ...p,
        x: p.x + long * Math.cos(p.angle),
        y: p.y + d * s + up * c,
        z: p.z - long * Math.sin(p.angle),
      };
    },
    // Middle of the first car that goes on with the train, when it is in its place
    rest = ((c) => (c.from + c.to) / 2 - run(T))(cars[own + parts.length]),
    nose = (t) => (t < T ? [front + run(t), 0] : point(0, (cars[0].from - cars[0].to) / 2, t)),
    engine = (t) => (t < T ? level(line.head(comes(t))) : lying(0, 0, t));
  return {
    ...{ T, brakes, still, off, derailed: gone.filter(Boolean).length, at, nose },
    lies: [
      nose(still),
      ...cars.slice(0, own + parts.length).map((c, i) => point(i, (c.to - c.from) / 2, still)),
    ],
    shift: (t) => (t < T ? run(t) : fall.at(own + parts.length, t - T)[0] - rest),
    engine: line.head ? engine : null,
    first: line.head ? { at: engine, long: half } : { at: bodyAt(0), long: all[0].u - all[0].from },
    // The buffers of its track, that it pushes off the end of the rails
    buffer(t) {
      if (t < T) return null;
      const [u, w] = nose(t),
        [x, z] = at(u - 0.47, w);
      return {
        ...{ x, z, y: -line.falls * smooth((line.ends - u) / 2) },
        ...{ angle: lying(0, 0, t).angle, pitch: 0, roll: 0 },
      };
    },
    pieces: parts.flatMap((b, i) => {
      const own = bodyAt(i),
        turned = b.look < 0;
      return [
        {
          kind: b.piece,
          at(t) {
            const p = own(t);
            return p && turned ? { ...p, angle: p.angle + Math.PI, pitch: -p.pitch } : p;
          },
        },
        ...b.bogies.map((d) => ({
          kind: "bogie",
          at(t) {
            const p = own(t);
            if (!p) return null;
            return t < T ? level(line.bogie(comes(t), b.u + d)) : onto(p, d);
          },
        })),
      ];
    }),
    // Their containers stay on their pins: 15 km/h are not enough to take them off.
    boxes: parts.flatMap((b, i) =>
      b.loads.map(({ u, feet, y }) => ({
        feet,
        at(t) {
          const p = bodyAt(i)(t);
          return p && { ...onto(p, u - b.u, y), q: leaning(p.angle, p.pitch, 0) };
        },
      })),
    ),
  };
}
