// A container that comes off the spreader of a quay crane over its lane. The lane is closed, the fire
// brigade and an ambulance come from the city, a reach stacker takes the container away by its end,
// between the legs of the crane, and the crane is checked before it works again.
import { t } from "../../i18n/index.js";
import { place, within } from "../motion.js";
import { colors, cycleSeconds, laneFeet, stsAt } from "../sim.js";
import { longOf } from "../sizes.js";
import { box } from "../stowage.js";
import { touching } from "../traffic.js";
import { workOf } from "./block.js";
import {
  busyPair,
  figures,
  freeSpot,
  lanesAt,
  lasting,
  lifts,
  quayEffect,
  quayOf,
  shipRate,
  shipThen,
  shot,
} from "./common.js";
import { beside, drive, quayRoad, way } from "./crew.js";
import { ownHour, track } from "./hours.js";
import { jam } from "./jam.js";
import { boomOf, lifter, openTo } from "./lifter.js";
import { person } from "./people.js";
import { busiest, craneName, cranes, hookOf, loadsOf } from "./quay.js";
import {
  blocked,
  crowdWith,
  flashing,
  fromCity,
  fromQuay,
  inTime,
  inWay,
  parked,
  roadway,
  spotsBy,
  toCity,
  waiting,
  walking,
} from "./response.js";
import { after, axesOf, dent, thuds, tumble, upright } from "./tumble.js";

const ground = 0.1,
  long = longOf(40),
  // Metres along the quay from the crane, on both sides of the lane, that nobody goes into
  closed = 6,
  gentle = 3.6, // metres along the road for each one to the side, with a container in front
  lifting = 48, // seconds from when the reach stacker gets to the container until it goes with it
  far = Array.from({ length: 40 }, (_, k) => 50 + 8 * k), // metres to where it may leave it
  homes = [110, 130, 150, 170, 190, 210, 240, 270, 300, 90, 340], // and to where it waits before
  checking = 200, // seconds that it takes to check the crane
  soft = 0.6, // and to stop it
  mass = 11000, // kg of the container, a guess
  line = 11.3, // metres from the container to the cones, on both sides
  guide = 11.82, // from the middle of the crane to the guide of its cable, as reels.js gives it
  aisle = -11.9; // V by which the people go, between the lane and the vehicles

// Whether the crane of a block goes over a point of the ground
const underYard = ({ blocks }, [x, z]) =>
  blocks.some((b) => {
    const [u, w] = workOf(b).from({ x, z }),
      ends = b.stops.map((dx) => dx * b.heading);
    return (
      u > Math.min(...ends) - 10 && u < Math.max(...ends) + 10 && w > -8 && w < 3 * b.rows + 8.4
    );
  });

