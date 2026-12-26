// The styles of the buildings and who comes to each one, which says where their ways go.

// Of a building zone, in the order of the catalogue. People come from the road of the port, "work" needs
// the machines of the yard and hardly anyone goes to a "plant". Without a style it is a plain hall.
const comers = {
  headquarters: "people",
  terraces: "people",
  tower: "people",
  workshop: "work",
  cfs: "work",
  store: "work",
  substation: "plant",
  customs: "work",
  battery: "work",
};
export const styles = Object.keys(comers);
// Of the offices beside the gate, which stand on a plot of 61 by 55 m
export const officeStyles = ["headquarters", "terraces", "tower", "customs"];
// Where a plan may send the way of a zone: out to the road of the port, to a street of the yard, or to
// neither of them, with only a path to go on foot
export const accesses = ["out", "yard", "foot"];
const usual = { people: "out", work: "yard", plant: "none" };
// Where the one of a zone goes: what its plan says or, without it, what suits its kind
export const accessOf = ({ use, style, access }) =>
  access ?? usual[use === "parking" ? "people" : (use === "building" && comers[style]) || "work"];
