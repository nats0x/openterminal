// Berth plan of the next days: the quay across and the time downwards, as in a TOS.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { ago, span } from "../model/arrivals.js";
import {
  admitted,
  clashes,
  crew,
  heir,
  listed,
  occupancy,
  planned,
  quaysOf,
} from "../model/berthing.js";
import { callsBetween, teamAt } from "../model/calls.js";
import { reportOf } from "../model/report.js";
import { cost, remedies, replan } from "../model/ripple.js";
import { lines as carriers, colors } from "../model/sim.js";
import { craneAt, stowPlan } from "../model/stow.js";
import { waitsOf } from "../model/waits.js";
import { G, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { serverNow } from "./clock.js";
import { $, all, make, text } from "./dom.js";
import { fleet, real } from "./live.js";
import { lasting, waitList } from "./waits.js";

const hour = 3600,
  day = 24 * hour,
  days = 30, // in the plan, from today
  lines = hour / 4; // from the first line ashore to the first move, and from the last one
// Formatter in the language of the interface and with the hour of the terminal
const format = (options) => new Intl.DateTimeFormat(locale, { timeZone: zone, ...options }),
  clock = format({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
  date = format({ weekday: "short", day: "numeric" }),
  month = format({ month: "short" }),
  // Hour and minutes of a time in UTC seconds
  at = (t) => clock.format(t * 1000),
  // and its day of the week and of the month, without the comma
  dayOf = (t) => date.format(t * 1000).replace(",", "");
// Colour of each STS by its number, all of them bright and to go with dark text
const vivid =
    "#ffd400 #ff4fa3 #19d3ff #8cf000 #ff8a1f #b98cff #00e6a0 #ff6b5e #5aa9ff #ffbdf2 #d3a45f #b9c6ce".split(
      " ",
    ),
  tint = (id) => vivid[(id - 1) % vivid.length];
// Dark or white, whichever reads better on a colour given as a number
const ink = (hex) =>
  0.3 * (hex >> 16) + 0.59 * ((hex >> 8) & 255) + 0.11 * (hex & 255) > 130 ? "#101b23" : "#fff";

// `stow` shows the load of a call on its ship, and visit(wait, range) a wait of a crane in the scene.
export function berthing(stow, visit) {
  const quays = quaysOf(G),
    total = quays.reduce((s, q) => s + q.length, 0),
    grid = $("#berthGrid"),
    scroll = $("#berthScroll");
  // The panel grows with the metres of quay, so that the names fit on their ships.
  $("#berthing").style.setProperty("--wide", `${Math.max(1400, total * 0.9)}px`);
  let calls = [],
    start = 0,
    chosen = null,
    now = 0,
    planning = [], // the calls as planned
    changes = {}, // what is being tried, by call
    times = new Map(), // and what comes out of it
    fixing = 0,
    seen = "", // the list that is drawn
    drawn = 0, // and its hour
    stowed = {}; // the load of the last ship that was chosen, with its call
  const cranes = quays.map((q) => q.cranes.length),
    // Whether any change of the plan is being tried
    trying = () => Object.keys(changes).length > 0;
  // Whether the calls are those of the connector and not the simulated ones
  const fromList = () => Boolean(fleet && (real || fleet.calls.length)),
    // Pixels from the top of the plan to a time
    y = (t) => ((t - start) / hour) * 8;

  // Whether the cranes of a call work now
  const busy = (c) => now > c.etb + lines && now < c.etd - lines;
  // Number of an STS in its colour
  const badge = (id) => {
    const e = make("i", "sts", id);
    e.title = `STS ${id}`;
    e.style.setProperty("--sts", tint(id));
    return e;
  };
  // Colours of the carrier of a call, for its block. The ones of a list have none.
  function dye(e, c) {
    const line = c.ship?.line;
    if (line === undefined) return;
    e.style.setProperty("--ship", `#${colors[line].toString(16).padStart(6, "0")}`);
    e.style.setProperty("--text", ink(colors[line]));
  }
  // Places something on the metres of a call
  function along(e, c) {
    const { length } = quays[c.quay];
    e.style.left = `${(100 * c.from) / length}%`;
    e.style.width = `${(100 * (c.to - c.from)) / length}%`;
  }
  // Top row: each quay with the number of each crane where it stands
  function head() {
    const row = make("div", "quays");
    row.append(make("span", "hours"));
    for (const [i, q] of quays.entries()) {
      const box = make("div", "quay"),
        share = Math.round(100 * occupancy(calls, quays, i, now, start + days * day)),
        title = make("p", "", phrase(q.name));
      title.title = `${phrase(q.name)}, ${t("{m} m, ocupación {share} %", { m: Math.round(q.length), share })}`;
      box.style.flexGrow = q.length / total;
      box.append(title);
      for (const c of q.cranes) {
        const mark = badge(c.id);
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
      name = c.ship?.vessel ?? c.name,
      top = Math.max(0, y(c.etb)),
      high = y(c.etd) - top - 2,
      own = crew(c, quays),
      { slip = 0 } = times.get(c.id) ?? {};
    b.style.top = `${top}px`;
    b.style.height = `${high}px`;
    along(b, c);
    dye(b, c);
    b.classList.toggle("past", c.etd < now);
    b.classList.toggle("clash", bad.has(c.id));
    // The text stays in sight while its block does.
    const label = make("div", "");
    // What does not fit goes away: the styles count the rows. A narrow block has the code and the
    // voyage, and the two hours, one under the other.
    const row = (className, ...parts) => {
      const e = make("span", `line ${className}`);
      e.append(...parts.map((text) => make("span", "", text)));
      label.append(e);
    };
    row("code", ...(c.visit?.split(" ") ?? [name]));
    if (slip > 90) label.append(make("mark", "", `+${span(slip)}`));
    if (c.visit) label.append(make("span", "name", name));
    row("stay", at(c.etb), at(c.etd));
    if (c.moves)
      label.append(
        make(
          "span",
          "moves",
          t("{n} mov.", { n: (c.moves.in + c.moves.out).toLocaleString(locale) }),
        ),
      );
    b.append(label);
    // A strip for each crane, from when it begins until it ends. The ones of a list work all the call.
    b.style.setProperty("--team", own.length);
    for (const [i, k] of own.entries()) {
      const e = make("i", "gang"),
        { from, to } = c.crew?.find((o) => o.id === k.id) ?? { from: 0, to: 1 },
        // Always inside its block
        [begins, ends] = [from, to].map((u) =>
          Math.min(high - 4, Math.max(4, y(c.etb + lines + u * (c.etd - c.etb - 2 * lines)) - top)),
        );
      e.append(make("b", "", k.id));
      e.style.setProperty("--sts", tint(k.id));
      e.style.top = `${begins}px`;
      e.style.height = `${ends - begins}px`;
      e.style.right = `${4 + 22 * (own.length - 1 - i)}px`;
      if (ends > begins) b.append(e);
    }
    b.ariaLabel = [
      t("{visit} {name}, {quay}, del {day} a las {time} al {day2} a las {time2}", {
        visit: c.visit ?? "",
        name,
        quay: phrase(quays[c.quay].name),
        day: dayOf(c.etb),
        time: at(c.etb),
        day2: dayOf(c.etd),
        time2: at(c.etd),
      }),
      ...own.map((k) => `STS ${k.id}`),
    ].join(", ");
    b.dataset.id = c.id;
    // Its data goes below the plan.
    b.onclick = () => choose(c);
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
    const near = placed.filter((c) => changes[c.id] || c.etb < now + 10 * day);
    // The ones taken, which can be dropped, and the ones that would help
    $("#berthFixes").replaceChildren(
      ...Object.entries(changes).flatMap(([id, { extra, after }]) => [
        ...(extra ? [fix(id, { extra })] : []),
        ...(after ? [fix(id, { after })] : []),
      ]),
    );
    // After the plan is on the screen, because they take a while, and only with the ships of the next
    // days, because with all of them it would be a second
    fixing = setTimeout(
      () =>
        $("#berthFixes").append(
          ...remedies(near, changes, now, cranes, admitted).map((o) => fix(o.id, o.set, o.saves)),
        ),
      250,
    );
  }
  // The calls of the connector as text, to tell when they change. Empty with the simulated ones
  const listText = () => (fromList() ? JSON.stringify(fleet.calls) : "");
  let known = []; // ids of the list of the last draw()
  // Takes the calls again, for the days in sight, and passes on what is being tried to their new
  // ids. After a change of the list or of the hour.
  function draw() {
    const end = start + days * day;
    seen = listText();
    drawn = Math.floor(now / hour);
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
  // Works out what comes of the changes and draws all the plan in new elements, with the calls that
  // draw() took.
  function render() {
    const end = start + days * day,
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
    // A day: its name, or that of the month on the first one, over its number
    const sheet = (t) => {
      const [name, n] = dayOf(t).split(" "),
        e = make("span", "day");
      e.append(make("small", "", n === "1" ? month.format(t * 1000) : name), make("b", "", n));
      return e;
    };
    // Hours of the terminal, also when the clocks change.
    for (let t = Math.ceil(start / hour) * hour; t < end; t += hour) {
      const first = dayOf(t) !== dayOf(t - hour);
      // The changes of shift, less the one that the day has over it
      if (!first && !["08", "14", "20"].includes(at(t).slice(0, 2))) continue;
      const mark = first ? sheet(t) : make("span", "", at(t)),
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
    axis.append(make("span", "now"));
    body.append(make("hr", "now"));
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
    $("#berthNote").hidden = !bad.size;
    choose(calls.find((c) => c.id === chosen?.id) ?? null);
    mark();
    tell();
  }
  // Puts the line of the present in its place, after every render() and every 20 s.
  const mark = () => {
    for (const e of all("#berthGrid .now")) e.style.top = `${y(now)}px`;
    // The hour of the present takes the place of the ones that it would cover.
    const label = $("#berthGrid span.now");
    text(label, at(now));
    for (const e of all("#berthGrid .body .hours > span")) {
      const under = y(now) - Number.parseFloat(e.style.top); // a day goes 48 px down from its line
      e.hidden = e !== label && under > -20 && under < (e.className === "day" ? 60 : 20);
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
      // Moves of each crane of a simulated ship, all of them and the ones done
      berth = c.ship && port.berths[c.berth],
      plan = planning.find((o) => o.id === c.id),
      team = berth ? teamAt(port, berth, c.call, plan.etd) : [],
      done = berth ? teamAt(port, berth, c.call, now) : [],
      worked = plan && plan.etd - plan.etb - 2 * lines, // seconds from its first move to the last one
      count = (n) => n.toLocaleString(locale),
      // How many of a total, only while the ship is worked
      share = (n, total) =>
        now > c.etb && now < c.etd
          ? t("{n} de {total}", { n: count(n), total: count(total) })
          : count(total),
      // Moves that go one way, `in` or `out`
      way = (k) =>
        berth
          ? share(
              done.reduce((s, o) => s + o[k], 0),
              c.moves[k],
            )
          : count(c.moves[k]),
      state =
        now < c.etb
          ? t("Atraca en {time}", { time: span(c.etb - now) })
          : now < c.etd
            ? t("Trabajando, sale en {time}", { time: span(c.etd - now) })
            : t("Zarpó {ago}", { ago: ago(now - c.etd) });
    text($("#berthName"), [c.visit, c.ship?.vessel ?? c.name].filter(Boolean).join(", "));
    text($("#berthState"), state);
    $("#berthState").dataset.at = now < c.etb ? "due" : now < c.etd ? "in" : "out";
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
      c.ship && [t("Naviera"), carriers[c.ship.line]],
      [t("Eslora"), `${Math.round(c.ship?.length ?? c.length ?? c.to - c.from)} m`],
      asked && c.status && [t("Estado"), c.status],
      asked && c.service && [t("Servicio"), c.service],
      asked &&
        (c.voyageIn || c.voyageOut) && [
          t("Viaje"),
          [...new Set([c.voyageIn, c.voyageOut])].filter(Boolean).join(" / "),
        ],
      asked && c.cranes && [t("Grúas"), c.cranes.join(", ")],
      c.moves && [t("Descarga"), way("in")],
      c.moves && [t("Carga"), way("out")],
      berth && [
        t("Ritmo de cada STS"),
        t("{n} mov/h", {
          // By the hours that each one of them works
          n: Math.round(
            ((c.moves.in + c.moves.out) * hour) /
              team.reduce((sum, { from, to }) => sum + (to - from) * worked, 0),
          ),
        }),
      ],
      berth && when(t("Último movimiento"), c.etd - lines),
    ].filter(Boolean);
    // The bay that each crane works, the same as in the view of the load
    if (berth && stowed.id !== c.id)
      stowed = { id: c.id, cranes: stowPlan(c.ship, c.visit, c.places, c.crew).cranes };
    const task = (id) => {
      const crane = busy(c) && stowed.cranes.find((o) => o.id === id);
      if (!crane) return "";
      const { cell, loading, busy: works } = craneAt(crane, (now - c.etb) / (c.etd - c.etb));
      if (!works) return "";
      return loading
        ? t("Carga la bahía {bay}", { bay: cell.bay })
        : t("Descarga la bahía {bay}", { bay: cell.bay });
    };
    $("#berthData").replaceChildren(
      ...data.map(([k, v]) => {
        const box = make("div", "");
        box.append(make("dt", "", k), make("dd", "", v));
        return box;
      }),
    );
    $("#berthTeam").replaceChildren(
      ...team.map((o, i) => {
        const box = make("div", ""),
          name = make("b", "", "STS"),
          bar = make("i", ""),
          [all, made] = [o.in + o.out, done[i].in + done[i].out];
        bar.style.setProperty("--done", `${(100 * made) / all}%`);
        bar.style.setProperty("--sts", tint(o.id));
        name.append(badge(o.id));
        // From when to when it works, which is not always the whole call
        const [from, to] = [o.from, o.to].map((k) => at(c.etb + lines + k * worked));
        box.append(
          name,
          make("span", "", share(made, all)),
          bar,
          make("span", "", `${from} – ${to}`),
          make("span", "", task(o.id)),
        );
        return box;
      }),
    );
    $("#berthJump").hidden = !c.ship;
    $("#berthReport").hidden = !berth || now < c.etb + lines;
    sheet(berth, c);
  }
  // Fills the report of a call, when it is open and there is something to tell
  function sheet(berth, c) {
    const button = $("#berthReport"),
      report =
        !button.hidden && button.ariaExpanded === "true" && reportOf(port, berth, c.call, now);
    $("#berthSheet").hidden = !report;
    if (!report) return;
    const { usual } = report,
      number = (n) => n.toLocaleString(locale, { maximumFractionDigits: 1 }),
      part = (n) => n.toLocaleString(locale, { style: "percent", maximumFractionDigits: 1 });
    $("#sheetRows").replaceChildren(
      ...[
        [t("Contenedores por hora de cada STS"), "rate", number],
        [t("Del barco al bloque"), "in", lasting],
        [t("Del bloque al barco"), "out", lasting],
        [t("Tiempo que esperan las STS"), "idle", part],
      ].map(([name, key, say]) => {
        const row = make("tr", ""),
          told = (n) => (n === null ? "" : say(n));
        row.append(
          make("th", "", name),
          make("td", "", told(report[key])),
          make("td", "", told(usual[key])),
        );
        row.firstChild.scope = "row";
        return row;
      }),
    );
    const range = [c.etb, Math.min(now, c.etd)],
      waits = teamAt(port, berth, c.call, c.etd).flatMap(({ id }) =>
        waitsOf(port.traffic.cranes[id - 1], ...range).map((w) => ({ ...w, index: id - 1 })),
      );
    $("#sheetLongest").hidden = !waits.length;
    waitList($("#sheetWaits"), waits, (w) => visit(w, range));
  }
  // Forgets everything that was being tried
  $("#berthPlan").onclick = () => {
    changes = {};
    render();
  };
  // The view of its load, only for the simulated ships
  $("#berthCargo").onclick = () => stow(chosen);
  $("#berthReport").onclick = ({ currentTarget: b }) => {
    b.ariaExpanded = String(b.ariaExpanded !== "true");
    choose(chosen);
    $("#berthSheet").scrollIntoView({ block: "nearest" });
  };
  // Midnight of the day of a time, by the hour of the terminal
  const midnight = (t) => {
    let h = Math.floor(t / hour) * hour;
    while (dayOf(h) === dayOf(h - hour)) h -= hour;
    return h;
  };
  return {
    // When the panel opens. What was being tried is still there.
    open() {
      now = serverNow();
      start = midnight(now);
      draw();
      // The present stays near the top, with the ships at the quay in sight.
      scroll.scrollTop = y(now) - 90;
    },
    // The calls of the connector that something can be tried on, or null with the simulated ones
    calls: () =>
      fromList()
        ? listed(fleet.calls, quays)
            .filter((c) => !c.loose && c.etd > serverNow())
            .map(({ id, visit, name, etb, etd, cranes }) => ({
              ...{ id, etb, etd, cranes: Boolean(cranes?.length) },
              name: [visit, name].filter(Boolean).join(", "),
            }))
        : null,
    // Opens the plan with something being tried on a call, such as { late } or { down } in seconds
    attempt(id, set) {
      changes = { [id]: set };
      chosen = { id };
      $('#menu [data-panel="berthing"]').click();
      const c = calls.find((o) => String(o.id) === String(id));
      if (c) scroll.scrollTop = y(c.etb) - 90;
    },
    // On every frame, and works every 20 s while the panel is open.
    // With another hour or another list it draws again, and if not it moves the line.
    frame() {
      const t = serverNow();
      if ($("#berthing").hidden || Math.abs(t - now) < 20) return;
      now = t;
      if (Math.floor(now / hour) !== drawn || seen !== listText()) {
        start = midnight(now);
        return draw();
      }
      mark();
      if (chosen) choose(chosen);
    },
  };
}
