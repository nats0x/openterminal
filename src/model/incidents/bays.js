// A shuttle of the exchange that goes into a bay with its container too low and runs into the trailer that
// waits there, with its driver in the safety cabin. The exchange stops: a van comes, the shuttle lifts its
// load and goes out, the truck leaves empty, the shuttle is checked and the work goes on from where it was.
import { t } from "../../i18n/index.js";
import { craneAt, driverAt, heights, period, shuttleAt, truckAt } from "../exchange.js";
import { spots } from "../gates.js";
import { exchangeMate, exchangeUnit } from "../history.ts";
import { smooth } from "../motion.js";
import { lines, unitText } from "../sim.js";
import { exchangeFeet, sizeOf } from "../sizes.js";
import { bodies } from "../traffic.js";
import { lasting, rate } from "./common.js";
import { ownHour, timeOf, track, waits } from "./hours.js";
import { person } from "./people.js";
import { arrive, crowdWith, flashing, go, inTime, inWay, walking } from "./response.js";
import { meet } from "./road.js";

const never = 1e9, // seconds of a stop that has no end yet
  reach = 12.6, // metres between the middle of the truck and that of the shuttle when they touch
  soft = 0.6, // half of the seconds that both take to stop
  aside = 9, // metres along the aisle from the bay to the van
  looking = 480, // seconds from the crash until the shuttle may move again
  checking = 110, // and from then until the truck goes
  leaving = 170; // that the van needs to be away before the next truck comes
// Remainder from 0 to k - 1, also when n is negative
const mod = (n, k) => ((n % k) + k) % k;

// Bays where a shuttle takes a container to a truck, as { id, bay } with the number of the truck
const served = ({ exchange }) =>
  (exchange?.trucks ?? [])
    .flatMap(({ brings, bay }, id) => (brings ? [] : [{ id, bay }]))
    .sort((a, b) => a.bay - b.bay);
// The container that the shuttle takes to the truck `id` on its turn `k`, as hookOf() gives it, with the hour
// `at` which it would give it
function givenTo({ exchange: { cranes, lap, loads, trucks } }, id, k) {
  const truck = trucks[id],
    into = truck.start + truck.called + k * period,
    load = loads.find((o) => o.to === truck),
    turn = Math.ceil((into - load.given) / period),
    own = turn * (period / lap) + load.n,
    n = exchangeUnit(own, load.crane),
    feet = exchangeFeet(cranes[load.crane].block, own),
    mate = feet === 20 ? exchangeMate(own, load.crane) : undefined;
  return {
    ...{ at: turn * period + load.given, unit: unitText(n, mate), line: lines[n % 8] },
    size: sizeOf(feet, mate !== undefined),
  };
}
// Hour from `after` on at which the shuttle that has not crashed may wait: where it has just stopped
// anyway, at a block or at the place where it waits for its next truck
function rests({ steps, start }, after) {
  for (let h = Math.ceil(after); ; h++) {
    const s = mod(h - start, period),
      o = steps.find((q) => q.from <= s && q.to > s);
    if (o.still && o.y0 === o.y1) return h;
  }
}
// The same for the crane of block i, with its hook up and empty, when the shuttles stop at the hours
// `cuts`. It begins a lap when the first of them has left its block, has the container of the other one
// ready when that comes, and goes about on its own once it has gone. Null when there is none in a lap.
function settles(yard, i, cuts, after) {
  const { lap } = yard,
    { start, block } = yard.cranes[i],
    other = yard.shuttles[1 - i],
    up = (block.keep.high ?? 11) - 0.1; // height of its hook
  for (let h = Math.ceil(after); h < after + lap; h++) {
    const { height, locked, away, part } = craneAt(yard, i, h),
      begun = start + lap * Math.floor((h - start) / lap),
      // Hour of this lap at which the other shuttle does something
      hour = (key) => begun + mod(other.start + other.laps[0][key] - begun, lap);
    if (away || locked || height < up || begun > cuts[i]) continue;
    if (hour("there") <= cuts[1 - i] && part < 1) continue;
    if (hour("home") > h || hour("home") <= cuts[1 - i]) return h;
  }
  return null;
}
// Hour from `after` on at which a truck may wait: in its bay with its driver in the cabin, or out of the
// terminal
function parks({ start, parked, free, leaves, exit }, after) {
  for (let h = Math.ceil(after); ; h++) {
    const s = mod(h - start, period);
    if ((s > parked + 9 && s < free) || s > leaves + exit) return h;
  }
}
// Whether something with the pose at(t) touches nobody of a crowd for some seconds
function clear(crowd, at, from, to) {
  let sound = true;
  for (let time = from; sound && time < to; time += 0.5) {
    const p = at(time);
    crowd(time, (x, z, list) => {
      if (sound && p && Math.abs(p.x - x) + Math.abs(p.z - z) < 52)
        sound = !meet(bodies(p), list());
    });
  }
  return sound;
}
// Ways of the van from the city to the aisle, past the bay at v, and back through a lane of the gate
const ways = ({ G }, yard, v) => {
  const { gate } = G,
    p = (u, w) => Object.values(yard.at(u, w)),
    end = v - aside;
  return {
    comes(n, lane) {
      if (G.gates[n] !== gate) return null;
      const before = gate.avenue(1, lane),
        x = gate.lane(1, lane);
      return [
        [before[0], G.city - 60],
        before,
        [x, gate.portal - 62, 30],
        [x, gate.portal + 56],
        p(spots.down, 56),
        p(spots.down, end),
      ];
    },
    goes(lane) {
      const after = gate.avenue(-1, lane),
        x = gate.lane(-1, lane);
      return [
        p(spots.down, end),
        p(spots.down, end - 14),
        p(spots.up, end - 14),
        p(spots.up, 44),
        [x, gate.portal + 44],
        [x, gate.portal - 62, 30],
        after,
        [after[0], G.city - 60],
      ];
    },
  };
};

