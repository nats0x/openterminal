// Panel of ships: what each one is doing, how far it is and how late.

import { ago, alongside, distance, drift, groups, sort, status, tardy } from "../model/arrivals.js";
import { currentCall, shipAt, shipOf } from "../model/calls.js";
import { place, within } from "../model/motion.js";
import { layout, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { $, all, text } from "./dom.js";
import { cut, fleet, real } from "./live.js";

const icons = {
  Entrando: "M3 12h11M10 7l5 5-5 5M20 4v16",
  "En camino": "M3 12h17M14 6l6 6-6 6",
  Atracado: "M4 3v18M8 9h13l-3 7H8z",
  Fondeado: "M12 7v14M5 13c0 5 3 8 7 8s7-3 7-8M8 10h8M12 3a2 2 0 1 0 0 4a2 2 0 0 0 0-4",
  Parado: "M8 5v14M16 5v14",
  Zarpó: "M4 4v16M8 12h13M16 7l5 5-5 5",
  "Sin señal": "M4 4l16 16M5 12a10 10 0 0 1 4-3M19 12a10 10 0 0 0-5-3.6M12 18h.5",
};
const calendar = "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  warning = "M12 3L2 21h20zM12 10v5M12 18h.5";
const hour = new Intl.DateTimeFormat("es-ES", {
    timeZone: zone,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
  }),
  day = new Intl.DateTimeFormat("es-ES", { timeZone: zone, weekday: "short", day: "numeric" });
const when = (t, now) =>
  (day.format(t * 1000) === day.format(now * 1000) ? "" : `${day.format(t * 1000)} · `) +
  hour.format(t * 1000);

// Calls of the simulated ships, told in the same way as the real ones.
function simulated(t) {
  return port.berths.flatMap((berth) => {
    const first = currentCall(port, berth, t),
      { ship } = berth;
    return [first, first + 1].map((n) => {
      const { vessel, design: d } = shipOf(berth, n),
        eta = berth.ready + n * port.period,
        etd = eta + port.stay,
        [pose, before] = [t, t - 1].map((s) => shipAt(port, berth, n, s)),
        // The panel measures from the middle of the quay of each ship.
        middle = ship.frame.angle ? ship.quayLengthM / 2 : 0,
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
      call.quay = `Bolardos ${ship.from.id} – ${ship.to.id}`;
      if (port.berths.some((b) => b.ship.quay !== ship.quay))
        call.quay = `${ship.quay} · ${call.quay}`;
      const row = status(call, hull, { half: ship.quayLengthM / 2, now: t, stay });
      // A simulated call is so short that a ship turning in looks like one that has left.
      return pose?.state === "arriving" && row.over
        ? { ...row, state: "Entrando", over: false }
        : row;
    });
  });
}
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
      if (fleet.listed) call.note = "No está en el listado de escalas.";
      rows.push(status(call, hull, { half, now, ais: true, stay: hull.stay }));
    }
  return rows;
}
// A list without positions still tells what to expect.
const listed = () => Boolean(fleet && (real || fleet.calls.length));

