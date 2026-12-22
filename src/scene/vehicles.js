import { entrance } from "./access.js";
import { parked } from "./blocks.js";
import { cabs } from "./cabs.js";
import { corner, half } from "./ground.js";
import { beam, box, cylinder, flush, group, sign, strip, surface, tinted } from "./kit.js";
import { bakeLights, glows } from "./light.js";
import "./roadlights.js"; // before the light map is painted
import { lanes } from "./sts.js";
import "./rail.js";
import { G, layout, traffic } from "./plan.js";
import { lamps, scene } from "./stage.js";
import { arrow } from "./surroundings.js";
import { tractors } from "./tractors.js";
import { carts, dolly, semis, steered } from "./trailers.js";
import { fleet, roadColors, truckColors } from "./yard.js";

const trucks = fleet({
  scene,
  tinted,
  terminal: { cabs: tractors, trailers: carts },
  road: { cabs, trailers: semis },
  steered,
  dolly,
  count:
    parked.length + [...lanes, ...traffic.stations].reduce((a, l) => a + l.trucks * l.boxes, 0),
});
for (const [i, [x, z, d]] of parked.entries())
  trucks.set(trucks.add(null, roadColors[(3 * i) % roadColors.length], true), {
    x,
    z,
    angle: d > 0 ? 0 : Math.PI,
    hitch: 0,
  });
// A lane shows at most two batches: the one on board and the one in the block.
for (const [i, l] of lanes.entries()) {
  l.rigs = Array.from({ length: l.trucks }, () =>
    trucks.add({ lane: i }, truckColors[i % 5], false, l.boxes === 2),
  );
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
