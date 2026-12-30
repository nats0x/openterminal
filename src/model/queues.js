// The queues of the AGVs. In a port no crane keeps time: one of the quay waits for somebody or changes its
// driver, and then it catches up. Its AGVs wait for it in line, and when it is ahead of the one of the block
// they wait there. Now and then the first one in line stays where it is, and the crane waits for it. All of it
// comes from the hour, as the rest. Only the lanes whose road nobody else uses have
// it, as their AGVs go by at any time.
import { fleet, ride } from "./carriers.js";
import { roadOf, wider } from "./incidents/road.js";
import { noise } from "./noise.js";
import { clocks, cycleSeconds, jobAt, lateAt } from "./sim.js";
import { apart } from "./sizes.js";
import { bodies, touching, transferWays } from "./traffic.js";

const trucks = 4, // AGVs of a lane
  between = 19, // metres from one to the next
  react = 2, // seconds that each one takes to go after the one before
  braking = 10, // seconds before a place at which it already knows whether it goes on
  latest = 270, // seconds that a crane is late at most
  [arrives, leaves] = [95, 111], // of a cycle, by the clock of the crane of the block
  round = trucks * cycleSeconds;

// Seconds that crane number `index` is late in each pair of its cycles, up to `late`, with what it can `gain` in
// one of them. Its pace changes little by little and now and then something stops it for some minutes. It is on
// time again when its ship ends. `stuck` tells of a pair whether what stops the crane is the AGV of its load,
// which it can be up to `most` seconds.
function paceOf(index, calls, { gain, late, most }) {
  const known = new Map(),
    chance = (...key) => noise("pace", index, ...key),
    slow = (n) => {
      const k = Math.floor(n / 6),
        [a, b] = [k, k + 1].map((v) => chance("slow", v));
      return (late / 2) * (a + (b - a) * (n / 6 - k));
    },
    stop = (n) => (chance("stops", n) < 0.15 ? late * (0.5 + 0.5 * chance("long", n)) : 0),
    fails = (n) => stop(n) > 0 && chance("why", n) < 0.6,
    works = (n) => jobAt(2 * n, calls) || jobAt(2 * n + 1, calls);
  const pace = (n) => {
    if (known.has(n)) return known.get(n);
    if (known.size > 500) known.clear();
    let own = slow(n),
      ends = 0;
    for (let k = 0; k * gain < late; k++)
      own = Math.max(own, Math.min(stop(n - k), fails(n - k) ? most : late) - k * gain);
    while (ends * gain < own && works(n + ends)) ends++;
    own = Math.min(own, ends * gain);
    known.set(n, own);
    return own;
  };
  return { pace, stuck: (n) => fails(n) && pace(n) <= most && pace(n) > pace(n - 1) };
}
// A way from the sample `from` to `to`, with a place at its end and so many others in line before it, from the
// sample `last` back
function lineOf(way, from, to, last, places) {
  // Samples of the places: 0 is the end, and the others go back from `last`
  const at = [to];
  let i = last;
  for (let k = 1; k <= places; k++) {
    at.push(i);
    const { x, z } = way.pose(i);
    while (i > from && Math.hypot(way.pose(i).x - x, way.pose(i).z - z) < between) i--;
    if (i <= from) return null;
  }
  const legs = at.map((b) => way.leg(from, b)),
    hops = at.map((b, k) => k && way.leg(b, at[k - 1]));
  // Seconds with a stop at every place
  const full = hops.reduce((sum, h) => sum + (h?.total ?? 0), legs[places].total);
  return { at, places, legs, hops, full };
}
// Where one is at second u when it left at `from`, given when the one that is k + 1 ahead leaves the end.
// `clear` are the seconds that it takes to get out of the way.
function along({ places, legs, hops, clear }, u, from, left) {
  const free = (k) => left(k) + clear + k * react;
  let k = places,
    at = from;
  while (k && free(k - 1) <= from + legs[k].total - braking) k--;
  for (let leg = legs[k]; ; leg = hops[k--]) {
    const next = k ? Math.max(at + leg.total, free(k - 1)) : Infinity;
    if (u < next) return leg.at(u - at);
    at = next;
  }
}

