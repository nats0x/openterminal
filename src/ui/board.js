// Panel of ships: what each one is doing, how far it is and how late.

import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, alongside, distance, drift, groups, sort, status, tardy } from "../model/arrivals.js";
import { currentCall, shipAt, shipOf, timesOf } from "../model/calls.js";
import { place, within } from "../model/motion.js";
import { G, layout, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { serverNow } from "./clock.js";
import { $, all, text } from "./dom.js";
import { cut, fleet, real } from "./live.js";

const icons = {
  Entrando: "M3 12h11M10 7l5 5-5 5M20 4v16",
  "En camino": "M3 12h17M14 6l6 6-6 6",
  Atracado: "M4 3v18M8 9h13l-3 7H8z",
  Fondeado: "M12 7v14M5 13c0 5 3 8 7 8s7-3 7-8M8 10h8M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4",
  Parado: "M8 5v14M16 5v14",
  Zarpó: "M4 4v16M8 12h13M16 7l5 5-5 5",
  "En la terminal": "M7 3h10v12H7zM7 9h10M10 12h.5M14 12h.5M4 20h16",
  Salió: "M4 4v16M8 12h13M16 7l5 5-5 5",
  "Sin señal": "M4 4l16 16M5 12a10 10 0 0 1 4-3M19 12a10 10 0 0 0-5-3.6M12 18h.5",
};
const calendar = "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  warning = "M12 3L2 21h20zM12 10v5M12 18h.5";
const hour = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }),
  day = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "short", day: "numeric" });
// Hour of the terminal, with its day when it is not today. Both times are in UTC seconds.
export const when = (t, now) =>
  (day.format(t * 1000) === day.format(now * 1000) ? "" : `${day.format(t * 1000)}, `) +
  hour.format(t * 1000);

// Calls of the simulated ships, told in the same way as the real ones.
function simulated(t) {
  return port.berths.flatMap((berth) => {
    const first = currentCall(port, berth, t),
      { ship } = berth;
    // The present call and the next one. The places now and a second ago give the speed. The hull
    // is like those of locate(), without `status` and what else only an AIS gives, and `at` is its
    // place in the scene.
    return [first, first + 1].map((n) => {
      const { vessel, design: d } = shipOf(berth, n),
        { etb: eta, etd } = timesOf(berth, n),
        [pose, before] = [t, t - 1].map((s) => shipAt(port, berth, n, s)),
        // The panel measures from the middle of the quay of each ship.
        { start, length } = G.quays.find((q) => q.name === ship.quay),
        middle = start + length / 2,
        [at, was] = [pose, before ?? pose].map((p) => p && place(p, ship.x, d.centre)),
        [here, there] = [at, was].map((p) => p && within(ship.frame, p));
      const hull = pose && {
        at,
        x: here.x - middle,
        z: here.z,
        angle: pose.angle - ship.frame.angle,
        length: d.bow - d.stern,
        beam: d.beam,
        vx: here.x - there.x,
        vz: here.z - there.z,
        t,
      };
      if (hull) hull.speed = Math.hypot(hull.vx, hull.vz);
      const stay = pose?.state === "leaving" ? { left: etd } : null,
        call = { id: `${berth.index}/${n}`, name: vessel, eta, etd };
      call.quay = phrase(`Bolardos ${ship.from.id} – ${ship.to.id}`);
      if (port.berths.some((b) => b.ship.quay !== ship.quay))
        call.quay = `${phrase(ship.quay)}, ${call.quay}`;
      const row = status(call, hull, { half: ship.quayLengthM / 2, now: t, stay });
      // A ship turning in would look like one that has left if its departure were less than an hour
      // away. In the weekly plan it is at least nine.
      return pose?.state === "arriving" && row.over
        ? { ...row, state: "Entrando", over: false }
        : row;
    });
  });
}
// A row for each call of the connector, and for each ship at the main quay that is in none of them.
// `now` is the hour of the server, in seconds.
function received(now) {
  const half = fleet.site?.length / 2,
    rows = fleet.calls.map((c) => {
      const hull = fleet.hulls.get(c.ship) ?? null;
      return status(c, hull, { half, now, ais: real, stay: hull?.stay });
    }),
    known = new Set(fleet.calls.map((c) => c.ship));
  for (const hull of fleet.hulls.values())
    if (!known.has(hull.mmsi) && alongside(hull, half)) {
      const call = { id: hull.mmsi, name: hull.name || `MMSI ${hull.mmsi}` };
      if (fleet.listed) call.note = t("No está en el listado de escalas.");
      rows.push(status(call, hull, { half, now, ais: true, stay: hull.stay }));
    }
  return rows;
}
// A list without positions still tells what to expect.
const listed = () => Boolean(fleet && (real || fleet.calls.length));

