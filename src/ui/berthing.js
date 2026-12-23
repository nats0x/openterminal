// Berth plan of the next days: the quay across and the time downwards, as in a TOS.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, span } from "../model/arrivals.js";
import { clashes, listed, occupancy, planned, quaysOf } from "../model/berthing.js";
import { callsBetween } from "../model/calls.js";
import { maxCranes } from "../model/layout.js";
import { cost, remedies, replan } from "../model/ripple.js";
import { colors } from "../model/sim.js";
import { G, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { $, all, make, text } from "./dom.js";
import { fleet, real } from "./live.js";

const hour = 3600,
  half = hour / 2,
  day = 24 * hour,
  before = 12 * hour;
const format = (options) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...options }),
  clock = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  date = format({ weekday: "short", day: "numeric" }),
  at = (t) => clock.format(t * 1000),
  dayOf = (t) => date.format(t * 1000).replace(",", "");
const ink = (hex) =>
  0.3 * (hex >> 16) + 0.59 * ((hex >> 8) & 255) + 0.11 * (hex & 255) > 140 ? "#101b23" : "#fff";

// `stow` shows the load of a call on its ship, and `show` moves the scene to an instant of a
// call: its arrival or its departure.
export function berthing(stow, show) {
  const quays = quaysOf(G),
    total = quays.reduce((s, q) => s + q.length, 0),
    grid = $("#berthGrid"),
    scroll = $("#berthScroll");
  let days = 3,
    calls = [],
    start = 0,
    chosen = null,
    now = 0,
    planning = [], // the calls as planned
    changes = {}, // what is being tried, by call
    times = new Map(), // and what comes out of it
    fixing = 0;
  const cranes = quays.map((q) => q.cranes.length),
    trying = () => Object.keys(changes).length > 0,
    most = (c) => maxCranes(c.to - c.from);
  const fromList = () => Boolean(fleet && (real || fleet.calls.length)),
    y = (t) => ((t - start) / hour) * (days > 3 ? 7 : 13);

  function head() {
    const row = make("div", "quays");
    row.append(make("span", "hours"));
    for (const [i, q] of quays.entries()) {
      const box = make("div", "quay"),
        share = Math.round(100 * occupancy(calls, quays, i, now, now + days * day)),
        m = Math.round(q.length),
        full = t("{m} m, ocupación {share} %", { m, share }),
        title = make("p", "", phrase(q.name));
      title.append(make("small", "", ` ${quays.length > 2 ? `${m} m, ${share} %` : full}`));
      title.title = `${phrase(q.name)}, ${full}`;
      box.style.flexGrow = q.length / total;
      box.append(title);
      for (const c of q.cranes) {
        const mark = make("i", "", c.id);
        mark.title = `STS ${c.id}`;
        mark.style.left = `${(100 * c.at) / q.length}%`;
        box.append(mark);
      }
      row.append(box);
    }
    return row;
  }
  function block(c, bad) {
    const b = make("button", "call"),
      { length } = quays[c.quay],
      line = c.ship?.line,
      name = c.ship?.vessel ?? c.name;
    const { slip = 0 } = times.get(c.id) ?? {};
    b.style.top = `${Math.max(0, y(c.etb))}px`;
    b.style.height = `${y(c.etd) - Math.max(0, y(c.etb)) - 2}px`;
    b.style.left = `${(100 * c.from) / length}%`;
    b.style.width = `${(100 * (c.to - c.from)) / length}%`;
    if (line !== undefined) {
      b.style.background = `#${colors[line].toString(16).padStart(6, "0")}`;
      b.style.color = ink(colors[line]);
    }
    b.classList.toggle("past", c.etd < now);
    b.classList.toggle("clash", bad.has(c.id));
    // The text stays in sight while its block does.
    const label = make("div", "");
    label.append(make("b", "", c.visit ?? name));
    if (c.visit) label.append(make("span", "", name));
    if (slip > 90) label.append(make("mark", "", `+${span(slip)}`));
    label.append(make("span", "", `${at(c.etb)} – ${at(c.etd)}`));
    if (c.moves)
      label.append(
        make(
          "span",
          "",
          [t("{n} mov.", { n: c.moves.in + c.moves.out }), c.cranes && `${c.cranes.length} STS`]
            .filter(Boolean)
            .join(", "),
        ),
      );
    b.append(label);
    b.ariaLabel = t("{visit} {name}, {quay}, del {day} a las {time} al {day2} a las {time2}", {
      visit: c.visit ?? "",
      name,
      quay: phrase(quays[c.quay].name),
      day: dayOf(c.etb),
      time: at(c.etb),
      day2: dayOf(c.etd),
      time2: at(c.etd),
    });
    b.dataset.id = c.id;
    b.onclick = () => choose(c);
    b.onpointerdown = (e) => delay(e, c);
    return b;
  }
  // Where a ship was in the plan, and the time that it waits for its place
  function trace(c) {
    const plan = planning.find((o) => o.id === c.id),
      { due, wait } = times.get(c.id) ?? {};
    const box = (className, from, to) => {
      const e = make("span", className);
      e.style.top = `${Math.max(0, y(from))}px`;
      e.style.height = `${Math.max(0, y(to) - Math.max(0, y(from)) - 2)}px`;
      e.style.left = `${(100 * c.from) / quays[c.quay].length}%`;
      e.style.width = `${(100 * (c.to - c.from)) / quays[c.quay].length}%`;
      return e;
    };
    return [
      Math.abs(c.etb - plan.etb) + Math.abs(c.etd - plan.etd) > 180 &&
        box("ghost", plan.etb, plan.etd),
      wait > 180 && box("wait", due, c.etb),
    ].filter(Boolean);
  }
  // A ship that has not berthed yet is dragged down to the hour at which it will arrive.
  function delay(e, c) {
    if (e.pointerType === "touch" || e.button || planning.find((o) => o.id === c.id).etb <= now)
      return;
    const from = e.clientY + scroll.scrollTop,
      before = changes[c.id]?.late ?? 0;
    const move = (m) => {
      const by = ((m.clientY + scroll.scrollTop - from) / (y(hour) - y(0))) * hour,
        late = Math.min(48 * hour, Math.max(0, Math.round((before + by) / half) * half));
      if (Math.abs(m.clientY + scroll.scrollTop - from) < 4 || late === (changes[c.id]?.late ?? 0))
        return;
      chosen = c;
      change(c.id, { late });
    };
    const end = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }
  function change(id, set) {
    const next = { ...changes[id], ...set };
    for (const k in next) if (!next[k]) delete next[k];
    changes = { ...changes, [id]: next };
    if (!Object.keys(next).length) delete changes[id];
    render();
  }
  // What comes out of the changes, and what takes most of the delay away
  function tell() {
    clearTimeout(fixing);
    $("#berthTry").hidden = !trying();
    if (!trying()) return;
    const late = [...times.values()].filter((s) => s.slip > 180).length;
    text(
      $("#berthCost"),
      late
        ? t(
            late > 1
              ? "{n} barcos salen tarde: {time} de retraso en total"
              : "Un barco sale tarde: {time} de retraso",
            { n: late, time: span(cost(times)) },
          )
        : t("Todos salen a su hora"),
    );
    const placed = planning.filter((c) => !c.loose),
      title = (id) => {
        const c = placed.find((o) => String(o.id) === String(id));
        return c.visit ?? c.name;
      },
      fix = (id, set, saves) => {
        const b = make(
          "button",
          "",
          set.extra
            ? t("Una STS más en {a}", { a: title(id) })
            : t("{a} deja pasar a {b}", { a: title(id), b: title(set.after) }),
        );
        b.ariaPressed = String(!saves);
        if (saves) b.append(make("small", "", t("ahorra {time}", { time: span(saves) })));
        b.onclick = () =>
          change(id, saves ? set : Object.fromEntries(Object.keys(set).map((k) => [k, null])));
        return b;
      };
    // The ones taken, which can be dropped, and the ones that would help
    $("#berthFixes").replaceChildren(
      ...Object.entries(changes).flatMap(([id, { extra, after }]) => [
        ...(extra ? [fix(id, { extra })] : []),
        ...(after ? [fix(id, { after })] : []),
      ]),
    );
    // Not at every step of a drag
    fixing = setTimeout(
      () =>
        $("#berthFixes").append(
          ...remedies(placed, changes, now, cranes, most).map((o) => fix(o.id, o.set, o.saves)),
        ),
      250,
    );
  }
  function draw() {
    const end = start + before + days * day;
    planning = fromList()
      ? listed(fleet.calls, quays)
          .filter((c) => c.loose || (c.etd > start && c.etb < end))
          .map((c) => ({
            ...c,
            ship: null, // here it is the number of its AIS
            ...((c.discharge ?? c.load ?? null) !== null && {
              moves: { in: c.discharge ?? 0, out: c.load ?? 0 },
            }),
          }))
      : planned(callsBetween(port, start, end), quays);
    for (const id in changes) if (!planning.some((c) => String(c.id) === id)) delete changes[id];
    render();
  }
  function render() {
    const end = start + before + days * day,
      placed = planning.filter((c) => !c.loose);
    times = trying() ? replan(placed, changes, now, cranes) : new Map();
    calls = planning.map((c) => {
      const { etb, etd } = times.get(c.id) ?? c;
      return { ...c, etb, etd };
    });
    const bad = clashes(calls),
      body = make("div", "body"),
      axis = make("div", "hours");
    body.style.height = `${y(end)}px`;
    body.append(axis);
    // Hours of the terminal, also when the clocks change.
    for (let t = Math.ceil(start / hour) * hour; t < end; t += hour) {
      const h = Number(at(t).slice(0, 2));
      if (h % (days > 3 ? 12 : 6)) continue;
      const mark = make("span", h ? "" : "day", h ? at(t) : dayOf(t)),
        rule = make("hr", h ? "" : "day");
      mark.style.top = rule.style.top = `${y(t)}px`;
      axis.append(mark);
      body.append(rule);
    }
    for (const [i, q] of quays.entries()) {
      const lane = make("div", "quay");
      lane.style.flexGrow = q.length / total;
      const own = calls.filter((c) => c.quay === i && !c.loose);
      lane.append(...own.flatMap(trace), ...own.map((c) => block(c, bad)));
      body.append(lane);
    }
    const line = make("div", "now", "");
    line.append(make("span", "", t("Ahora")));
    body.append(line);
    grid.replaceChildren(head(), body);
    // Room for the name of every quay when there are many
    if (quays.length > 2) grid.style.minWidth = `${180 * quays.length}px`;
    const loose = calls.filter((c) => c.loose);
    $("#berthLoose").hidden = !loose.length;
    $("#berthLoose ul").replaceChildren(
      ...loose.map((c) =>
        make("li", "", `${c.name}${c.eta ? `: ${dayOf(c.eta)}, ${at(c.eta)}` : ""}`),
      ),
    );
    text(
      $("#berthNote"),
      bad.size
        ? t("Hay barcos que se pisan en el muelle. Están marcados con borde rojo.")
        : fromList()
          ? t("Escalas de tu terminal. Arrastra un barco para ver qué pasa si llega tarde.")
          : t(
              "Escalas de ejemplo, las mismas del 3D. Arrastra un barco para ver qué pasa si llega tarde.",
            ),
    );
    choose(calls.find((c) => c.id === chosen?.id) ?? null);
    mark();
    tell();
  }
  const mark = () => {
    $("#berthGrid .now").style.top = `${y(now)}px`;
    // The line of the present does not cross the text of a block.
    for (const b of all("#berthGrid .call")) {
      const gap = y(now) - Number.parseFloat(b.style.top),
        tall = b.firstChild.offsetHeight;
      const covered = gap > 0 && gap < tall + 6 && b.offsetHeight > gap + tall + 6;
      b.style.paddingTop = covered ? `${gap + 5}px` : "";
    }
  };
  function choose(c) {
    chosen = c;
    for (const b of all("#berthGrid .call"))
      b.setAttribute("aria-pressed", String(b.dataset.id === String(c?.id)));
    $("#berthCall").hidden = !c;
    if (!c) return;
    const q = quays[c.quay],
      sum = c.moves && c.moves.in + c.moves.out,
      part = Math.max(0, Math.min(1, (now - c.etb) / (c.etd - c.etb))),
      state =
        now < c.etb
          ? t("Atraca en {time}", { time: span(c.etb - now) })
          : now < c.etd
            ? t("Trabajando, sale en {time}", { time: span(c.etd - now) })
            : t("Zarpó {ago}", { ago: ago(now - c.etd) });
    text($("#berthName"), [c.visit, c.ship?.vessel ?? c.name].filter(Boolean).join(", "));
    text($("#berthState"), state);
    const bollards = c.ship ? [c.ship.bollardFrom, c.ship.bollardTo] : [c.bollardFrom, c.bollardTo];
    const when = (name, t) => t && [name, `${dayOf(t)}, ${at(t)}`],
      { asked } = c;
    const data = [
      ...(asked
        ? [
            when("ETA", c.eta),
            when("ETB", asked.etb),
            when("ATA", c.ata),
            when("ETD", asked.etd),
            when("ATD", c.atd),
          ]
        : [when("ETB", c.etb), when("ETD", c.etd)]),
      [t("Sitio"), `${phrase(q.name)}, ${bollards.join(" – ")}`],
      [t("Eslora"), `${Math.round(c.ship?.length ?? c.length ?? c.to - c.from)} m`],
      asked && c.status && [t("Estado"), c.status],
      asked && c.service && [t("Servicio"), c.service],
      asked &&
        (c.voyageIn || c.voyageOut) && [
          t("Viaje"),
          [...new Set([c.voyageIn, c.voyageOut])].filter(Boolean).join(" / "),
        ],
      c.cranes && [t("Grúas"), c.cranes.map((n) => (asked ? n : `STS ${n}`)).join(", ")],
      sum && [t("Descarga"), t("{n} mov.", { n: c.moves.in.toLocaleString(locale) })],
      sum && [t("Carga"), t("{n} mov.", { n: c.moves.out.toLocaleString(locale) })],
      c.ship &&
        sum && [
          t("Hechos"),
          t("{n} de {total}", {
            n: Math.round(part * sum).toLocaleString(locale),
            total: sum.toLocaleString(locale),
          }),
        ],
    ].filter(Boolean);
    $("#berthData").replaceChildren(
      ...data.map(([k, v]) => {
        const box = make("div", "");
        box.append(make("dt", "", k), make("dd", "", v));
        return box;
      }),
    );
    $("#berthJump").hidden = !c.ship;
    for (const b of all("#berthJump button:not(#berthCargo)"))
      b.hidden = times.get(c.id)?.slip > 180;
    // A ship in place can no longer be late, and one that has left cannot change.
    const plan = planning.find((o) => o.id === c.id),
      { late = 0, down = 0 } = changes[c.id] ?? {};
    $("#berthIf").hidden = c.loose || c.etd <= now;
    $("#berthLate").closest("label").hidden = plan.etb <= now;
    $("#berthDown").closest("label").hidden = !c.cranes?.length;
    $("#berthLate").value = late / hour;
    $("#berthDown").value = down / hour;
    text($("#berthLateIs"), late ? span(late) : t("a su hora"));
    text($("#berthDownIs"), down ? span(down) : t("ninguna"));
  }
  $("#berthLate").oninput = (e) => change(chosen.id, { late: e.target.value * hour });
  $("#berthDown").oninput = (e) => change(chosen.id, { down: e.target.value * hour });
  $("#berthPlan").onclick = () => {
    changes = {};
    render();
  };
  $("#berthCargo").onclick = () => stow(chosen);
  $("#berthIn").onclick = () => show(chosen, "in");
  $("#berthWork").onclick = () => show(chosen, "work");
  $("#berthOut").onclick = () => show(chosen, "out");
  for (const b of all("[data-days]"))
    b.onclick = () => {
      days = Number(b.dataset.days);
      for (const o of all("[data-days]")) o.setAttribute("aria-pressed", String(o === b));
      draw();
      home();
    };
  // The present stays near the top, with the ships at the quay in sight.
  const home = () => {
    scroll.scrollTop = y(now) - 90;
  };
  return {
    open() {
      now = Date.now() / 1000;
      start = Math.floor((now - before) / hour) * hour;
      draw();
      home();
    },
    frame() {
      const t = Date.now() / 1000;
      if ($("#berthing").hidden || t - now < 20) return;
      now = t;
      mark();
      if (chosen) choose(chosen);
    },
  };
}
