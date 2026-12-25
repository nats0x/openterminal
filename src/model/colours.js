// The colour of the cranes of a plan: `colours`, with that of the ones of the quay in `sts` and that
// of the ones of the yard in `yard`, both as "#rrggbb" and both optional.

// Usual ones in ports, with their names. The first one is that of a plan that says nothing.
export const swatches = [
  ["#f05222", "Naranja"],
  ["#c4262b", "Rojo"],
  ["#f2bd16", "Amarillo"],
  ["#1f55a5", "Azul"],
  ["#4d9fd6", "Celeste"],
  ["#1f7a4d", "Verde"],
  ["#e9edec", "Blanco"],
  ["#565c60", "Gris"],
];
// Whether a colour is well written, or missing
const sound = (v) => v === undefined || (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v));
// Whether the `colours` of a plan are right
export const soundColours = (colours) =>
  colours === undefined ||
  (Boolean(colours) &&
    typeof colours === "object" &&
    !Array.isArray(colours) &&
    sound(colours.sts) &&
    sound(colours.yard));
// Colour of the letters to be read on another one, white or dark
export function inkOn(colour) {
  const [r, g, b] = [1, 3, 5].map((i) => (parseInt(colour.slice(i, i + 2), 16) / 255) ** 2.2);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.3 ? "#17303f" : "#ffffff";
}
