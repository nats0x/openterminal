// Port calls. Ships come in from the west, work their stay with every crane of the berth and
// leave to the east, one at a time. Everything is a function of time.
import { basinPose } from "./basin.js";
import { dockPose, dockTime } from "./dock.js";
import { codeOf, fleets, voyage } from "./fleet.js";
import { inDock } from "./front.js";
import { channel, place, sail, shift, smooth, tugLength } from "./motion.js";
import { proforma, week } from "./proforma.js";
import { callOf, cargoAt, clocks, cycleSeconds, jobAt, spanOf } from "./sim.js";
import { shipDesign } from "./stowage.js";
import { fleetAt, mission, tugBase } from "./tugs.js";

export { callOf, channel, sail, shift, tugLength };

const start = 6; // cycles from the last line ashore to the first crane move, and at the end

const mod = (n, k) => ((n % k) + k) % k;
export function portCalls(G, traffic) {
  const taken = new Set([
      ...G.berths.map((b) => b.vessel.toUpperCase()),
      ...[...G.blocks, ...G.zones].map((b) => b.name.trim().toUpperCase()),
    ]),
    codes = new Set(),
    pool = fleets.flatMap((list, line) => list.map((s) => ({ ...s, line })));
  // The design is worked out the first time that the ship is seen.
  const vessel = (own) => {
    let design;
    own.code = codeOf(own.vessel, codes);
    codes.add(own.code);
    return Object.defineProperty(own, "design", { get: () => (design ??= shipDesign(own)) });
  };
  const planned = G.berths.map((b) => vessel({ ...b }));
  // Ships of the week, of about the length of the berth. Two in a row are never of the same
  // carrier. When there are no more of that size, one that has already called comes again.
  function roster(ship, n) {
    const list = [ship],
      away = (s) => Math.abs(s.length - ship.length),
      used = (line) => list.filter((s) => s.line === line).length;
    while (list.length < n) {
      const v = list.length,
        fits = (s) => s.line !== list[v - 1].line && !(v === n - 1 && s.line === ship.line);
      const found = pool
        .filter((s) => fits(s) && !taken.has(s.name.toUpperCase()))
        .sort((a, b) => away(a) + 15 * used(a.line) - away(b) - 15 * used(b.line))[0];
      if (v < 4 || away(found) < ship.length / 4) {
        const { name, line } = found;
        taken.add(name.toUpperCase());
        list.push(vessel({ ...ship, name, vessel: name, line }));
      } else {
        const times = (s) => list.filter((o) => o === s).length;
        list.push(list.filter(fits).sort((a, b) => times(a) - times(b))[0]);
      }
    }
    return list;
  }
  const cranesOf = (ship) =>
    G.cranes.flatMap((c, i) => (c.ship === ship && traffic.cranes[i] ? [i + 1] : []));
  const plans = proforma(
    G.berths.map((b) => ({
      length: b.length,
      cranes: Math.max(1, cranesOf(b).length),
      main: !b.frame.angle,
      // Its tugs are away from their pontoon for more than a quarter of an hour.
      slow: docked(G.sea ?? {}, b.frame) && dockTime(G.sea.lane, b, { ...b, centre: 0 }) > 510,
    })),
  );
  const berths = G.berths.map((ship, index) => ({
    index,
    ship,
    plan: plans[index],
    ships: roster(planned[index], plans[index].length),
    cranes: cranesOf(ship),
    // Work of its cranes, in cycles of the week. Its length is a whole number of rounds.
    calls: {
      weekly: week / cycleSeconds,
      list: plans[index].map(({ etb, stay }) => [
        etb / cycleSeconds + start,
        stay / cycleSeconds - 2 * start,
      ]),
    },
  }));
  const cranes = traffic.cranes.map((lane, i) => {
    if (!lane) return lane;
    const { index, calls } = berths.find((b) => b.ship === G.cranes[i].ship);
    return { ...lane, calls, berth: index };
  });
  // Ships are out of sight beyond the haze, which grows with the terminal.
  const scale = Math.max(1, G.plan.quay / 900, -G.gate.fence / 620);
  const lane = G.sea?.lane; // where the ships of the docks turn
  return {
    berths,
    base: tugBase(G),
    lane,
    far: 1900 * scale + G.half,
    traffic: { ...traffic, cranes },
  };
}
// Times at which a call makes fast and lets go.
export function timesOf({ plan }, call) {
  const n = plan.length,
    { etb, stay } = plan[mod(call, n)],
    at = etb + week * Math.floor(call / n);
  return { etb: at, etd: at + stay };
}
// Last call that has berthed at a given time, even if it has already left.
function lastCall({ plan }, t) {
  const w = Math.floor(t / week),
    at = t - w * week;
  return w * plan.length + plan.findLastIndex(({ etb }) => etb <= at);
}
export const shipOf = ({ ships }, call) => ships[mod(call, ships.length)];
// Code and voyage of a call, as in the berth plan. Each ship has its own count, which goes up
// every time that it returns.
export function visit(berth, call) {
  const { ships } = berth,
    ship = shipOf(berth, call),
    turns = (list) => list.filter((s) => s === ship).length;
  return `${ship.code} ${voyage(
    Math.floor(call / ships.length) * turns(ships) +
      turns(ships.slice(0, mod(call, ships.length))) +
      137 * (berth.index + 1) * (ships.indexOf(ship) + 2),
  )}`;
}
// Moves of a call finished at a given time.
export function movesAt(port, berth, call, t) {
  const moves = { in: 0, out: 0 },
    [first, count] = spanOf(call, berth.calls);
  for (const n of berth.cranes) {
    const done = (t + port.traffic.cranes[n - 1].phase) / cycleSeconds - first,
      // A container is ashore 73 s after its cycle begins, or aboard at 121.
      ended = (at) => Math.min(count / 2, Math.max(0, Math.floor((done - at) / 2) + 1));
    moves.in += ended(73 / cycleSeconds);
    moves.out += ended(1 + 121 / cycleSeconds);
  }
  return moves;
}
// Calls whose ship is at sea or at the quay at some moment between two times, by berthing time.
export function callsBetween(port, from, to) {
  const list = [];
  for (const b of port.berths)
    for (let call = lastCall(b, from); ; call++) {
      const times = timesOf(b, call),
        eta = times.etb - approach(port, b, call);
      if (eta >= to) break;
      if (times.etd <= from) continue;
      list.push({
        id: `${b.index}/${call}`,
        berth: b.index,
        call,
        ship: shipOf(b, call),
        visit: visit(b, call),
        eta,
        ...times,
        moves: movesAt(port, b, call, times.etd),
        cranes: b.cranes,
      });
    }
  return list.sort((a, b) => a.etb - b.etb);
}
// Seconds from the sea to the quay
function approach(port, berth, call) {
  const ship = shipOf(berth, call),
    { etb } = timesOf(berth, call);
  if (!ship.approach) {
    let [seen, hidden] = [0, 7200];
    while (hidden - seen > 1) {
      const u = (seen + hidden) / 2;
      if (shipAt(port, berth, call, etb - u)) seen = u;
      else hidden = u;
    }
    ship.approach = Math.round(seen);
  }
  return ship.approach;
}

