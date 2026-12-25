// Dangerous goods, by their IMO class. Only the ones that a yard stacks: explosives, infectious
// substances and radioactive material go straight from the gate to the ship, or the other way.
import { noise } from "./noise.js";

export const classes = {
  2.1: "gases inflamables",
  2.2: "gases no inflamables",
  3: "líquidos inflamables",
  4.1: "sólidos inflamables",
  5.1: "comburentes",
  6.1: "sustancias tóxicas",
  8: "sustancias corrosivas",
  9: "peligros varios",
};
// Order of the bays of a block. The segregation table of the IMDG Code lets each class stand next
// to the one before and to the one after, also from the last one to the first.
const order = ["3", "8", "2.1", "2.2", "5.1", "6.1", "4.1", "9"];
// Class of all the containers of bay i of a block
export const classAt = (b, i) =>
  order[(i + Math.floor(noise("imo", b.name) * order.length)) % order.length];
