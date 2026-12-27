import { outskirts } from "../model/outskirts.js";
import { G } from "./plan.js";

// What stands around the terminal and the ways to it, for the modules that draw them
export const around = outskirts(G);
// Whether x, z is on the ground of a street of the staff, or less than `by` metres from it
export const onStreet = (x, z, by = 0) =>
  around.staff.boxes.some(([a, b, c, d]) => x > a - by && x < c + by && z > b - by && z < d + by);
