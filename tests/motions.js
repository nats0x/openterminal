// What moves each yard crane of a terminal, as the scene does, for the tests
import { craneAt } from "../src/model/exchange.js";
import { clocks, idleRtg, laneRtg, stationRtg } from "../src/model/sim.js";
import { idleBlocks } from "../src/model/traffic.js";

// The yard cranes of a terminal with its traffic, as { b, role, at }: its block, who it works for and its
// state at t, in UTC seconds
export function motionsOf({ G, traffic }) {
  const { cranes, stations, exchange } = traffic;
  return [
    ...cranes.flatMap((lane, i) => {
      const { block: b } = G.cranes[i];
      return lane
        ? {
            ...{ b, role: "barco" },
            at: (t) => laneRtg(clocks(t, lane).rtg, b.stops, lane, b.reach, b.keep),
          }
        : [];
    }),
    ...stations.map(({ block: b, phase, period, places }) => ({
      ...{ b, role: "camiones" },
      at: (t) => stationRtg(t + phase, period, b.stops, b.reach, places, b.keep),
    })),
    ...(exchange?.cranes ?? []).map(({ block: b }, i) => ({
      ...{ b, role: "intercambio" },
      at: (t) => craneAt(exchange, i, t),
    })),
    ...[...idleBlocks(G, traffic)].map(([b, ahead]) => ({
      ...{ b, role: "sin vehículos" },
      at: (t) => idleRtg(t + ahead, b.stops, b.end > 0, b.keep),
    })),
  ];
}