// Where the container ends up: it comes off at one end first, so it goes down with that end and lies
// flat, a bit across the lane. It was going up at `rise` m/s. Of some falls that are alike, the first
// one that ends so, and some 70 cm towards the water, where the reach stacker has room to turn to it.
function fallOf(quay, { u, v, y, T, rise }) {
  const { frame } = quay,
    { x, z } = place(frame, u, v),
    [cos, sin] = [Math.cos(frame.angle), Math.sin(frame.angle)],
    // Beams over the wheels of the crane, and the wheels
    fixed = [-17, -2].flatMap((side) =>
      [
        [0, 3.4, 20, 1.6, 1.3],
        [-10.8, 1.4, 7, 2.6, 1.4],
        [10.8, 1.4, 7, 2.6, 1.4],
      ].map(([du, up, a, b, c]) => {
        const p = place(frame, u + du, side);
        return { size: [a, b, c], at: [p.x, up, p.z], angle: frame.angle };
      }),
    );
  let best = null;
  for (const pitch of [0.2, 0.25, 0.3, 0.35, 0.4])
    for (const roll of [-0.03, -0.02, -0.01, 0]) {
      const fall = tumble({
          boxes: [
            {
              size: [long, box.height, box.width],
              at: [x, y, z],
              angle: frame.angle,
              mass,
              speed: [0, rise, 0],
              // Around its side, its long axis and the vertical
              spin: [pitch * sin + roll * cos, -0.05, pitch * cos - roll * sin],
            },
          ],
          fixed,
          floor: ground,
          from: T,
          most: 9,
        }),
        rest = fall.at(0, fall.ends),
        [ahead, up] = axesOf(rest.q),
        local = within(frame, rest),
        // Of its long axis from that of the quay, less than a quarter turn
        turned = Math.atan(Math.tan(Math.atan2(-ahead[2], ahead[0]) - frame.angle));
      if (up[1] < 0.98 || Math.abs(local.z - v) > 1) continue;
      const found = { fall, rest, u: local.x, v: local.z, turned },
        off = Math.abs(local.z - v - 0.7);
      if (off < 0.35) return found;
      if (!best || off < Math.abs(best.v - v - 0.7)) best = found;
    }
  return best;
}
// The reach stacker: it comes along the lane from the side `s`, takes the container by its end, goes
// back to the road of the quay with it and leaves it beside the road, some way from there. Null when
// it has no way or no room.
function removal(world, { quay, stops, crew, taken, fallen, s, leaves }) {
  const solid = inWay(world.G, taken),
    d = -s,
    goal = { u: fallen.u + s * lifter.reach, v: fallen.v, d },
    crowd = crowdWith(world, stops, crew),
    along = ([x, z]) => within(quay.frame, { x, z }).x,
    // Places for the container on both sides of the crane, with the machine behind it
    places = spotsBy(quay, fallen.u, far)
      .map(({ u, v }) => ({ u: u + s * lifter.reach, v, d }))
      .filter((spot) => freeSpot(world, quay, "loaded", [spot], taken)),
    road = quayRoad(world.G, quay);
  if (!places.length) return null;
  let left = 40; // ways to try, at most
  // First by the lane of the road that is nearer to the cranes
  for (const off of [d * road.off, -d * road.off])
    for (const [plain, soft] of [
      [18, 1.7],
      [14, 1.4],
      [26, 1.4],
    ]) {
      const own = { ...road, off },
        comes = fromQuay(world, {
          ...{ quay, stops, crew, taken, kind: "stacker", inside: true, near: [goal], leaves },
          ...{ soft, plain, road: own, far: homes },
        });
      if (!comes) continue;
      const points = beside(own, goal, -1, soft, plain);
      for (const spot of places) {
        const last = beside(own, spot, -1, gentle, 14),
          // It goes back until it has room to get to that place.
          { x, z } = place(
            quay.frame,
            s * Math.max(s * along(points[0]) + 16, s * along(last[0]) + 2),
            road.v + d * off,
          ),
          back = way([...points].reverse().concat([[x, z]])),
          ahead = way([[x, z], ...last]);
        if (blocked(back, "loaded", solid) || blocked(ahead, "loaded", solid)) continue;
        // It sets off when there is no traffic on the road for a while.
        for (let wait = 0; wait <= 150 && left > 0; wait += 10, left--) {
          const lifted = comes.to + lifting + wait,
            backs = drive(back, "loaded", lifted, crowd, { most: 90, back: true }),
            carries =
              backs && drive(ahead, "loaded", Math.ceil(backs.to + 3), crowd, { most: 120 });
          if (carries) return { comes, lifted, backs, carries, spot };
        }
      }
    }
  return null;
}
// Everybody who comes and when, with the stacker on the side `s` of the crane and the others on the other
// one, or where they leave it room. Null when somebody has no place or no way.
function answer(world, { quay, u, stops, T, fallen, s, comes }) {
  const crew = [],
    taken = waiting(world, stops),
    base = { quay, stops, crew, taken },
    add = (kind, trip) => {
      crew.push([kind, trip.at]);
      taken.push(parked(quay, kind, trip.spot));
      return trip;
    },
    near = (own, others) => [...spotsBy(quay, u, own, -s), ...spotsBy(quay, u, others, s)];
  const van = fromQuay(world, {
    ...{ ...base, kind: "van" },
    // The container may lie some metres to one side of the crane. The van leaves room for the cones.
    near: near([19, 21, 23, 26, 30, 33], [19, 21, 23]).filter(
      (spot) => Math.abs(spot.u - fallen.u) > line + 4,
    ),
    leaves: Math.ceil(T + 45),
    far: [150, 170, 190, 210, 130, 230, 110, 250, 280, 90, 310],
  });
  if (!van) return null;
  add("van", van);
  const engine = inTime(
    (leaves) =>
      fromCity(world, {
        ...{ ...base, kind: "engine", leaves },
        near: near([30, 33, 36, 40, 44, 48, 52, 56], [60, 64, 68, 72, 76]),
      }),
    Math.ceil(T + 90),
    comes && T + comes,
  );
  if (!engine) return null;
  add("engine", engine);
  const ambulance = inTime(
    (leaves) =>
      fromCity(world, {
        ...{ ...base, kind: "ambulance", leaves },
        near: near([42, 45, 48, 52, 56, 60, 66, 72], [70, 74, 78, 82, 86, 90]),
      }),
    Math.ceil(T + 100),
    comes && T + comes + 10,
  );
  if (!ambulance) return null;
  add("ambulance", ambulance);
  const safe = Math.max(engine.to, ambulance.to) + 160,
    moved = removal(world, { ...base, fallen, s, leaves: Math.ceil(safe - 30) });
  return moved && { van, engine, ambulance, safe, ...moved, crew };
}

