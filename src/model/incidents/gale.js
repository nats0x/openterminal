// A squall that goes over the limit of the quay cranes. All the terminal stops, the booms go up and a gust
// throws the top of a pile of empty containers down. Once it has gone by the place is closed with cones,
// the booms come down and the work goes on.
import { t } from "../../i18n/index.js";
import { boomAt, shipsAt } from "../calls.js";
import { smooth } from "../motion.js";
import { noise } from "../noise.js";
import { cycleSeconds, jobAt, stsAt } from "../sim.js";
import { longOf } from "../sizes.js";
import { box } from "../stowage.js";
import { figures, lanesAt, lasting, lifts, quayEffect, rate, shot } from "./common.js";
import { halt } from "./halt.js";
import { ownHour, timeOf, track } from "./hours.js";
import { person } from "./people.js";
import { flashing, walking } from "./response.js";
import { lands } from "./train.js";
import { dent, thuds, tumble } from "./tumble.js";

const limit = 80, // km/h, 22 m/s, from which a quay crane may not work
  // Before the gust and after it: an empty container on a pile slides from some 87 on, at the top of a crane
  steadily = 84,
  worst = 118, // those of the gust, 1.4 times as many
  search = 1200, // seconds after an hour in which it may be that all can stop
  mast = 50, // metres to the anemometer, at the top of a crane
  parks = 20, // seconds that a trolley takes to its place ashore, or from it
  lifting = 240, // and a boom to go up or down, as in calls.js
  long = longOf(40),
  tier = 2.64,
  floor = 0.07, // height of the ground of a zone
  [pitch, row, aisle] = [12.7, 2.6, 20], // metres between the containers of a zone, as the scene has them
  many = 4, // containers along the pile that falls
  room = 18, // metres from the middle of the pile that they may get to
  // An empty one, in kg, and what the wind does to it from the side: share of its pressure that pushes and
  // that lifts, and how high up it pushes. Kim et al., KSCOE 29(5), 2017, in a wind tunnel, where one alone on
  // the ground tips over at 30.8 m/s
  [mass, drags, raises, middle] = [3800, 1.12, 0.59, 0.625],
  colors = [0x2f6f9e, 0xa9762f, 0x5f737d, 0x8c4a35, 0x3f6b57, 0x7d8a90, 0x6b3f3a];

// Piles of empty containers that are high enough, each one by the side of its zone that looks away from the
// quay, as { id, name, x, z, tiers }, where `tiers` are the levels of its last row
const piles = ({ zones }) =>
  zones.flatMap(({ use, name, x, z, w, d, h }, id) => {
    const tiers = Math.min(6, Math.floor(h / tier)),
      rows = Math.floor(Math.max(d - 4, aisle) / aisle),
      far = ((rows - 1) * aisle) / 2;
    if (use !== "empties" || tiers < 4 || w < 6 * pitch || d / 2 - far < room) return [];
    // One of its columns is in the middle of it, or two are at the same distance.
    const aside = Math.floor(Math.max(w - 4, pitch) / pitch) % 2 ? pitch / 2 : 0;
    return [{ id, name: name.trim(), x: x + aside, z: z - far, tiers }];
  });
// Hours from `now` on, within a day, at which many cranes are at work and no ship moves for a while: the
// ones with more cranes first, and never two of them close to each other
function moments({ port, traffic }, now) {
  const step = 120,
    [before, after] = [5, 20], // steps
    works = (lane, time) =>
      lane && jobAt(Math.floor((time + lane.phase) / cycleSeconds), lane.calls) ? 1 : 0,
    cranes = Array.from({ length: 720 + before + after }, (_, k) => {
      const time = now + k * step,
        still =
          port.berths.every((b) => shipsAt(port, b, time).every((s) => s.state === "moored")) &&
          traffic.cranes.every(
            (lane) => !lane || boomAt(port.berths[lane.berth], time, lane.calls) % 1 === 0,
          );
      return still ? traffic.cranes.reduce((n, lane) => n + works(lane, time), 0) : 0;
    }),
    found = [];
  for (let k = before; k < cranes.length - after; k++) {
    const n = Math.min(...cranes.slice(k - before, k + after + 1));
    if (n) found.push({ n, k });
  }
  const list = [];
  for (const { k } of found.sort((a, b) => b.n - a.n || a.k - b.k))
    if (list.every((o) => Math.abs(o - k) * step >= search)) list.push(k);
  return list.slice(0, 6).map((k) => now + k * step);
}
// The wind in km/h as a function of t, given the hour at which it goes over the limit and that of the gust
// The gust is over `more` seconds later than the least that it takes.
const squall = (over, T, more) =>
  track([
    [over - 240, 52],
    [over - 20, limit - 6],
    [over + 20, steadily],
    [T, steadily],
    [T + 3, worst],
    [T + 14, worst - 1],
    [T + 34, steadily],
    [T + more + 130, steadily],
    [T + more + 170, limit - 6],
    [T + more + 330, 58],
    [T + more + 900, 44],
  ]);
