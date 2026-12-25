import { t } from "../i18n/index.js";
import { lost, low } from "../model/signal.js";
import { code, machineOf } from "../model/sim.js";
import { typeNames } from "../scene/outsiders.js";
import { tracked } from "../scene/signal.js";
import { $, text } from "./dom.js";
import { units } from "./feed.js";

// A speed in m/s as text
export const kmh = (speed) => `${Math.round(speed * 3.6)} km/h`;
// Seconds since the last position, in words
const since = (n) => t("hace {n} s", { n: Math.floor(n) });
// The state of a signal in words. The seconds only count when it is not of now.
const stateOf = ({ level }, age) =>
  [
    level === lost ? t("sin señal") : level === low ? t("señal baja") : t("señal buena"),
    age >= 3 && since(age),
  ]
    .filter(Boolean)
    .join(", ");
// The list of machines with signal. `pick` gets the one that is pressed: a unit of feed.js, or one
// of `tracked` with the `name` that it has here. Returns the function that main.js calls while the
// panel is open, with the hour of the scene.
export function signalList(pick) {
  const rows = new Map(),
    ours = tracked.flat().map((u) => ({
      ...u,
      name: `${machineOf(u.lane.carrier, u.lane.id)}-${u.k + 1}`,
      from: u,
    }));
  // Makes the row of a machine, empty and at the end, or first if it comes from outside
  function make(key, first) {
    const li = document.createElement("li"),
      button = document.createElement("button"),
      row = { li, button };
    for (const part of ["name", "state", "about"]) {
      row[part] = document.createElement("span");
      row[part].className = part;
      button.append(row[part]);
    }
    li.append(button);
    $("#signalRows")[first ? "prepend" : "append"](li);
    rows.set(key, row);
    return row;
  }
  // Writes the row of a machine, which is not seen without a signal. The speed of one that is lost
  // is not known.
  const fill = (u, signal, age, { name, type, speed, load }) => {
    const row = rows.get(u) ?? make(u, !u.lane);
    row.li.hidden = !signal;
    if (!signal) return;
    // The camera goes to the machine of this row.
    row.button.onclick = () => pick(u);
    row.button.dataset.level = signal.level;
    text(row.name, name);
    text(row.state, stateOf(signal, age));
    text(row.about, [type, signal.level !== lost && kmh(speed), load].filter(Boolean).join(", "));
  };
  let last = 0;
  return function update(time) {
    if (performance.now() - last < 400) return;
    last = performance.now();
    for (const u of ours) {
      const { signal, heard, lane, rig } = u.from,
        pose = lane.fleet.poseOf(rig),
        // A double has one on each trailer
        carried = [pose?.load, pose?.rear?.load].filter((n) => n !== undefined).map(code),
        // The seconds of a good one are those of its beat, and they say nothing.
        age = signal?.level === lost ? signal.since + time - heard : 0;
      fill(u, pose && signal, age, {
        name: u.name,
        speed: signal?.speed,
        load: carried.join(", "),
      });
    }
    const others = $("#sensors").checked ? units : new Map();
    for (const u of others.values())
      fill(u, u.signal, u.age, {
        ...u,
        name: u.id,
        type: t(typeNames[u.type] ?? "Equipo externo"),
      });
    for (const [u, { li }] of rows)
      if (u.id && others.get(u.id) !== u) {
        li.remove();
        rows.delete(u);
      }
    $("#signalEmpty").hidden = [...rows.values()].some((row) => !row.li.hidden);
  };
}
