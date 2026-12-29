// Pieces of the simulation: elements with a name for the screen readers, buttons and figures
import { make } from "../dom.js";
import { icon } from "./icons.js";

// New element of a kind with a name for the screen readers
export function named(tag, className, role, name) {
  const e = make(tag, className);
  if (role) e.setAttribute("role", role);
  e.setAttribute("aria-label", name);
  return e;
}
// New button with an icon, or with the text `label`, and what it does. Pressed with a pointer it does not
// keep the focus, so the keys go on being those of the line of time.
export function press(className, picture, name, action, label = "") {
  const b = make("button", className, label);
  b.type = "button";
  if (picture) b.append(icon(picture));
  if (name) {
    b.title = name;
    b.setAttribute("aria-label", name);
  }
  b.onclick = (e) => {
    if (e.detail) b.blur();
    action();
  };
  return b;
}
// New figure with its words under it
export function tile(figure = "", words = "", className = "") {
  const e = make("li", className);
  e.append(make("b", "", figure), make("span", "", words));
  return e;
}
