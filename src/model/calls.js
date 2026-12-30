// Port calls. Ships come in from the west, work their stay with the cranes of the berth that have
// trucks and leave to the east, nearly always one at a time. Everything is a function of time.
import { basinPose } from "./basin.js";
import { dockPose, dockTime } from "./dock.js";
import { codeOf, fleets, voyage } from "./fleet.js";
import { inDock } from "./front.js";
import { channel, place, sail, shift, smooth, tugLength } from "./motion.js";
import { noise } from "./noise.js";
import { pilotTrip } from "./pilot.js";
import { proforma, week } from "./proforma.js";
import { apart } from "./ripple.js";
import { models } from "./shipmodels.js";
import { callOf, cargoAt, clocks, cycleSeconds, jobAt, round, spanOf, splitAt } from "./sim.js";
import { shipDesign } from "./stowage.js";
import { fleetAt, mission, speed, tugBase } from "./tugs.js";

export { callOf, channel, sail, shift, tugLength };

// Cycles from the last line ashore to the first crane move, and at the end, by the clock of each
// crane, which goes up to five minutes ahead.
const start = 6;

// Model of a ship of carrier `line` that takes the berth of a planned one: the same or, when only one
// carrier has it, the largest of its own that comes in that length, if any.
function sister({ model, length }, line) {
  const only = (k) => models[k].line,
    comes = ([min, , max]) => length >= min && length <= max;
  if (!model || only(model) === undefined || only(model) === line) return model;
  return Object.keys(models).findLast((k) => only(k) === line && comes(models[k].length));
}
// Remainder from 0 to k - 1, also when n is negative
const mod = (n, k) => ((n % k) + k) % k;
// Seconds that the clock of a time zone is ahead of UTC at a time
function aheadIn(zone) {
  const format = new Intl.DateTimeFormat("en", { timeZone: zone, timeZoneName: "longOffset" });
  return (t) => {
    const { value } = format.formatToParts(t * 1000).find((p) => p.type === "timeZoneName"),
      [, sign, h, m] = value.match(/([+-])(\d\d):(\d\d)/) ?? [0, "+", 0, 0];
    return (sign === "-" ? -60 : 60) * (60 * h + Number(m));
  };
}
const turn = 6 * 3600, // seconds of a shift of the port, that begin at 2, 8, 14 and 20
  most = 0.4; // of a call, that a crane may come later or leave before
