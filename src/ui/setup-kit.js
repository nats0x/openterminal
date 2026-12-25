// Pieces of the assistant that all its steps share.
import { t } from "../i18n/index.js";

// An element with its DOM properties, which are not attributes, and its children, alone or in
// lists. Empty and false children are left out, except 0, and texts never go in as HTML.
export const el = (tag, props = {}, ...kids) => {
  const { dataset, ...own } = props,
    node = Object.assign(document.createElement(tag), own);
  Object.assign(node.dataset, dataset);
  node.append(...kids.flat().filter((k) => k || k === 0));
  return node;
};
// Of type button, so it does not send the form of the step
export const button = (text, onclick, props) =>
  el("button", { type: "button", textContent: text, onclick, ...props });
// A control with its name and, if there is one, a note
export const field = (text, control, note, props) =>
  el(
    "label",
    { className: "field", ...props },
    el("span", { textContent: text }),
    control,
    note && el("small", { textContent: note }),
  );
// A box or a radio button that is already made, with its text
export const check = (text, input) => el("label", { className: "check" }, input, ` ${text}`);
// A paragraph. "good" and "bad" are the classes with a colour.
export const para = (text, className = "") => el("p", { textContent: text, className });
// Drop-down with `options` as [value, name]. `onchange` gets the new value, as text.
export function choice(options, value, onchange) {
  const select = el("select");
  for (const [v, name] of options) select.add(new Option(name, v));
  select.value = value;
  // It is not called when the program sets the value.
  select.onchange = () => onchange(select.value);
  return select;
}
// Table in a box that scrolls, also with the keys. `rows` are tr elements already made.
export function table(name, heads, rows) {
  return el(
    "div",
    { className: "scroll", tabIndex: 0, role: "region", ariaLabel: name },
    el(
      "table",
      { ariaLabel: name },
      el(
        "thead",
        {},
        el("tr", {}, ...heads.map((h) => el("th", { textContent: h, scope: "col" }))),
      ),
      el("tbody", {}, ...rows),
    ),
  );
}
// Text to copy, with its button. `said` is what is seen instead, as with a password covered.
export function code(text, said = text) {
  // Without the clipboard, as on a page without https, the whole text is shown and left selected.
  const copy = button(t("Copiar"), async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = t("Copiado");
    } catch {
      box.textContent = text;
      getSelection().selectAllChildren(box);
      copy.textContent = t("Pulsa Ctrl C");
    }
    setTimeout(() => (copy.textContent = t("Copiar")), 2000);
  });
  const box = el("pre", { textContent: said, tabIndex: 0 });
  return el("div", { className: "code" }, box, copy);
}
