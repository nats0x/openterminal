// What an incident costs, before it is seen
import { postponed, shipOf } from "../calls.js";
import { shipThen, spare } from "./common.js";
import { scenarios } from "./index.js";

const samples = 240; // hours of the window of an incident at which its figures are looked at
// Number of a figure, which may be hours and minutes such as 4:30
const amount = (n) => Number(String(n).replace(":", "."));

// Places where an incident is tried, in order. The cranes that stop and the ship that comes late are those
// that somebody chose. An accident without room where it was asked for goes to the best place that has it.
export function placesOf(world, { key, ids, base }) {
  const scenario = scenarios.find((s) => s.key === key),
    fixed = ids.length && ["cranes", "ship"].includes(scenario.asks);
  return [...new Set([...ids.slice(0, 1), ...(fixed ? [] : scenario.first(world, base))])];
}
// The ships that leave later than in the plan because of the one that is late at each berth, as { name, by }
// with the seconds
function followers({ port }, late) {
  return late.flatMap(([berth, call, by]) =>
    postponed(port.berths[berth], call, by)
      .slips.slice(1)
      .map((s, k) => ({ name: shipOf(port.berths[berth], call + k + 1).vessel, by: s })),
  );
}
// What it costs at one of its places, as { place, at, unit, back, figures, ships }: where and when it happens
// and with which container, the seconds until the work goes on, the most that each of its figures comes to, as
// [number, words], and followers(). `key`, `ids`, `base` and `times` are those of make(). Null when it cannot be.
export function impactAt(world, place, { key, ids, base, times }) {
  const scenario = scenarios.find((s) => s.key === key),
    incident = scenario.make(world, place, base, {
      ids: place === ids[0] ? ids : [place],
      ...times,
    });
  if (!incident) return null;
  const { at, unit, window, stops, delay, phases, effect } = incident,
    figures = [];
  for (let k = 0; k <= samples; k++) {
    const now = effect(window[0] + ((window[1] - window[0]) * k) / samples);
    for (const [i, figure] of now.entries())
      if (!figures[i] || amount(figure[0]) > amount(figures[i][0])) figures[i] = figure;
  }
  // The ship of each crane that stops leaves that much later, but for what it had to spare.
  const cranes = [...stops.keys()].filter((id) => id.startsWith("sts ")),
    berths = new Set(cranes.map((id) => world.traffic.cranes[id.slice(4)].berth)),
    late =
      scenario.asks === "ship"
        ? [[...place.split("/").map(Number), delay]]
        : [...berths].flatMap((b) => {
            const { call, etb, etd } = shipThen(world, b, at);
            return delay > spare && etb <= at && at < etd ? [[b, call, delay - spare]] : [];
          });
  return {
    ...{ place, at, unit, figures, ships: followers(world, late) },
    back: phases.at(-1)[1] - at,
  };
}
