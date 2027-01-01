// An automatic yard crane that breaks down on its way back to its vehicles. Both cranes of a block run on
// the same rails and cannot pass each other, so this one is taken slowly to its end. Then the other one goes
// over the whole block, up to the last bay, and does its work until it is repaired.
import { t } from "../../i18n/index.js";
import { otherOf } from "../layout.js";
import {
  cruise,
  idleRtg,
  laneRtg,
  nearOf,
  rideOf,
  rowsMoved,
  stacked,
  stroke,
  swapRow,
} from "../sim.js";
import { idleBlocks } from "../traffic.js";
import { intoTransfer, toYard, workOf } from "./block.js";
import { busyPair, figures, lanesAt, lasting, quayEffect, quayOf, shipRate } from "./common.js";
import { ownHour } from "./hours.js";
import { beat, jam } from "./jam.js";
import { person } from "./people.js";
import { busiest } from "./quay.js";
import { flashing, inTime, roadway, walking } from "./response.js";

const works = 35, // seconds that a crane is in a bay
  home = 88, // second of its clock at which it is back from a bay that is far
  every = 150, // seconds from one container of the other crane to the next
  high = 10.5, // height of the hook at rest
  brakes = 3, // seconds
  apart = 21, // metres between the middles of both cranes, which are 20.2 m long at most
  parks = -6, // metres from where it gives and takes to where it is parked, by its end of the block
  crawl = 0.7; // m/s on its way there

// The other crane of a block, when it has no vehicles of its own
const mateOf = ({ G, traffic }, b) => {
  const other = otherOf(G, b);
  return idleBlocks(G, traffic).has(other) ? other : undefined;
};
// Blocks that serve a quay where it can happen, by the crane of that quay. That of the yard goes far enough
// to be in the way of the other one.
const sites = (world) =>
  world.G.cranes.flatMap(({ block: b }, i) =>
    world.traffic.cranes[i] && b.twin && b.stops.length > 2 && mateOf(world, b)
      ? [{ id: i, name: b.name.trim() }]
      : [],
  );
// What the other crane does between two hours, instead of its own work: { ends, at(t), rows(t) }, with its
// state at t and, for each bay where the broken one stops, the container that is moved there. `usual` is its
// state at rest and `left` how the broken one has left those containers. It goes to each bay twice, so they
// end as they were.
function tour(b, o, from, to, usual, left) {
  // From the last bay of the block inwards, without those too near the broken one
  const bays = b.stops
      .map((dx, k) => ({ k, dx: b.x + dx - o.x, far: Math.abs(dx - parks * b.heading) }))
      .filter(({ far }) => far > apart)
      .sort((p, q) => p.far - q.far),
    [long] = rideOf(bays[0].dx),
    slot = Math.max(every, long + works + 10),
    half = Math.max(1, Math.floor((to - from - long) / slot / 2)),
    rows = left.map((m) => m.row),
    { keep } = o,
    empty = keep.high ?? cruise, // height of its hook on the way
    visits = [];
  let [last, row] = [usual.dx, usual.trolley];
  for (let j = 0; j < 2 * half; j++) {
    const { k, dx } = bays[(j % half) % bays.length],
      was = [...rows];
    rows[k] = rowsMoved.find((r) => r !== rows[k]);
    visits.push({ k, was, now: [...rows], start: from + j * slot, a: last, b: dx, row });
    [last, row] = [dx, keep.row * rows[k]];
  }
  const back = from + 2 * half * slot,
    ends = back + long;
  // Its place, its hook and what it moves
  const state = (time) => {
    const v = visits[Math.min(visits.length - 1, Math.floor((time - from) / slot))],
      [ride, ramp] = rideOf(v.b - v.a),
      u = time - v.start,
      w = u - ride + 14,
      swap = swapRow(w, v.was[v.k], v.now[v.k], empty, high, keep.row, v.row);
    return {
      ...swap,
      dx: v.a + stroke(u, 0, ride, ramp, v.b - v.a) + stroke(time, back, ends, 6, usual.dx - v.b),
      trolley: swap.trolley + stroke(time, back, ends, 6, usual.trolley - row),
      height:
        swap.height -
        stroke(from + 6 - time, 0, 6, 1.5, empty - usual.height) -
        stroke(time, ends - 6, ends, 1.5, empty - usual.height),
      moved: left.map((m, k) =>
        k === v.k && swap.locked
          ? { dx: m.dx, row: swap.trolley, y: swap.height, held: true }
          : { dx: m.dx, row: (w >= 39 ? v.now : v.was)[k], y: stacked, held: false },
      ),
    };
  };
  return {
    ends,
    at: (time) => ({ ...usual, ...state(time), moved: usual.moved }),
    moved: (time) => (time < from || time >= ends ? left : state(time).moved),
  };
}

