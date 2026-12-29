// A train that does not brake in time and goes through the buffers at the end of its track. The cranes put
// down what they have and wait, the place is closed with cones, an engine takes away the wagons that are
// on the rails and the work goes on with that track closed.
import { t } from "../../i18n/index.js";
import { smooth, within } from "../motion.js";
import { along, inSight, moveSeconds, railCrane, trainPeriod } from "../rail.ts";
import { yardCrane, yardEngine, yardMoves, yardTrains } from "../railyard.ts";
import { toYard } from "./block.js";
import { figures, lasting, rate } from "./common.js";
import { crash, lineOf } from "./crash.js";
import { ownHour, timeOf, waits } from "./hours.js";
import { person } from "./people.js";
import { flashing, inTime, toDoors, walking } from "./response.js";

const soft = 1, // seconds that a crane takes to stop
  rust = 0x7a3b2e,
  plain = [0x2f6f9e, 0xa9762f, 0x5f737d, 0x8c4a35, 0x3f6b57, 0x7d8a90],
  free = 4.8, // metres to the side of a track that the wagons need, up to what is on the next one
  pulls = 5; // m/s of the engine that takes the wagons away
// Side of a track, along Z, to which its wagons may go: that of the path between two tracks of a yard
// or, in a terminal of a few tracks, that of the next one, which is empty then. Zero without any.
function sideOf(r, k) {
  if (!r.yard) return k + 1 < r.tracks || r.tracks === 1 ? -1 : 1;
  const far = (j) => (j < 0 || j >= r.tracks ? 0 : Math.abs(r.trackZ[j] - r.trackZ[k]) - 1.5);
  return far(k + 1) > free ? -1 : far(k - 1) > free ? 1 : 0;
}
// Street that goes by the heads of the tracks, as { road, edge }: `edge` are the metres from the first
// track to where the ground of the trains ends. Null without one
function streetOf({ rail: r, roads }) {
  const edge = r.yard ? 30.2 : 22.5,
    z = r.trackZ[0] + edge,
    [road] = roads.h
      .filter((h) => {
        const from = h.at - h.width / 2 - z,
          [a, b] = [r.end + r.dir * 2, r.end + r.dir * 30].map((x) => x > h.lo + 8 && x < h.hi - 8);
        return from > -1 && from < 24 && a && b;
      })
      .sort((a, b) => a.at - b.at);
  return road ? { road, edge } : null;
}
// The next train of each track that brings containers and whose wagons can go to one side: turn by turn
// from the hour `now`, as many as `count`
function arrivals(r, now, count) {
  const line = lineOf(r),
    list = [],
    from = Math.ceil((now + 300 - line.stops(0)) / (line.stops(1) - line.stops(0)));
  for (let turn = from; turn < from + count; turn++) {
    const k = line.trackOf(turn),
      [first, second] = line.parts(turn);
    // On few tracks, those of odd number come without containers.
    if (!sideOf(r, k) || (!r.yard && turn % 2)) continue;
    if (first.loads.length && second.loads.length) list.push({ turn, k });
  }
  return list;
}
const sites = (G, now) => {
  if (!G.rail || !streetOf(G)) return [];
  const seen = new Map();
  for (const { turn, k } of arrivals(G.rail, now, 6 * G.rail.tracks))
    if (!seen.has(k)) seen.set(k, turn);
  return [...seen.keys()];
};
// Hours at which the cranes let go of each container from one hour to another one, as [crane, hour]
function liftsOf(r, from, to) {
  const list = [];
  if (r.yard) {
    const { period } = r.yard;
    for (let p = Math.floor(from / period) - 1; p <= to / period; p++)
      for (const { at, crane } of yardMoves(r, p)) list.push([crane, at]);
  } else {
    const period = trainPeriod(r);
    for (let p = Math.floor(from / period); p <= to / period; p++)
      for (let m = 0; m < r.wagons; m++) list.push([0, p * period + m * moveSeconds + 73.5]);
  }
  return list.filter(([, at]) => at > from && at <= to).sort((a, b) => a[1] - b[1]);
}
// Hour from `after` on at which crane j has nothing on its hook and is up again
export function lands(r, j, after) {
  const crane = (time) => (r.yard ? yardCrane(r, j, time) : railCrane(r, time));
  let at = after;
  while (crane(at).locked) at += 0.5;
  return at === after ? at : at + 12;
}

