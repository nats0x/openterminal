// A movement at a glance: its kind as an icon with its colour, the container with the colour
// of its line, the way it goes and how far it has got.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { colors, lines } from "../model/sim.js";
import { feetOf } from "../model/sizes.js";
import { icon, make, text } from "./dom.js";

const looks = {
  Descarga: ["discharge", "#d9531e"],
  Carga: ["load", "#1f6fae"],
  Recepción: ["truck", "#b07400"],
  Entrega: ["truck", "#8d5a9e"],
  Entrada: ["truck", "#b07400"],
  Salida: ["leave", "#8d5a9e"],
  Patio: ["rtg", "#0f8374"],
  Puerta: ["gate", "#b07400"],
  Tren: ["train", "#7a4fc0"],
  Buque: ["ship", "#456579"],
};
// Colour of a kind of order, or grey for one that is not above
export const tone = (type) => looks[type]?.[1] ?? "#5d7079";
const states = { Pendiente: "clock", Asignada: "clock", Completada: "check", Anulada: "cross" };

// Icon of a kind of order in its colour, or a cube for one that is not above
export function kind(type) {
  const e = make("span", "kind");
  e.style.setProperty("--tone", tone(type));
  e.append(icon(looks[type]?.[0] ?? "cube"));
  return e;
}
// The colour of the carrier, when it is one of those that the scene knows. `size` is in feet, as
// text.
export function unit(number, line, tag = "b", size = "") {
  const e = make("div", "unit"),
    known = lines.findIndex((l) => l.toUpperCase() === line?.toUpperCase()),
    about = [line, size && t("{n} pies", { n: size })].filter(Boolean).join(", ");
  e.append(make(tag, "", number || "—"));
  if (about) {
    const small = make("small", "", about);
    if (known >= 0) {
      small.className = "line";
      small.style.setProperty("--line-is", `#${colors[known].toString(16).padStart(6, "0")}`);
    }
    e.append(small);
  }
  return e;
}
const signs = [
  [/^(puerta|gate|ciudad|city|carril|lane)\b/i, "gate"],
  [/^(cam-|agv-|shc-|camión|truck|transporte|tractor)/i, "truck"],
  [/^(vía|track|tren|train|pila del tren)\b/i, "train"],
  [/^(mar|sea)$/i, "sea"],
  [/^(bolardo|bollard|muelle|quay)/i, "berth"],
];
// Name of the icon of a place, by how its name begins. Any other is a ship when `ship` is true, and
// a block if not.
const placeIcon = (name, ship) =>
  signs.find(([form]) => form.test(name))?.[1] ?? (ship ? "ship" : "grid");
// From where to where, each place with its icon. A load goes to a ship and a discharge leaves from
// one. fill() looks for the two spans right under it.
export function route({ type, from, to }) {
  const e = make("div", "route");
  for (const [i, name] of [from, to].entries()) {
    if (i) e.append(icon("next"));
    const place = make("span", "", "");
    place.append(
      icon(placeIcon(name, type === (i ? "Carga" : "Descarga"))),
      make("span", "", phrase(name) || "—"),
    );
    e.append(place);
  }
  return e;
}
const told = new WeakMap();
// Fills the row of an order. `part` is the share of the work already done, from 0 to 1. While
// nothing else changes only the bar moves, so the row keeps the focus. Says if it was redone.
export function fill(row, o) {
  const says = JSON.stringify({ ...o, part: o.part !== undefined });
  if (told.get(row) === says) {
    row.querySelector(".state i")?.style.setProperty("--part", o.part);
    return false;
  }
  told.set(row, says);
  const focused = row.contains(document.activeElement);
  const what = kind(o.type),
    gear = make("div", "gear", phrase(o.equipment) || "—"),
    state = make("div", "state"),
    known = states[o.status];
  // `odd` is what does not fit between the order and the plan.
  what.title = what.ariaLabel = [phrase(o.type) || t("Sin tipo"), o.odd].filter(Boolean).join(". ");
  what.classList.toggle("odd", Boolean(o.odd));
  what.role = "img";
  if (o.note) gear.append(make("small", "", o.note));
  const label = make("span", "", phrase(known ? o.status : o.stage || o.status) || "—");
  if (known) label.prepend(icon(known));
  state.append(label);
  if (o.part !== undefined && !known) {
    const bar = make("i", "");
    bar.style.setProperty("--part", o.part);
    state.append(bar);
  }
  const way = route({ type: o.type, from: o.origin, to: o.destination }),
    // Name that the TOS gives, as a tooltip on the one of the plan
    said = (e, name) => {
      if (name) e.title = t("En el TOS: {name}", { name });
    };
  const [from, to] = way.querySelectorAll(":scope > span");
  said(from, o.tos?.origin);
  said(to, o.tos?.destination);
  said(gear, o.tos?.equipment);
  row.dataset.type = o.type ?? "";
  row.dataset.state = o.status ?? "";
  row.style.setProperty("--tone", tone(o.type));
  row.replaceChildren(
    ...[
      what,
      unit(o.container, o.operator, "button", o.size ?? feetOf(o.iso)),
      way,
      gear,
      state,
    ].map((e) => {
      const cell = document.createElement("td");
      cell.append(e);
      return cell;
    }),
  );
  if (focused) row.querySelector("button").focus();
  return true;
}
// One button for each kind of order, with how many there are. They filter the list.
export function filters(box, pick) {
  let picked = "";
  const buttons = new Map();
  return {
    // Kind that is chosen, or an empty text for all of them
    get picked() {
      return picked;
    },
    // Call it with the kind of every order when the list changes. If the chosen one has none left
    // it goes back to all of them without calling `pick`, so filter the list afterwards.
    count(types) {
      const many = new Map([["", types.length]]);
      for (const type of types) many.set(type, (many.get(type) ?? 0) + 1);
      if (!many.has(picked)) picked = "";
      const names = ["", ...Object.keys(looks), ...many.keys()];
      for (const type of new Set(names)) {
        let b = buttons.get(type);
        if (!b && many.has(type)) {
          b = make("button", "");
          b.append(
            ...(type ? [kind(type)] : []),
            make("span", "", type ? phrase(type) : t("Todo")),
            make("b", ""),
          );
          // Chooses its kind and tells whoever has the list
          b.onclick = () => {
            picked = type;
            for (const [k, o] of buttons) o.ariaPressed = String(k === picked);
            pick(picked);
          };
          buttons.set(type, b);
          box.append(b);
        }
        if (!b) continue;
        b.hidden = !many.has(type);
        b.ariaPressed = String(type === picked);
        text(b.lastChild, String(many.get(type) ?? 0));
      }
    },
  };
}
