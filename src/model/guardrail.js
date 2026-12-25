// Steel guard rails that keep the trucks in their lane on the way through the automatic
// reading and the booths. Each one is a line of points [x, z].
export function guardRails({ gate: { x, portal: P, width, lanes }, R, exchange, rail }) {
  const rails = [],
    w = width / 2;
  for (const d of [-1, 1]) {
    // Along the edge of the road, from the avenue to the booths and from there to the yard
    rails.push([
      [x + d * 10.5, P - 118],
      [x + d * (w - 0.8), P - 60],
      [x + d * (w - 0.8), P + 24],
      // The trucks of an exchange go that way, and so does the road along a few tracks.
      ...(exchange?.d === d || (rail?.dir === d && !rail.yard)
        ? []
        : [[x + d * Math.max(R + 9, 8 + 4.25 * lanes), P + 46]]),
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
