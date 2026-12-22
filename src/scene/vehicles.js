import { entrance } from "./access.js";
import { parked } from "./blocks.js";
import { cabs } from "./cabs.js";
import { corner, half } from "./ground.js";
import { bake, beam, box, cylinder, flush, group, sign, strip, surface, tinted } from "./kit.js";
import { bakeLights, glows } from "./light.js";
import "./roadlights.js"; // before the light map is painted
import { lanes } from "./sts.js";
import "./rail.js";
import { G, layout, traffic } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";
import { fleet, trailer, truckColors } from "./yard.js";

const trucks = fleet({
  scene,
  tinted,
  trailer: trailer({ box, cylinder, bake }),
  cabs,
  count: parked.length + [...lanes, ...traffic.stations].reduce((a, l) => a + l.trucks, 0),
});
for (const [x, z, d] of parked)
  trucks.set(trucks.add(null, truckColors[Math.abs(Math.round(x + z)) % 5]), {
    x,
    z,
    angle: d > 0 ? 0 : Math.PI,
    hitch: 0,
  });
// A lane shows at most two batches: the one on board and the one in the block.
for (const [i, l] of lanes.entries()) {
  l.rigs = Array.from({ length: l.trucks }, () => trucks.add({ lane: i }, truckColors[i % 5]));
  l.cargo = new Map();
}
const animateEntrance = entrance({
  G,
  stations: traffic.stations,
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
bakeLights(
  Math.min(-half - 40, G.gate.x * 0.4 - Math.max(1500, layout.quay * 1.9) / 2),
  G.city - 440,
  Math.max(half + 90, G.gate.x * 0.4 + Math.max(1500, layout.quay * 1.9) / 2),
  20,
);

scene.add(glows());

export { animateEntrance, trucks };
