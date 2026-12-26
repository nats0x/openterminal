// Lines of the hull below the deck outline of stowage.js: raked and flared bow, straight side
// and a stern that rises from the water to a transom. It never goes beyond that outline.
import { halfBreadth, taper, topOf, water } from "./stowage.js";

export const deckY = 6.3,
  boot = -1.2, // top of the red antifouling paint
  keel = -3.8; // in the terminal the plating ends here, the water hides the rest
// Keeps u from 0 to 1
const unit = (u) => Math.min(1, Math.max(0, u)),
  // From a to b as u goes from 0 to 1
  mix = (a, b, u) => a + (b - a) * u;

// Proportions by length: small ships have a high forecastle and a bulb that breaks the
// surface, the 400 m ones a low bow with an upright stem. Some models have it plumb.
export function hullForm({ stern, bow, beam, stem }) {
  const length = bow - stern,
    size = unit((length - 120) / 280),
    giant = length > 385,
    plumb = stem === "straight";
  return {
    length,
    giant,
    bulb: !giant && !plumb,
    rake: plumb ? 2 : giant ? 9 : 5 + length * 0.015,
    curve: plumb ? 1 : giant ? 2.4 : 1.15,
    entrance: Math.max(taper(beam), length * 0.2),
    run: length * 0.2,
    rise: mix(3, 1.1, size),
    wall: bow - 17, // aft end of the forecastle
    ramp: mix(24, 34, size),
  };
}
// Share of the height of the side: 0 at the water and below, 1 at the deck and above
const height = (y) => unit((y - water) / (deckY - water));
// Foremost point of the hull at a height, and distance from there to the full breadth.
export function stemAt(d, y) {
  const f = hullForm(d),
    v = height(y);
  return {
    x: d.bow - f.rake * (1 - v ** f.curve),
    entrance: mix(f.entrance, taper(d.beam), v ** 1.15),
  };
}
// Lowest point of the hull on the centre line.
export function bottomAt(d, x) {
  const u = unit((x - d.stern) / hullForm(d).run);
  return water + 0.9 - 17 * u ** 1.25;
}
// Half the breadth of the hull at height y and at x, in metres. It is 0 at the bottom and ahead
// of the stem.
export function breadthAt(d, y, x) {
  if (y >= deckY) return halfBreadth(d, x);
  const stem = stemAt(d, y),
    run = unit((x - d.stern) / hullForm(d).run),
    fore = unit((stem.x - x) / stem.entrance),
    aft = unit((x - d.stern) / 10),
    bilge = unit((y - bottomAt(d, x)) / mix(5.4, 9, run));
  return (
    (d.beam / 2) *
    (1 - (1 - fore) ** mix(1.5, 1.9, height(y))) *
    (0.86 + 0.14 * aft) *
    (1 - (1 - bilge) ** 2.3) ** (1 / 2.3)
  );
}
// Top of the side plating: the deck, rising to the bulwark of the forecastle.
export function railAt(d, x) {
  const f = hullForm(d),
    u = unit((x - f.wall + f.ramp) / f.ramp);
  return deckY + (f.rise + 1.1) * u * u * (3 - 2 * u);
}
// Where the plating starts to rise over the rail of the bow, for a deckhouse inside it or for a
// wind deflector, and null in the ships that have neither
export const coverFrom = ({ bow, stern, bridge, cowl, shield }) =>
  cowl ? bridge + 2 - 0.4 * (bow - bridge) : shield ? bow - 0.09 * (bow - stern) : null;
