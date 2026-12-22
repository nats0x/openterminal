// Port calls. Ships come in from the west, work one batch per crane and leave to the east,
// so they never meet head-on. Everything is a function of time.
import { batchSize, cargoAt, clocks, cycleSeconds } from "./sim.js";
import { halfBreadth, shipDesign } from "./stowage.js";

export const variants = 3, // ships that take turns at each berth
  channel = 128, // centre of the fairway, between the moored ships and the breakwater
  shift = { out: 65, in: 75 }; // seconds of the sideways move with tugs
const accel = 0.08,
  cruise = 11,
  settle = 25, // from the last line ashore to the first crane move
  work = settle + cycleSeconds + batchSize * cycleSeconds + 25;

const fleets = [
  ["Vistula Maersk", "Madrid Maersk", "Volga Maersk", "Munich Maersk"],
  ["MSC Oscar", "MSC Zoe", "MSC Sandra", "MSC Marina"],
  ["Berlin Express", "Dublin Express", "Manila Express", "Santos Express"],
  ["ONE Innovation", "ONE Infinity", "ONE Integrity", "ONE Triumph"],
  ["Ever Given", "Ever Ace", "Ever Golden", "Ever Bliss"],
  ["CMA CGM Tage", "CMA CGM Loire", "CMA CGM Rhone", "CMA CGM Thames"],
  ["COSCO Shipping Rose", "COSCO Pride", "COSCO Hope", "COSCO Faith"],
  ["OOCL Shenzhen", "OOCL Spain", "OOCL Hong Kong", "OOCL Piraeus"],
];
const mod = (n, k) => ((n % k) + k) % k;
const smooth = (u) => {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (6 * x - 15) + 10);
};
// Distance covered t seconds after setting off. Arrivals run it backwards.
export function sail(t) {
  if (t <= 0) return 0;
  const ramp = cruise / accel;
  return t < ramp ? (accel * t * t) / 2 : (cruise * ramp) / 2 + cruise * (t - ramp);
}

export function portCalls(G, traffic) {
  const taken = new Set([
    ...G.berths.map((b) => b.vessel.toUpperCase()),
    ...G.blocks.map((b) => b.name.trim().toUpperCase()),
  ]);
  const rename = (line) => {
    const free = fleets[line].find((n) => !taken.has(n.toUpperCase()));
    let name = free;
    for (let n = 2; !name; n++)
      if (!taken.has(`${fleets[line][0]} ${n}`.toUpperCase())) name = `${fleets[line][0]} ${n}`;
    taken.add(name.toUpperCase());
    return name;
  };
  // Neighbours take turns: while one half of the berths changes ships, the other half works.
  // The ships of a half move in step and keep their distances.
  const halves = [0, 1].map((h) => G.berths.filter((_, i) => i % 2 === h)).filter((l) => l.length);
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
        name = v ? rename(line) : ship.name,
        own = { ...ship, name, vessel: name.trim(), line };
      return Object.assign(own, { design: shipDesign(own) });
    }),
  }));
  const schedule = { berths, every, period, stay, fairway, change, transit, far };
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
export const shipOf = (berth, call) => berth.ships[mod(call, variants)];
// Call that a crane cycle belongs to. Off cycles belong to the call they follow.
export const callOf = (cycle, { first, every }) => Math.floor((cycle - first) / every);

// Position of the ship of a given call, measured from its place at the quay.
export function shipAt(port, berth, call, t) {
  const u = t - berth.ready - call * port.period,
    across = channel - shipOf(berth, call).design.centre;
  const pose = (state, x, side) => ({ call, state, x, z: across * side });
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
      if (p.where === "ship") {
        p.x += ship.x;
        p.z += ship.z;
      }
      list.push([cycle, p]);
    }
  }
  return list;
}

// Two tugs per berth wait by the breakwater, push the ship in and pull it out.
export const tugLength = 24.5,
  tugHome = 210;
export function tugsAt(port, berth, t) {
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
    return { x, z: tugHome + (touch - tugHome) * close, close };
  });
}
