// All of a terminal from its plan, as the page has it: { G, port, traffic }, the terminal, its ships and its
// traffic. `zone` is its time zone. With `real` ships there are no simulated ones, and the cranes that worked
// them wait.
import { portCalls } from "./calls.js";
import { exchange } from "./exchange.js";
import { terminal } from "./layout.js";
import { lineUp } from "./queues.js";
import { dispatch } from "./traffic.js";

export function worldOf(layout, zone, real) {
  const G = terminal(layout);
  if (real) for (const c of G.cranes) c.on = false;
  const port = portCalls(G, dispatch(G), zone),
    { traffic } = port;
  if (real) port.berths = [];
  // The trucks and the shuttles of a gate with an exchange, which the log also has
  traffic.exchange = exchange(G, traffic);
  lineUp(G, traffic);
  return { G, port, traffic };
}