// Its top at x, or 0 where there is none. The one of a deckhouse is level up to the bridge and falls
// a little from there to the stem.
export function coverAt(d, x) {
  const { bow, bridge, eye, cowl, shield } = d,
    from = coverFrom(d);
  if (from === null || x < from) return 0;
  if (!cowl) return topOf(shield) + 0.5;
  return eye - 1.5 - 7.5 * unit((x - bridge - 5) / (bow - bridge - 5)) ** 2;
}
// The top of the plating from the side, as points from the bow to the stern, with what rises over it
export function rim(d) {
  const wall = coverFrom(d),
    xs = Array.from({ length: 61 }, (_, i) => d.bow + ((d.stern - d.bow) * i) / 60);
  // What rises over the bow starts at once.
  if (wall !== null) xs.push(wall, wall - 0.01);
  return xs.sort((a, b) => b - a).map((x) => [x, Math.max(railAt(d, x), coverAt(d, x))]);
}
// The deckhouse up to the floor of the bridge, as a centre and sizes
export function houseBox({ bridge: x, centre: z, beam, house, eye, ...ends }) {
  const long = 9,
    wide = house === "aft" ? beam * 0.72 : Math.min(beam * 0.6, 32),
    // At the bow, where the deck is narrow, it leaves both sides free for the lifeboats.
    room = 2 * halfBreadth({ beam, ...ends }, x + long / 2) - (house === "bow" ? 7 : 0);
  return { x, z, long, wide: Math.min(wide, room), from: deckY, to: eye - 1.5 };
}
// Engine casing on the deck and the stacks that stand on it, as centres and sizes. The
// casing comes first and each part starts where the one below ends.
export function funnelParts(d) {
  const { funnel: x, centre: z, bridge, beam, house, eye, funnels, block, depth } = d,
    // A casing and the stacks on it, each `u` metres to one side of its middle
    parts = (casing, stack, sides = [0]) => [
      { x, z, ...casing, from: deckY },
      ...sides.map((u) => ({ x, ...stack, z: (casing.z ?? z) + u, from: casing.to })),
    ];
  // Alone in a corner of the stern, on the side of the sea
  if (funnels === "corner")
    return parts({ z: z + beam / 2 - 8, long: 8, wide: 7, to: 16 }, { long: 6, wide: 5, to: 27 });
  // In one piece with the deckhouse, it fills the bay behind the bridge, almost as high as it and at
  // 10 m from the middle of the one behind, where an STS may have its boom down.
  if (block) {
    const { wide } = houseBox(d),
      thick = Math.min(wide - 6, funnels === "broad" ? 16 : 9);
    return parts(
      { x: bridge - 10.1, long: 11.1, wide, to: eye - 3 },
      { x: bridge - 11.4, long: 8, wide: thick, to: eye + 6 },
    );
  }
  if (house === "aft") {
    // Behind a longer deckhouse it is a second tower.
    const tall = depth > 21;
    return parts(
      tall
        ? { long: 8, wide: beam * 0.5, to: eye - 2 }
        : { long: 6.4, wide: Math.min(6.4, beam * 0.28) + 2, to: 14 },
      { long: 5.4, wide: Math.min(6.4, beam * 0.28), to: tall ? eye + 6.5 : 25.5 },
    );
  }
  const wide = Math.min(beam * 0.32, 15),
    top = house === "twin" ? 34 : 29.5;
  if (house === "bow")
    return parts({ long: 9, wide: wide + 6, to: 14 }, { long: 8, wide, to: eye + 3 });
  if (funnels === "pair")
    return parts(
      { long: 9, wide: wide + 6, to: 18 },
      { long: 8, wide: wide * 0.38, to: top },
      [-0.31, 0.31].map((u) => u * wide),
    );
  if (funnels === "tower")
    return parts({ long: 10, wide: 15, to: 18 }, { long: 9, wide: 9, to: eye + 6 });
  if (funnels === "broad") {
    const large = Math.min(beam * 0.42, 24);
    return parts({ long: 10, wide: large + 2, to: 18 }, { long: 9, wide: large, to: top + 1 });
  }
  return parts({ long: 9, wide: wide + 6, to: 18 }, { long: 8, wide, to: top });
}
// The cranes of a ship, three parts for each one: its foot, its cab and its jib at rest
export const gearParts = (d) =>
  d.gear.flatMap(({ x, z, tip }) => [
    { x, z, long: 3, wide: 3, from: deckY, to: 19.7 },
    { x, z, long: 3.6, wide: 3.8, from: 19.7, to: 24.2 },
    { x: (x + tip) / 2, z, long: Math.abs(tip - x), wide: 1.5, from: 20.4, to: 22 },
  ]);
