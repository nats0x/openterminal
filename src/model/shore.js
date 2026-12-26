// How far each point of the water is from the land, as a map that the shader of the sea reads. So what
// a pixel costs does not depend on the shape of the quay nor on how large the terminal is.
import { frameOf, inside } from "./polygon.js";

const step = 4, // metres from one value to the next
  from = -8, // distance of the value 0, on the land so that the edge falls in its place between two
  to = 160; // and of 255, which all that is further has too
// The map of a terminal: `cols` by `rows` values in `data`, row by row, of squares that begin at the
// corner x, z, the one with the least X and Z
export function shoreMap({ land, gate }) {
  const [a, b, c, d] = frameOf(land),
    [x, z] = [a - to - step, b - to - step],
    [cols, rows] = [c - a, d - b].map((v) => Math.ceil((v + 2 * (to + step)) / step)),
    far = new Float32Array(cols * rows).fill(to);
  for (const [i, [x0, z0]] of land.entries()) {
    const [x1, z1] = land[(i + 1) % land.length];
    // Behind the fence there is more land.
    if (z0 === gate.fence && z1 === gate.fence) continue;
    const [dx, dz] = [x1 - x0, z1 - z0],
      long = dx * dx + dz * dz,
      // The first and the last square near enough, along X or along Z
      first = (p, q, u) => Math.floor((Math.min(p, q) - to - u) / step),
      last = (p, q, u) => Math.floor((Math.max(p, q) + to - u) / step),
      [j0, j1] = [first(x0, x1, x), last(x0, x1, x)];
    for (let k = first(z0, z1, z); k <= last(z0, z1, z); k++)
      for (let j = j0; j <= j1; j++) {
        const u = x + (j + 0.5) * step - x0,
          v = z + (k + 0.5) * step - z0,
          f = Math.min(1, Math.max(0, (u * dx + v * dz) / long)),
          n = k * cols + j;
        far[n] = Math.min(far[n], Math.hypot(u - f * dx, v - f * dz));
      }
  }
  const data = Uint8Array.from(far, (v, n) => {
    const on =
      v < -from &&
      inside(land, x + ((n % cols) + 0.5) * step, z + (Math.floor(n / cols) + 0.5) * step);
    return Math.round((255 * ((on ? -v : v) - from)) / (to - from));
  });
  return { x, z, step, cols, rows, data, from, to };
}