export const rammed = {
  key: "bay",
  title: () => t("Chocan un shuttle y un camión"),
  times: [
    lasting("comes", () => t("Mantenimiento en"), [5, 10, 20, 30], 5),
    lasting("mends", () => t("Revisión del shuttle"), [5, 15, 30, 60], 2),
  ],
  loads({ traffic }, id, now) {
    const { start, called } = traffic.exchange.trucks[id],
      first = Math.ceil((now - 1800 - start - called) / period);
    return Array.from({ length: 12 }, (_, i) => ({
      ...givenTo(traffic, id, first + i),
      from: start + called + (first + i) * period - 121,
    }));
  },
  first: ({ traffic }) => served(traffic).map(({ id }) => id),
  places({ traffic }) {
    const list = served(traffic).map(({ id, bay }) => ({
      id,
      name: t("Bahía {n}", { n: bay + 1 }),
    }));
    return list.length
      ? { list }
      : { list, why: t("Hace falta una puerta con intercambio de shuttles") };
  },
  make(world, id, now, { comes: asked, mends = 0 } = {}) {
    const { G, traffic } = world,
      yard = traffic.exchange,
      truck = yard.trucks[id],
      { shuttle: i } = truck,
      v = yard.bays[truck.bay],
      calls = truck.start + truck.called,
      round = period * Math.ceil((now + 120 - calls) / period),
      { unit } = givenTo(traffic, id, round / period),
      begins = truck.start + round, // hour at which the truck has come from the city
      into = calls + round, // and at which the shuttle goes into the exchange
      stand = truckAt(truck, into),
      far = (hour) => yard.d * (shuttleAt(yard, i, hour).x - stand.x);
    let T = into;
    while (far(T) > reach || Math.abs(shuttleAt(yard, i, T).z - stand.z) > 0.2) T += 0.02;
    // It goes back along its way until it is past the first bay.
    let out = T;
    while (out > into && shuttleAt(yard, i, out).z < yard.at(0, yard.bays[0] + 14).z) out -= 0.1;
    const cut = T + soft,
      pushed = far(T) - far(cut), // metres that the truck goes forwards with it
      cuts = [0, 1].map((n) => (n === i ? T : rests(yard.shuttles[n], T + 1))),
      blocks = [0, 1].map((n) => settles(yard, n, cuts, T));
    if (blocks.includes(null)) return null;
    let delay = never; // until it is known how long the shuttle is out

    // The shuttle lifts its load at the hour `lifts`, goes out and waits there until the work goes on.
    const swung = shuttleAt(yard, i, out).y,
      shuttleOf = (lifts) => {
        const goes = lifts + 6,
          stays = goes + 1.7 * (cut - out),
          hour = (time) =>
            time < goes
              ? ownHour({ cut, soft }, never, time)
              : time < stays
                ? cut + (out - cut) * smooth((time - goes) / (stays - goes))
                : ownHour({ cut: out, soft: 2 }, delay, time),
          high = track([
            [lifts, heights.road],
            [lifts + 5, heights.up],
            [stays, heights.up],
            [stays + 4, swung],
          ]);
        return {
          ...{ cut: T, soft, goes, stays, hour },
          at(time) {
            const p = shuttleAt(yard, i, hour(time));
            if (time > into && time < out + delay - 2) p.y = high(time);
            return p;
          },
        };
      },
      still = shuttleOf(Infinity);
    // The truck goes away empty from where it is at the hour `leaves`, and another one comes to its bay.
    let begun = 0; // seconds of its way out in which it would have gone so far
    while (Math.abs(truck.goes(begun).x - stand.x) < pushed) begun += 0.01;
    const truckOf = (leaves) => ({
        ...{ cut: T, soft: 0.5 },
        hour: (time) => (time < T ? time : time < begins + delay ? T : time - delay),
        at(time) {
          if (time < T) return truckAt(truck, time);
          if (time >= begins + delay) return truckAt(truck, time - delay);
          const u = time - leaves,
            s = begun + (u < 4 ? u ** 2 / 8 : u - 2);
          if (u >= 0) return s < truck.exit ? truck.goes(s) : null;
          const m = time < cut + soft ? far(T) - far(still.hour(time)) : pushed;
          return { ...stand, x: stand.x - yard.d * m };
        },
      }),
      stops = new Map([
        [`shuttle ${i}`, still],
        [`shuttle ${1 - i}`, { cut: cuts[1 - i], soft: 0.5 }],
        ...yard.trucks.map((o, j) => [
          `visit ${j}`,
          j === id ? truckOf(Infinity) : { cut: parks(o, T), soft: 0.5 },
        ]),
        ...blocks.map((hour, n) => [`block ${n}`, { cut: hour, soft: 0.5 }]),
      ]);

    // The van comes from the city when nobody else has to come in.
    const all = Math.max(...[...stops.values()].map((s) => s.cut)),
      way = ways(world, yard, v),
      comes = inTime(
        (leaves) =>
          arrive(world, { kind: "van", leaves, stops }, [{ spot: null, more: 0, path: way.comes }]),
        Math.ceil(Math.max(T + 45, all - 40)),
        asked && T + asked,
      );
    if (!comes) return null;
    const lifts = Math.ceil(Math.max(T + looking, comes.to + 300)),
      moves = shuttleOf(lifts);
    delay = period * Math.max(2, Math.ceil((moves.stays + mends + leaving - begins) / period));
    const checked = begins + delay - leaving;
    stops.set(`shuttle ${i}`, moves);
    const foot = onFoot(world, { yard, v, stops, van: comes, moves, checked }),
      // The others, without the truck, that goes when it finds its way free
      others = crowdWith(world, new Map(stops).set(`visit ${id}`, { cut: T, at: () => null }), [
        ["van", comes.at],
      ]);
    let leaves = Math.ceil(Math.max(moves.stays + checking, foot.past + 10));
    const latest = leaves + period;
    while (leaves < latest && !clear(others, truckOf(leaves).at, leaves, leaves + truck.exit))
      leaves++;
    const last = truckOf(leaves);
    stops.set(`visit ${id}`, last);
    // The van goes home behind it, by the lane with fewer of them.
    const crowd = crowdWith(world, stops);
    let home = null;
    for (let lane = G.gate.lanes - 1; lane >= 0 && !home; lane--)
      home = go(G, way.goes(lane), "van", Math.max(foot.away + 4, leaves), crowd, inWay(G, []));
    if (!home || Math.max(home.to, leaves + truck.exit) > begins + delay - 20) return null;
    const van = {
        kind: "van",
        at: (time) =>
          time < comes.from || time >= home.to ? null : (time < home.from ? comes : home).at(time),
      },
      own = Object.fromEntries(
        [
          ["shuttle", yard.shuttles],
          ["visit", yard.trucks],
          ["block", yard.cranes],
        ].map(([kind, list]) => [kind, list.map((_, j) => stops.get(`${kind} ${j}`))]),
      ),
      hour = (kind, j, time) => own[kind][j].hour?.(time) ?? ownHour(own[kind][j], delay, time),
      exchange = {
        hour,
        shuttle: (j, time) =>
          own.shuttle[j].at?.(time) ?? shuttleAt(yard, j, hour("shuttle", j, time)),
        truck(j, time) {
          const o = own.visit[j];
          return o.at ? o.at(time) : truckAt(yard.trucks[j], hour("visit", j, time));
        },
        driver: (j, time) =>
          j === id && time >= T && time < begins + delay
            ? 1 - smooth((time - leaves + 8) / 5)
            : driverAt(yard.trucks[j], hour("visit", j, time)),
        closed: (time) => time >= T && time < out + delay,
      };

    // What it costs: the containers that the shuttles give to the trucks or take from them. The curve goes
    // by laps that are all alike, or the few seconds between them would leave notches in it.
    const window = [T - 100, out + delay + yard.lap + 30],
      // Rounds of the exchange that count, with the one of the crash in the middle
      rounds = 2 * Math.ceil((window[1] - T + 600) / period) + 1,
      work = yard.shuttles.flatMap(({ laps, start }, n) =>
        laps.flatMap((lap, l) =>
          ["given", "taken"].flatMap((key) =>
            Array.from({ length: rounds }, (_, k) => {
              const middle = Math.floor((T - start) / period),
                from = start + period * (middle + k - (rounds - 1) / 2),
                stop = n === i ? { cut: T } : own.shuttle[n],
                at = from + lap[key],
                even = from + laps[0][key] + l * yard.lap;
              return { at, real: timeOf(stop, delay, at), even: timeOf(stop, delay, even) };
            }),
          ),
        ),
      ),
      even = work.map((w) => w.even),
      always = (work.length / rounds) * (3600 / period),
      count = (key, time) => work.filter((w) => w[key] <= time).length,
      back = out + delay,
      inside = own.visit.filter((o, j) => j === id || truckAt(yard.trucks[j], o.cut)),
      point = (u, w, y) => {
        const { x, z } = yard.at(u, v + w);
        return [x, y, z];
      },
      view = (eye, look) => ({ eye: point(...eye), look: point(...look) }),
      // Once the truck has gone, two cameras leave the bay for the place where the shuttle is checked, from
      // [eye, look] to the same from the shuttle, and they come back with it.
      parked = moves.at(moves.stays + 5),
      by = [yard.d * (parked.x - yard.at(0, v).x), parked.z - yard.at(0, v).z, 0],
      after = (here, there) => (time) => {
        const k = smooth((time - leaves - 8) / 9) * (1 - smooth((time - back - 1) / 9));
        return view(...here.map((p, i) => p.map((x, j) => x + (by[j] + there[i][j] - x) * k)));
      };
    return {
      at: T,
      unit,
      ...{ window, stops, delay, exchange, vehicles: [van], people: foot.people },
      phases: [
        ["before", window[0]],
        ["incident", T],
        ["response", comes.to],
        ["clearing", lifts],
        ["normal", back],
      ],
      marks: [
        [T, t("El shuttle golpea el remolque con el {unit}", { unit })],
        [Math.max(...blocks, cuts[1 - i]) + 1, t("Intercambio parado")],
        [comes.to, t("Llega mantenimiento")],
        [foot.closed, t("Zona cerrada")],
        [moves.goes, t("El shuttle sale de la bahía")],
        [leaves, t("El camión se va vacío")],
        [checked, t("El shuttle queda revisado")],
        [back, t("Vuelve el intercambio")],
      ],
      lane: () => undefined,
      // They open the barriers out of their time.
      passes: [{ at: (time) => (time >= leaves ? last.at(time) : null) }],
      props: [
        ...foot.cones,
        { kind: "shards", ...yard.at(spots.bay + 4.6, v), from: T + 0.2, to: foot.clean },
      ],
      rods: foot.tape,
      lamps: flashing("van", van, comes.from, home.to),
      effect(time) {
        const halted =
            (time >= T && time < back ? 1 : 0) + (waits(own.shuttle[1 - i], delay, time) ? 1 : 0),
          trucks = inside.filter((o) =>
            o === last ? time >= T && time < leaves : waits(o, delay, time),
          ).length,
          moves = count("at", time) - count("real", time);
        return [
          [halted, halted === 1 ? t("shuttle parado") : t("shuttles parados")],
          [trucks, trucks === 1 ? t("camión esperando") : t("camiones esperando")],
          [moves, moves === 1 ? t("movimiento sin hacer") : t("movimientos sin hacer")],
          [Math.round(Math.min(delay, Math.max(0, time - T)) / 60), t("min de retraso")],
        ];
      },
      scope: t("Movimientos por hora del intercambio"),
      rate: (time) => [always, rate(even, time, yard.lap)],
      views: [
        {
          ...{ key: "wide", name: t("General"), icon: "wide", tied: true, afar: true },
          at: after(
            [
              [0, 42, 24],
              [47, -2, 0],
            ],
            [
              [-52, 24, 22],
              [-10, -8, 0],
            ],
          ),
        },
        {
          ...{ key: "near", name: t("De cerca"), icon: "near", tied: true, afar: true },
          at: after(
            [
              [47, 13, 7.5],
              [50.5, 0, 1.6],
            ],
            [
              [-17.4, -6.9, 6],
              [-2.6, -4.8, 1.8],
            ],
          ),
        },
        {
          ...{ key: "cabin", name: t("Cabina de seguridad"), icon: "cab", tied: true },
          at: () => view([37.5, 3.35, 2.1], [52, 0, 2]),
        },
      ],
    };
  },
};

