import { period } from "../model/exchange.js";
import { cityOf } from "../model/outskirts.js";
import { rigsEach, trainPasses } from "../model/trainroad.js";
import { entrance } from "./access.js";
import { charging, docked } from "./buildings/site.js";
import { cabs } from "./cabs.js";
import { machinery } from "./carriers.js";
import { interchange } from "./gates/interchange.js";
import { corner, half } from "./ground.js";
import { beam, box, cylinder, flush, group, sign, strip, surface, tinted } from "./kit.js";
import { bakeLights, glows } from "./light.js";
import "./roadlights.js"; // before the light map is painted
import { carrierOf } from "./makers/carriers.js";
import "./reefers.js"; // and so are the lights of their racks
import { G, traffic, yard } from "./plan.js";
import { railway } from "./rail.js";
import { lamps, scene } from "./stage.js";
import { lanes } from "./sts.js";
import { arrow } from "./surroundings.js";
import { tractors } from "./tractors.js";
import { carts, dolly, semis, short, steered } from "./trailers.js";
import { fleet, roadColors, truckColors } from "./yard.js";
import { parked } from "./zones.js";

// The trucks of a gate with an exchange
const visits = yard?.trucks ?? [],
  // and those of the trains
  trains = G.rail?.yard?.trucks ?? [];
const trucks = fleet({
  scene,
  tinted,
  terminal: { cabs: tractors, trailers: carts },
  road: { cabs, trailers: semis, short },
  steered,
  dolly,
  count:
    parked.length +
    docked.length +
    visits.length +
    trains.length * rigsEach +
    [...lanes, ...traffic.stations].reduce((a, l) => a + (l.carrier ? 0 : l.trucks * l.boxes), 0),
});
// The shuttles or the AGV of the lanes, when the plan has them
const carriers =
    G.plan.carrier &&
    machinery(
      carrierOf(G.plan.carrier),
      lanes.reduce((a, l) => a + l.trucks, 0),
    ),
  // All that moves over the ground: commit() goes once a frame, after the last one of each
  fleets = [trucks, carriers].filter(Boolean);
for (const [i, [x, z, d]] of parked.entries()) {
  const brief = i % 4 === 1; // one in four has a trailer of 20 ft
  trucks.set(
    trucks.add(null, roadColors[(3 * i) % roadColors.length], true, false, brief),
    { x, z, angle: d > 0 ? Math.PI : 0, hitch: 0 },
    brief,
  );
}
// The trucks of each lane, or its shuttles or AGV, which `fleet` draws. `cargo` has its containers in sight by their crane cycle, and
// updateLane() fills it.
for (const [i, l] of lanes.entries()) {
  l.fleet = l.carrier ? carriers : trucks;
  l.rigs = Array.from({ length: l.trucks }, () =>
    l.fleet.add({ lane: i }, truckColors[i % 5], false, l.boxes === 2),
  );
  l.cargo = new Map();
}
// After the trucks of the lanes, which take their models in turns
for (const [i, p] of docked.entries())
  trucks.set(trucks.add(null, roadColors[(7 * i + 2) % roadColors.length], true), {
    ...p,
    hitch: 0,
  });
// The AGV that charge at their depot stand still.
if (charging.length) {
  const { type, maker } = G.plan.carrier ?? {},
    still = machinery(
      carrierOf({ type: "agv", maker: type === "agv" ? maker : "kalmar" }),
      charging.length,
    );
  for (const p of charging) still.set(still.add(null), { y: 0, steer: 0, run: 0, ...p });
  still.commit();
}
const wagons = Array.from({ length: trains.length * rigsEach }, (_, i) =>
  trucks.add(null, roadColors[(3 * i + 1) % roadColors.length], true),
);
const animateExchange = yard && interchange(yard, trucks, traffic.stations.length);
const animateGates = entrance({
  G,
  // Each truck of the exchange opens two barriers of the first gate, and that of its pre-gate.
  stations: [
    ...traffic.stations,
    ...visits.map((v, visit) => ({
      ...{ visit, gate: 0, exit: 0 },
      ...{ lane: v.lane, out: v.lane },
      phase: -v.start,
      period,
      boxes: 1,
      passes: [
        [1, v.passIn],
        [-1, v.leaves + v.passOut],
      ],
      checked: v.checked,
    })),
    ...trainPasses(G.rail),
  ],
  box,
  beam,
  flush,
  group,
  cylinder,
  sign,
  arrow,
  lamps,
  surface,
  strip,
  corner,
});
const { cx, wide } = cityOf(G);
bakeLights(
  Math.min(-half - 40, cx - wide / 2),
  G.city - 440,
  Math.max(half + 90, cx + wide / 2),
  20,
);

scene.add(glows());

// On every frame, with t in UTC seconds and before the commit() of the trucks
const animateEntrance = (t) => {
  animateGates(t);
  animateExchange?.(t);
  // railway.update() goes before, and has left there the trucks of this time.
  for (const [i, rig] of wagons.entries())
    trucks.set(rig, railway.trucks.find((o) => o.rig === i)?.pose ?? null);
};

const { bars } = animateGates;

export { animateEntrance, bars, fleets, trucks };
