import { portCalls } from "../model/calls.js";
import { exchange } from "../model/exchange.js";
import { readLayout, terminal } from "../model/layout.js";
import { rotterdam } from "../model/rotterdam.js";
import { dispatch } from "../model/traffic.js";
import { plan, real, zone } from "../ui/live.js";

// The demo opens with the terminal of Rotterdam, and the installed one with that of its connector.
const layout = readLayout(__DEMO__ ? rotterdam() : plan),
  G = terminal(layout);
// With real ships there are no simulated ones, and the cranes that worked them wait.
if (real) for (const c of G.cranes) c.on = false;
const { berths } = G,
  port = portCalls(G, dispatch(G), zone),
  { traffic } = port;
if (real) port.berths = [];
// The trucks and the shuttles of a gate with an exchange, which the log also has
const yard = exchange(G, traffic);
traffic.exchange = yard;
// View distances grow with the terminal.
const scale = Math.max(1, layout.quay / 900, -G.gate.fence / 620);
G.span = Math.max(1700 * scale, -G.city + 1100);

export { berths, G, layout, port, scale, traffic, yard };
