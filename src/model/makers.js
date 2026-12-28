import { soundColours } from "./colours.js";

// Who makes each machine. Without a maker a machine is drawn as OpenTerminal always did.
export const makers = {
  sts: ["zpmc", "konecranes", "liebherr", "kalmar"],
  rtg: ["konecranes", "zpmc", "kalmar", "liebherr"],
  asc: ["konecranes", "kalmar", "kunz", "zpmc"],
  shuttle: ["kalmar", "konecranes", "zpmc"],
  agv: ["konecranes", "kalmar", "zpmc"],
};
export const makerNames = {
  zpmc: "ZPMC",
  konecranes: "Konecranes",
  liebherr: "Liebherr",
  kalmar: "Kalmar",
  kunz: "Künz",
};
// Those of the crane of a block, by its mode
export const makersOf = (mode) => makers[mode === "auto" ? "asc" : "rtg"];
// What a block may hold besides general cargo
export const cargos = ["reefer", "imo"];
// What may go between the quay and the yard besides trucks
export const carriers = ["shuttle", "agv"];

// Whether v is in a list, or missing
const within = (list, v) => v === undefined || list.includes(v);
// Who may come to an end of an automatic block for its containers: shuttles, or the AGV of the plan, or
// road trucks
export const transfers = ["shuttle", "trucks"];
export const coldMost = 12; // bays of reefers at an end of a block
// Whether a field with something for each end of a block is right, or missing
const ends = (v, right) =>
  v === undefined ||
  (v &&
    typeof v === "object" &&
    Object.entries(v).every(([k, x]) => ["lo", "hi"].includes(k) && (x === undefined || right(x))));
// Whether what a block says of its cargo, its crane and its ends is right, for a crane of that mode
export const soundBlock = ({ cargo, maker, cold, transfer }, mode) =>
  within(cargos, cargo) &&
  within(makersOf(mode), maker) &&
  ends(cold, (n) => Number.isInteger(n) && n >= 0 && n <= coldMost) &&
  !(cold && cargo) &&
  ends(transfer, (v) => transfers.includes(v)) &&
  !(transfer && mode !== "auto");
// Whether a plan says well who made its quay cranes, the colour of all of them and what goes between the
// quay and the yard.
// Shuttles and AGV take one container, so they do not go with trucks of two trailers.
export function soundFleet({ sts, carrier, double, colours }) {
  // Truthy for an object, and not for a list or null
  const object = (v) => v && typeof v === "object" && !Array.isArray(v);
  return (
    soundColours(colours) &&
    (sts === undefined ||
      (object(sts) && within(makers.sts, sts.maker) && within([true, false], sts.remote))) &&
    (carrier === undefined ||
      (object(carrier) &&
        !double &&
        carriers.includes(carrier.type) &&
        makers[carrier.type].includes(carrier.maker)))
  );
}