export const takeover = {
  key: "asc",
  title: () => t("Se avería una grúa del patio"),
  times: [
    lasting("comes", () => t("Mantenimiento en"), [5, 10, 20, 30], 4),
    lasting("mends", () => t("Reparación"), [15, 30, 60, 120], 10),
  ],
  first(world, now) {
    const own = new Set(sites(world).map((s) => s.id));
    return busiest(world, now).filter((id) => own.has(id));
  },
  places(world) {
    const list = sites(world);
    return list.length
      ? { list }
      : { list, why: t("Hace falta un bloque con dos grúas, una de ellas sin camiones") };
  },
  make(world, id, now, { comes, mends } = {}) {
    const { G, traffic } = world,
      lane = traffic.cranes[id],
      { block: b, ship, x: u } = G.cranes[id],
      quay = quayOf(G, ship),
      work = workOf(b),
      { point } = work,
      name = `yard ${id}`,
      other = mateOf(world, b),
      // Seconds from an hour to the clock of the crane
      clock = lane.phase - lane.delay,
      // It is back from any bay that is far at the same second, and it stops some seconds before.
      near = nearOf(b.stops),
      second = home - 15,
      delay = beat * Math.ceil(((comes ?? 300) + (mends ?? 1350) + 150) / beat),
      // Places for the van, where no shuttle goes in
      walls = [6.6, 10.4, 14.2, 18, 21.8].map((w) => [
        ...[-9.5, -4.5, 0.5, 5.5].flatMap((v) => point(v, w)),
        2,
      ]);
    let stops,
      tries = 0;
    const span = { at: second - clock + lane.phase, before: 900, after: delay + 2100 },
      T = busyPair(world, id, now, span, (hour) => {
        const pair = Math.round((hour + clock - second) / 300);
        if (rideOf(b.stops[((pair % near) + near) % near])[0] === 14) return false;
        // Its next vehicle counts on it from the second 86 on.
        const first = [[name, { cut: hour + 12, soft: 0.5 }]];
        stops = null;
        for (const free of [roadway(quay, u), undefined])
          for (const early of [0, 45, 90])
            stops ??= jam(world, {
              ...{ at: hour - early, first, free, delay },
              walls: [{ list: walls, from: hour }],
            });
        return stops || ++tries > 1;
      });
    if (!stops) return null;

    // The broken one: it brakes, waits and is taken to its end. Once repaired it goes back to its place.
    const usual = (time) =>
        laneRtg(ownHour(stops.get(name), delay, time) + clock, b.stops, lane, b.reach, b.keep),
      { dx: from, moved: left, ...hook } = usual(T),
      speed = (usual(T).dx - usual(T - 0.1).dx) / 0.1,
      still = from + (speed * brakes) / 2,
      { cut, soft } = stops.get(name),
      { dx: to, ...last } = usual(cut), // as it was going to be, and as it has to be again
      end = parks * b.heading,
      tow = T + 60,
      parked = tow + Math.abs(still - end) / crawl + 3,
      ends = cut + delay,
      // It cannot get there before the crane is at its end.
      van = inTime(
        (leaves) =>
          toYard(world, {
            ...{ quay, stops, kind: "van", u, leaves },
            far: [130, 150, 170, 190, 110, 220, 250, 90],
            doors: intoTransfer(b, [12.4, 18.6]),
          }),
        Math.ceil(parked + 10),
        comes && T + comes,
      );
    if (!van) return null;
    if (mends && van.to + mends > ends - 100)
      return takeover.make(world, id, now, { comes: Math.ceil(van.to - T), mends });
    const fixed = Math.min(van.to + (mends ?? delay), ends - 100),
      own = (time) => {
        const u = Math.min(brakes, time - T);
        return {
          ...{ ...usual(T), locked: false },
          dx:
            from +
            speed * (u - (u * u) / (2 * brakes)) +
            stroke(time, tow, parked, 3, end - still) +
            stroke(time, fixed + 40, fixed + 60, 5, to - end),
          trolley:
            hook.trolley + stroke(time, fixed + 40, fixed + 60, 5, last.trolley - hook.trolley),
          height: hook.height + stroke(time, parked, parked + 8, 2, last.height - hook.height),
        };
      };
    // The other one leaves its own work when it is at rest, and goes on with it later from where it was.
    const ahead = idleBlocks(G, traffic).get(other),
      usually = (time) => idleRtg(time + ahead, other.stops, other.end > 0, other.keep),
      starts = Array.from(
        { length: 6 },
        (_, k) => (Math.ceil((parked + 15 + ahead) / every) + k) * every - ahead,
      ).find((hour) => !usually(hour).away),
      rest = usually(starts),
      round = tour(b, other, starts, fixed, rest, left),
      mate = (time) =>
        time < starts || time >= round.ends
          ? usually(time < starts ? time : time - round.ends + starts)
          : round.at(time),
      yard = (time) =>
        time < T || time >= ends - soft ? usual(time) : { ...own(time), moved: round.moved(time) };

    // One goes to the leg with the switchgear and the other one marks out the place.
    const stand = van.at(van.to),
      [a, w] = work.from(stand),
      doors = [1.55, -1.55].map((side) => point(a + 1.1, w + side)),
      leg = 6.6 + 3 * b.rows, // from the lane to the second row of legs
      side = Math.sign(leg - w),
      cones = [
        [a - 5, w - 1.6],
        [a - 5, w + 1.6],
        [a + 5, w - 1.6],
        [a + 5, w + 1.6],
      ],
      walk = walking(world, stops, [["van", van.at]]),
      foot = (e) => point(parks + e, leg - side * 1.7),
      crew = [
        person(
          van.to + 5,
          doors[0],
          [
            {
              ...{ to: foot(5.2), look: point(parks + 6, leg) },
              ...{ until: fixed - 10, arm: true },
            },
            { to: point(a + 2.4, w + 2.2 * side), look: point(parks, leg) },
          ],
          walk,
        ),
        person(
          van.to + 8,
          doors[1],
          [
            ...cones.map((to) => ({ to: point(...to), wait: 3 })),
            { to: foot(-4.4), look: point(parks - 5, leg), until: fixed - 14 },
            { to: point(a - 2, w + 2.2 * side), look: point(parks, leg) },
          ],
          walk,
        ),
      ];
    const cost = quayEffect(world, stops, delay, T),
      window = [T - 120, ends + 300],
      machine = (d, v, y) => (time) => {
        const { x, z } = work.at(yard(time).dx * b.heading + d, v);
        return [x, y, z];
      };
    return {
      at: T,
      window,
      delay,
      stops,
      lane: lanesAt(world, stops, delay, { [id]: (time) => ({ yard: yard(time) }) }),
      cranes: [{ block: other, at: mate }],
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", parked],
        ["clearing", fixed],
        ["normal", ends],
      ],
      marks: [
        [T, t("La grúa se para a mitad de camino")],
        [tow, t("La llevan despacio a su extremo")],
        [starts, t("La otra grúa hace su trabajo")],
        [van.to, t("Llega mantenimiento")],
        [fixed, t("Avería reparada")],
        [ends, t("Vuelve a trabajar")],
      ].sort((p, q) => p[0] - q[0]),
      vehicles: [{ kind: "van", at: van.at }],
      people: crew,
      props: cones.map((at, k) => {
        const [x, z] = point(...at);
        return { kind: "cone", x, z, from: crew[1].hours[k] + 1.5 };
      }),
      beacons: [{ block: b, at: machine, from: T, to: ends }],
      lamps: flashing("van", van, van.from),
      effect(time) {
        const all = cost(time);
        return figures({ ...all, cranes: all.cranes + (time >= T && time < ends ? 1 : 0) });
      },
      scope: t("Movimientos por hora del barco"),
      rate: shipRate(world, lane.berth, stops, delay, window),
      views: viewsOf(work, b, other, mate),
    };
  },
};
// Its cameras: over the whole half of the block, at the foot of the broken crane and with the other one
function viewsOf(work, b, other, mate) {
  const shot = (eye, look) => {
      const at = ([u, w, y]) => {
        const { x, z } = work.at(u, w);
        return [x, y, z];
      };
      return { eye: at(eye), look: at(look) };
    },
    // From the place of the broken one to that of the other, ahead of its vehicles
    between = (other.x - b.x) * b.heading;
  return [
    {
      ...{ key: "wide", name: t("General"), icon: "wide" },
      at: () => shot([-46, -34, 44], [52, 10, 2]),
    },
    {
      ...{ key: "near", name: t("De cerca"), icon: "near" },
      at: () => shot([-27, -9, 9], [-2, 12, 4]),
    },
    {
      ...{ key: "cab", name: t("La otra grúa"), icon: "cab", tied: true },
      at(time) {
        const u = between + mate(time).dx * b.heading;
        return shot([u - 34, -26, 27], [u + 2, 8, 6]);
      },
    },
  ];
}
