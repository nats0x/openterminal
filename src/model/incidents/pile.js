// A yard crane that knocks a container off a pile with its load. It moves one to the next row of a bay,
// where the pile is one higher than it should, and pushes the top one over the edge. The power is cut
// before anybody goes in, the crane takes the container out with slings and it is left aside.
import { t } from "../../i18n/index.js";
import { noise } from "../noise.js";
import { isCold } from "../reefer.js";
import { laneRtg, nearOf, stacked } from "../sim.js";
import { longOf } from "../sizes.js";
import { box } from "../stowage.js";
import { besideExit, intoTransfer, toYard, workOf } from "./block.js";
import { busyPair, figures, lanesAt, lasting, quayEffect, quayOf, shipRate } from "./common.js";
import { ownHour, track } from "./hours.js";
import { jam } from "./jam.js";
import { person } from "./people.js";
import { busiest } from "./quay.js";
import { flashing, inTime, roadway, walking } from "./response.js";
import { after, axesOf, cornersOf, dent, tumble, upright } from "./tumble.js";

const long = longOf(40),
  tier = 2.64,
  floor = 0.07, // height of the ground of a block
  high = 10.5, // height of the load of the crane at rest
  begins = 5, // second of its clock at which it goes to another bay
  lifts = 25.5, // seconds from then until it lifts the container there
  pushes = 0.9, // more until it moves it, still low
  hits = 1.4, // more until it touches the pile
  up = 0.85, // metres that it is up by then
  mass = 3800, // kg of an empty one, as in gale.js
  under = 1.31, // from the middle of a container to the spreader that holds it
  sling = 2.7, // from the spreader to what hangs from it with slings
  half = box.width / 2, // height of the middle of the one that has fallen, on its side
  color = 0x2f6f9e,
  plain = [0x8c4a35, 0x5f737d, 0x3f6b57, 0xa9762f, 0x7d8a90, 0x6b3f3a],
  // Containers at rest in each row of the bay, from the first one, without what falls and what the crane
  // moves. Those beside the first one of a block with a transfer area are empty.
  piles = [2, 2, 3, 3, 2, 3];
const row = (k) => 6.5 + 3 * k; // metres from the lane to the middle of row k

// Bay beside the working one where it happens: the one next to the transfer area or, in a block with a
// lane along it, the one ahead of the trucks. Null without one
function bayOf(b) {
  const ahead = b.stops.map((dx) => dx * b.heading),
    k = b.end ? ahead.indexOf(Math.min(...ahead)) : ahead.findIndex((u) => u > 0);
  return k < 0 ? null : { k, u: ahead[k] };
}
// Blocks that serve a quay where it can happen, by the crane of that quay
const sites = ({ G, traffic }) =>
  G.cranes.flatMap(({ block: b }, i) => {
    const bay = traffic.cranes[i] && !b.cargo && bayOf(b),
      at = bay && b.bays.findIndex((x) => Math.abs(x - b.x - b.stops[bay.k]) < 1);
    return bay && !isCold(b, at) ? [{ id: i, name: b.name.trim() }] : [];
  });
// The fall of the container at the top of the first row, pushed by the load of the crane: over(time) are
// the metres from the lane to the middle of that load
function fallOf(work, { u, over, T }) {
  const { angle } = work.at(u, 0),
    size = [long, box.height, box.width],
    at = (w, y) => {
      const { x, z } = work.at(u, w);
      return [x, y, z];
    };
  return tumble({
    boxes: [{ size, at: at(row(0), stacked), angle, mass }],
    fixed: [0, 1].map((k) => ({
      ...{ size: [long, 2 * tier, box.width], angle },
      at: at(row(k), floor + tier),
    })),
    movers: [
      {
        ...{ size, until: T + 9 },
        at(time) {
          const [x, y, z] = at(over(time), stacked + up);
          return { x, y, z, angle: angle + 0.02 };
        },
      },
    ],
    ...{ floor, from: T, most: 9 },
  });
}
// Circles on the ground round the wheels of the crane, when it is u metres ahead
const wheels = (b, u) =>
  [-6, 6.6 + 3 * b.rows].flatMap((w) =>
    [-7.4, 7.4].flatMap((d) => [-2, -0.7, 0.7, 2].map((e) => [u + d + e, w, 0.75])),
  );