// The two of the van: one closes the front of the bay with cones and opens it later, and the other one
// looks at the rear of the trailer, tells the shuttle when it may go and picks up what has broken. Then
// both check the shuttle out there, until the hour `checked`. Gives them, the cones, the tape between
// those and the hours at which it is all `closed`, the ground is `clean`, both are `past` the trailer
// and `away` in the van.
function onFoot(world, { yard, v, stops, van, moves, checked }) {
  const at = (u, w) => Object.values(yard.at(u, v + w)),
    { x, z, angle } = van.at(van.to),
    // Beside the van, some metres ahead of its middle, on the side of the bays
    door = (ahead) => [x - ahead * Math.cos(angle) + yard.d * 1.55, z + ahead * Math.sin(angle)],
    round = walking(world, stops, [["van", van.at]]),
    spotsOf = [
      [31, -4.7],
      [28.6, -3.3],
      [27.9, 0],
      [28.6, 3.3],
      [31, 4.7],
    ].map(([u, w]) => at(u, w)),
    rear = at(spots.bay + 4.4, 0),
    // The shuttle where it waits, and a place by it
    out = Object.values(moves.at(moves.stays + 5)).slice(1, 3),
    by = (u, w) => [out[0] + yard.d * u, out[1] + w],
    one = [
      ...spotsOf.map((to) => ({ to, wait: 3 })),
      { to: at(27.6, 5.8), until: moves.stays + 40, look: rear },
      ...spotsOf.map((to) => ({ to, wait: 3 })).reverse(),
      { to: at(30, -2.3) },
      { to: at(54.5, -2.4) },
      { to: by(-4.2, -3.5), until: checked - 100, look: out },
      { to: by(-3.2, -8), until: checked, look: out, arm: true },
      { to: at(54.5, -2.4) },
      { to: at(30, -2.3) },
      { to: door(1.1), in: true },
    ],
    two = [
      { to: at(30, -2.3), wait: 1 },
      { to: at(47, -2.4), until: moves.goes - 14, look: rear },
      { to: at(41.5, -2.4), until: moves.stays, look: rear, arm: true },
      { to: at(49.6, -1.4), until: moves.stays + 45, look: rear },
      { to: by(4.2, -3.5), until: checked - 85, look: out },
      { to: by(0.5, -8.6), until: checked, look: out },
      { to: at(54.5, -2.4) },
      { to: at(30, -2.3) },
      { to: door(-0.4), in: true },
    ],
    [first, second] = [
      [1.1, 5, one],
      [-0.4, 7, two],
    ].map(([ahead, later, steps]) => person(van.to + later, door(ahead), steps, round)),
    n = spotsOf.length,
    cones = spotsOf.map(([cx, cz], k) => ({
      ...{ kind: "cone", x: cx, z: cz },
      from: first.hours[k] + 1.5,
      to: first.hours[2 * n - k] + 1.5,
    })),
    tape = cones.slice(1).map((q, k) => {
      const p = cones[k];
      return {
        ...{ kind: "tape", wide: 1, color: 0xffffff },
        at: (time) =>
          time >= Math.max(p.from, q.from) && time < Math.min(p.to, q.to)
            ? [p, q].map((c) => [c.x, 0.76, c.z])
            : null,
      };
    });
  return {
    ...{ people: [first, second], cones, tape },
    closed: cones.at(-1).from,
    clean: moves.stays + 30,
    past: Math.max(first.hours[2 * n + 2], second.hours[4]),
    away: Math.max(first.to, second.to),
  };
}
