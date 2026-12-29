import { readLayout } from "../model/layout.js";
import { rotterdam } from "../model/rotterdam.js";
import { worldOf } from "../model/world.js";
import { plan, real, zone } from "../ui/live.js";

// The demo opens with the terminal of Rotterdam, and the installed one with that of its connector.
const layout = readLayout(__DEMO__ ? rotterdam() : plan),
  { G, port, traffic } = worldOf(layout, zone, real),
  { berths } = G,
  yard = traffic.exchange;
// View distances grow with the terminal.
const scale = Math.max(1, layout.quay / 900, -G.gate.fence / 620);
G.span = Math.max(1700 * scale, -G.city + 1100);

export { berths, G, layout, port, scale, traffic, yard };