// What a lane has when its AGVs queue, or null when they cannot
function queueOf(G, road, lane, i) {
  const c = G.cranes[i],
    machine = fleet[lane.carrier],
    { loose, mirror } = lane,
    ways = transferWays(G, c, c.block).find(({ side }) => side < 0 === mirror),
    way = ways && ride(ways.first, [ways.first[0], ways.last[0]], machine, ways.last);
  if (!way) return null;
  const [, Y] = way.stopAt,
    n = way.samples,
    body = Array.from({ length: n + 1 }, (_, k) => bodies(way.pose(k))[0]),
    air = body.map((b) => wider([b], 0.3)[0]); // the two ways are 5.4 m apart
  if (road.busy(wider(body, 0.6), (m) => m.group === `lane ${i}`)) return null;
  // Seconds of a cycle at which one leaves the crane, and at which it has to be there
  const out = (m) => 75 + (loose === 0 && m % 2 === 0 ? apart : 0),
    due = (m) => 55 - (loose === 1 && m % 2 ? apart + 7 : 0),
    idle = [86 + (loose === 0 ? apart : 0), 198 - (loose === 1 ? 80 : 0)];
  const touch = (a, b) => touching(air[a], body[b]),
    some = (a, b, test) => {
      for (let k = a; k <= b; k++) if (test(k)) return true;
      return false;
    },
    // Last sample from a on before one that touches another way
    until = (a, b, test) => {
      let k = a;
      while (k <= b && !test(k)) k++;
      return k - 1;
    };
  // The ways out and back cross at both ends. The first place in line is as near as it can be without being in
  // the way of the one that leaves. `far` are the parts of both ways, from the quay, where they do not cross yet,
  // and there are so many `before` the block and `back` at the quay. Null when they do not fit.
  const shape = (far, before, back) => {
    const [a, b] = [Math.round(far[0] * Y), Math.round(n - far[1] * (n - Y))],
      blockLast = until(a, Y, (g) => some(Y, b, (r) => touch(g, r))),
      quayLast = until(b, n, (r) => some(0, a, (g) => touch(g, r)));
    if (blockLast < a || quayLast < b) return null;
    if (some(0, blockLast, (g) => some(Y, quayLast, (r) => touch(g, r)))) return null;
    const go = lineOf(way, 0, Y, blockLast, before),
      come = lineOf(way, Y, n, quayLast, back);
    if (!go || !come) return null;
    // Seconds until one is out of the way of the one that waits first in the other line, which goes from a to b
    const outOf = ({ at, legs }, from, a, b) => {
      let k = at.at(-1);
      while (k > from && !some(a, b, (o) => touch(k, o))) k--;
      return k + 1 < at.at(-1) ? Math.max(...legs.map((l) => l.travel(0, k + 1 - from))) : Infinity;
    };
    go.clear = outOf(come, Y, blockLast, Y);
    come.clear = outOf(go, 0, quayLast, n);
    // What the crane may gain in a pair: the next AGV has to come in time
    const ready = come.clear + come.hops[1].total,
      gain = Math.min(60, idle[1] - idle[0] - 8, cycleSeconds + due(1) - out(0) - ready),
      ends = (line) => line.legs.at(-1).total - braking - line.clear - line.places * react,
      // The least that the clock of the other crane goes behind, for one that is never late, and the most
      least = Math.max(
        Math.max(out(0), out(1)) + go.full - arrives,
        Math.max(out(0), out(1)) + round - (1 + back) * cycleSeconds - leaves - ends(come),
      ),
      most = Math.min(
        round + Math.min(due(0), due(1)) - leaves - come.full,
        75 + (1 + before) * cycleSeconds - leaves + ends(go),
      ),
      late = Math.min(latest, most - least, 8 * gain),
      delay = least + late,
      // The most that the crane may be late when the first AGV in line stays there: the last place of the line
      // has to be free when the next one gets to it.
      held =
        ends(come) +
        come.clear +
        come.hops[1].total +
        leaves +
        delay -
        due(1) +
        (back - trucks) * cycleSeconds;
    if (
      late < 60 ||
      ready > cycleSeconds + due(0) - out(1) ||
      go.clear + go.hops[1].total > cycleSeconds + arrives - leaves
    )
      return null;
    return { go, come, gain, late, delay, most: held };
  };
  const [best] = [0.5, 0.4]
    .flatMap((p) => [0.5, 0.4].map((q) => [p, q]))
    .flatMap((far) => [shape(far, 2, 2), shape(far, 2, 1), shape(far, 1, 2)])
    .filter(Boolean)
    .sort((p, q) => q.late - p.late);
  if (!best) return null;
  const { go, come, delay } = best;
  // Place of AGV k at second u of the clock of the lane
  const queue = (k, u, own) => {
    const gone = (m) => m * cycleSeconds + leaves + own.delay,
      sails = (m) => {
        const v = m * cycleSeconds + out(m);
        return v + lateAt(own, v);
      },
      // Until when the AGV of a cycle stays the first one in line, if it is what the crane waits for
      kept = (m) =>
        own.pace && m % 2 && own.stuck((m + 1) / 2)
          ? m * cycleSeconds + due(1) + own.pace((m + 1) / 2) - come.hops[1].total
          : -Infinity,
      // The cycle for which it goes to the quay, or comes from there
      lap = Math.floor((u - gone(k)) / round) + 1,
      m = k + lap * trucks;
    if (!jobAt(m, own.calls) && !(u >= gone(m) - 16 && jobAt(m + trucks, own.calls))) return null;
    const off = sails(m),
      back = u < off,
      p = back
        ? along(come, u, gone(m - trucks), (j) =>
            Math.max(sails(m - 1 - j), kept(m - j) - come.clear),
          )
        : along(go, u, off, (j) => gone(m - 1 - j));
    p.run += (back ? lap - 1 : lap) * way.length;
    p.box = p.angle + (mirror ? Math.PI : 0); // as its container looks
    return p;
  };
  return { trucks, delay, idle, queue, ...paceOf(i, lane.calls, best) };
}
// Gives their queues to the lanes of a terminal that can have them, once all its traffic is known
export function lineUp(G, traffic) {
  const road = roadOf({ ...traffic });
  for (const [i, lane] of traffic.cranes.entries())
    if (lane?.carrier === "agv" && G.cranes[i].block.transfer)
      Object.assign(lane, queueOf(G, road, lane, i));
}
// The terminal from an hour on as if its cranes kept time since then, each one as late as it is. The
// simulated incidents work with it, as they look for what happens at the same second of each pair.
export function still({ G, port, traffic }, now) {
  const cranes = traffic.cranes.map((lane) => {
      if (!lane?.pace) return lane;
      const { pace, stuck, idle, phase, delay } = lane,
        v = clocks(now, lane).sts,
        n = Math.floor((v + 300 - idle[0]) / 300), // the first pair that has not ended
        late = pace(n);
      return {
        ...lane,
        phase: phase - late,
        delay: delay - late,
        pace: (k) => pace(Math.min(k, n)) - late,
        stuck: (k) => k <= n && stuck(k),
      };
    }),
    own = { ...traffic, cranes };
  return { G, port: { ...port, traffic: own }, traffic: own };
}
