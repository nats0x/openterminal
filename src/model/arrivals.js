// What each expected ship is doing, from its call and its position.
import { locale, t } from "../i18n/index.js";
import { match } from "./ais.js";
import { knot } from "./site.js";

export const mile = 1852;
const minute = 60,
  hour = 3600,
  late = 15 * minute;
export const stale = 15 * minute;

// Metres from the hull to the quay that x and z start from: the main one, or its own if simulated.
export const away = (hull, half) =>
  Math.hypot(Math.max(0, Math.abs(hull.x) - half), hull.z - (hull.beam ?? 0) / 2);
// At that quay: next to its line, parallel to it and almost still.
export const alongside = (hull, half) =>
  hull.speed < knot &&
  Math.abs(hull.x) < half + (hull.length ?? 0) / 2 &&
  Math.abs(hull.z - (hull.beam ?? 0) / 2) < 30 &&
  (hull.angle === null || Math.abs(Math.sin(hull.angle)) < 0.26);

// Each call with its ship. A ship with several calls goes with the one nearest in time.
export function pair(calls, ships, now) {
  // Seconds from now to the stay, or since it ended. 0 while it lasts and when it has no arrival.
  const wait = ({ eta, etd }) => {
      const start = eta ?? now;
      return Math.max(0, start - now, now - Math.max(start, etd ?? start));
    },
    first = new Map(),
    found = calls.map((c) => ({ c, ...match(c, ships) }));
  for (const { c, mmsi } of found)
    if (mmsi && !(first.has(mmsi) && wait(first.get(mmsi)) <= wait(c))) first.set(mmsi, c);
  return found.map(({ c, mmsi, by, doubt }) => {
    const own = Boolean(mmsi) && first.get(mmsi) === c;
    return { ...c, doubt, by, ship: own ? mmsi : null, next: Boolean(mmsi) && !own };
  });
}
// When each ship came to the main quay and when it left. One that was already there when the
// program started has no hour.
export function remember(stays, hull, half, started) {
  const stay = stays.get(hull.mmsi);
  if (alongside(hull, half)) {
    if (!stay || stay.left) stays.set(hull.mmsi, { in: started ? hull.t : null, left: null });
  } else if (stay && !stay.left && hull.speed > knot) stay.left = hull.t;
}

// Seconds as text, without their sign: minutes, hours and minutes or, from 48 hours on, days.
export const span = (seconds) => {
  const m = Math.round(Math.abs(seconds) / minute);
  if (m < 60) return `${m} min`;
  if (m < 48 * 60) return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
  return t("{n} días", { n: Math.round(m / 1440) });
};
// An age in seconds as text. A negative one, from a clock that runs ahead, is under a minute.
export const ago = (seconds) =>
  seconds < minute ? t("hace menos de 1 min") : t("hace {time}", { time: span(seconds) });
// A delay in seconds as text: late when positive, early when negative, on time under a minute.
export const drift = (seconds) =>
  Math.abs(seconds) < minute
    ? t("a su hora")
    : seconds > 0
      ? t("{time} tarde", { time: span(seconds) })
      : t("{time} antes", { time: span(seconds) });
// Metres as text: in tens up to a nautical mile, and then in miles, with a decimal below ten.
export const distance = (metres) =>
  metres < mile
    ? `${Math.round(metres / 10) * 10} m`
    : t("{n} millas", {
        n: (metres / mile).toLocaleString(locale, {
          maximumFractionDigits: metres < 10 * mile ? 1 : 0,
        }),
      });

// One row for the panel. `stay` has the hours at the quay that were seen. `ais` tells whether
// there is a source of positions.
export function status(call, hull, { half, now, ais, stay }) {
  const warn = [],
    // The state is in Spanish because it is also data, and goes on the same line as the call:
    // tests/i18n.test.js looks there for the ones that need a translation.
    row = (state, more) => ({ ...call, hull, state, warn, ...more });
  if (call.doubt) warn.push(call.doubt);
  if (!hull) {
    if (call.next) return row("Más adelante");
    // The list itself may tell that the ship has come or gone.
    if (call.atd) return row("Zarpó", { over: true, left: call.atd });
    if (call.ata)
      return row("Atracado", { arrived: call.ata, late: call.eta ? call.ata - call.eta : null });
    if (!ais || !(call.eta ?? call.etd)) return row("Prevista");
    if (now > (call.etd ?? Infinity) + hour) return row("Sin posición", { over: true });
    // Until an hour before, it may well be out of reach.
    if (now < (call.eta ?? call.etd) - hour) return row("Fuera de alcance");
    if (!call.doubt) warn.push(t("No se recibe su posición."));
    return row("Sin señal");
  }
  const old = now - hull.t,
    far = away(hull, half),
    seen = { far, old },
    lost = old > stale && t("Sin señal desde {ago}.", { ago: ago(old) }),
    moving = hull.speed >= knot / 2,
    aside = hull.x - Math.max(-half, Math.min(half, hull.x)),
    closing = hull.vx * aside + hull.vz * hull.z < 0;
  // The ship may have been here for an earlier call too.
  if (stay?.left > (call.eta ?? 0) - 12 * hour)
    return row("Zarpó", { ...seen, over: true, left: stay.left });
  const main = alongside(hull, half);
  if (main || (hull.status === 5 && !moving && far < 5 * mile)) {
    if (lost) warn.push(lost);
    if (call.etd && now - call.etd >= late)
      warn.push(t("Salida {time} tarde.", { time: span(now - call.etd) }));
    const arrived = (main && stay?.in) || null;
    return row("Atracado", {
      ...seen,
      main,
      arrived,
      late: arrived && call.eta ? arrived - call.eta : null,
    });
  }
  if (moving && !closing && now > (call.etd ?? Infinity) - hour)
    return row("Zarpó", { ...seen, over: true });
  // Straight line at the present speed. Nothing is said of a ship that does not come.
  const arrival = closing && !lost && hull.speed > 2 * knot ? hull.t + far / hull.speed : null,
    expected = Math.max(arrival ?? 0, now > call.eta ? now : 0),
    more = { ...seen, arrival, late: call.eta && expected ? expected - call.eta : null };
  if (lost) {
    warn.push(lost);
    return row("Sin señal", more);
  }
  if (!moving) return row(hull.status === 1 ? "Fondeado" : "Parado", more);
  return row(closing && far <= 3 * mile ? "Entrando" : "En camino", more);
}

// Whether it has come: a ship to the quay or, with the rows of trainway.js, a train to the terminal
const here = (r) => r.state === "Atracado" || r.state === "En la terminal";
// A late arrival. For who is already here it is past.
export const tardy = (r) => !here(r) && !r.over && r.late >= late;
// Warnings first, then the next ones to come and to leave, and the past ones at the end.
export const groups = ["Atención", "Llegadas", "En el muelle", "Pasados"];
// New rows in the order of the panel, each one with its `group`, which is an index of `groups`.
export function sort(rows) {
  // What is over goes last even with a warning
  const group = (r) => {
      if (r.over) return 3;
      return r.warn.length || tardy(r) ? 0 : here(r) ? 2 : 1;
    },
    // Hour to sort by, in UTC seconds: the departure of a ship at the quay and the arrival of the
    // rest. Without one, the row goes to the end of its group.
    time = (r) => (r.state === "Atracado" ? r.etd : (r.arrival ?? r.eta)) ?? Infinity;
  return rows
    .map((r) => ({ ...r, group: group(r) }))
    .sort((a, b) => a.group - b.group || time(a) - time(b) || a.name.localeCompare(b.name));
}