// The part that each crane of a berth has in a call, as the `cuts` of spanOf(). As on any quay they
// change from one call to the next one: up to half of them stay out, and of the others some come or leave
// with a change of shift. One of them always works it whole.
function crews({ index, cranes, calls: { weekly, list } }, ahead) {
  const made = new Map(),
    plan = [...list]; // the usual one, also while retime() has another
  return (call) => {
    if (made.has(call)) return made.get(call);
    const [first, count] = spanOf(call, { weekly, list: plan }),
      chance = (...key) => noise("crew", index, call, ...key),
      order = [...cranes.keys()].sort((a, b) => chance(a) - chance(b)),
      out = Math.floor(chance("out") * (Math.floor(cranes.length / 2) + 1)),
      begins = first * cycleSeconds,
      local = begins + ahead(begins) - turn / 3,
      cuts = cranes.map(() => [0, 0]);
    // The changes of shift while the ship is worked, in rounds from its first move
    const changes = [];
    for (let s = turn - mod(local, turn); s < count * cycleSeconds; s += turn)
      // On the night that the clocks change, an hour before or after
      changes.push((s + ahead(begins) - ahead(begins + s)) / cycleSeconds / round);
    const rounds = count / round,
      // Not for less than an hour and a half
      early = changes.map(Math.ceil).filter((k) => k > 2 && k <= most * rounds),
      late = changes.map(Math.floor).filter((k) => k < rounds - 2 && k >= (1 - most) * rounds);
    // One of them for half of the cranes, and `usual` for the rest
    const pick = (options, usual, ...key) =>
      options[Math.floor(2 * chance(...key) * options.length)] ?? usual;
    for (const [place, i] of order.slice(0, order.length - out).entries()) {
      const from = place ? pick(early, 0, i, "from") : 0,
        to = place ? pick(late, rounds, i, "to") : rounds;
      cuts[i] = [round * from, round * (to - from)];
    }
    made.set(call, cuts);
    return cuts;
  };
}
// Berths with their calls of the week, which the rest of this file works from. It runs once, on
// load. `traffic` has to come from dispatch(G) with this same G, and the result has a copy of it
// whose lanes know their `berth` and their `calls`. `zone` is the one of the terminal.
export function portCalls(G, traffic, zone = "Europe/Madrid") {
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
    return Object.defineProperty(own, "design", {
      // Only the first read works it out
      get: () => (design ??= shipDesign(own)),
    });
  };
  const planned = G.berths.map((b) => vessel({ ...b }));
  // Ships of the week: the planned one and copies of it with the name and carrier of real ones of
  // about its length. Two in a row are never of the same carrier. After four, when no more of that
  // size are left, one of the list comes again or, if none of them fits, a new one of any size.
  function roster(ship, n) {
    const list = [ship],
      // Metres of difference between its length and that of the planned ship
      away = (s) => Math.abs(s.length - ship.length),
      // Calls that a carrier already has. In the choice each one counts as 15 m of difference.
      used = (line) => list.filter((s) => s.line === line).length;
    while (list.length < n) {
      const v = list.length,
        // Not of the carrier before nor, for the last call, of the first one: the week repeats
        fits = (s) => s.line !== list[v - 1].line && !(v === n - 1 && s.line === ship.line);
      const found = pool
        .filter((s) => fits(s) && !taken.has(s.name.toUpperCase()))
        .sort((a, b) => away(a) + 15 * used(a.line) - away(b) - 15 * used(b.line))[0];
      if (found && (v < 4 || away(found) < ship.length / 4 || !list.some(fits))) {
        const { name, line } = found;
        taken.add(name.toUpperCase());
        list.push(vessel({ ...ship, name, vessel: name, line, model: sister(ship, line) }));
      } else {
        // Calls that a ship already has
        const times = (s) => list.filter((o) => o === s).length;
        list.push(list.filter(fits).sort((a, b) => times(a) - times(b))[0] ?? ship);
      }
    }
    return list;
  }
  // Numbers, from 1 as on the screen, of the cranes of a ship that have trucks. The rest are idle.
  const cranesOf = (ship) =>
    G.cranes.flatMap((c, i) => (c.ship === ship && traffic.cranes[i] ? [i + 1] : []));
  const base = tugBase(G),
    // Seconds that the way of a berth takes to its ship and to its tugs
    ways = G.berths.map((b) => {
      const { x } = place(b.frame, b.x + (b.along ?? 0), 0),
        inside = docked(G.sea || {}, b.frame);
      return (
        (inside ? dockTime(G.sea.lane, b, { ...b, centre: 0 }) : shift.in) + (x - base.x) / speed
      );
    }),
    // In a very large terminal all of them go faster, to have finished before others begin.
    haste = Math.max(1, ...ways.map((s) => s / 1480));
  // `main` are the berths that lie along the front, more or less. One without cranes counts as if it
  // had one.
  const plans = proforma(
    G.berths.map((b, i) => ({
      length: b.length,
      cranes: Math.max(1, cranesOf(b).length),
      main: Math.cos(b.frame.angle) > 0.7,
      // Its tugs sail more than a quarter of an hour before it makes fast, and are back that long
      // after it lets go, with up to 220 s for the work itself.
      slow: ways[i] > 900 - 220,
    })),
  );
  // `ship` is the planned one, which gives the place, and `ships` the one of each call of the week.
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
  const ahead = aheadIn(zone),
    cuts = berths.map((b) => crews(b, ahead)),
    cranes = traffic.cranes.map((lane, i) => {
      if (!lane) return lane;
      const { index, calls, cranes: team } = berths.find((b) => b.ship === G.cranes[i].ship),
        place = team.indexOf(i + 1),
        own = {
          weekly: calls.weekly,
          // The one of the berth, that retime() changes
          get list() {
            return calls.list;
          },
          cuts: (call) => cuts[index](call)[place],
        };
      return { ...lane, calls: own, berth: index };
    });
  // Ships are out of sight beyond the haze, which grows with the terminal.
  const scale = Math.max(1, G.plan.quay / 900, -G.gate.fence / 620);
  const lane = G.sea?.lane; // where the ships of the docks turn
  return {
    berths,
    end: Math.max(G.half, G.side?.x ?? 0),
    base,
    lane,
    haste,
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
// The plan of a berth and the list of its work when a call comes `late` seconds later, a multiple of
// half an hour, and the ones after it wait until it has left. `slips` are the seconds that each one of
// them comes later, from that call on.
export function postponed(berth, call, late) {
  const plan = berth.plan.map((p) => ({ ...p })),
    list = berth.calls.list.map((c) => [...c]),
    slips = [];
  for (let k = 0, by = late; by > 0 && k < plan.length; k++) {
    const { etd } = timesOf(berth, call + k),
      next = timesOf(berth, call + k + 1).etb,
      i = mod(call + k, plan.length);
    plan[i].etb += by;
    list[i][0] += by / cycleSeconds;
    slips.push(by);
    by = etd + by + Math.min(apart, next - etd) - next;
  }
  return { plan, list, slips };
}
// Gives a berth other times, those of postponed(), and returns what puts its own ones back.
export function retime(port, index, plan, list) {
  const { [index]: berth } = port.berths,
    own = [berth.plan, berth.calls.list],
    set = (times, work) => {
      berth.plan = times;
      berth.calls.list = work;
      pilots.delete(port);
    };
  set(plan, list);
  return () => set(...own);
}
// Last call that has berthed at a given time, even if it has already left.
function lastCall({ plan }, t) {
  const w = Math.floor(t / week),
    at = t - w * week;
  return w * plan.length + plan.findLastIndex(({ etb }) => etb <= at);
}
// Ship of a call. The list starts again every week.
export const shipOf = ({ ships }, call) => ships[mod(call, ships.length)];
// Code and voyage of a call, as in the berth plan. Each ship has its own count, which goes up
// every time that it returns.
export function visit(berth, call) {
  const { ships } = berth,
    ship = shipOf(berth, call),
    // Calls of this ship in a list
    turns = (list) => list.filter((s) => s === ship).length;
  return `${ship.code} ${voyage(
    Math.floor(call / ships.length) * turns(ships) +
      turns(ships.slice(0, mod(call, ships.length))) +
      137 * (berth.index + 1) * (ships.indexOf(ship) + 2),
  )}`;
}
// Cranes of a berth that work a call, by the number of their STS, with their part of it: from 0, the
// first move of the call, to 1, the last one
export function crewOf(port, berth, call) {
  const [first, count] = spanOf(call, berth.calls);
  return berth.cranes.flatMap((id) => {
    const [begins, own] = spanOf(call, port.traffic.cranes[id - 1].calls),
      from = (begins - first) / count;
    return own ? [{ id, from, to: from + own / count }] : [];
  });
}
// Part of the time that a crane has work, by the calls of the last ten weeks at a time
export function share(calls, t) {
  const n = 10 * calls.list.length,
    last = callOf(Math.floor(t / cycleSeconds), calls);
  let cycles = 0;
  for (let k = 0; k < n; k++) cycles += spanOf(last - k, calls)[1];
  return cycles / (10 * calls.weekly);
}
// Moves of a call finished at a given time.
export function movesAt(port, berth, call, t) {
  const moves = { in: 0, out: 0 };
  for (const n of berth.cranes) {
    const lane = port.traffic.cranes[n - 1],
      [first, count] = spanOf(call, lane.calls),
      done = clocks(t, lane).sts / cycleSeconds - first,
      // How many of the jobs that go one way have got to a second of their cycle
      ended = (way, at) =>
        Math.min(count / 2, Math.max(0, Math.floor((done - way - at / cycleSeconds) / 2) + 1)),
      // And the lifts of the other one of 20 ft, in the jobs of a round that have two
      more = (way, at) =>
        [0, 2, 4, 6, 8, 10]
          .filter((k) => splitAt(lane, first + way + k))
          .reduce((sum, k) => sum + Math.max(0, Math.ceil((ended(way, at) - k / 2) / 6)), 0);
    // A container is ashore 73 s after its cycle begins, or aboard at 121.
    moves.in += ended(0, 73) + more(0, 133);
    moves.out += ended(1, 121) + more(1, 34);
  }
  return moves;
}
// The same for each of its cranes, by the number of its STS.
export const teamAt = (port, berth, call, t) =>
  crewOf(port, berth, call).map((one) => ({
    ...one,
    ...movesAt(port, { ...berth, cranes: [one.id] }, call, t),
  }));
// Calls whose ship is on its way in or at the quay at some moment between two times, by berthing
// time. Both have to be finite numbers: with others it may throw or never end. `moves` are lifts of
// the cranes, and `places` those of 40 ft on board that they empty and fill again.
export function callsBetween(port, from, to) {
  const list = [];
  for (const b of port.berths)
    for (let call = lastCall(b, from); ; call++) {
      const times = timesOf(b, call),
        eta = times.etb - approach(port, b, call);
      if (eta >= to) break;
      if (times.etd <= from) continue;
      const crew = crewOf(port, b, call);
      list.push({
        id: `${b.index}/${call}`,
        berth: b.index,
        call,
        ship: shipOf(b, call),
        visit: visit(b, call),
        eta,
        ...times,
        moves: movesAt(port, b, call, times.etd),
        places: crew.reduce(
          (sum, { id }) => sum + spanOf(call, port.traffic.cranes[id - 1].calls)[1] / 2,
          0,
        ),
        cranes: crew.map(({ id }) => id),
        crew,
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

// Whether the ships of a berth come in as dock.js says. Only a chain of quays gives a `lane`: the
// ones of Muelle 2 of any other plan follow basin.js.
const docked = (port, frame) => port.lane && inDock(frame);
// Frame of the ship of a given call, or null out of sight. Moored, it is the one of its quay.
export function shipAt(port, berth, call, t) {
  const { etb, etd } = timesOf(berth, call),
    u = t - etb,
    w = t - etd,
    { frame } = berth.ship;
  if (docked(port, frame)) {
    const { design } = shipOf(berth, call),
      pose = dockPose(port.far, port.lane, berth.ship, design, u, w, port.haste);
    return pose && { call, ...pose };
  }
  if (frame.angle) {
    const pose = basinPose(port.far, frame, shipOf(berth, call).design, u, w);
    return pose && { call, ...pose };
  }
  const across = channel - shipOf(berth, call).design.centre;
  // x is metres from the berth along the quay, and side goes from 0 alongside to 1 in the fairway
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
// How far the boom of a crane of a berth is raised, from 0 to 1, with the `calls` of its lane or, without
// them, for the whole call. It goes down once the ship is made fast, or a quarter of an hour before its
// first container, and up again after the last one, well before the ship lets go.
const lifting = 240, // seconds
  secured = 60, // from the last line ashore
  clearance = 300; // before the first line is let go
export function boomAt(berth, t, calls = berth.calls) {
  const [first, count] = spanOf(lastCall(berth, t), calls);
  if (!count) return 1;
  const [etb, etd] = [first - start, first + count + start].map((n) => n * cycleSeconds),
    lowered = smooth((t - etb - secured) / lifting),
    raised = smooth((t - etd + clearance + lifting) / lifting);
  return 1 - lowered + raised;
}
// The ship of a berth in sight, as a list of one or none. Two calls are always hours apart.
export function shipsAt(port, berth, t) {
  const call = lastCall(berth, t);
  return [call, call + 1].map((c) => shipAt(port, berth, c, t)).filter(Boolean);
}
// The call whose ship is at the quay or on its way out and, once it is out of sight, the next one.
export function currentCall(port, berth, t) {
  const call = lastCall(berth, t);
  return shipAt(port, berth, call, t) ? call : call + 1;
}
// Containers of a lane in sight, as [cycle, place]. A cell of the ship or a place in the block
// always holds one box or none. At rest, a box that has just come in takes the number of the
// next one to go out, of the same carrier. Two of 20 ft that a quay crane takes one by one are two
// entries, the second one with half a cycle more.
export function laneCargo(port, lane, t) {
  const { calls } = lane,
    berth = port.berths[lane.berth],
    { sts, rtg } = clocks(t, lane),
    now = Math.floor(sts / cycleSeconds),
    current = callOf(now, calls),
    // The nearest call that this crane works, from a given one on or, with -1, backwards
    worked = (call, way) => {
      while (!spanOf(call, calls)[1]) call += way;
      return call;
    },
    list = [];
  // A move is over when the clock of that end goes past the end of its cycle.
  const stowed = (cycle) => sts >= (cycle + 1) * cycleSeconds,
    // The same at the block, by the clock of the RTG
    stacked = (cycle) => rtg >= (cycle + 1) * cycleSeconds;
  for (const call of [current, worked(current + 1, 1)]) {
    const [first, count] = spanOf(call, calls),
      end = first + count,
      ship = shipAt(port, berth, call, t),
      from = Math.max(first, Math.min(now, end) - 16);
    for (let cycle = from; cycle < Math.min(end, from + 32); cycle++) {
      const { load, reach } = jobAt(cycle, calls);
      if (load) {
        const [before, last] = spanOf(worked(call - 1, -1), calls),
          source = cycle - 7 < first ? before + last + cycle - 7 - first : cycle - 7;
        if (!stacked(source)) continue;
        if (cycle + reach < end ? stowed(cycle) : stowed(cycle) && !ship) continue;
      } else {
        if (cycle - reach < first ? !ship : !stowed(cycle - reach)) continue;
        if (stacked(cycle)) continue;
      }
      for (const key of splitAt(lane, cycle) ? [cycle, cycle + 0.5] : [cycle]) {
        const p = cargoAt(t, lane, lane.crane, key);
        // At the quay the crane works in the frame of its berth.
        const quay = berth.ship.frame,
          frame = { ship, sts: quay, quay }[p.where];
        if (frame) Object.assign(p, place(frame, p.x, p.z), { angle: frame.angle + p.angle });
        list.push([key, p]);
      }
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
  return fleetAt(port.base, mission(port.base, manoeuvre(port, near)), t - near.at);
}
// A ship that comes in or leaves at a time, as those who help it need it
function manoeuvre(port, { berth, call, at, leaving }) {
  const { frame, along } = berth.ship,
    { design } = shipOf(berth, call),
    { haste } = port;
  return {
    at,
    frame,
    design,
    dock: docked(port, frame) && dockTime(port.lane, berth.ship, design, haste),
    along,
    haste,
    // Pose of the ship u seconds after the manoeuvre, or before it when u is negative
    ship: (u) => shipAt(port, berth, call, at + u),
    leaving,
  };
}
// The manoeuvres of a week, in order, and the trip that each pilot boat is making
const pilots = new WeakMap();
// The two pilot boats, as frames like those of the tugs. They take turns, since a trip out to sea
// may not be over when the next one begins.
export function pilotsAt(port, t) {
  if (!pilots.has(port)) {
    const jobs = port.berths
      .flatMap((berth) =>
        berth.plan.flatMap((_, call) => {
          const { etb, etd } = timesOf(berth, call);
          return [etb, etd].map((at) => ({ berth, call, at: mod(at, week), leaving: at === etd }));
        }),
      )
      .sort((a, b) => a.at - b.at);
    pilots.set(port, { jobs, trips: [] });
  }
  const { jobs, trips } = pilots.get(port);
  // Each boat takes every other job. It is doing the nearest one of its own, or waits at the
  // pontoon.
  return [0, 1].map((boat) => {
    let away = Infinity; // seconds since the nearest one of its own, or until it when negative
    let job;
    for (let i = boat; i < jobs.length; i += 2) {
      const own = mod(t - jobs[i].at + week / 2, week) - week / 2;
      if (Math.abs(own) < Math.abs(away)) [away, job] = [own, jobs[i]];
    }
    if (trips[boat]?.job !== job) {
      const { berth, call, leaving } = job,
        // The list starts at the first week, and the ships are the same ones every week.
        { etb, etd } = timesOf(berth, call),
        at = leaving ? etd : etb;
      trips[boat] = { job, work: pilotTrip(port, boat, manoeuvre(port, { ...job, at })) };
    }
    return trips[boat].work(away);
  });
}
