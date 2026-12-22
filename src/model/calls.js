// Port calls. Ships come in from the west, work one batch per crane and leave to the east,
// so they never meet head-on. Everything is a function of time.
import { basinPose, basinTugs, crossing } from "./basin.js";
import { codeOf, fleets, pick, voyage } from "./fleet.js";
import { channel, place, sail, shift, smooth, tugHome, tugLength } from "./motion.js";
import { batchSize, cargoAt, clocks, cycleSeconds } from "./sim.js";
import { halfBreadth, shipDesign } from "./stowage.js";

export { channel, sail, shift, tugHome, tugLength };
export const variants = 3; // ships that take turns at each berth
const settle = 25, // from the last line ashore to the first crane move
  work = settle + cycleSeconds + batchSize * cycleSeconds + 25;

const mod = (n, k) => ((n % k) + k) % k;
export function portCalls(G, traffic) {
  const taken = new Set([
    ...G.berths.map((b) => b.vessel.toUpperCase()),
    ...G.blocks.map((b) => b.name.trim().toUpperCase()),
  ]);
  const rename = (line, length) => {
    let name = pick(line, length, taken);
    for (let n = 2; !name; n++)
      if (!taken.has(`${fleets[line][0].name} ${n}`.toUpperCase()))
        name = `${fleets[line][0].name} ${n}`;
    taken.add(name.toUpperCase());
    return name;
  };
  const codes = new Set(),
    code = (name) => {
      const c = codeOf(name, codes);
      codes.add(c);
      return c;
    },
    planned = G.berths.map((b) => code(b.vessel));
  // Neighbours take turns: while one half of the berths changes ships, the other half works.
  // The ships of a half move in step and keep their distances.
  const halves = [0, 1]
    .map((h) => G.berths.filter((b, i) => i % 2 === h && !b.frame.angle))
    .filter((l) => l.length);
  const spread = Math.max(
    ...halves.map((l) => Math.max(...l.map((b) => b.bow)) - Math.min(...l.map((b) => b.stern))),
  );
  // Time in the fairway for the new ships to stop well behind the ones that leave.
  let fairway = 260;
  while (2 * sail(fairway / 2) < spread + 80) fairway += 10;
  const change = shift.out + fairway + shift.in,
    every = Math.max(
      Math.ceil((work + change) / cycleSeconds),
      Math.ceil((2 * change) / cycleSeconds),
    ),
    period = every * cycleSeconds,
    stay = period - change;
  // Ships are out of sight beyond the haze, which grows with the terminal.
  const scale = Math.max(1, G.plan.quay / 900, -G.gate.fence / 620),
    far = 1900 * scale + G.half;
  let transit = 0;
  while (sail(transit) < far) transit += 5;

  const berths = G.berths.map((ship, i) => ({
    index: i,
    ship,
    ready: i % 2 ? period / 2 : 0,
    ships: Array.from({ length: variants }, (_, v) => {
      const line = mod(ship.line + 3 * v, 8),
        name = v ? rename(line, ship.length) : ship.name,
        own = { ...ship, name, vessel: name.trim(), line, code: v ? code(name) : planned[i] };
      return Object.assign(own, { design: shipDesign(own) });
    }),
  }));
  const schedule = { berths, every, period, stay, fairway, change, transit, far };
  const basin = berths.find((b) => b.ship.frame.angle);
  if (basin) enter(schedule, basin);
  const cranes = traffic.cranes.map((lane, i) => {
    if (!lane) return lane;
    const c = G.cranes[i],
      berth = berths.find((b) => b.ship === c.ship);
    const lag = c.loading ? lane.delay : 0,
      first = Math.ceil((berth.ready + settle + lane.phase - lag) / cycleSeconds);
    return { ...lane, calls: { first, every }, berth: berth.index };
  });
  return { ...schedule, traffic: { ...traffic, cranes } };
}
// The ship of Muelle 2 shares the fairway. It comes in when there is room and, among those
// times, as far as possible from the other arrivals. Its tugs go home once they can cross.
const enough = 30;
function enter(port, basin) {
  const step = 5,
    slots = port.period / step;
  // Everything in the fairway or crossing it, as circles along each hull.
  const crowd = (berth, t, clear) => {
    const list = tugsAt(port, berth, t).map((g) => [g.x, g.z, tugLength / 2]);
    for (const pose of shipsAt(port, berth, t)) {
      const { stern, bow, beam, centre } = shipOf(berth, pose.call).design;
      for (let k = -clear; k <= 10 + clear; k++) {
        const p = place(pose, stern + ((bow - stern) * k) / 10, centre);
        list.push([p.x, p.z, beam / 2]);
      }
    }
    return list.filter((p) => p[1] > channel - 60);
  };
  const others = port.berths.filter((b) => b !== basin),
    busy = Array.from({ length: slots }, (_, i) => others.flatMap((b) => crowd(b, i * step, 0))),
    alone = { ...basin, ready: 0, back: port.stay / 2 };
  // Best start for the moves between two instants, with a taste for some of them.
  const clearest = (from, to, starts, taste) => {
    const own = [];
    for (let u = from; u <= to; u += step) own.push([u / step, crowd(alone, u, 1)]);
    let best = [Number.NEGATIVE_INFINITY, 0],
      start = 0;
    for (const k of starts) {
      let gap = enough;
      for (const [i, list] of own) {
        for (const a of list)
          for (const b of busy[mod(i + k, slots)])
            gap = Math.min(gap, Math.hypot(a[0] - b[0], a[1] - b[1]) - a[2] - b[2]);
        if (gap < best[0]) break;
      }
      const like = taste(k * step);
      if (gap > best[0] || (gap === best[0] && like > best[1])) {
        best = [gap, like];
        start = k * step;
      }
    }
    return start;
  };
  const range = (n) => Array.from({ length: n / 2 }, (_, i) => 2 * i);
  basin.ready = clearest(-port.transit - 400, 0, range(slots), (t) =>
    Math.min(
      ...others.map((b) => {
        const d = mod(t - b.ready, port.period);
        return Math.min(d, port.period - d);
      }),
    ),
  );
  alone.back = 0;
  basin.back = clearest(
    0,
    crossing,
    range(port.stay / step / 2).map((k) => k + 2 + basin.ready / step),
    (t) => -t,
  );
  basin.back -= basin.ready;
}
export const shipOf = (berth, call) => berth.ships[mod(call, variants)];
// Code and voyage of a call, as in the berth plan. The voyage goes up each time the ship returns.
export const visit = (berth, call) =>
  `${shipOf(berth, call).code} ${voyage(Math.floor(call / variants))}`;
