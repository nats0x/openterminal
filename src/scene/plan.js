import { portCalls } from "../model/calls.js";
import { readLayout, terminal } from "../model/layout.js";
import { dispatch } from "../model/traffic.js";
import { plan, real } from "../ui/live.js";

const layout = readLayout(plan),
  G = terminal(layout);
// With real ships there are no simulated ones, and the cranes that worked them wait.
if (real) for (const c of G.cranes) c.on = false;
const { berths } = G,
  port = portCalls(G, dispatch(G)),
  { traffic } = port;
if (real) port.berths = [];
// View distances grow with the terminal.
const scale = Math.max(1, layout.quay / 900, -G.gate.fence / 620);
G.span = Math.max(1700 * scale, -G.city + 1100);

export { berths, G, layout, port, scale, traffic };