const docked = (port, frame) => port.lane && inDock(frame);
// Frame of the ship of a given call. Moored, it is the one of its quay.
export function shipAt(port, berth, call, t) {
  const { etb, etd } = timesOf(berth, call),
    u = t - etb,
    w = t - etd,
    { frame } = berth.ship;
  if (docked(port, frame)) {
    const pose = dockPose(port.far, port.lane, berth.ship, shipOf(berth, call).design, u, w);
    return pose && { call, ...pose };
  }
  if (frame.angle) {
    const pose = basinPose(port.far, frame, shipOf(berth, call).design, u, w);
    return pose && { call, ...pose };
  }
  const across = channel - shipOf(berth, call).design.centre;
  const pose = (state, x, side) => ({
    call,
    state,
    x: frame.x + x,
    z: across * side,
    angle: 0,
  });
  if (u < -shift.in) {
    const x = -sail(-shift.in - u);
    return x < -port.far ? null : pose("arriving", x, 1);
  }
  if (u < 0) return pose("arriving", 0, 1 - smooth(1 + u / shift.in));
  if (w <= 0) return pose("moored", 0, 0);
  if (w <= shift.out) return pose("leaving", 0, smooth(w / shift.out));
  const x = sail(w - shift.out);
  return x > port.far ? null : pose("leaving", x, 1);
}
// How far the booms of a berth are raised, from 0 to 1. They go down once the ship is made fast
// and up again after the last container, well before it lets go.
const lifting = 240, // seconds
  secured = 60, // from the last line ashore
  clearance = 300; // before the first line is let go
