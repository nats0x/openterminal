import { portCalls } from "../model/calls.js";
import { readLayout, terminal } from "../model/layout.js";
import { dispatch } from "../model/traffic.js";

const layout = readLayout(),
  G = terminal(layout),
  { berths } = G,
  port = portCalls(G, dispatch(G)),
  { traffic } = port;
// View distances grow with the terminal.
const scale = Math.max(1, layout.quay / 900, -G.gate.fence / 620);
G.span = Math.max(1700 * scale, -G.city + 1100);

export { berths, G, layout, port, scale, traffic };
