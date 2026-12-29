// How late the ships leave when an incident stops some of their quay cranes, once the other ones have shared
// what is left. The moves of each crane are those of its call. The bays where they are, the room that two
// cranes need and the time to move one are made up, as the wiki says.
import { currentCall, movesAt, shipOf, timesOf } from "../calls.js";
import { split } from "../cranesplit.js";
import { cycleSeconds, spanOf } from "../sim.js";

const rules = {
    apart: 3, // bays, 38 m, for cranes that are 28 m wide
    hop: 180, // seconds to take a crane to the bays of another one and make it ready
  },
  seen = 300, // seconds that an incident goes on once all of them work again, each one in its place
  worth = 60, // seconds that a ship has to win for its cranes to change their work
  known = new WeakMap(); // what recover() gives, by its stops, as several ask for the same ones

// What each crane has left of a call, as split() takes it, when those of `cuts`, by their index, stop at those
// hours for `delay` seconds. `hour` is the first one. Each bay of the ship is for the nearest crane, whose
// moves are shared among its bays as the containers that they have on deck. One without bays has them where
// it stands.
function leftOf({ G, port, traffic }, berth, call, hour, cuts, delay) {
  const { etd } = timesOf(berth, call),
    done = (n, t) => {
      const { in: ashore, out } = movesAt(port, { ...berth, cranes: [n] }, call, t);
      return ashore + out;
    },
    list = berth.cranes
      .map((n) => {
        const crane = n - 1,
          at = cuts.get(crane) ?? hour,
          [first, count] = spanOf(call, traffic.cranes[crane].calls),
          begins = first * cycleSeconds,
          ends = begins + count * cycleSeconds,
          moves = done(n, etd) - done(n, at);
        return {
          ...{ crane, home: G.cranes[crane].col, moves, ends },
          from: Math.max(0, begins - hour),
          back: cuts.has(crane) ? at + delay - hour : 0,
          pace: (ends - Math.max(begins, at)) / moves,
        };
      })
      .filter((c) => c.moves > 0 && c.pace > 0)
      .sort((a, b) => a.home - b.home),
    last = Math.max(...list.map((c) => c.ends)),
    load = new Map();
  for (const { col, levels } of shipOf(berth, call).design.stacks)
    load.set(col, (load.get(col) ?? 0) + levels);
  const bays = [...load].sort((a, b) => a[0] - b[0]);
  return list.map((c, k) => {
    const from = k ? (list[k - 1].home + c.home) / 2 : -Infinity,
      to = k < list.length - 1 ? (c.home + list[k + 1].home) / 2 : Infinity,
      own = bays.filter(([col]) => col >= from && col < to),
      all = own.reduce((sum, [, n]) => sum + n, 0);
    let [sum, given] = [0, 0];
    return {
      ...{ ...c, leaves: c.ends < last },
      bays: (all ? own : [[c.home, 1]]).map(([col, n]) => {
        const before = given;
        sum += n;
        given = Math.round((c.moves * sum) / (all || 1));
        return [col, given - before];
      }),
    };
  });
}
// The ships at work whose cranes are among the stops of jam(), as { berth, call, alone, late, slack, takes }:
//   alone   seconds that its last move is late when each crane goes on with its own work
//   late    the same when they share it
//   slack   seconds that each one that stops had left before that last move, by its index
//   takes   [{ crane, from, moves, at }], the moves that one takes from another and the hour, the ones of
//           those that stop first
export function recover(world, stops, delay) {
  if (!known.has(stops)) known.set(stops, shared(world, stops, delay));
  return known.get(stops);
}
// The same, worked out
function shared(world, stops, delay) {
  const cuts = new Map(
      [...stops].flatMap(([id, { cut }]) =>
        id.startsWith("sts ") ? [[Number(id.slice(4)), cut]] : [],
      ),
    ),
    hour = Math.min(...cuts.values());
  return world.port.berths.flatMap((berth) => {
    if (!berth.cranes.some((n) => cuts.has(n - 1))) return [];
    const call = currentCall(world.port, berth, hour),
      { etb, etd } = timesOf(berth, call);
    if (hour < etb || hour >= etd) return [];
    const cranes = leftOf(world, berth, call, hour, cuts, delay),
      still = cranes.filter((c) => c.back);
    if (!still.length) return [];
    const plan = Math.max(...cranes.map((c) => c.ends)) - hour,
      found = split(cranes, { ...rules, rest: Math.max(...still.map((c) => c.back)) + seen }),
      better = found.alone - found.ends >= worth;
    return [
      {
        ...{ berth: berth.index, call, alone: found.alone - plan },
        late: (better ? found.ends : found.alone) - plan,
        slack: new Map(still.map((c) => [c.crane, plan + hour - c.ends])),
        takes: (better ? found.takes : [])
          .toSorted((a, b) => Number(cranes[b.of].back > 0) - Number(cranes[a.of].back > 0))
          .map(({ by, of, moves, at }) => ({
            ...{ crane: cranes[by].crane, from: cranes[of].crane, moves, at: hour + at },
          })),
      },
    ];
  });
}