export const runaway = {
  key: "train",
  title: () => t("Un tren no frena"),
  first: ({ G }, now) => sites(G, now),
  places({ G }) {
    const list = sites(G, 0)
      .sort((a, b) => a - b)
      .map((k) => ({ id: k, name: t("Vía {n}", { n: k + 1 }) }));
    return list.length
      ? { list }
      : { list, why: t("Hace falta una terminal de tren con una calle al lado") };
  },
  times: [lasting("comes", () => t("Bomberos en"), [5, 10, 20, 30], 5)],
  make(world, id, now, { comes: asked } = {}) {
    const { G } = world,
      r = G.rail,
      line = lineOf(r),
      { turn } = arrivals(r, now, 6 * r.tracks).find(({ k }) => k === id) ?? {};
    if (turn === undefined) return null;
    const side = sideOf(r, id),
      hour = line.stops(turn),
      // Whether there is a train on a track when it comes
      busy = (k) => r.yard && yardTrains(r, hour).some((n) => n.track === k && !n.shift),
      other = r.trackZ[id + side] === undefined ? null : r.trackZ[id] - r.trackZ[id + side],
      beside = busy(id + side)
        ? [{ w: -Math.abs(other), wide: 2.9, high: 4, from: r.yard.first, to: 124 }]
        : // The stack, next to the first track of a few
          r.yard || id
          ? []
          : [{ w: -(r.rows.at(-1) - r.trackZ[0]), wide: 2.44, high: 5, from: 44, to: 164 }],
      wreck = crash(r, turn, side, beside),
      { T, at, nose } = wreck,
      begins = T - 120;

    // Those who come: a van of the terminal and the fire brigade, by the street next to the heads of the
    // tracks. They stop in front of those heads, some metres from the train, or where the street ends.
    const { road, edge } = streetOf(G),
      ground = (u, v) => [r.end + r.dir * u, r.trackZ[0] + v],
      deep = r.trackZ[id] - r.trackZ[0],
      // By the street from both sides, in its lane until 24 m before the turn, or straight from the last
      // corner to it when that corner is nearer
      by = (u, rest) =>
        [24, 0].flatMap((before) =>
          [1, -1].map((d) => {
            const [x] = ground(u, 0),
              off = road.width / 4;
            return {
              ...{ on: [x - d * before, road.at], h: [d, 0], off },
              rest: [
                ...(before ? [[x - d * before, road.at + d * off]] : []),
                ground(u, edge - 2),
                ...rest.map(([x, v, soft]) => [...ground(x, v), soft]),
              ],
            };
          }),
        ),
      doors = (u, near) => [
        ...(r.yard && deep < -14
          ? by(5, [
              [5, 14.5],
              [near, 5],
              [near, deep + 10.5],
            ])
          : []),
        ...by(r.yard ? 5 : u, [
          [((r.yard ? 5 : u) + u) / 2, 19],
          [u, 15],
          [u, 11],
        ]),
      ],
      stands = r.yard ? { van: [1, -6.2], engine: [9.5, -2.4] } : { van: [4], engine: [12] },
      [head] = [ground(0, 11)],
      // The quay that is nearest to there
      [{ quay, u }] = G.quays
        .map((quay) => {
          const p = within(quay.frame, { x: head[0], z: head[1] }),
            u = Math.min(quay.start + quay.length, Math.max(quay.start, p.x));
          return { quay, u, far: Math.hypot(p.x - u, p.z) };
        })
        .sort((a, b) => a.far - b.far),
      stops = new Map(),
      crew = [],
      van = inTime(
        (leaves) =>
          toYard(world, {
            ...{ quay, u, stops, kind: "van", doors: doors(...stands.van), leaves },
            far: [40, 70, 100, 130, 160, 190, 220],
          }),
        Math.ceil(T + 45),
        asked && T + asked - 60,
      );
    if (!van) return null;
    crew.push(["van", van.at]);
    const engine = inTime(
      (leaves) =>
        toDoors(world, {
          ...{ stops, crew, kind: "engine", doors: doors(...stands.engine), leaves },
          streets: G.roads,
        }),
      Math.ceil(T + 60),
      asked && T + asked,
    );
    if (!engine) return null;
    crew.push(["engine", engine.at]);
    const foot = onFoot(world, { ...{ r, id, side, stops, crew, wreck, van, engine } }),
      // The cranes stop when they have put down what they have, and all but the first one go on later. Their
      // trains go at the same hour.
      cranes = r.yard?.cranes ?? 1,
      cuts = Array.from({ length: cranes }, (_, j) => lands(r, j, T + 3)),
      goes = foot.closed + 12, // hour at which the others go on
      delay = r.yard ? Math.ceil(goes - T - 3) : 0,
      stopOf = (j) => ({ cut: cuts[j], soft }),
      // The one of this train has nothing else to do.
      waitOf = (j) => (r.yard && j ? delay : Infinity),
      hourOf = (j, time) =>
        waitOf(j) === Infinity ? ownHour(stopOf(j), 1e9, time) : ownHour(stopOf(j), delay, time);

    // The wagons that are all right go away behind an engine: that of the train, which is at the other end
    // in a yard, or another one that comes for them.
    const last = wreck.shift(wreck.still),
      { track } = line.train(turn, T),
      out = r.yard
        ? r.yard.paths[track].cuts[5] + r.curve.z - r.tunnel + 24
        : Math.abs(r.curve.x - r.end) + r.radius[0] * 1.6 + r.curve.z - r.tunnel + 20,
      tail = r.yard ? 0 : 44 + 14.6 * r.wagons + 11, // of the engine that comes, with the train at rest
      comes = r.yard ? 0 : Math.round((out - tail - last + 40) / pulls),
      pull = Math.ceil(goes + 40 + comes),
      way = Math.round((out - last) / pulls),
      gone = pull + way,
      shift = (time) => wreck.shift(time) + (out - last) * smooth((time - pull) / way),
      held = {
        torn: { track: id, from: T }, // the buffers that the scene leaves out, and since when
        hour: (time, j) =>
          j === undefined
            ? r.yard
              ? ownHour({ cut: T + 3, soft }, delay, time)
              : time
            : hourOf(j, time),
        // For the road trucks: when crane j stops, and when it does what it had to do at an hour
        cut: (j) => cuts[j],
        real: (hour, j) => timeOf(stopOf(j), waitOf(j), hour),
        train: (n, time) =>
          n.turn === turn
            ? {
                ...{ ...n, shift: shift(time), off: wreck.off },
                moving: time < wreck.still || (time > pull && time < gone),
              }
            : n,
      },
      // Without the colours of a company, as the one that comes
      pusher = (time) => {
        const p = yardEngine(r, { turn, track, shift: shift(time) }, { long: 22, bogie: 6 });
        return p && { ...p, y: 0, pitch: 0, roll: 0 };
      },
      rescue = (time) => {
        if (time < pull - 12 - comes || time >= gone) return null;
        const u =
            tail +
            shift(time) +
            (out - tail - last + 40) * (1 - smooth((time - pull + 12 + comes) / comes)),
          [a, b] = [along(r, track, u - 6), along(r, track, u + 6)],
          p = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
        return inSight(r, p.z)
          ? { ...p, y: 0, angle: Math.atan2(a.z - b.z, b.x - a.x), pitch: 0, roll: 0 }
          : null;
      };

    // Hour at which it comes out of the tunnel, where the view of its front waits for it
    let seen = begins;
    while (!wreck.first.at(seen)) seen += 0.1;
    // What it costs
    const window = [begins, gone + 200],
      list = liftsOf(r, begins - 1800, window[1] + 900),
      usual = list.map(([, hour]) => hour),
      real = list.flatMap(([j, hour]) =>
        hour <= cuts[j] ? [hour] : waitOf(j) === Infinity ? [] : [timeOf(stopOf(j), delay, hour)],
      ),
      span = r.yard ? 4 * r.yard.move : 3 * moveSeconds,
      upTo = (hours, time) => hours.filter((h) => h <= time).length,
      [cone] = foot.cones.slice(-1),
      vehicles = [
        ["van", van],
        ["engine", engine],
      ].map(([kind, trip]) => ({
        kind,
        at: (time) => (kind === "engine" && time < trip.from ? null : trip.at(time)),
      })),
      view = (eye, look) => {
        const point = ([u, w, y]) => {
          const [x, z] = at(u, w);
          return [x, y, z];
        };
        return { eye: point(eye), look: point(look) };
      },
      marks = [
        [wreck.brakes, t("El tren no frena a tiempo")],
        [T, t("El tren se lleva la topera")],
        [Math.max(...cuts) + soft, cranes > 1 ? t("Grúas paradas") : t("Grúa parada")],
        [van.to, t("Llega mantenimiento")],
        [engine.to, t("Llegan los bomberos")],
        [cone.from, t("Zona cerrada")],
        ...(r.yard ? [[goes, t("Siguen las demás vías")]] : []),
        [pull, t("Salen los vagones sanos")],
      ].sort((a, b) => a[0] - b[0]);
    return {
      at: T,
      ...{ window, stops, delay, marks, vehicles },
      phases: [
        ["before", begins],
        ["incident", T],
        ["response", van.from],
        ["clearing", pull],
        ["normal", gone],
      ],
      ends: r.yard ? t("Una vía cerrada") : t("Vías cerradas"),
      lane: () => undefined,
      people: foot.people,
      props: [
        ...wreck.pieces.map((p) => ({ ...p, color: rust })),
        { kind: "buffer", at: wreck.buffer },
        ...foot.cones,
      ],
      rods: foot.tape,
      engines: r.yard ? [pusher] : [wreck.engine, rescue],
      boxes: wreck.boxes.map(({ feet, at, hit }, i) => ({
        ...{ feet, at, color: plain[(turn + i) % plain.length] },
        dented: hit && i === 0 ? hit.t : undefined,
      })),
      dust: [
        ...[0, 0.9, 1.8, 2.8].map((s) => {
          const time = T + s,
            [x, z] = at(...nose(time));
          return { t: time, x, z, speed: 4 - s };
        }),
        ...wreck.boxes.flatMap(({ hit }) => (hit ? [{ ...hit, speed: hit.speed + 1 }] : [])),
      ],
      rail: Object.assign(Object.create(r), { held }),
      hides: {},
      lamps: vehicles.flatMap((v, i) => flashing(v.kind, v, [van, engine][i].from)),
      effect(time) {
        const halted = cuts.filter((cut, j) =>
          waitOf(j) === Infinity ? time >= cut + soft : waits(stopOf(j), delay, time),
        ).length;
        return [
          figures({ cranes: halted, vehicles: 0, moves: 0, sails: 0 })[0],
          [time < T ? 0 : wreck.off, t("vagones descarrilados")],
          figures({
            ...{ cranes: 0, vehicles: 0, sails: 0 },
            moves: upTo(usual, time) - upTo(real, time),
          })[2],
          // Where the others do not go on, nobody knows when the next one leaves.
          ...(r.yard ? [[Math.round((time - held.hour(time)) / 60), t("min de retraso")]] : []),
        ];
      },
      scope: t("Movimientos por hora del tren"),
      rate: (time) => [rate(usual, time, span), rate(real, time, span)],
      views: [
        {
          ...{ key: "wide", name: t("General"), icon: "wide" },
          at: () => view([-41, 16, 27], [10, 4 * side, 0]),
        },
        {
          ...{ key: "near", name: t("De cerca"), icon: "near" },
          at: () => view([-15, 9, 13], [14, 0, 1]),
        },
        {
          ...{
            key: "cab",
            name: r.yard ? t("Desde el tren") : t("Cabina"),
            icon: "cab",
            tied: true,
          },
          at(time) {
            const p = wreck.first.at(Math.max(time, seen)),
              // It looks to the buffers, against its angle.
              ahead = (d, y) => [p.x - d * Math.cos(p.angle), y, p.z + d * Math.sin(p.angle)];
            return { eye: ahead(wreck.first.long - 0.1, 3.1), look: ahead(40, 1.2) };
          },
        },
      ],
    };
  },
};

