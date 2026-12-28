// Steel guard rails that keep the trucks in their lane on the way through the automatic
// reading and the booths of every gate. Each one is a line of points [x, z].
export const guardRails = (G) => G.gates.flatMap((gate) => ofGate(gate, G));
// Those of one of them
function ofGate(gate, { gates, R, exchange, rail }) {
  const { x, portal: P, width, lanes } = gate,
    rails = [],
    w = width / 2;
  for (const d of [-1, 1]) {
    // The first gate is the one with the exchange, and the last one on their side, the one by the tracks.
    const beside =
      (gate === gates[0] && exchange?.d === d) ||
      (rail?.side === d && !rail.yard && gates.every((g) => d * (g.x - x) <= 0));
    // Along the edge of the road, from the avenue to the booths and from there to the yard
    rails.push([
      [x + d * 10.5, P - 118],
      [x + d * (w - 0.8), P - 60],
      [x + d * (w - 0.8), P + 24],
      // The trucks of an exchange go that way, and so does the road along a few tracks.
      ...(beside ? [] : [[x + d * Math.max(R + 9, 8 + 4.25 * lanes), P + 46]]),
    ]);
    // Between lanes, up to the island of the booth
    for (let k = 0; k < lanes; k++)
      rails.push([
        [x + d * (5 + 10 * k), P - 58],
        [x + d * (5 + 10 * k), P - 15],
      ]);
  }
  return rails;
}
