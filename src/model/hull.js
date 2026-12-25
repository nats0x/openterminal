// Lines of the hull below the deck outline of stowage.js: raked and flared bow, straight side
// and a stern that rises from the water to a transom. It never goes beyond that outline.
import { halfBreadth, taper, water } from "./stowage.js";

export const deckY = 6.3,
  boot = -1.2, // top of the red antifouling paint
  keel = -3.8; // in the terminal the plating ends here, the water hides the rest
// Keeps u from 0 to 1
const unit = (u) => Math.min(1, Math.max(0, u)),
  // From a to b as u goes from 0 to 1
  mix = (a, b, u) => a + (b - a) * u;

// Proportions by length: small ships have a high forecastle and a bulb that breaks the
// surface, the 400 m ones a low bow with an upright stem.
export function hullForm({ stern, bow, beam }) {
  const length = bow - stern,
    size = unit((length - 120) / 280),
    giant = length > 385;
  return {
    length,
    giant,
    rake: giant ? 9 : 5 + length * 0.015,
    curve: giant ? 2.4 : 1.15,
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
// Engine casing on the deck and the stacks that stand on it, as centres and sizes. The
// casing comes first and each part starts where the one below ends.
export function funnelParts(d, pair = false) {
  const { funnel: x, centre: z, beam, house } = d,
    aft = house === "aft",
    wide = aft ? Math.min(6.4, beam * 0.28) : Math.min(beam * 0.32, 15),
    long = aft ? 5.4 : 8,
    foot = aft ? 14 : 18,
    top = aft ? 25.5 : house === "twin" ? 34 : 29.5,
    twin = pair && hullForm(d).giant;
  // `pair` asks for two stacks side by side, which only the ships over 385 m have.
  return [
    { x, z, long: long + 1, wide: wide + (aft ? 2 : 6), from: deckY, to: foot },
    ...(twin ? [-0.31, 0.31] : [0]).map((u) => ({
      x,
      z: z + u * wide,
      long,
      wide: twin ? wide * 0.38 : wide,
      from: foot,
      to: top,
    })),
  ];
}
