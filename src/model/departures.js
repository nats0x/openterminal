// The next departures: what is still to be loaded on each ship and each train, when that ends at the pace of
// now, and which of its containers have not come yet. What a train leaves in the stack goes on the next one, and
// what it gives to a truck goes on a ship.
import { callsBetween, movesAt, timesOf } from "./calls.js";
import { noise } from "./noise.js";
import { roadJobs, yardMoves, yardUnit } from "./railyard.ts";
import { cycleSeconds, lateAt, spanOf } from "./sim.js";
import { comesAt, delayOf, leavesAt, simulatedTrains } from "./traintrip.js";

const minute = 60,
  hour = 60 * minute,
  lines = 15 * minute, // from the last move of a ship to its departure
  carry = 20 * minute, // from the train to the quay
  connection = 90 * minute, // the least that is planned from a train to the last move of a ship
  soon = 6 * hour; // before it berths, for a ship to be on the list
const tight = hour; // a container with less time to spare may miss its ship

const booked = new WeakMap(); // calls of shipOf() of each terminal, by the number of the container
// Containers that a train brings for a ship, as { n, at, id }, with the hour at which each one is on its truck
const forShips = (r, turn) =>
  r.yard.start.flatMap((later, j) =>
    roadJobs(r, j, turn + later)
      .filter((o) => o.leaves)
      .map(({ at, id }) => ({ n: yardUnit(turn, id), at, id })),
  );
// The call for which a train brings a container that has to be on its truck at the hour `at`, as it was booked:
// one of the next two that it would be in time for if the train kept to its plan
export function shipFor(port, turn, { n, at }) {
  const known = booked.get(port) ?? new Map();
  booked.set(port, known);
  const key = `${turn} ${n}`;
  if (known.has(key)) return known.get(key);
  if (known.size > 500) known.clear();
  const planned = at - delayOf(turn) + connection,
    next = callsBetween(port, planned, planned + 4 * 24 * hour)
      .filter((c) => c.etd - lines >= planned)
      .sort((a, b) => a.etd - b.etd),
    call = next[noise("ship", n) < 0.6 ? 0 : 1] ?? next[0] ?? null;
  known.set(key, call);
  return call;
}

// Rows of the list at the hour t, in UTC seconds, by departure and with the ones at risk first. Each one is
// { id, kind, name, leaves, done, total, ends, missing, risk }: `ends` is when the last container is on, and
// `missing` the ones that have not come, as { n, id, train, comes, spare, risk }, with the seconds that each one has
// to spare. `train` is the row of simulatedTrains() of the one that brings it.
export function departures({ G, port }, t) {
  const r = G.rail?.yard ? G.rail : null,
    trains = r ? simulatedTrains(r, t) : [],
    coming = trains.filter((n) => !n.over);
  // How much later than in the scene a train is thought to come. Once there, its hours are known.
  const slip = ({ turn, came, arrival, eta }) => (came ? 0 : (arrival ?? eta) - comesAt(r, turn)),
    onTrain = coming.flatMap((train) =>
      forShips(r, train.turn).map((o) => ({
        ...o,
        train,
        comes: o.at + slip(train),
        call: shipFor(port, train.turn, o),
      })),
    );
  const ships = callsBetween(port, t, t + soon).map((c) => {
    const berth = port.berths[c.berth],
      { etd } = timesOf(berth, c.call),
      last = Math.max(
        ...c.cranes.map((id) => {
          const lane = port.traffic.cranes[id - 1],
            [first, count] = spanOf(c.call, lane.calls),
            // The last job of a crane is a load, which is aboard at second 121.
            ends = (first + count - 1) * cycleSeconds + 121 - lane.phase;
          return ends + lateAt(lane, Math.min(t, ends) + lane.phase);
        }),
      );
    const missing = onTrain
      .filter((o) => o.call?.id === c.id && o.comes + carry > t)
      .map(({ n, id, train, comes }) => ({
        ...{ n, id, train, comes },
        spare: etd - lines - comes - carry,
      }))
      .map((o) => ({ ...o, risk: o.spare < tight }))
      .sort((a, b) => a.spare - b.spare);
    return {
      ...{ id: `ship ${c.id}`, kind: "ship", name: c.ship.vessel, visit: c.visit, berth: c.berth },
      ...{ leaves: etd, here: t >= c.etb, total: c.moves.out, ends: last, missing },
      done: movesAt(port, berth, c.call, t).out,
      risk: missing.some((o) => o.risk),
    };
  });
  const rails = coming
    .filter(({ came, turn }) => came || comesAt(r, turn) - t < hour)
    .map((train) => {
      const { turn, operator, name } = train,
        // Its cranes load it one after the other, with what they took off the train before.
        own = r.yard.start.flatMap((later, j) =>
          yardMoves(r, turn + later).filter((m) => m.crane === j),
        ),
        loads = own.filter((m) => m.loading),
        before = trains.find((n) => n.turn === turn - 1),
        off = new Set(loads.filter((m) => !m.road).map((m) => m.n)),
        missing = r.yard.start
          .flatMap((later, j) => yardMoves(r, turn - 1 + later).filter((m) => m.crane === j))
          .filter((m) => !m.loading && off.has(m.n) && m.at > t)
          .map(({ n, at }) => ({ n, train: before, comes: at }));
      return {
        ...{ id: `train ${turn}`, kind: "train", name: `${operator} ${name}`, train, missing },
        ...{ leaves: leavesAt(r, turn), here: Boolean(train.came), total: loads.length },
        ends: Math.max(...loads.map((m) => m.at)),
        done: loads.filter((m) => m.at <= t).length,
        risk: false,
      };
    });
  return [...ships, ...rails].sort((a, b) => b.risk - a.risk || a.leaves - b.leaves);
}