// Speed of a gust at a height, as a share of that at the top of a crane: EN 1991-1-4, 4.3 and 4.5, on open
// ground
const gustAt = (y) => {
  const [here, there] = [y, mast].map((z) => {
    const k = Math.log(Math.max(2, z) / 0.05);
    return k * Math.sqrt(1 + 7 / k);
  });
  return here / there;
};
// The fall of the last row of a pile, two levels higher than the others, from the hour T on. The wind pushes
// what is over those, and what it can neither drag nor tip over stays there. Gives { boxes, at(i, time), hits,
// ends, still }.
function fallOf({ x, z, tiers }, wind, T) {
  const low = tiers - 2,
    top = floor + tier * low, // height of the others
    late = [0, 1.5, 0.7, 2.6], // seconds until the gust gets to each column
    size = [long, tier, box.width],
    at = (c, r, l) => [
      x + (c - (many - 1) / 2) * pitch,
      floor + tier * (l + 0.5),
      z + (r - 1.5) * row,
    ],
    all = Array.from({ length: many * 4 }, (_, k) => [k >> 2, k % 4]),
    // The third one has one less.
    boxes = all.flatMap(([c, r]) =>
      r ? [] : [low, low + 1].slice(0, c === 2 ? 1 : 2).map((l) => ({ c, r, l, at: at(c, r, l) })),
    ),
    fall = tumble({
      // They are not quite in line.
      boxes: boxes.map(({ c, l, at }) => ({
        ...{ size, at, mass },
        angle: 0.02 * Math.sin(5 * c + 2 * l + 1),
      })),
      // Nothing gets to the rows behind the second one.
      fixed: all
        .filter(([, r]) => r < 2)
        .map(([c, r]) => ({
          size: [long, tier * low, box.width],
          at: [...at(c, r, 0)].map((v, i) => (i === 1 ? floor + (tier * low) / 2 : v)),
        })),
      push(time, act, bodies) {
        for (const [i, o] of bodies.entries()) {
          const [px, y, pz] = o.p,
            // Of its height, the share that the wind gets to
            out = Math.min(1, Math.max(0, (y + tier / 2 - top) / tier));
          if (!out) continue;
          const { c } = boxes[i],
            open = !bodies.some(
              (q) => q.p[1] > y + 1 && Math.abs(q.p[0] - px) < 3 && Math.abs(q.p[2] - pz) < 1,
            ),
            up = y + (middle - 0.5) * tier;
          // It gets to one of its ends before.
          for (const end of [-1, 1]) {
            // What goes with the wind feels less of it.
            const speed = Math.max(
                0,
                (gustAt(y) * wind(time - late[c] - (end * (c % 2 ? 1 : -1) + 1) / 4)) / 3.6 +
                  o.v[2],
              ),
              force = (0.613 * speed * speed * long * tier * out) / 2;
            act(o, [0, open ? raises * force : 0, -drags * force], [px + (end * long) / 4, up, pz]);
          }
        }
      },
      // From when the gust can move something until it has got to all of them
      ...{ floor, from: T + 0.5, least: 7, most: 25 },
    });
  return {
    boxes,
    fall,
    still: all.flatMap(([c, r]) => Array.from({ length: low }, (_, l) => ({ at: at(c, r, l) }))),
  };
}

// End of a pile, 1 or -1, from which no other zone comes in the way of the camera, which looks from behind it
// over the road and what there is beyond
const clearSide = (G, { id, x, z }) =>
  [1, -1].find((d) =>
    G.zones.every(
      (o, i) =>
        i === id ||
        Math.abs(o.x - x - d * 21) > o.w / 2 + 17 ||
        Math.abs(o.z - z + 30) > o.d / 2 + 16,
    ),
  ) ?? 1;