function source(now) {
  if (!listed())
    return ["Simulado. Para ver barcos reales hacen falta el listado de escalas y el AIS.", false];
  if (cut) return ["Sin conexión con el conector. Son los últimos datos recibidos.", true];
  const { ais, listed: read } = fleet,
    list = read ? `Escalas leídas a las ${when(read, now)}.` : "Aún no hay listado de escalas.";
  if (!ais) return [`${list} Sin AIS: los barcos del 3D son simulados.`, false];
  const { name, credit, error, updated } = ais;
  if (error)
    return [
      `${name}: ${error} ${updated ? `Últimas posiciones de las ${when(updated, now)}.` : ""} ${list}`,
      true,
    ];
  const gap = Math.abs(fleet.site.length - layout.quay);
  if (gap > layout.quay * 0.05)
    return [
      `El muelle mide ${Math.round(fleet.site.length)} m en el mapa y ${layout.quay} m en el plano. Cambia el plano en Diseñar o revisa QUAY_ENDS.`,
      true,
    ];
  return [`Posiciones de ${name}${credit ? ` (${credit})` : ""}. ${list}`, false];
}
function describe(r, now) {
  const times = [];
  if (r.state === "Atracado") {
    if (r.arrived) times.push(`Llegó ${when(r.arrived, now)}`);
    if (r.etd) times.push(`Salida prevista ${when(r.etd, now)}`);
    else if (r.eta && !r.arrived) times.push(`Llegada prevista ${when(r.eta, now)}`);
  } else if (r.over) {
    if (r.left) times.push(`Salió ${when(r.left, now)}`);
    else if (r.etd) times.push(`Salida prevista ${when(r.etd, now)}`);
  } else {
    if (r.eta) times.push(`Prevista ${when(r.eta, now)}`);
    if (r.arrival) times.push(`Por posición ${when(r.arrival, now)}`);
  }
  const quay = r.quay && (/^\S{1,8}$/.test(r.quay) ? `Muelle ${r.quay}` : r.quay),
    where = [
      r.hull && r.state !== "Atracado" && `A ${distance(r.far)}`,
      r.state === "Atracado" && !r.main && "En otro muelle",
      quay || (r.main && "En el muelle principal"),
      r.bollardFrom && `Bolardos ${r.bollardFrom} – ${r.bollardTo}`,
      real && r.hull && `Posición de ${ago(r.old)}`,
    ];
  // A line only breaks between two data.
  const line = (list) =>
    list
      .filter(Boolean)
      .map((s) => s.replaceAll(" ", "\u00a0"))
      .join(" · ");
  return {
    times: line(times),
    where: line(where),
    // Whoever is not due yet has no difference to show.
    late: r.late === null || r.late === undefined || r.over ? "" : drift(r.late),
    warn: [...r.warn, r.note].filter(Boolean).join(" "),
  };
}

export function board(pick) {
  const nodes = new Map(),
    lists = groups.map((name) => {
      const section = document.createElement("div"),
        title = document.createElement("h3"),
        list = document.createElement("ul");
      title.textContent = name;
      section.append(title, list);
      $("#fleetRows").append(section);
      return { section, list };
    });
  const drawing = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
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
    const item = { li, button, parts };
    button.onclick = () => pick(item.row);
    nodes.set(id, item);
    return item;
  }
  let order = "",
    last = 0;
  return function update(t) {
    if (__DEMO__) return;
    if (performance.now() - last < 900) return;
    last = performance.now();
    const now = listed() ? Date.now() / 1000 : t,
      rows = sort(listed() ? received(now) : simulated(t)),
      alerts = rows.filter((r) => r.group === 0).length;
    for (const b of all('#menuButton,#menu [data-panel="fleet"]')) {
      b.classList.toggle("alerting", alerts > 0);
      b.ariaDescription = alerts ? `Avisos: ${alerts}` : "";
    }
    if ($("#fleet").hidden) return;
    const [line, bad] = source(now);
    text($("#fleetSource"), line);
    $("#fleetSource").classList.toggle("bad", bad);
    text($("#fleetZone"), `Horas de ${zone.split("/").at(-1).replaceAll("_", " ")}`);
    const present = new Set(rows.map((r) => r.id));
    for (const [id, { li }] of nodes)
      if (!present.has(id)) {
        li.remove();
        nodes.delete(id);
      }
    for (const r of rows) {
      const item = nodes.get(r.id) ?? node(r.id),
        { parts, button } = item,
        said = describe(r, now);
      item.row = r;
      if (item.state !== r.state) {
        parts.state.innerHTML = drawing(icons[r.state] ?? calendar);
        parts.state.append(r.state);
        item.state = r.state;
      }
      text(parts.name, r.name);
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
    if ($("#fleet").contains(focused)) focused.focus();
    for (const { section, list } of lists) section.hidden = !list.children.length;
    $("#fleetEmpty").hidden = rows.length > 0;
  };
}