// Call that a crane cycle belongs to. Off cycles belong to the call they follow.
export const callOf = (cycle, { first, every }) => Math.floor((cycle - first) / every);

// Frame of the ship of a given call. Moored, it is the one of its quay.
export function shipAt(port, berth, call, t) {
  const u = t - berth.ready - call * port.period,
    { frame } = berth.ship;
  if (frame.angle) {
    const pose = basinPose(port, frame, shipOf(berth, call).design, u);
    return pose && { call, ...pose };
  }
  const across = channel - shipOf(berth, call).design.centre;
  const pose = (state, x, side) => ({ call, state, x, z: across * side, angle: 0 });
  if (u < -shift.in) {
    const x = -sail(-shift.in - u);
    return x < -port.far ? null : pose("arriving", x, 1);
  }
  if (u < 0) return pose("arriving", 0, 1 - smooth(1 + u / shift.in));
  if (u <= port.stay) return pose("moored", 0, 0);
  const w = u - port.stay;
  if (w <= shift.out) return pose("leaving", 0, smooth(w / shift.out));
  const x = sail(w - shift.out);
  return x > port.far ? null : pose("leaving", x, 1);
}
// Every ship in sight that belongs to a berth: one, or two while they change over.
export function shipsAt(port, berth, t) {
  const call = Math.floor((t - berth.ready) / port.period);
  return [call - 1, call, call + 1].map((c) => shipAt(port, berth, c, t)).filter(Boolean);
}
// The ship at the quay or, during the change, the one that is nearer to it.
export function currentCall(port, berth, t) {
  const call = Math.floor((t - berth.ready) / port.period),
    left = t - berth.ready - call * port.period - port.stay - shift.out;
  return left > port.fairway / 2 ? call + 1 : call;
}
// Containers of a lane in sight, as [cycle, place]. The ones for a ship come with it or wait
// in the block, which is made ready for the next call two cycles before its first move.
export function laneCargo(port, lane, t) {
  const { first, every } = lane.calls,
    berth = port.berths[lane.berth],
    { rtg } = clocks(t, lane, lane.loading),
    turn = callOf(Math.floor(rtg / cycleSeconds) + 2, lane.calls),
    list = [];
  for (const call of [turn - 1, turn, turn + 1]) {
    const ship = shipAt(port, berth, call, t);
    for (let k = 0; k < batchSize; k++) {
      const cycle = first + call * every + k,
        p = cargoAt(t, lane, lane.crane, cycle);
      if (p.where === "ship" ? !ship : p.where === "block" && call !== turn) continue;
      // At the quay the crane works in the frame of its berth.
      if (p.where === "ship") Object.assign(p, place(ship, p.x, p.z));
      else if (p.where === "sts") Object.assign(p, place(berth.ship.frame, p.x, p.z));
      list.push([cycle, p]);
    }
  }
  return list;
}