// Where all this comes from, as [text, whether something is wrong]
function source(now) {
  if (!listed())
    return [
      t("Simulado. Para ver barcos reales hacen falta el listado de escalas y el AIS."),
      false,
    ];
  if (cut) return [t("Sin conexión con el conector, se ven los últimos datos recibidos."), true];
  const { ais, listed: read } = fleet,
    list = read
      ? t("Escalas leídas a las {time}.", { time: when(read, now) })
      : t("Aún no hay listado de escalas.");
  if (!ais) return [`${list} ${t("Sin AIS: los barcos del 3D son simulados.")}`, false];
  const { name, credit, error, updated } = ais;
  if (error)
    return [
      `${name}: ${phrase(error)} ${updated ? t("Últimas posiciones de las {time}.", { time: when(updated, now) }) : ""} ${list}`,
      true,
    ];
  const gap = Math.abs(fleet.site.length - layout.quay);
  if (gap > layout.quay * 0.05)
    return [
      t(
        "El muelle mide {map} m en el mapa y {plan} m en el plano. Cambia el plano en Diseñar o revisa QUAY_ENDS.",
        { map: Math.round(fleet.site.length), plan: layout.quay },
      ),
      true,
    ];
  return [
    `${t("Posiciones de {name}.", { name: name + (credit ? ` (${credit})` : "") })} ${list}`,
    false,
  ];
}
// Data in one line, which only breaks between two of them
export const oneLine = (list) =>
  list
    .filter(Boolean)
    .map((s) => s.replaceAll(" ", "\u00a0"))
    .join(", ");
// Texts of a row of status(), already translated: its hours, where it is, how late it goes and its
// warnings.
function describe(r, now) {
  const times = [];
  if (r.state === "Atracado") {
    if (r.arrived) times.push(t("Llegó {time}", { time: when(r.arrived, now) }));
    if (r.etd) times.push(t("Salida prevista {time}", { time: when(r.etd, now) }));
    else if (r.eta && !r.arrived)
      times.push(t("Llegada prevista {time}", { time: when(r.eta, now) }));
  } else if (r.over) {
    if (r.left) times.push(t("Salió {time}", { time: when(r.left, now) }));
    else if (r.etd) times.push(t("Salida prevista {time}", { time: when(r.etd, now) }));
  } else {
    if (r.eta) times.push(t("Prevista {time}", { time: when(r.eta, now) }));
    if (r.arrival) times.push(t("Por posición {time}", { time: when(r.arrival, now) }));
  }
  const quay = r.quay && phrase(/^\S{1,8}$/.test(r.quay) ? `Muelle ${r.quay}` : r.quay),
    where = [
      r.hull && r.state !== "Atracado" && t("A {distance}", { distance: distance(r.far) }),
      r.state === "Atracado" && r.hull && !r.main && t("En otro muelle"),
      quay || (r.main && t("En el muelle principal")),
      r.bollardFrom && t("Bolardos {from} – {to}", { from: r.bollardFrom, to: r.bollardTo }),
      real && r.hull && t("Posición de {ago}", { ago: ago(r.old) }),
    ];
  return {
    times: oneLine(times),
    where: oneLine(where),
    // Whoever is not due yet has no difference to show.
    late: r.late === null || r.late === undefined || r.over ? "" : drift(r.late),
    warn: [...r.warn, r.note].filter(Boolean).map(phrase).join(" "),
  };
}