export const gale = {
  key: "wind",
  title: () => t("El viento tira contenedores"),
  times: [lasting("long", () => t("Viento fuerte"), [5, 15, 30, 60], 3)],
  first: ({ G }) => piles(G).map((p) => p.id),
  places({ G, traffic }) {
    if (!traffic.cranes.some(Boolean))
      return { list: [], why: t("Hace falta un muelle con grúas") };
    const list = piles(G).map(({ id, name }) => ({ id, name }));
    return list.length
      ? { list }
      : { list, why: t("Hace falta una zona de vacíos de cuatro alturas") };
  },
  make(world, id, now, { long = 150 } = {}) {
    const { G, traffic } = world,
      pile = piles(G).find((p) => p.id === id),
      from = moments(world, now);
    let rest = null;
    while (!rest && from.length) {
      const hour = from.shift();
      rest = halt(world, hour, hour + search);
    }
    if (!rest) return null;
    const { hour, stops } = rest,
      cuts = [...stops].filter(([name]) => /^(sts|yard|gate)/.test(name)).map(([, s]) => s.cut),
      // The quay cranes with a ship, and all of them
      quay = traffic.cranes.flatMap((lane, i) => (lane ? [i] : [])),
      busy = quay.filter((i) => lifts(traffic.cranes[i], hour - 600, hour + 600).length),
      cutOf = (i) => stops.get(`sts ${i}`).cut,
      over = Math.min(...cuts) - 10,
      up = Math.max(...quay.map(cutOf)) + parks + 5 + lifting,
      T = Math.ceil(up + 15),
      steady = squall(over, T, long - 150),
      // An anemometer never stands still.
      wind = (time) => steady(time) + 2 * Math.sin((time - over) / 7),
      { boxes, fall, still } = fallOf(pile, steady, T);
    let calm = T + long + 150; // when it goes back under the limit
    while (wind(calm - 1) < limit) calm--;

    // Those who look after the place, who wait at the end of the pile until the wind goes down
    const { x, z } = pile,
      stand = { x: x + 34, z: z - 12.5, angle: 0 },
      home = 64, // metres from the pile to where they wait
      comes = calm + 5,
      van = {
        from: comes,
        to: comes + 9,
        at: (time) => ({ ...stand, x: x + home + (34 - home) * smooth((time - comes) / 9) }),
      },
      foot = onFoot(world, { pile, stops, van, boxes, fall }),
      lowers = Math.ceil(foot.closed + 30),
      delay = Math.ceil((lowers + lifting + parks + 5 - Math.min(...quay.map(cutOf))) / 60) * 60,
      begins = over - 50,
      window = [begins, Math.max(...cuts) + delay + 180];

    // The trolleys go ashore before the booms go up, and come back when they are down again.
    const away = new Map(
        quay.map((i) => {
          const lane = traffic.cranes[i],
            { laneZ = -10 } = lane;
          return [i, laneZ - stsAt(cutOf(i) + lane.phase, lane.calls, lane).crane];
        }),
      ),
      extra = Object.fromEntries(
        quay.map((i) => [
          i,
          (time) => {
            const u = time - cutOf(i);
            return {
              over: away.get(i) * (smooth((u - 2) / parks) - smooth((u - delay + 22) / parks)),
            };
          },
        ]),
      ),
      idle = { cut: hour, soft: 6 },
      r = G.rail,
      // The trains, and each crane of the tracks once it has put down what it has
      train = { cut: hour, soft: 12 },
      yard = Array.from({ length: r ? (r.yard?.cranes ?? 1) : 0 }, (_, j) => ({
        ...{ cut: lands(r, j, hour), soft: 1 },
      })),
      hourOf = (time, j) => ownHour(yard[j] ?? train, delay, time);

    // What it costs
    const effect = quayEffect(
        world,
        new Map(busy.map((i) => [`sts ${i}`, stops.get(`sts ${i}`)])),
        delay,
        begins,
      ),
      work = busy.map((i) => [
        stops.get(`sts ${i}`),
        lifts(traffic.cranes[i], begins - 900, window[1] + 900),
      ]),
      usual = work.flatMap(([, list]) => list),
      real = work.flatMap(([stop, list]) => list.map((at) => timeOf(stop, delay, at))),
      place = ([u, v, y]) => [x + u, y, z + v],
      view = (eye, look) => ({ eye: place(eye), look: place(look) }),
      side = clearSide(G, pile),
      // The quay with more cranes at work, and the middle of them
      [front] = G.quays
        .map((q) => ({ q, list: busy.filter((i) => G.cranes[i].ship.quay === q.name) }))
        .sort((a, b) => b.list.length - a.list.length),
      middle = front.list.reduce((sum, i) => sum + G.cranes[i].x, 0) / front.list.length;
    return {
      at: T,
      ...{ window, stops, delay, vehicles: [{ kind: "van", at: van.at }] },
      phases: [
        ["before", begins],
        ["incident", T],
        ["response", comes],
        ["clearing", lowers],
        ["normal", Math.min(...cuts) + delay],
      ],
      ends: t("Una zona cerrada"),
      marks: [
        [over, t("El viento pasa de {n} km/h", { n: limit })],
        [Math.max(...cuts) + 1, t("Todo parado")],
        [up, t("Plumas arriba")],
        [T, t("Caen los vacíos")],
        [calm, t("El viento baja de {n} km/h", { n: limit })],
        [foot.closed, t("Zona cerrada")],
        [lowers, t("Bajan las plumas")],
        [Math.min(...cuts) + delay, t("Vuelve el trabajo")],
      ],
      lane: lanesAt(world, stops, delay, extra),
      hour: (time) => ownHour(idle, delay, time),
      boom(i, time) {
        const u = time - cutOf(i);
        return (
          smooth((u - parks - 5) / lifting) - smooth((u - delay + parks + 5 + lifting) / lifting)
        );
      },
      people: foot.people,
      props: [
        ...foot.cones,
        { kind: "mast", x: x - 31, z: z - 18, angle: 0 },
        {
          kind: "sock",
          // It hangs without wind, and swings a bit with it.
          at(time) {
            const k = smooth((wind(time) - 20) / 70);
            return {
              ...{ x: x - 31, y: 7.4, z: z - 18 },
              angle: Math.PI / 2 + 0.16 * k * Math.sin(1.3 * time),
              pitch: -1.3 * (1 - k) - 0.06 + 0.05 * Math.sin(2.1 * time),
            };
          },
        },
      ],
      rods: foot.tape,
      boxes: [
        ...boxes.map((_, i) => {
          const hit = i % 3 ? undefined : fall.hits.find((h) => h.i === i);
          return {
            ...{ feet: 40, color: colors[(3 * i + 1) % colors.length] },
            at: (time) => fall.at(i, time),
            ...(hit && { dented: hit.t, deep: dent(hit, mass) }),
          };
        }),
        ...still.map(({ at: [px, y, pz] }, i) => ({
          ...{ feet: 40, color: colors[Math.floor(colors.length * noise("vacíos", i))] },
          at: () => ({ x: px, y, z: pz, q: [0, 0, 0, 1] }),
        })),
      ],
      dust: boxes.flatMap((_, i) => thuds(fall, i, { from: T, floor, long, high: tier })),
      hides: { rest: [{ x, z, angle: 0, long: many * pitch, wide: 4 * row }] },
      rail: r
        ? Object.assign(Object.create(r), {
            held: {
              hour: hourOf,
              road: (time) => ownHour(idle, delay, time),
              train: (n) => n,
            },
          })
        : undefined,
      lamps: flashing("van", van, van.from),
      effect(time) {
        const [cranes, , moves, late] = figures(effect(time));
        return [[Math.round(wind(time)), t("km/h de viento")], cranes, moves, late];
      },
      scope: t("Movimientos por hora de las grúas de muelle"),
      rate: (time) => [rate(usual, time), rate(real, time)],
      views: [
        {
          ...{ key: "wide", name: t("General"), icon: "wide" },
          at: () => view([34 * side, -44, 22], [-4 * side, 0, 7.5]),
        },
        {
          ...{ key: "near", name: t("De cerca"), icon: "near" },
          at: () => view([-45, -14, 6.5], [4, -11.5, 4.5]),
        },
        {
          ...{ key: "quay", name: t("Muelle"), icon: "sea" },
          at: () => shot(front.q, [middle + 130, 190, 75], [middle - 10, 0, 30]),
        },
      ],
    };
  },
};

