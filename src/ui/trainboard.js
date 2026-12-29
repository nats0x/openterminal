// The list of trains: what each one does, how far it is and when it comes. In the installed viewer they are
// the ones that the rail operator sends to the connector and, without them, the ones of the scene.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, drift, sort } from "../model/arrivals.js";
import { simulatedTrains } from "../model/traintrip.js";
import { trainGroups, trainStatus } from "../model/trainway.js";
import { oneLine, rowsIn, when } from "./board.js";
import { serverNow } from "./clock.js";
import { connected } from "./connector.js";
import { $, make, text } from "./dom.js";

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
// Whether there is something of real trains
const told = () => Boolean(feed && (feed.feed || feed.listed || feed.placed));

// Metres as text, in kilometres from the first one
const distance = (metres) =>
  metres < 1000
    ? `${Math.round(metres / 10) * 10} m`
    : `${(metres / 1000).toLocaleString(locale, { maximumFractionDigits: metres < 10000 ? 1 : 0 })} km`;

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
// Texts of a row of trainStatus() for rowsIn(), already translated
function describe(r, now) {
  const { seen } = r,
    coming = r.far !== undefined,
    times = r.over
      ? [r.gone && t("Salió {time}", { time: when(r.gone, now) })]
      : r.came
        ? [t("Llegó {time}", { time: when(r.came, now) })]
        : [
            r.eta && t("Prevista {time}", { time: when(r.eta, now) }),
            r.arrival && t("Por posición {time}", { time: when(r.arrival, now) }),
          ],
    where = [
      coming && t("A {distance}", { distance: distance(r.far) }),
      coming && seen.straight && t("en línea recta"),
      coming && seen.away && t("se aleja"),
      r.origin && t("Desde {place}", { place: r.origin }),
      r.track && phrase(/^\S{1,8}$/.test(r.track) ? `Vía ${r.track}` : r.track),
      r.wagons && t("{n} vagones", { n: r.wagons }),
      coming && told() && t("Posición de {ago}", { ago: ago(r.old) }),
    ];
  return {
    name: [r.operator, r.name].filter(Boolean).join(" "),
    times: oneLine(times),
    where: oneLine(where),
    late: r.over || typeof r.late !== "number" ? "" : drift(r.late),
    warn: [...r.warn, r.extra && feed?.listed && t("No está en el listado de trenes.")]
      .filter(Boolean)
      .join(" "),
  };
}

// The strip with the kilometres that are left, up to the terminal at its right end: a dot for each train,
// with its number where it does not fall on that of another one.
function strip(box, rows) {
  const coming = rows.filter((r) => r.far !== undefined && !r.over).sort((a, b) => a.far - b.far),
    farthest = Math.max(0, ...coming.map((r) => r.far / 1000)),
    whole = [10, 20, 50, 100, 200, 300, 400, 500].find((km) => km >= farthest) ?? farthest,
    at = (km) => 100 * (1 - km / whole),
    dots = coming.map((r) => [at(r.far / 1000), r.name, r.group === 0]),
    drawn = JSON.stringify([whole, dots.map(([x, ...more]) => [x.toFixed(1), ...more])]);
  box.hidden = !coming.length;
  if (box.dataset.drawn === drawn) return;
  box.dataset.drawn = drawn;
  let last = Infinity;
  box.replaceChildren(
    ...[whole, whole / 2, 0].map((km) => {
      const e = make("small", "", km ? distance(1000 * km) : t("Terminal"));
      e.style.left = `${at(km)}%`;
      return e;
    }),
    ...dots.map(([x, name, alert]) => {
      const e = make("i", alert ? "alert" : "");
      e.style.left = `${x}%`;
      if (last - x > 16) {
        e.dataset.name = name;
        last = x;
      }
      return e;
    }),
  );
}

// Fills #trainBoard, wherever it is. `site` is the rail terminal of the scene, or null, and `pick` gets the
// row that is pressed. Returns the function that main.js calls on every frame with the hour of the scene,
// which works every 0.9 s and tells how many real trains have a warning.
export function trainBoard(site, pick) {
  const box = $("#trainBoard"),
    show = rowsIn($("#trainRows"), trainGroups, pick);
  let last = 0,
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
    const [line, bad] = source(now, site);
    text($("#trainSource"), line);
    $("#trainSource").classList.toggle("bad", bad);
    strip($("#trainLine"), rows);
    show(rows, (r) => describe(r, now));
    $("#trainEmpty").hidden = rows.length > 0;
    return alerts;
  };
}
