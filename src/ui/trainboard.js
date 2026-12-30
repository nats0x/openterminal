// The list of trains: what each one does, how far it is and when it comes. In the installed viewer they are
// the ones that the rail operator sends to the connector and, without them, the ones of the scene.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, drift, sort } from "../model/arrivals.js";
import { simulatedTrains } from "../model/traintrip.js";
import { trainGroups, trainStatus } from "../model/trainway.js";
import { oneLine, rowsIn, when } from "./board.js";
import { serverNow } from "./clock.js";
import { connected } from "./connector.js";
import { $, text } from "./dom.js";
import { railLine } from "./railline.js";

let feed = null, // the last answer of the connector
  cut = false; // whether it does not answer now
// Every 5 s, also after a fault. The answer is replaced, never changed.
async function ask() {
  try {
    const res = await fetch(`/api/trains?revision=${feed?.revision ?? -1}`, {
      headers: { "X-Quay-Client": "viewer" },
      signal: AbortSignal.timeout(5000),
    });
    if (res.status !== 204) {
      if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw Error();
      feed = await res.json();
    }
    cut = false;
  } catch {
    cut = Boolean(feed);
  }
  setTimeout(ask, 5000);
}
if (connected) ask();
// Metres that the lines may stand for
const scales = [10, 20, 50, 100, 200, 300, 400, 500].map((km) => 1000 * km);
// Whether there is something of real trains
const told = () => Boolean(feed && (feed.feed || feed.listed || feed.placed));

// Where all this comes from, as [text, whether something is wrong]. `site` is that of trainBoard().
function source(now, site) {
  if (!told())
    return [t("Simulado. Para ver trenes reales hacen falta su listado y sus posiciones."), false];
  if (cut) return [t("Sin conexión con el conector, se ven los últimos datos recibidos."), true];
  const { listed, placed } = feed,
    error = feed.feed?.error;
  return [
    [
      error && phrase(error),
      listed
        ? t("Listado de las {time}.", { time: when(listed, now) })
        : t("Aún no hay listado de trenes."),
      placed
        ? t("Últimas posiciones de las {time}.", { time: when(placed, now) })
        : t("Aún no hay posiciones."),
      site && t("Los trenes del 3D son simulados."),
    ]
      .filter(Boolean)
      .join(" "),
    Boolean(error),
  ];
}
// States that neither the hour, the group, the line of the train nor its warning tell. Those of the scene go with
// where it comes from.
const telling = ["Parado", "Entrando", "Sin posición"];
// Texts of a row of trainStatus() for rowsIn(), already translated
function describe(r, now) {
  const { seen } = r,
    coming = r.far !== undefined,
    hour = r.over ? r.gone : (r.came ?? r.arrival ?? r.eta),
    late = !r.over && typeof r.late === "number" ? drift(r.late) : "",
    state = telling.includes(r.state) ? r.state : "",
    track = r.track && phrase(/^\S{1,8}$/.test(r.track) ? `Vía ${r.track}` : r.track),
    where = [
      ...(told()
        ? [
            r.origin && t("Desde {place}", { place: r.origin }),
            track,
            r.wagons && t("{n} vagones", { n: r.wagons }),
            r.eta && hour !== r.eta && t("Prevista {time}", { time: when(r.eta, now) }),
            coming && seen.straight && t("en línea recta"),
            coming && seen.away && t("se aleja"),
            coming && t("Posición de {ago}", { ago: ago(r.old) }),
          ]
        : [phrase(state), !r.came && r.origin, track]),
    ];
  return {
    name: [r.operator, r.name].filter(Boolean).join(" "),
    state: told() ? state : "",
    times: hour ? when(hour, now) : "",
    where: oneLine(where),
    late: r.gone
      ? t("Salió")
      : r.came
        ? oneLine([t("Llegó"), late])
        : late || (hour && !r.over ? t("Prevista") : ""),
    warn: [...r.warn, r.extra && feed?.listed && t("No está en el listado de trenes.")]
      .filter(Boolean)
      .join(" "),
  };
}

// Fills #trainBoard, wherever it is. `site` is the rail terminal of the scene, or null, and `pick` gets the
// row that is pressed. Returns the function that main.js calls on every frame with the hour of the scene,
// which works every 0.9 s and tells how many real trains have a warning.
export function trainBoard(site, pick) {
  const box = $("#trainBoard"),
    show = rowsIn($("#trainRows"), trainGroups, pick, (button) => {
      const line = railLine(button);
      return (r) => line(r.over ? undefined : r.far, whole, r.engine ?? r.operator ?? "");
    });
  let last = 0,
    whole = 0, // metres of all the lines, for the trains to be told by eye from one another
    alerts = 0;
  return function update(time) {
    if (performance.now() - last < 900) return alerts;
    last = performance.now();
    const seen = box.offsetParent !== null; // nothing else tells whether what it is in is open
    if (!__DEMO__) $('[data-panel="trains"]').hidden = !site && !told();
    if (!seen && !told()) return 0;
    const now = told() ? serverNow() : time,
      rows = sort(
        told()
          ? feed.trains.map((r) => trainStatus(r, { now, live: Boolean(feed.placed) }))
          : site
            ? simulatedTrains(site, now)
            : [],
      );
    alerts = told() ? rows.filter((r) => r.group === 0).length : 0;
    if (!seen) return alerts;
    $("#trainRows").classList.toggle("short", !told());
    const [line, bad] = source(now, site);
    text($("#trainSource"), line);
    $("#trainSource").classList.toggle("bad", bad);
    const farthest = Math.max(0, ...rows.map((r) => (r.over ? 0 : (r.far ?? 0))));
    whole = scales.find((n) => n >= farthest) ?? farthest;
    show(rows, (r) => describe(r, now));
    $("#trainEmpty").hidden = rows.length > 0;
    return alerts;
  };
}