// Two tugs per berth wait by the breakwater, push the ship in and pull it out.
export function tugsAt(port, berth, t) {
  const { frame } = berth.ship;
  if (frame.angle)
    return basinTugs(
      port,
      frame,
      (call) => shipOf(berth, call).design,
      t - berth.ready,
      berth.back,
    );
  const call = Math.floor((t - berth.ready + shift.in + 60) / port.period),
    u = t - berth.ready - call * port.period;
  const along = 0.26 * berth.ship.length,
    middle = (berth.ship.stern + berth.ship.bow) / 2;
  const [who, close] =
    u < port.stay / 2
      ? [call, smooth((u + shift.in + 40) / 38) - smooth((u - 12) / 60)]
      : [call, smooth((u - port.stay + 65) / 60) - smooth((u - port.stay - shift.out - 2) / 38)];
  const ship = shipAt(port, berth, who, t),
    { design } = shipOf(berth, who);
  return [-1, 1].map((side) => {
    const x = middle + side * along,
      off = halfBreadth(design, x) + tugLength / 2 + 1,
      touch = design.centre + (ship?.z ?? 0) + off;
    return { x, z: tugHome + (touch - tugHome) * close, angle: 0, close };
  });
}

// PROVISIONAL: la sustituye la rama escalas-reales. No publicar así.
export function callsBetween(port, from, to) {
  const week = 604800,
    H = 3600,
    out = [];
  port.berths.forEach((b, i) => {
    const plan = [
      [0, 14],
      [20, 11.5],
      [36.5, 19],
      [60, 13],
      [79, 22],
      [106, 15.5],
      [130, 17],
      [152, 12],
    ].map(([a, d]) => [a * H + i * 7.5 * H, d * H]);
    for (let w = Math.floor(from / week) - 1; w <= Math.ceil(to / week); w++)
      plan.forEach(([a, d], k) => {
        const etb = w * week + a,
          etd = etb + d,
          call = w * plan.length + k;
        if (etd < from || etb > to) return;
        const cr = port.traffic.cranes.map((l, n) => (l?.berth === i ? n + 1 : 0)).filter(Boolean),
          m = Math.round(d / 150);
        out.push({
          id: `${i}/${call}`,
          berth: i,
          call,
          ship: shipOf(b, call),
          visit: visit(b, call),
          eta: etb - 200,
          etb,
          etd,
          moves: { in: m * Math.ceil(cr.length / 2), out: m * Math.floor(cr.length / 2) },
          cranes: cr,
        });
      });
  });
  return out.sort((a, b) => a.etb - b.etb);
}