// Whether some of those on foot touch somebody who waits on the road. Whoever gets into a vehicle or out of
// it touches it.
function brushed(world, stops, people) {
  const still = waiting(world, stops).flat();
  return people.some(({ from, to, at }) => {
    for (let t = from + 6; t < to - 6; t += 2) {
      const { x, z } = at(t);
      if (still.some((b) => touching(b, [x, z, x, z, x, z, x, z, -0.8]))) return true;
    }
    return false;
  });
}

// Those who work on foot: two of the van, who close the lane with cones and check the crane later, three
// of the fire brigade and one of the ambulance. at(a, v) is a point of the zone, `a` metres from the
// container towards the side of the van, and round() is that of walking(). Gives them, the cones and the
// tape between those.
function onFoot(quay, team, at, c, fallen, round) {
  const { van, engine, ambulance, safe, lifted, gone, fixed, packed } = team,
    box = at(0, fallen.v),
    // Beside a vehicle, some metres ahead of its middle, on the side of the lane or on that of the road
    door = ({ spot }, ahead, out) => {
      const { x, z } = place(quay.frame, spot.u + spot.d * ahead, spot.v + out);
      return [x, z];
    },
    // To the zone from a vehicle, or back to it, between the cones
    side = ({ spot }) => Math.sign(spot.u - fallen.u) * c,
    enter = (v) => [13.5, 9].map((a) => ({ to: at(side(v) * a, aisle) })),
    leave = (v, ahead, out) => [...enter(v).reverse(), { to: door(v, ahead, out), in: true }],
    // The stacker goes through the middle of the second line.
    lines = [
      [line, [-14.6, -12.5, -10.3, -6.9, -3.6]],
      [-line, [-14.6, -12.4, -5.7, -3.3]],
    ].map(([a, list]) => list.map((v) => at(a, v))),
    // Steps to put the cones of a line, or to take them away from the last one on
    puts = (list) => list.map((to, i) => ({ to, wait: 3, puts: i })),
    takes = (list) => list.map((to, i) => ({ to, wait: 3, takes: i })).reverse(),
    one = [
      ...enter(van).slice(0, 1),
      ...puts(lines[0]),
      { to: at(13.2, -9.6), until: gone + 10, look: box },
      // The hook is down there for them.
      { to: at(3, -5.9), until: fixed, look: at(3, -8.5), arm: true },
      { to: at(10.4, -8), until: packed },
      ...takes(lines[0]),
      { to: door(van, 1.1, 1.55), in: true },
    ],
    two = [
      ...enter(van),
      { to: at(-8, aisle) },
      ...puts(lines[1]),
      // Farther than the guide of the cable of the crane
      { to: at(-15.6, -3.6), until: lifted - 12, look: box, arm: true },
      { to: at(-15.6, -3.6), until: gone + 6, look: box },
      { to: at(-15.4, -5.9) },
      { to: at(-1.5, -5.9), until: packed, look: at(1, -8.5) },
      ...takes(lines[1]),
      { to: at(-8, aisle) },
      ...leave(van, -0.4, 1.55),
    ],
    first = person(van.to + 5, door(van, 1.1, 1.55), one, round),
    second = person(van.to + 8, door(van, -0.4, 1.55), two, round),
    // Around the container, and then away from it while it is lifted
    brigade = [
      [2.2, 8.4, -10.6, 12.8, -11.6],
      [1, 2.4, aisle, 13.8, -10.5],
      [-0.2, 8.2, -6.6, 12.6, -8.3],
    ].map(([ahead, a, v, b, w], k) => {
      const steps = [
        ...enter(engine),
        { to: at(a, v), until: safe - 40 + 3 * k, look: box, arm: k === 1 },
        { to: at(b, w), until: gone + 8 + 3 * k, look: box },
        ...leave(engine, ahead, 1.7),
      ];
      return person(engine.to + 4 + 2.5 * k, door(engine, ahead, 1.7), steps, round);
    }),
    waits = [
      { to: door(ambulance, 3.9, 1.9), until: safe - 10, look: box },
      { to: door(ambulance, 1.6, 1.5), in: true },
    ],
    medic = person(ambulance.to + 4, door(ambulance, 1.6, 1.5), waits, round),
    // Each cone, from when somebody puts it until somebody takes it away
    cones = [
      [first, one],
      [second, two],
    ].map(([{ hours }, steps], k) =>
      lines[k].map(([x, z], i) => {
        const [from, to] = ["puts", "takes"].map(
          (what) => hours[steps.findIndex((o) => o[what] === i)] + 1.5,
        );
        return { kind: "cone", x, z, from, to };
      }),
    ),
    // Tape from one to the next one, but for the ways in
    tape = [
      [0, 0],
      [0, 2],
      [0, 3],
      [1, 0],
      [1, 2],
    ].map(([k, i]) => {
      const [p, q] = cones[k].slice(i, i + 2);
      return {
        ...{ kind: "tape", wide: 1, color: 0xffffff },
        at: (time) =>
          time >= Math.max(p.from, q.from) && time < Math.min(p.to, q.to)
            ? [p, q].map(({ x, z }) => [x, 0.76, z])
            : null,
      };
    });
  return {
    people: [
      first,
      second,
      ...brigade.map((o) => ({ ...o, vest: 0xc59a50 })),
      { ...medic, vest: 0xd2452a },
    ],
    cones: cones.flat(),
    tape,
    closed: Math.max(...cones.flat().map((o) => o.from)),
    away: Math.max(...brigade.map((o) => o.to)), // hour at which the fire engine can go
    done: Math.max(first.to, second.to),
  };
}

