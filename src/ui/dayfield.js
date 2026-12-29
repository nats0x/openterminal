// A day of the terminal that is chosen with the calendar of the browser
import { t } from "../i18n/index.js";
import { icon, make } from "./dom.js";
import { instant, local } from "./history.js";

// First second of the day of a moment, in the hours of the terminal, and that of the next one, all in UTC
// seconds. Two hours more than a day, because the ones when the clocks change are longer or shorter
export const midnight = (at) => instant(`${local(at).slice(0, 10)}T00:00`),
  after = (from) => midnight(from + 26 * 3600);

// The field, as { pick, field, chosen }: all of it, what is written in it and the text that is seen.
// change() gets the first second of the day that somebody chooses.
export function dayField(change) {
  const pick = make("label", ""),
    field = make("input", ""),
    chosen = make("span", "");
  let typed = false; // the day is being written
  field.type = "date";
  field.ariaLabel = t("Día");
  pick.append(icon("calendar"), chosen, field);
  field.onkeydown = () => {
    typed = true;
  };
  field.onpointerdown = () => {
    typed = false;
  };
  field.onchange = () => {
    const { value, min, max } = field;
    if (value < min || value > max) return;
    change(instant(`${value}T00:00`));
    // From the calendar, the keyboard goes back to the page.
    if (!typed) field.blur();
  };
  return { pick, field, chosen };
}
