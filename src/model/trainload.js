// What a train of the scene brings to the terminal: every place for a container on its wagons and, when there
// is one there, its weight and the hour at which a crane takes it off.
import { noise } from "./noise.js";
import { isLoading, moveSeconds, railUnit, trainPeriod, wagonPitch } from "./rail.ts";
import { consist, yardLoad, yardMoves } from "./railyard.ts";

// Tonnes of a loaded container, from the lightest to the heaviest: guesses under the 30.48 of ISO 668
const tonnes = { 20: [9, 25], 40: [10, 29], tank: [17, 28], reefer: [18, 30] };
const weigh = (n, feet, cargo) => {
  const [least, most] = tonnes[cargo] ?? tonnes[feet];
  return Math.round(10 * (least + (most - least) * noise("tonnes", n))) / 10;
};

// The train of a turn as its metres of wagons, `long`, and its `places`, from the engine back, as { id, x, feet, wagon, box }: `x` are the metres from
// the first wagon to its middle, `wagon` is from 1 and `box` is null for an empty one. A box has its number `n`
// for code(), its `cargo`, its `mass` in tonnes, the hour `at` at which it is on the ground, the `crane` that takes
// it off, from 1, and `road`, whether it leaves at once in a truck. A train that comes to load brings nothing.
export function trainLoad(r, turn) {
  if (!r.yard)
    return {
      long: wagonPitch * r.wagons,
      places: Array.from({ length: r.wagons }, (_, i) => {
        const n = railUnit(turn, i);
        return {
          ...{ id: i, x: wagonPitch * (i + 0.5), feet: 40, wagon: i + 1 },
          box: isLoading(turn)
            ? null
            : {
                ...{ n, cargo: "dry", mass: weigh(n, 40), crane: 1, road: false },
                at: turn * trainPeriod(r) + i * moveSeconds + 73.5,
              },
        };
      }),
    };
  const { start, first, part, cranes } = r.yard,
    lifts = new Map(
      [...new Set(start)]
        .flatMap((k) => yardMoves(r, turn + k))
        .filter((m) => !m.loading)
        .map((m) => [m.n, m]),
    );
  const places = consist(r, turn)
    .loads.map(({ u, feet, wagon, full, cargo }, id) => {
      const { n } = yardLoad(r, turn, id),
        lift = full && lifts.get(n);
      return {
        ...{ id, x: u - first, feet, wagon: wagon + 1 },
        box: lift
          ? {
              ...{ n, cargo, mass: weigh(n, feet, cargo) },
              ...{ at: lift.at, crane: lift.crane + 1, road: lift.road },
            }
          : null,
      };
    })
    .sort((a, b) => a.x - b.x);
  return { long: part * cranes, places };
}
