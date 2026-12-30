// The list of departures: how much of each ship and each train is aboard, when the last container will be, and the
// ones that may come late for it.
import { locale, t } from "../i18n/index.js";
import { span } from "../model/arrivals.js";
import { departures } from "../model/departures.js";
import { code } from "../model/sim.js";
import { oneLine, rowsIn, when } from "./board.js";
import { connected } from "./connector.js";
import { $, make } from "./dom.js";

const told = 3; // containers at risk that a row names
const named = (train) => `${train.operator} ${train.name}`;
// Texts of a row of departures() for rowsIn()
function describe(r, now) {
  const { missing, total, done, ends } = r,
    count = (n) => n.toLocaleString(locale),
    late = missing.filter((o) => o.risk);
  return {
    name: r.name,
    state: "",
    times: when(r.leaves, now),
    late: "",
    where: oneLine([
      t("{n} de {total} a bordo", { n: count(done), total: count(total) }),
      done < total
        ? t("fin previsto {time}", { time: when(ends, now) })
        : t("sale en {time}", { time: span(r.leaves - now) }),
      missing.length &&
        (r.kind === "ship"
          ? t("{n} por llegar en tren", { n: missing.length })
          : t("{n} por descargar del {train}", {
              n: missing.length,
              train: named(missing[0].train),
            })),
    ]),
    warn: [
      ...late
        .slice(0, told)
        .map((o) =>
          t(
            o.spare < 0
              ? "{unit} no llega: viene en el {train}, {time} tarde."
              : "{unit} llega justo: viene en el {train}, con {time} de margen.",
            { unit: code(o.n), train: named(o.train), time: span(o.spare) },
          ),
        ),
      late.length > told && t("y {n} más", { n: late.length - told }),
    ]
      .filter(Boolean)
      .join(" "),
  };
}

// Fills #leaveBoard, wherever it is. `world` is { G, port } and `pick` gets the row that is pressed. Returns the
// function that main.js calls on every frame with the hour of the scene, which works every 0.9 s.
export function leaving(world, pick) {
  const box = $("#leaveBoard"),
    show = rowsIn($("#leaveRows"), ["En riesgo", "Próximas salidas"], pick, (button) => {
      const bar = make("i", "aboard");
      button.append(bar);
      return (r) => bar.style.setProperty("--done", `${((100 * r.done) / r.total).toFixed(1)}%`);
    });
  let last = 0;
  $("#leaveSource").hidden = !connected;
  return function update(time) {
    if (performance.now() - last < 900) return;
    last = performance.now();
    if (box.offsetParent === null) return; // nothing else tells whether what it is in is open
    const rows = departures(world, time).map((r) => ({
      ...r,
      group: r.risk ? 0 : 1,
      warn: [...r.missing.filter((o) => o.risk)],
    }));
    show(rows, (r) => describe(r, time));
    $("#leaveEmpty").hidden = rows.length > 0;
  };
}