// Second of a pair of cycles at which it falls, on its way up with a load for the ship. A truck has already
// left from under it by then.
const falls = (lane) => (lane.hands ? 230 : 235);

export const dropped = {
  key: "drop",
  title: () => t("Cae un contenedor en el muelle"),
  asks: "crane",
  times: [
    lasting("comes", () => t("Bomberos en"), [5, 10, 20, 30], 5),
    lasting("mends", () => t("Revisión de la grúa"), [5, 15, 30, 60], 4),
  ],
  // Only those of 40 ft
  loads: (world, id, now) =>
    loadsOf(world, id, now, falls(world.traffic.cranes[id])).filter((o) => o.size === "40"),
  first: busiest,
  places(world) {
    const list = cranes(world);
    return list.length ? { list } : { list, why: t("Hace falta un muelle con grúas") };
  },
  make(world, id, now, { comes: asked, mends = checking } = {}) {
    const { G, traffic } = world,
      lane = traffic.cranes[id],
      crane = G.cranes[id],
      quay = quayOf(G, crane.ship),
      { frame } = quay,
      second = falls(lane),
      v = lane.laneZ ?? -10,
      // Bodies along the quay on both sides of the crane, that nobody goes through
      wall = (reach, list) =>
        list.flatMap((w) =>
          Array.from({ length: Math.round(reach / 3) + 1 }, (_, k) => {
            const du = 6 * k - reach,
              line = [-2, -0.7, 0.7, 2].flatMap((e) => {
                const p = place(frame, crane.x + du + e, w);
                return [p.x, p.z];
              });
            return [...line, 1.6];
          }),
        ),
      under = wall(closed, [-12.6, v, -4.6]),
      // Better with room between the legs of the cranes and the road free for those who come
      onRoad = roadway(quay, crane.x),
      // Whether some bodies are among the cones, where they work on foot
      amid = (list) =>
        list.some((b) =>
          [0, 2, 4, 6].some((i) => {
            const p = within(frame, { x: b[i], z: b[i + 1] });
            return p.z > -19 && Math.abs(p.x - crane.x) < 22;
          }),
        ),
      open = [...under, ...wall(48, [-15.4])],
      either = (list) => onRoad(list) || amid(list),
      // And with nobody waiting among the cones
      ways = [
        [open, either],
        [under, either],
        [under, amid],
        [open, onRoad],
        [under, onRoad],
        [under, undefined],
      ];
    let stops,
      tries = 0;
    const span = { at: second, before: 900, after: 3600 + (asked ?? 0) + mends };
    const T = busyPair(world, id, now, span, (hour) => {
      if (laneFeet(lane, Math.floor((hour + lane.phase) / cycleSeconds)) !== 40) return false;
      stops = null;
      for (const [list, free] of ways)
        for (const early of [0, 45, 90])
          stops ??= jam(world, {
            at: hour - early,
            first: [[`sts ${id}`, { cut: hour, soft }]],
            walls: [{ list, from: hour }],
            free,
          });
      return stops || ++tries > 4;
    });
    if (!stops) return null;
    // Where the crane has it at that hour, that is a bit behind because it brakes
    const stop = stops.get(`sts ${id}`),
      natural = (time, delay) => stsAt(ownHour(stop, delay, time) + lane.phase, lane.calls, lane),
      held = natural(T, 1e4),
      fallen = fallOf(quay, {
        ...{ u: crane.x + held.dx, v: held.crane, y: held.hook, T },
        rise: (held.hook - natural(T - 0.1, 1e4).hook) / 0.1,
      });
    if (!fallen) return null;
    let team = null,
      s;
    for (s of [1, -1]) {
      team = answer(world, { quay, u: crane.x, stops, T, fallen, s, comes: asked });
      if (team) break;
    }
    if (!team) return null;
    const { comes, lifted, backs, carries, van, engine, ambulance, safe } = team,
      c = -s,
      at = (a, v) => {
        const { x, z } = place(frame, fallen.u + c * a, v);
        return [x, z];
      },
      gone = backs.to, // hour at which nothing is left under the crane
      fixed = gone + mends,
      packed = fixed + 24, // hour at which they begin to take the cones away
      stacker = (time) =>
        time < lifted ? comes.at(time) : time < carries.from ? backs.at(time) : carries.at(time),
      // On foot they go round all of them, and round the container until it is lifted.
      machines = [
        ["van", van.at],
        ["engine", engine.at],
        ["ambulance", ambulance.at],
        ["stacker", stacker],
      ],
      lies = [-5, -3, -1, 1, 3, 5].map((a) => [
        ...at(a * Math.cos(fallen.turned), fallen.v - a * c * Math.sin(fallen.turned)),
        1.7,
      ]),
      // The guide of the cable at the foot of the crane, on one side or the other by its maker
      guides = [-1, 1].map((d) => {
        const { x, z } = place(frame, crane.x + d * guide, -4.6);
        return [x, z, 1.15];
      }),
      round = walking(world, stops, machines, (time) => [
        ...guides,
        ...(time < lifted ? lies : []),
      ]),
      foot = onFoot(quay, { ...team, gone, fixed, packed }, at, c, fallen, round);
    if (brushed(world, stops, foot.people)) return null;
    const delay = 300 * Math.ceil((Math.max(foot.done, foot.away) + 20 - T) / 300),
      ends = T + delay,
      window = [T - 120, ends + 300];

    // First the ambulance goes back to the city and then the fire engine. The van stays, but for where
    // it would be in the way when the others go on.
    const crew = [["stacker", stacker]],
      leaving = [
        ["ambulance", ambulance, safe + 25],
        ["engine", engine, foot.away + 8],
        ["van", van, van.spot.brief ? foot.done + 5 : null],
      ],
      outward = leaving.map(([kind, { spot }, hour], k) => {
        if (!hour) return null;
        // Round those that have not gone yet
        const taken = leaving.slice(k + 1).map(([other, o]) => parked(quay, other, o.spot)),
          leaves = Math.ceil(hour),
          trip = toCity(world, { ...{ quay, stops, crew, delay, taken }, kind, spot, leaves });
        if (trip) crew.push([kind, trip.at]);
        return trip;
      });
    if (leaving.some(([, { spot }], k) => spot.brief && !outward[k])) return null;
    // Where one is that comes and goes back later. Out in the city, before `from`, it is not seen.
    const visit = (inward, trip, from) => (time) =>
        time < from || time >= (trip?.to ?? Infinity)
          ? null
          : time < (trip?.from ?? Infinity)
            ? inward.at(time)
            : trip.at(time),
      vehicles = [
        ["van", visit(van, outward[2])],
        ["engine", visit(engine, outward[1], engine.from)],
        ["ambulance", visit(ambulance, outward[0], ambulance.from)],
        ["stacker", stacker],
      ].map(([kind, at]) => ({ kind, at }));

    // The boom of the reach stacker, that holds the container by its end, along the machine
    const { low, rest, reach } = lifter,
      [A, C] = [comes.to, carries.to],
      grab = A + 24,
      put = C + 14,
      flat = Math.atan(Math.tan(fallen.turned)),
      boom = boomOf(stacker, {
        far: [
          [A + 2, rest[0]],
          [A + 14, reach],
          [put + 6, reach],
          [put + 22, rest[0]],
        ],
        high: [
          [A + 2, rest[1]],
          [A + 14, low + 1.1],
          [A + 17, low + 1.1],
          [A + 22, low],
          [grab + 3, low],
          [grab + 14, low + 0.9],
          [C + 3, low + 0.9],
          [C + 11, low],
          [put, low],
          [put + 6, low + 1.2],
          [put + 22, rest[1]],
        ],
        turn: [
          [A + 2, 0],
          [A + 14, flat],
          [grab + 5, flat],
          [grab + 20, 0],
        ],
        open: [
          [A + 2, openTo(20)],
          [A + 14, openTo(40)],
          [put + 6, openTo(40)],
          [put + 20, openTo(20)],
        ],
      }),
      taken = boom.hold(grab).angle,
      ends40 = boom.hold(put),
      // Pose of the container that falls. While it hangs it is that of the machine.
      boxAt = (time) => {
        if (time < T) return null;
        if (time < grab) return fallen.fall.at(0, time);
        const { x, y, z, angle } = time < put ? boom.hold(time) : ends40;
        return { x, y, z, q: after(upright(angle - taken), fallen.rest.q) };
      };

    // The spreader jumps when it loses its load. It goes up, comes down for them to check it and goes up
    // again. When the crane goes on it has nothing for the ship, so its hook stays up.
    const height = track([
        [T + 20, held.hook],
        [T + 42, 23],
        [gone + 4, 23],
        [gone + 34, 0.2],
        [fixed + 4, 0.2],
        [fixed + 40, 23],
      ]),
      hook = (time) => {
        const { hook } = natural(time, delay),
          s = time - T;
        if (s < 0 || time > ends + 284 - second + 1) return { up: 0 };
        return {
          up: height(time) - hook + 0.7 * Math.sin(4.2 * s) * Math.exp(-s / 1.9),
        };
      },
      lanes = lanesAt(world, stops, delay, { [id]: hook }),
      lost = lifts(lane, T, T + 75).slice(0, 1),
      effect = quayEffect(world, stops, delay, T, lost);
    const { n, unit } = hookOf(world, id, T),
      color = colors[n % 8],
      hits = thuds(fallen.fall, 0, { from: T, floor: ground, long, high: box.height });
    return {
      at: T,
      unit,
      window,
      delay,
      stops,
      lane: lanes,
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", van.from],
        ["clearing", safe],
        ["normal", ends],
      ],
      marks: [
        [T, t("Cae el {unit} de la {crane}", { unit, crane: craneName(id) })],
        [foot.closed, t("Zona cerrada")],
        [engine.to, t("Llegan los bomberos")],
        [safe, t("Zona segura")],
        [grab, t("Se retira el contenedor")],
        [fixed, t("Grúa revisada")],
        [ends, t("Vuelve a trabajar")],
      ].sort((a, b) => a[0] - b[0]),
      vehicles,
      people: foot.people,
      props: [...foot.cones, ...boom.props],
      rods: [...foot.tape, ...boom.rods],
      boxes: [{ feet: 40, color, at: boxAt, dented: hits[0].t, deep: dent(hits[0], mass) }],
      dust: hits,
      hides: {
        ship: shipThen(world, lane.berth, T).ship,
        load: {
          ...{ lane: id, color, until: T },
          cycle: Math.floor((T + lane.phase) / cycleSeconds),
        },
      },
      beacons: [{ crane: id, from: T, to: ends }],
      lamps: [
        ...flashing("van", vehicles[0], van.from, foot.done),
        ...flashing("engine", vehicles[1], engine.from),
        ...flashing("ambulance", vehicles[2], ambulance.from),
        ...flashing("stacker", vehicles[3], comes.from, put + 20),
      ],
      effect: (time) => figures(effect(time)),
      scope: t("Movimientos por hora del barco"),
      rate: shipRate(world, lane.berth, stops, delay, window, lost),
      views: [
        {
          key: "wide",
          name: t("General"),
          icon: "wide",
          at: () => shot(quay, [fallen.u + c * 60, -92, 40], [fallen.u + c * 12, -13, 4]),
        },
        {
          key: "near",
          name: t("De cerca"),
          icon: "near",
          at: () =>
            shot(
              quay,
              [fallen.u + c * 6, ...(underYard(G, at(6, -45)) ? [-31, 14] : [-45, 20])],
              [fallen.u, -9, 4],
            ),
        },
        {
          key: "cab",
          name: t("Cabina"),
          icon: "cab",
          tied: true,
          at(time) {
            const l = lanes(id, time) ?? lane,
              { crane: v, dx } = stsAt(time + l.phase, l.calls, l),
              x = crane.x + dx;
            return shot(quay, [x, v - 7, 29.5], [x, v + 1, 3]);
          },
        },
      ],
    };
  },
};
