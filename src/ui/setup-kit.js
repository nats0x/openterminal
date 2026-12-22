// Pieces of the assistant that all its steps share.
import { t } from "../i18n/index.js";

export const el = (tag, props = {}, ...kids) => {
  const { dataset, ...own } = props,
    node = Object.assign(document.createElement(tag), own);
  Object.assign(node.dataset, dataset);
  node.append(...kids.flat().filter((k) => k || k === 0));
  return node;
};
export const button = (text, onclick, props) =>
  el("button", { type: "button", textContent: text, onclick, ...props });
export const field = (text, control, note, props) =>
  el(
    "label",
    { className: "field", ...props },
    el("span", { textContent: text }),
    control,
    note && el("small", { textContent: note }),
  );
export const check = (text, input) => el("label", { className: "check" }, input, ` ${text}`);
export const para = (text, className = "") => el("p", { textContent: text, className });
export function choice(options, value, onchange) {
  const select = el("select");
  for (const [v, name] of options) select.add(new Option(name, v));
  select.value = value;
  select.onchange = () => onchange(select.value);
  return select;
}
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
// Text to copy, with its button.
export function code(text, said = text) {
  const copy = button(t("Copiar"), async () => {
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = t("Copiado");
    } catch {
      getSelection().selectAllChildren(box);
      copy.textContent = t("Pulsa Ctrl C");
    }
    setTimeout(() => (copy.textContent = t("Copiar")), 2000);
  });
  const box = el("pre", { textContent: said, tabIndex: 0 });
  return el("div", { className: "code" }, box, copy);
}