export function boomAt(berth, t) {
  const { etb, etd } = timesOf(berth, lastCall(berth, t)),
    lowered = smooth((t - etb - secured) / lifting),
    raised = smooth((t - etd + clearance + lifting) / lifting);
  return 1 - lowered + raised;
}
// The ship of a berth in sight, if any. Two calls are always hours apart.
export function shipsAt(port, berth, t) {
  const call = lastCall(berth, t);
  return [call, call + 1].map((c) => shipAt(port, berth, c, t)).filter(Boolean);
}
// The ship at the quay or on its way out and, once it is out of sight, the next one.
export function currentCall(port, berth, t) {
  const call = lastCall(berth, t);
  return shipAt(port, berth, call, t) ? call : call + 1;
}
// Containers of a lane in sight, as [cycle, place]. A cell of the ship or a place in the block
// always holds one box or none. At rest, a box that has just come in takes the number of the
// next one to go out, of the same carrier.
export function laneCargo(port, lane, t) {
  const { calls } = lane,
    berth = port.berths[lane.berth],
    { sts, rtg } = clocks(t, lane),
    now = Math.floor(sts / cycleSeconds),
    current = callOf(now, calls),
    list = [];
  // A move is over when the clock of that end goes past the end of its cycle.
  const stowed = (cycle) => sts >= (cycle + 1) * cycleSeconds,
    stacked = (cycle) => rtg >= (cycle + 1) * cycleSeconds;
  for (const call of [current, current + 1]) {
    const [first, count] = spanOf(call, calls),
      end = first + count,
      ship = shipAt(port, berth, call, t),
      from = Math.max(first, Math.min(now, end) - 16);
    for (let cycle = from; cycle < Math.min(end, from + 32); cycle++) {
      const { load, reach } = jobAt(cycle, calls);
      if (load) {
        const [before, last] = spanOf(call - 1, calls),
          source = cycle - 7 < first ? before + last + cycle - 7 - first : cycle - 7;
        if (!stacked(source)) continue;
        if (cycle + reach < end ? stowed(cycle) : stowed(cycle) && !ship) continue;
      } else {
        if (cycle - reach < first ? !ship : !stowed(cycle - reach)) continue;
        if (stacked(cycle)) continue;
      }
      const p = cargoAt(t, lane, lane.crane, cycle);
      // At the quay the crane works in the frame of its berth.
      if (p.where === "ship") Object.assign(p, place(ship, p.x, p.z));
      else if (p.where === "sts") Object.assign(p, place(berth.ship.frame, p.x, p.z));
      list.push([cycle, p]);
    }
  }
  return list;
}

// The tugs, at the manoeuvre that is nearest in time or at their moorings.
export function tugsAt(port, t) {
  let near = { away: Infinity };
  for (const berth of port.berths) {
    const last = lastCall(berth, t);
    for (const call of [last, last + 1]) {
      const { etb, etd } = timesOf(berth, call);
      for (const at of [etb, etd]) {
        const away = Math.abs(t - at);
        if (away < near.away) near = { away, berth, call, at, leaving: at === etd };
      }
    }
  }
  const { berth, call, at, leaving } = near;
  const { frame } = berth.ship,
    { design } = shipOf(berth, call);
  const work = mission(port.base, {
    frame,
    design,
    dock: docked(port, frame) && dockTime(port.lane, berth.ship, design),
    ship: (u) => shipAt(port, berth, call, at + u),
    leaving,
  });
  return fleetAt(port.base, work, t - at);
}
