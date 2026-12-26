// The styles of the buildings: their kind, their usual size and who comes to them, which says where
// their ways go.

// Of a building zone, in the order of the catalogue: its kind and how wide, deep and tall it
// usually is, in metres. A longer plot takes several. Without a style it is a plain hall.
const catalogue = {
  headquarters: ["office", 66, 62, 28],
  curved: ["office", 66, 62, 28],
  cantilever: ["office", 66, 62, 24],
  twin: ["office", 64, 60, 28],
  lattice: ["office", 60, 60, 24],
  courtyard: ["office", 64, 66, 18],
  terraces: ["office", 64, 62, 22],
  brick: ["office", 66, 56, 24],
  meadow: ["office", 62, 62, 10],
  stacked: ["office", 58, 50, 15],
  modules: ["office", 56, 46, 10],
  tower: ["people", 58, 56, 40],
  beacon: ["people", 58, 58, 40],
  canteen: ["people", 66, 52, 9],
  clinic: ["people", 56, 54, 9],
  academy: ["people", 82, 62, 16],
  parkdeck: ["people", 82, 62, 18],
  workshop: ["work", 84, 58, 14],
  cfs: ["work", 110, 86, 13],
  store: ["work", 110, 80, 20],
  coldstore: ["work", 104, 80, 20],
  wash: ["work", 94, 62, 12],
  customs: ["work", 96, 72, 11],
  border: ["work", 100, 66, 12],
  scanner: ["work", 66, 56, 11],
  firehouse: ["work", 74, 58, 18],
  fuel: ["work", 74, 48, 13],
  battery: ["work", 96, 62, 10],
  substation: ["plant", 90, 46, 10],
  pumps: ["plant", 58, 38, 11],
};
export const styles = Object.keys(catalogue);
export const kindOf = (style) => catalogue[style][0];
export const sizeOf = (style) => catalogue[style].slice(1);
// Of the offices beside the gate, which stand on a plot of 61 by 55 m
export const officeStyles = [
  ...styles.filter((v) => kindOf(v) === "office"),
  ...["tower", "beacon", "customs"],
];
// Where a plan may send the way of a zone: out to the road of the port, to a street of the yard, or
// to neither of them, with only a path to go on foot
export const accesses = ["out", "yard", "foot"];
// People come from the road of the port, "work" needs the machines of the yard and hardly anyone
// goes to a "plant".
const usual = { office: "out", people: "out", work: "yard", plant: "none" };
// Where the one of a zone goes: what its plan says or, without it, what suits its kind
export const accessOf = ({ use, style, access }) =>
  access ??
  usual[use === "parking" ? "people" : use === "building" && style ? kindOf(style) : "work"];