// The same along a container
const along = (u, w, r) => [-5, -2.5, 0, 2.5, 5].map((d) => [u + d, w, r]);

// What the two people of the van do and what the crane does in between. They go in when the power is
// cut, and are out again before the crane moves. Gives their steps, the hours at which each thing is
// done and the keys of the crane, for track(): metres `ahead`, `over` the stacks and `height`.
function response(world, { work, b, bay, stops, van, lies, off, over, go, mends }) {
  const { point } = work,
    parked = van.at(van.to),
    doors = [1.55, -1.55].map((side) => [
      parked.x - 1.1 * Math.cos(parked.angle) + side * Math.sin(parked.angle),
      parked.z + 1.1 * Math.sin(parked.angle) + side * Math.cos(parked.angle),
    ]),
    [, aside] = work.from(parked),
    // End of the lane of the block, where they come from without a transfer area
    [exit] = b.end ? [0] : work.from(b.at(b.exit.u, b.lane)),
    out = Math.sign(exit),
    edge = exit - (b.end ? 0 : out * (b.exit.road.width / 2 + 7)),
    near = Math.sign(aside),
    waits = b.end
      ? [-1, 1].map((d) => [-9, aside + d])
      : [
          [edge, 3.8 * near],
          [edge + out, 5 * near],
        ],
    // From there, round the wheels of the crane or by the lane
    way = b.end
      ? [
          [5.4, -7.1],
          [12.7, -7.1],
          [12.7, -4.3],
        ]
      : [[edge - 4 * out, -0.6]],
    // Where the container is left, and when it is off the ground
    goal = b.end ? [0, 6.2] : [lies, 3.97],
    lying = { until: Infinity, from: Infinity },
    round = walking(world, stops, [["van", van.at]], (time) =>
      [
        ...wheels(b, bay.u),
        ...(time < lying.until ? along(lies, off, 1.7) : []),
        ...(time > lying.from ? along(...goal, 1.7) : []),
        // The container that a shuttle may have left there
        ...(b.end ? along(0, 0, 1.6) : []),
      ].map(([u, w, r]) => [...point(u, w), r]),
    ),
    plans = [[], []],
    walk = (k) => person(van.to + 5 + 3 * k, doors[k], plans[k], round),
    // Adds steps, { at, … }, to what each one does and gives the hour at which both have got to their last
    // place
    both = (...lists) => {
      for (const [k, steps] of lists.entries())
        plans[k].push(...steps.map(({ at, ...o }) => ({ to: point(...at), ...o })));
      return Math.max(...[0, 1].map((k) => walk(k).hours.at(-1)));
    },
    enter = way.map((at) => ({ at })),
    leave = [...enter].reverse(),
    face = off - half - 0.75, // where they stand beside it
    boxAt = point(lies, off),
    // First one cuts the power, or both close the lane, and they look at the pile and at the crane.
    [u, w] = way[0];
  both([{ at: [u, w], wait: 14, arm: true }], [{ at: [u - 1.1, w + 0.5], wait: 17 }]);
  const cut = walk(0).hours[0] + 10,
    look = { until: cut + 60, look: boxAt };
  const seen =
      8 +
      both(
        [...enter.slice(1), { at: [lies - 4, face - 1.4], ...look }, ...leave, { at: waits[0] }],
        [
          ...enter.slice(1),
          { at: [lies + 3.4, face - 2.2], ...look, arm: true },
          ...leave,
          { at: waits[1] },
        ],
      ),
    // The crane puts its load down, now that there is a place for it, and goes over the container.
    ready = seen + 34,
    hang = half * 2 + floor + sling - under; // its height with the slings tight
  for (const [k, steps] of plans.entries()) steps.at(-1).until = ready + 4 + k;
  // Each one puts two slings, at its end.
  const hook = { wait: 13, arm: true },
    first = plans[0].length + enter.length,
    hooked =
      13 +
      both(
        [
          ...enter,
          { at: [lies - 5.6, face], ...hook, look: point(lies - 5.6, off) },
          { at: [lies - 4.4, face], ...hook, look: point(lies - 5.6, off) },
        ],
        [
          ...enter,
          { at: [lies + 5.6, face], ...hook, look: point(lies + 5.6, off) },
          { at: [lies + 4.4, face], ...hook, look: point(lies + 5.6, off) },
        ],
      ),
    slings = [0, 1].flatMap((k) => [0, 1].map((n) => walk(k).hours[first + n] + 11)),
    clear = 6 + both([...leave, { at: waits[0] }], [...leave, { at: waits[1] }]),
    lifted = clear + 3,
    down = clear + (b.end ? 44 : 26);
  Object.assign(lying, { until: lifted, from: down });
  // They take the slings off where it is left, and put cones around it.
  const [a, v] = goal,
    side = b.end ? v + half + 0.8 : v - half - 0.8,
    last = plans[0].length,
    cones = b.end
      ? [
          [a - 6.9, v - 1.7],
          [a - 6.9, v + 1.7],
          [a, v + 2.2],
          [a + 5, v + 2.2],
        ]
      : [
          [a - 6.6, v - 1.7],
          [a - 2.2, v - 1.7],
          [a + 2.2, v - 1.7],
          [a + 6.6, v - 1.7],
        ];
  for (const steps of plans) steps.at(-1).until = down + 4;
  const to = b.end ? [] : enter,
    off3 = (k) => [
      ...to,
      { at: [a + (k ? 5.4 : -5.4), side], ...hook, look: point(a, v) },
      { at: [a + (k ? 3.9 : -3.9), side], ...hook, look: point(a, v) },
    ],
    puts = (k) =>
      cones.slice(2 * k, 2 * k + 2).map(([p, q]) => ({
        at: [p, b.end ? q + 0.6 : q - 0.6],
        wait: 3,
      })),
    free = both(off3(0), off3(1)) + 14,
    offs = [0, 1].flatMap((k) => [0, 1].map((n) => walk(k).hours[last + to.length + n] + 10));
  const back = b.end ? [] : leave,
    done = both([...puts(0), ...back, { at: waits[0] }], [...puts(1), ...back, { at: waits[1] }]),
    coned = [0, 1].flatMap((k) => [0, 1].map((n) => walk(k).hours[last + to.length + 2 + n] + 1.5)),
    // The empty crane goes back to where it waits, and it moves along the block once nobody is under it.
    home = Math.max(free, b.end ? 0 : done) + 6,
    leaves = Math.max(home + 8, done + 6),
    { keep } = b,
    fixed = home + mends,
    lift = b.end ? 3.2 : 1.1; // metres of the container over the ground on its way
  return {
    people: [walk(0), walk(1)],
    hours: { cut, seen, hooked, lifted, down, fixed, done, slings, offs },
    cones: cones.map((at, i) => {
      const [x, z] = point(...at);
      return { kind: "cone", x, z, from: coned[i] };
    }),
    goal,
    ahead: [
      [seen + 16, bay.u],
      [seen + 22, lies],
      ...(b.end
        ? [
            [clear + 12, lies],
            [clear + 30, a],
          ]
        : []),
      [leaves, a],
      [leaves + 14, keep.bay * bay.u],
    ],
    over: [
      [go, row(1)],
      ...over,
      [seen, over.at(-1)[1]],
      [seen + 3, row(0)],
      [seen + 14, row(0)],
      [seen + 22, off],
      ...(b.end
        ? [
            [clear + 24, off],
            [clear + 32, v],
          ]
        : [
            [clear + 11, off],
            [clear + 15, v],
          ]),
      [home + 2, v],
      [home + 14, keep.row * row(0)],
    ],
    height: [
      [go - pushes, stacked],
      [go + 0.7, stacked + up],
      [seen + 3, stacked + up],
      [seen + 7, stacked],
      [seen + 9, stacked],
      [seen + 17, high],
      [seen + 20, high],
      [ready, hang - 0.3],
      [clear, hang - 0.3],
      [lifted, hang],
      [clear + 12, hang + lift],
      [down - 12, hang + lift],
      [down, hang],
      [down + 2, hang - 0.3],
      [home - 6, hang - 0.3],
      [home + (keep.high ? 6 : 2), keep.high ?? high],
    ],
    holds: [seen + 8, leaves + 14],
  };
}

