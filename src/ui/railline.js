// The way of a train up to the terminal, which is at the right end: its engine, in the colours of its company,
// where it is now, and the kilometres that are left.
import { locale } from "../i18n/index.js";
import { portrait } from "../scene/locos.js";
import { make, text } from "./dom.js";

const wide = 64, // pixels of the engine, as in styles.css
  high = 13;

// Metres as text, in kilometres from the first one
export const distance = (metres) =>
  metres < 1000
    ? `${Math.round(metres / 10) * 10} m`
    : `${(metres / 1000).toLocaleString(locale, { maximumFractionDigits: metres < 10000 ? 1 : 0 })} km`;

// Puts it at the end of an element. Returns the function that takes the train there: the metres that are
// left, the ones of the whole line and the name of its engine or of its company.
export function railLine(parent) {
  const box = make("span", "way"),
    engine = document.createElement("canvas"),
    left = make("small", "");
  let drawn = null;
  box.append(engine, left);
  parent.append(box);
  return (far, whole, name) => {
    box.hidden = far === undefined;
    if (box.hidden) return;
    const part = Math.max(0, 1 - far / whole);
    box.style.setProperty("--part", part.toFixed(4));
    // Ahead of the engine, where there is room for it
    box.classList.toggle("near", part > 0.6);
    text(left, distance(far));
    if (name === drawn) return;
    drawn = name;
    engine.width = 3 * wide;
    engine.height = 3 * high;
    portrait(engine.getContext("2d"), name, 0, 3 * high, 3 * wide);
  };
}
