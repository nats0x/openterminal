// What has to be moved to get to a container of the yard: the ones that stand on it, one over another.
import { long } from "./sizes.js";

const wide = 2.44,
  step = 3.2; // metres between the middles of two containers, one on the other, with room for a high one

// How many of `others` stand on a container. All of them are { x, y, z, angle, feet } of their middle. One that
// hangs from a crane over the stack is not on it.
export function above({ x, y, z, angle = 0, feet = 40 }, others) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)],
    heights = others
      .filter((o) => {
        if (o.y < y + 1) return false;
        const [dx, dz] = [o.x - x, o.z - z],
          along = Math.abs(dx * c - dz * s),
          across = Math.abs(dx * s + dz * c);
        // Those that only share the edge are of the bay or the row beside it.
        return across < wide / 2 && along < (long[feet] + long[o.feet ?? 40]) / 2 - 0.5;
      })
      .map((o) => o.y)
      .sort((a, b) => a - b);
  let [count, top] = [0, y];
  for (const h of heights) {
    if (h - top > step) break;
    count++; // two of 20 ft side by side are two moves
    top = h;
  }
  return count;
}
