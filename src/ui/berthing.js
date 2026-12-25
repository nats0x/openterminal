// Berth plan of the next days: the quay across and the time downwards, as in a TOS.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, span } from "../model/arrivals.js";
import { clashes, heir, listed, occupancy, planned, quaysOf } from "../model/berthing.js";
import { callsBetween } from "../model/calls.js";
import { maxCranes } from "../model/layout.js";
import { cost, remedies, replan } from "../model/ripple.js";
import { colors } from "../model/sim.js";
import { G, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { serverNow } from "./clock.js";
import { $, all, make, text } from "./dom.js";
import { fleet, real } from "./live.js";

const hour = 3600,
  half = hour / 2,
  day = 24 * hour,
  before = 12 * hour;
// Formatter in the language of the interface and with the hour of the terminal
const format = (options) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...options }),
  clock = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  date = format({ weekday: "short", day: "numeric" }),
  // Hour and minutes of a time in UTC seconds
  at = (t) => clock.format(t * 1000),
  // and its day of the week and of the month, without the comma
  dayOf = (t) => date.format(t * 1000).replace(",", "");
// Dark or white, whichever reads better on a colour given as a number
const ink = (hex) =>
  0.3 * (hex >> 16) + 0.59 * ((hex >> 8) & 255) + 0.11 * (hex & 255) > 140 ? "#101b23" : "#fff";

