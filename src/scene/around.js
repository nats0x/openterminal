import { outskirts } from "../model/outskirts.js";
import { G } from "./plan.js";

// What stands around the terminal and the ways to it, for the modules that draw them
export const around = outskirts(G);