// The two of the van: one closes the place with cones and the other one looks at the containers from outside.
// Gives them, the cones, the tape between those and the hour at which it is closed.
function onFoot(world, { pile: { x, z }, stops, van, boxes, fall }) {
  const parked = van.at(van.to),
    circles = boxes.flatMap((_, i) => {
      const p = fall.at(i, fall.ends);
      return [-5, -2.5, 0, 2.5, 5].map((d) => [p.x + d, p.z, 1.9]);
    }),
    half = (many * pitch) / 2 + 3.4,
    edge = room + 0.2,
    spots = [
      [half, -7],
      [half, -12.5],
      ...Array.from({ length: 6 }, (_, k) => [half - (k * half) / 2.5, -edge]),
      [-half, -12.5],
      [-half, -7],
    ].map(([u, v]) => [x + u, z + v]),
    round = walking(world, stops, [["van", van.at]], () => circles),
    door = (out) => [parked.x - 1.1, parked.z + out],
    [one, two] = [
      [
        1.55,
        [
          ...spots.map((to) => ({ to, wait: 2.5 })),
          { to: [x - half - 1.8, z - 9.5], look: [x - 10, z - 12], until: 1e12 },
        ],
      ],
      [-1.55, [{ to: [x + half + 2, z - 15], look: [x + 10, z - 12], until: 1e12, arm: true }]],
    ].map(([out, steps], k) => person(van.to + 4 + 2.5 * k, door(out), steps, round)),
    cones = spots.map(([px, pz], i) => ({ kind: "cone", x: px, z: pz, from: one.hours[i] + 1.5 })),
    tape = cones.slice(1).map((q, i) => ({
      ...{ kind: "tape", wide: 1, color: 0xffffff },
      at: (time) => (time >= q.from ? [cones[i], q].map((c) => [c.x, 0.76, c.z]) : null),
    }));
  return { people: [one, two], cones, tape, closed: cones.at(-1).from };
}