// Those who work on foot: two of the van, who close the place with cones and look at the wagons, and three of
// the fire brigade. Gives them, the cones, the tape between those and the hour at which it is closed.
function onFoot(world, { r, id, side, stops, crew, wreck, van, engine }) {
  const { at, still, lies, boxes } = wreck,
    [[nose]] = lies,
    room = r.yard ? 3 : 2.2,
    // Next to a vehicle, some metres ahead of its middle
    door = ({ at: pose, to }, ahead, out) => {
      const { x, z, angle } = pose(to);
      return [
        x - ahead * Math.cos(angle) + out * Math.sin(angle),
        z + ahead * Math.sin(angle) + out * Math.cos(angle),
      ];
    },
    // The buffers of the other tracks, and what is off the rails with its containers
    circles = [
      ...r.trackZ.flatMap((z, k) => (k === id ? [] : [[r.end + r.dir * 0.2, z, 1.65]])),
      ...lies.slice(1).flatMap(([u, w], i) => {
        const [a, b] = lies[i],
          n = Math.ceil((u - a) / 2);
        return Array.from({ length: n }, (_, k) => {
          const f = (k + 0.5) / n;
          return [...at(a + (u - a) * f, b + (w - b) * f), 1.75];
        });
      }),
      ...boxes.flatMap(({ hit, at: pose }) => {
        const { x, z } = pose(still + 20);
        return hit ? [-5, -2.5, 0, 2.5, 5].map((d) => [x + d, z, 2]) : [];
      }),
    ],
    round = walking(world, stops, crew, () => circles),
    // Cones around the front of the train, from the side of the street, which is that of +Z
    spots = [
      [nose + 6, 3.3],
      [nose + 1, 3.3],
      [nose - room, 1.8],
      [nose - room, -1.8],
      [nose + 1, -3.3],
      [nose + 6, -3.3],
    ].map(([u, w]) => at(u, side * w)),
    // Next to the wagons they stand on the side to which these have gone, where there is room.
    [one, two, ...brigade] = [
      [van, 1.1, 1.55, [...spots.map((to) => ({ to, wait: 3 })), [nose - 1, side * -4.6, 11]]],
      [van, 1.1, -1.55, [[nose + 9, 3.4, 22, true]]],
      [engine, 2.4, 1.7, [[nose + 13, 3.5, 24]]],
      [engine, 1.2, -1.7, [[nose - 1, 4.6, 11, true]]],
      [engine, 0, 1.7, [[nose + 5, -4.4, 11]]],
    ].map(([car, ahead, out, list], k) =>
      person(
        car.to + 4 + 2.5 * k,
        door(car, ahead, out),
        list.map((o) =>
          o.to
            ? o
            : {
                ...{ to: at(o[0], o[1]), look: at(nose + o[2], 0) },
                ...{ until: Number.MAX_VALUE, arm: Boolean(o[3]) },
              },
        ),
        round,
      ),
    ),
    cones = spots.map(([x, z], i) => ({ kind: "cone", x, z, from: one.hours[i] + 1.5 })),
    tape = cones.slice(1).map((q, i) => ({
      ...{ kind: "tape", wide: 1, color: 0xffffff },
      at: (time) => (time >= q.from ? [cones[i], q].map(({ x, z }) => [x, 0.76, z]) : null),
    }));
  return {
    people: [one, two, ...brigade.map((o) => ({ ...o, vest: 0xc59a50 }))],
    ...{ cones, tape, closed: cones.at(-1).from },
  };
}