// `stow` shows the load of a call on its ship, and `show` moves the scene to a moment of a call:
// its arrival, its work or its departure.
export function berthing(stow, show) {
  const quays = quaysOf(G),
    total = quays.reduce((s, q) => s + q.length, 0),
    grid = $("#berthGrid"),
    scroll = $("#berthScroll");
  // The panel grows with the metres of quay, so that the names fit on their ships.
  $("#berthing").style.setProperty("--wide", `${Math.max(880, total * 0.53)}px`);
  let days = 3,
    calls = [],
    start = 0,
    chosen = null,
    now = 0,
    planning = [], // the calls as planned
    changes = {}, // what is being tried, by call
    times = new Map(), // and what comes out of it
    fixing = 0,
    seen = "", // the list that is drawn
    held = false; // a ship is being dragged
  const cranes = quays.map((q) => q.cranes.length),
    // Whether any change of the plan is being tried
    trying = () => Object.keys(changes).length > 0,
    // Cranes that fit on the metres of a call
    most = (c) => maxCranes(c.to - c.from);
  // Whether the calls are those of the connector and not the simulated ones
  const fromList = () => Boolean(fleet && (real || fleet.calls.length)),
    // Pixels from the top of the plan to a time: 13 for each hour, and 7 in the week
    y = (t) => ((t - start) / hour) * (days > 3 ? 7 : 13);

  // Top row: each quay with its length, how much of it is taken in the days ahead and the numbers
  // of its cranes where they stand.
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
  // Button of a call: its height is its time at the quay and its width the metres that it takes.
  // `bad` has the ids of the ones that clash.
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
    // Its data goes below the plan.
    b.onclick = () => choose(c);
    // It may be the start of a drag.
    b.onpointerdown = (e) => delay(e, c);
    return b;
  }
  // Where a ship was in the plan, and the time that it waits for its place
  function trace(c) {
    const plan = planning.find((o) => o.id === c.id),
      { due, wait } = times.get(c.id) ?? {};
    // Empty box on the metres of the call, between two times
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
    // Under 4 pixels it is still a click. From there on the delay goes by half hours, up to two
    // days, and each step draws the whole plan again.
    const move = (m) => {
      const by = ((m.clientY + scroll.scrollTop - from) / (y(hour) - y(0))) * hour,
        late = Math.min(48 * hour, Math.max(0, Math.round((before + by) / half) * half));
      if (Math.abs(m.clientY + scroll.scrollTop - from) < 4 || late === (changes[c.id]?.late ?? 0))
        return;
      chosen = c;
      change(c.id, { late });
    };
    // The listeners are in the window because render() replaces the button that was pressed.
    const end = () => {
      held = false;
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", end);
      removeEventListener("pointercancel", end);
    };
    held = true;
    addEventListener("pointermove", move);
    addEventListener("pointerup", end);
    addEventListener("pointercancel", end);
  }
  // Adds something to try to a call, such as { late } in seconds, and draws again. A value of 0 or
  // null takes it away.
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
      // Visit of a call, or its name in a list, by its id
      title = (id) => {
        const c = placed.find((o) => String(o.id) === String(id));
        return c.visit ?? c.name;
      },
      // Button of a decision. With the seconds that it saves it is a proposal, and without them
      // it is one already taken.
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
        // Takes it or, if it was taken, drops it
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
  // The calls of the connector as text, to tell when they change. Empty with the simulated ones
  const listText = () => (fromList() ? JSON.stringify(fleet.calls) : "");
  let known = []; // ids of the list of the last draw()
  // Takes the calls again, for the days in sight, and passes on what is being tried to their new
  // ids. After a change of the list, of the days or of the hour at the top.
  function draw() {
    const end = start + before + days * day;
    seen = listText();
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
    // Ships that have left the plan take their changes with them, and also the ones that wait for
    // them.
    const here = new Map(planning.filter((c) => !c.loose).map((c) => [String(c.id), c.id])),
      list = (fleet?.calls ?? []).map((c) => String(c.id)),
      // Id in the plan of a call of the last draw(), or undefined
      next = (id) => here.get(String(id)) ?? here.get(heir(String(id), known, list)),
      kept = {};
    for (const [id, { after, ...own }] of Object.entries(changes)) {
      const set = { ...own, ...(next(after) && { after: next(after) }) };
      if (next(id) && Object.keys(set).length) kept[next(id)] = set;
    }
    changes = kept;
    if (chosen) chosen = { id: next(chosen.id) };
    known = list;
    render();
  }
  // Works out what comes of the changes and draws all the plan in new elements. It runs on each
  // step of a drag, with the calls that draw() took.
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
      const first = dayOf(t) !== dayOf(t - hour);
      if (!first && Number(at(t).slice(0, 2)) % (days > 3 ? 12 : 6)) continue;
      const mark = make("span", first ? "day" : "", first ? dayOf(t) : at(t)),
        rule = make("hr", first ? "day" : "");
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
        ? t("Los barcos con borde rojo se pisan en el muelle.")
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
  // Puts the line of the present in its place, after every render() and every 20 s. It measures the
  // blocks, so they have to be in the page.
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
  // Shows a call below the plan, with the times of what is being tried, or hides that part with
  // null. frame() calls it again with the same one, because its texts count from now.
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
    // Name and hour for the list below, or nothing without the hour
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
  // Hours that the chosen ship is late
  $("#berthLate").oninput = (e) => change(chosen.id, { late: e.target.value * hour });
  // and hours that one of its cranes is stopped
  $("#berthDown").oninput = (e) => change(chosen.id, { down: e.target.value * hour });
  // Forgets everything that was being tried
  $("#berthPlan").onclick = () => {
    changes = {};
    render();
  };
  // The view of its load. These four buttons are only for the simulated ships.
  $("#berthCargo").onclick = () => stow(chosen);
  // The scene when it arrives,
  $("#berthIn").onclick = () => show(chosen, "in");
  // at work
  $("#berthWork").onclick = () => show(chosen, "work");
  // and when it leaves
  $("#berthOut").onclick = () => show(chosen, "out");
  for (const b of all("[data-days]"))
    b.onclick = () => {
      // Three days or a week. The present goes back to its place.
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
    // When the panel opens. What was being tried is still there.
    open() {
      now = serverNow();
      start = Math.floor((now - before) / hour) * hour;
      draw();
      home();
    },
    // On every frame, and works every 20 s while the panel is open and no ship is being dragged.
    // With another hour at the top or another list it draws again, and if not it moves the line.
    frame() {
      const t = serverNow();
      if ($("#berthing").hidden || held || Math.abs(t - now) < 20) return;
      now = t;
      const first = Math.floor((now - before) / hour) * hour;
      if (first !== start || seen !== listText()) {
        start = first;
        return draw();
      }
      mark();
      if (chosen) choose(chosen);
    },
  };
}