export const toppled = {
  key: "pile",
  title: () => t("Cae un contenedor en el patio"),
  times: [
    lasting("comes", () => t("Mantenimiento en"), [5, 10, 20, 30], 4),
    lasting("mends", () => t("Revisión de la grúa"), [5, 15, 30, 60], 1),
  ],
  first(world, now) {
    const own = new Set(sites(world).map((s) => s.id));
    return busiest(world, now).filter((id) => own.has(id));
  },
  places(world) {
    const list = sites(world);
    return list.length ? { list } : { list, why: t("Hace falta un bloque que sirva a un muelle") };
  },
  make(world, id, now, { comes, mends = 26 } = {}) {
    const { G, traffic } = world,
      lane = traffic.cranes[id],
      { block: b, ship, x: u } = G.cranes[id],
      quay = quayOf(G, ship),
      work = workOf(b),
      { point } = work,
      bay = bayOf(b),
      name = `yard ${id}`,
      { angle } = work.at(0, 0),
      // Seconds from an hour to the clock of the crane
      clock = lane.phase - lane.delay,
      second = begins + lifts + pushes + hits,
      // Bodies on the ground where its vehicles come, that nobody goes into
      list = (
        b.end
          ? [-1, 2.8, 6.6, 10.4, 14.2, 18, 21.8].map((w) => [[-9.5, -4.5, 0.5, 5.5], w])
          : [0, 13, 26, 39].map((a) => [[-6, -2, 2, 6].map((v) => bay.u + a + v), 0])
      ).map(([us, w]) => [...us.flatMap((v) => point(v, w)), 2]);
    let stops,
      begin,
      tries = 0;
    const span = {
        at: second - clock + lane.phase,
        ...{ before: 900, after: 3600 + (comes ?? 0) + mends },
      },
      T = busyPair(world, id, now, span, (hour) => {
        // Each visit to a bay undoes the one before: it has to be one that brings it nearer to the lane.
        const visits = (Math.floor((hour + clock) / 300) - bay.k) / nearOf(b.stops);
        if (visits % 2 !== 1) return false;
        begin = hour - second + begins;
        const first = [[name, { cut: begin + 66, soft: 0.5 }]];
        stops = null;
        for (const free of [roadway(quay, u), undefined])
          for (const early of [0, 45, 90])
            stops ??= jam(world, {
              ...{ at: hour - early, first, free },
              // A shuttle that is on its way has time to leave its container.
              walls: [{ list, from: hour + (b.end ? 60 : 0) }],
            });
        return stops || ++tries > 1;
      });
    if (!stops) return null;

    // How the crane pushes: its trolley sets off when the load is still low.
    const go = begin + lifts + pushes,
      over = [[go + 4, row(1) - (b.end ? 2.4 : 3)]],
      fall = fallOf(work, { u: bay.u, over: track([[go, row(1)], ...over]), T }),
      rest = fall.at(0, fall.ends),
      [lies, off] = work.from(rest),
      van = inTime(
        (leaves) =>
          toYard(world, {
            ...{ quay, stops, kind: "van", u, leaves },
            far: [130, 150, 170, 190, 110, 220, 250, 90],
            doors: b.end
              ? intoTransfer(b, [18.6, 12.4])
              : besideExit(b, [9, 13, 18, 24, 30, -9, -13]),
          }),
        Math.ceil(T + 60),
        comes && T + comes,
      );
    if (!van) return null;
    const plan = response(world, { work, b, bay, stops, van, lies, off, over, go, mends }),
      { hours } = plan,
      { cut: resumes } = stops.get(name),
      earliest = Math.min(T, ...[...stops.values()].map((s) => s.cut)),
      delay =
        300 *
        Math.ceil(
          Math.max(
            hours.fixed + 8 - resumes,
            plan.holds[1] - resumes,
            (b.end ? 0 : hours.done + 6) - earliest,
          ) / 300,
        ),
      ends = resumes + delay,
      window = [T - 120, ends + 300];

    // The crane, from when it lifts that container until it is back at rest. The rest of the time it works
    // as always, and its container is the one of the incident.
    const [ahead, across, height] = ["ahead", "over", "height"].map((k) => track(plan[k])),
      [released, home] = plan.holds,
      yard = (time) => {
        const usual = laneRtg(
            ownHour(stops.get(name), delay, time) + clock,
            b.stops,
            lane,
            b.reach,
            b.keep,
          ),
          moved = usual.moved.map((m, k) => (k === bay.k ? { ...m, hidden: true } : m));
        if (time < begin + lifts || time > home) return { ...usual, moved };
        return {
          ...{ ...usual, moved, dx: b.heading * ahead(time) },
          ...{ trolley: across(time), height: height(time) },
          locked: time < released || (time > hours.hooked && time < hours.down),
        };
      },
      lanes = lanesAt(world, stops, delay, { [id]: (time) => ({ yard: yard(time) }) }),
      flat = upright(angle),
      // Pose of a container of the bay, that looks as the block does
      stand = (a, w, y) => {
        const { x, z } = work.at(a, w);
        return { x, y, z, q: flat };
      },
      // The one that the crane moves
      load = (time) => {
        if (time >= begin + 25 && time < released) {
          const { dx, trolley, height: y } = yard(time);
          return stand(dx * b.heading, trolley, y);
        }
        return stand(bay.u, row(time < T ? 1 : 0), stacked);
      },
      // And the one that falls. When it hangs it turns until it is in line with the spreader.
      [front] = axesOf(rest.q),
      askew = Math.atan(Math.tan(Math.atan2(-front[2], front[0]) - angle)),
      straight = track([
        [hours.lifted, 0],
        [hours.lifted + 6, 1],
      ]),
      fallen = (time) => {
        if (time < T) return stand(bay.u, row(0), stacked);
        if (time < hours.lifted) return fall.at(0, time);
        const at = Math.min(time, hours.down),
          { x, z } = work.at(ahead(at), across(at));
        return {
          ...{ x, z, y: height(at) + under - sling - half },
          q: after(upright(-askew * straight(time)), rest.q),
        };
      },
      pile = piles.slice(0, b.rows).flatMap((n, k) =>
        Array.from({ length: n }, (_, l) => {
          const pose = stand(bay.u, row(k), stacked + (l - 2) * tier);
          return {
            feet: 40,
            color: plain[Math.floor(noise("pile", id, k, l) * plain.length)],
            at: () => pose,
          };
        }),
      );
    // The slings, from each end of the spreader to the upper corners of the container
    const slings = hours.slings.map((from, i) => ({
      ...{ wide: 0.07, color: 0xe0b23a },
      at(time) {
        if (time < from || time >= hours.offs[i]) return null;
        const { x, y, z, q } = fallen(time),
          [d, e] = [i < 2 ? -1 : 1, i % 2 ? 1 : -1],
          { angle: turn, ...head } = work.at(ahead(time) + d * 5.8, across(time) + e * 1.06),
          top = cornersOf({ p: [x, y, z], half: [long / 2, box.height / 2, half], axes: axesOf(q) })
            .filter((p) => p[1] > y)
            .map((p) => [Math.hypot(p[0] - head.x, p[2] - head.z), p])
            .sort((p, q) => p[0] - q[0]);
        return [[head.x, height(time) + under, head.z], top[0][1]];
      },
    }));
    const usual = quayEffect(world, stops, delay, T),
      hit = fall.hits[0],
      machine = (d, w, y) => (time) => {
        const { x, z } = work.at(yard(time).dx * b.heading + d, w);
        return [x, y, z];
      },
      vehicles = [{ kind: "van", at: van.at }],
      wide = 3 * b.rows + 11;
    return {
      at: T,
      window,
      delay,
      stops,
      lane: lanes,
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", van.from],
        ["clearing", hours.lifted],
        ["normal", ends],
      ],
      marks: [
        [T, t("La carga golpea la pila")],
        [van.to, t("Llega mantenimiento")],
        [hours.cut, b.mode === "auto" ? t("Corriente cortada") : t("Zona cerrada")],
        [hours.hooked, t("Contenedor enganchado")],
        [hours.down, t("Contenedor apartado")],
        [hours.fixed, t("Grúa revisada")],
        [ends, t("Vuelve a trabajar")],
      ],
      vehicles,
      people: plan.people,
      props: plan.cones,
      rods: slings,
      boxes: [
        { feet: 40, color, at: fallen, dented: hit.t, deep: dent(hit, mass) },
        { feet: 40, color: 0xa9762f, at: load },
        ...pile,
      ],
      dust: [-4, 4].map((d) => ({
        ...{ t: hit.t, speed: hit.speed },
        x: hit.x + d * Math.cos(angle),
        z: hit.z - d * Math.sin(angle),
      })),
      hides: { rest: [{ ...work.at(bay.u, wide / 2 - 4.5), long: 13, wide }] },
      beacons: [{ block: b, at: machine, from: T, to: ends }],
      lamps: flashing("van", vehicles[0], van.from),
      effect(time) {
        const all = usual(time);
        return figures({ ...all, cranes: all.cranes + (time >= T && time < ends ? 1 : 0) });
      },
      scope: t("Movimientos por hora del barco"),
      rate: shipRate(world, lane.berth, stops, delay, window),
      views: viewsOf(work, b, bay, yard),
    };
  },
};
// Its cameras: from the street or along the lane, from over or beside the pile and from the trolley
function viewsOf(work, b, bay, yard) {
  const shot = (eye, look) => {
    const at = ([u, w, y]) => {
      const { x, z } = work.at(u, w);
      return [x, y, z];
    };
    return { eye: at(eye), look: at(look) };
  };
  return [
    {
      ...{ key: "wide", name: t("General"), icon: "wide" },
      at: () =>
        b.end ? shot([-30, -17, 23], [9, 7, 2]) : shot([bay.u + 46, -30, 25], [bay.u - 4, 5, 3]),
    },
    {
      ...{ key: "near", name: t("De cerca"), icon: "near" },
      at: () =>
        b.end
          ? // Over the vehicles that come to the transfer area
            shot([0, 1.5, 17], [14.5, 4.3, 2])
          : shot([bay.u + 21, -8.5, 7.5], [bay.u - 3, 5, 3.4]),
    },
    {
      ...{ key: "cab", name: t("Cabina"), icon: "cab", tied: true },
      at(time) {
        const { dx, trolley } = yard(time),
          a = dx * b.heading;
        return shot([a, trolley - 6.5, 16.5], [a, trolley + 0.6, 1.5]);
      },
    },
  ];
}
