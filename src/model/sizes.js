// Lengths of the containers, and which one each unit has. Everything asks here: the scene, the
// card, the log and the plan of the load, so that nothing changes size on its way.
import { noise } from "./noise.js";

// Metres by feet. Two of 20 ft and the gap between them take the place of one of 40.
export const long = { 20: 6.04, 40: 12.12, 45: 13.72 };
export const longOf = (feet) => long[feet] ?? long[40];
// From the middle of a 40 ft place to that of each of its two of 20
export const half = 3.04;
// The size of a lift, for the texts. Quay cranes take those of 20 ft two at a time.
export const sizeOf = (feet, twin) => (twin ? `2 × ${feet}` : String(feet));
// Feet of the ISO 6346 code of a size and type, such as 22G1, 45R1 or L5G1, or one of the old ones
// in figures, such as 2200 or 4532. Undefined for the rest. 45HC is how some write one of 45 ft,
// and others one of 40.
export const feetOf = (iso) =>
  /^(?:[A-Z0-9]{2}[A-Z][A-Z0-9]|\d{4})$/.test(iso ?? "") && !iso.endsWith("HC")
    ? { 2: 20, 4: 40, 9: 45, L: 45 }[iso[0]]
    : undefined;
// Bays of a lift as the ship numbers them: a pair of 20 ft stands in the odd ones at both sides.
// `end` is 0 for the one of them on the side of the bow and 1 for the other one, when they go one
// by one.
export const bayText = (bay, feet, end) =>
  (feet === 20 ? [bay - 1, +bay + 1] : [bay])
    .filter((_, i) => end === undefined || i === end)
    .map((n) => String(n).padStart(2, "0"))
    .join("/");

// What the spreader does for a lift: how long it opens, and whether it lowers its middle twistlocks
export const grip = (feet, twin) => ({ open: twin ? long[40] : long[feet], twin: twin ? 1 : 0 });
export const rest = grip(40);
// Seconds between the two of 20 ft of a quay crane that takes them one by one
export const apart = 60;

// Whether something that is not general cargo of 40 ft would be out of place in the working bay of
// a block: reefers need their rack and dangerous goods their labels.
const plain = (b) => !b.cargo && b.face?.[b.rtgBay] === undefined;
// Whether a container of 45 ft fits over the second row of that bay, with nobody next to it. The
// bays beside are kept lower there.
const roomy = (b) =>
  plain(b) && !b.end && b.stops.every((dx) => Math.abs(b.x + dx - b.bays[b.rtgBay]) > 20);
// Lashing bridges of a ship, in tiers of containers. One of 45 ft only goes over them.
export const lashing = (length) => (length < 255 ? 1 : length < 345 ? 2 : length < 385 ? 3 : 4);
// Feet of the four kinds of box of a quay crane, by the `mix` of its jobs. The first one takes a
// row of the ship, the second one another, and the last two take turns in the single cell between
// them.
const mixes = [
  [20, 40, 45, 40],
  [40, 20, 40, 40],
  [20, 40, 40, 45],
  [40, 40, 20, 40],
];
// Those of crane `index` of the plan. Its shuttles, if it has them, do not take the ones of 45 ft.
export function laneSizes(c, index, carrier) {
  const sizes = plain(c.block) ? mixes[index % mixes.length] : [40, 40, 40, 40],
    fits = roomy(c.block) && lashing(c.ship.length) < 3 && carrier !== "shuttle";
  return sizes.map((feet) => (feet === 45 && !fits ? 40 : feet));
}
// Whether the road trucks of a block may bring two of 20 ft for the crane to take one by one
export const splits = plain;
// Which containers of 20 ft crane `index` takes one by one, the ones that come ashore (0) or the
// ones that go aboard (1). The rest go two at a time, and undefined is for the cranes that take all
// of them so.
export const looseWay = (b, index) => (plain(b) ? [undefined, 1, 0][index % 4] : undefined);
// What they bring to each of its five places: its feet, whether it is two of 20 ft that go together
// and, for one that goes on its own, its `half` of the trailer, 1 in front and -1 behind. It has that
// half of the bay too, `aside` metres from the middle, and the crane stands there for it. With `loose`
// a truck brings two of them, one for each turn. A single one goes behind, or on a `short` trailer
// that only has the front half, and that a `double` does not have.
export const gatePlaces = (b, loose, double) =>
  Array.from({ length: 5 }, (_, k) => {
    const v = plain(b) ? noise("pies", b.name, k) : 1,
      feet = loose || v < 0.4 ? 20 : 40,
      twin = !loose && v < 0.2,
      short = feet === 20 && !loose && !double && v >= 0.27,
      at = feet === 20 && !twin ? (short || (loose && k % 2) ? 1 : -1) : 0;
    return { feet, twin, short, half: at, aside: b.heading * at * half };
  });
// Feet of the containers of a lap of an exchange, which come two at a time when they are of 20
export const exchangeFeet = (b, lap) =>
  plain(b) && noise("pies", b.name, lap % 2000) < 0.3 ? 20 : 40;

// How many tiers of a stack, from the ground up, are of two of 20 ft. The rest are of 40.
export const pairsIn = (levels, ...key) => {
  const v = noise("pies", ...key);
  return v < 0.22 ? Math.ceil((v / 0.22) * levels) : 0;
};