// Draws the rows of sort() in `box`, with a part for each of `names`, hidden while it is empty. Returns
// show(rows, say), where say(row) gives the texts of describe(), with another `state` if it is not the one of the row.
// `pick` gets the row that is pressed, and `more` the button of a new one, to put something else in it: it
// returns the function that takes the row each time.
export function rowsIn(box, names, pick, more) {
  // The rows by their id
  const nodes = new Map(),
    lists = names.map((name) => {
      const section = document.createElement("div"),
        title = document.createElement("h3"),
        list = document.createElement("ul");
      title.textContent = t(name);
      section.append(title, list);
      box.append(section);
      return { section, list };
    });
  // An icon as text for innerHTML. Its path is always one of the ones above.
  const drawing = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  // Makes a row, empty. show() fills it, and takes it away when it has gone from the list.
  function node(id) {
    const li = document.createElement("li"),
      button = document.createElement("button"),
      parts = {};
    for (const name of ["state", "name", "late", "times", "where", "warn"]) {
      parts[name] = document.createElement("span");
      parts[name].className = name;
      button.append(parts[name]);
    }
    li.append(button);
    const item = { li, button, parts, more: more?.(button) };
    // `row` is always the latest one, because show() changes it.
    button.onclick = () => pick(item.row);
    nodes.set(id, item);
    return item;
  }
  let order = null;
  return function show(rows, say) {
    const present = new Set(rows.map((r) => r.id));
    for (const [id, { li }] of nodes)
      if (!present.has(id)) {
        li.remove();
        nodes.delete(id);
      }
    for (const r of rows) {
      const item = nodes.get(r.id) ?? node(r.id),
        { parts, button } = item,
        said = say(r);
      item.row = r;
      const state = said.state ?? r.state;
      if (item.state !== state) {
        parts.state.innerHTML = state && drawing(icons[state] ?? calendar);
        if (state) parts.state.append(phrase(state));
        item.state = state;
      }
      item.more?.(r);
      text(parts.name, said.name ?? r.name);
      for (const k of ["times", "where"]) text(parts[k], said[k]);
      if (item.late !== said.late) {
        parts.late.innerHTML = tardy(r) ? drawing(warning) : "";
        parts.late.append(said.late);
        parts.late.classList.toggle("bad", tardy(r));
        item.late = said.late;
      }
      if (item.warn !== said.warn) {
        parts.warn.innerHTML = said.warn && r.warn.length ? drawing(warning) : "";
        parts.warn.append(said.warn);
        item.warn = said.warn;
      }
      button.classList.toggle("alert", r.group === 0);
      button.classList.toggle("over", Boolean(r.over));
    }
    // Moving a row takes the focus away, so it is only done when the order changes.
    const next = rows.map((r) => `${r.group}${r.id}`).join();
    if (next === order) return;
    order = next;
    const focused = document.activeElement;
    for (const r of rows) lists[r.group].list.append(nodes.get(r.id).li);
    if (box.contains(focused)) focused.focus();
    for (const { section, list } of lists) section.hidden = !list.children.length;
  };
}
// The list of ships of #fleet. Returns the function that main.js calls on every frame, and `pick`
// gets the row that is pressed.
export function board(pick) {
  const show = __DEMO__ ? null : rowsIn($("#fleetRows"), groups, pick);
  let last = 0;
  // `time` is the hour of the scene, in seconds, and `more` the warnings of the trains. It works every
  // 0.9 s, and never in the demo, which has no such panel. It marks the buttons that lead here when
  // there are warnings and, with the panel open, changes what is different in the rows.
  return function update(time, more) {
    if (__DEMO__) return;
    if (performance.now() - last < 900) return;
    last = performance.now();
    const now = listed() ? serverNow() : time,
      rows = sort(listed() ? received(now) : simulated(time)),
      alerts = rows.filter((r) => r.group === 0).length;
    for (const [q, n] of [
      ['#menuButton,#menu [data-panel="berthing"]', alerts + more],
      ['[data-panel="fleet"]', alerts],
      ['[data-panel="trains"]', more],
    ])
      for (const b of all(q)) {
        b.classList.toggle("alerting", n > 0);
        b.ariaDescription = n ? t("Avisos: {n}", { n }) : "";
      }
    if ($("#fleet").hidden) return;
    const [line, bad] = source(now);
    text($("#fleetSource"), line);
    $("#fleetSource").classList.toggle("bad", bad);
    text(
      $("#fleetZone"),
      t("Horas de {place}", { place: zone.split("/").at(-1).replaceAll("_", " ") }),
    );
    show(rows, (r) => describe(r, now));
    $("#fleetEmpty").hidden = rows.length > 0;
  };
}
