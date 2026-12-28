import * as T from "three";
import { noise } from "../model/noise.js";
import { box } from "./kit.js";

// Rocks that keep the water away from the ground. They wait for flush(), all in one draw call.
export const boulder = new T.IcosahedronGeometry(0.5, 0);
export const stones = [0x69767a, 0x899193, 0x6b7780, 0xa6a6a0];
// One around x, y, z, some `size` metres wide. Its place gives its turn and its grey.
export function rock(x, y, z, size) {
  const [a, b, c] = [0, 1, 2].map((k) => noise("roca", Math.round(9 * x), Math.round(9 * z), k)),
    u = size * (0.7 + 0.6 * a);
  box(x, y, z, u, u * 0.8, u, stones[Math.floor(4 * b)], null, boulder).rotation.set(
    ...[c, a, b].map((v) => 6 * v),
  );
}
// Two rows of them along the edge of the ground from one end to the other, with X along it and the water
// on +Z
export function shoreline(from, to) {
  const n = Math.max(1, Math.round((to - from) / 3.2));
  for (let i = 0; i <= n; i++) {
    const u = from + ((to - from) * i) / n;
    rock(u, -0.5, 0.2, 4);
    rock(u + 1.4, -1.9, 1.9, 4.6);
  }
}
