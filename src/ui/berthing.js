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
import { cost, remedies, replan } from "../model/ripple.js";
import { colors } from "../model/sim.js";
import { G, port } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { serverNow } from "./clock.js";
import { $, all, make, text } from "./dom.js";
import { fleet, real } from "./live.js";

const hour = 3600,
  day = 24 * hour,
  before = 12 * hour,
  lines = hour / 4; // from the first line ashore to the first move, and from the last one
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
  0.3 * (hex >> 16) + 0.59 * ((hex >> 8) & 255) + 0.11 * (hex & 255) > 130 ? "#101b23" : "#fff";

// `stow` shows the load of a call on its ship.
export function berthing(stow) {
  const quays = quaysOf(G),
    total = quays.reduce((s, q) => s + q.length, 0),
    grid = $("#berthGrid"),
    scroll = $("#berthScroll");
  // The panel grows with the metres of quay, so that the names fit on their ships.
  $("#berthing").style.setProperty("--wide", `${Math.max(1000, total * 0.67)}px`);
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
    shown = "", // and the quay as it is in the top row
    runs = []; // the work of each crane that is drawn: its element and its two ends
  const cranes = quays.map((q) => q.cranes.length),
    // Whether any change of the plan is being tried
    trying = () => Object.keys(changes).length > 0;
  // Whether the calls are those of the connector and not the simulated ones
  const fromList = () => Boolean(fleet && (real || fleet.calls.length)),
    // Pixels from the top of the plan to a time: 13 for each hour, and 7 in the week
    y = (t) => ((t - start) / hour) * (days > 3 ? 7.5 : 14);

  // Ships at the quay now
  const moored = () => calls.filter((c) => !c.loose && c.etb <= now && c.etd > now);
  // Whether the cranes of a call work now
  const busy = (c) => now > c.etb + lines && now < c.etd - lines,
    // What the top row shows, to tell when it changes
    scene = () => JSON.stringify(moored().map((c) => [c.id, busy(c)]));
  // Colours of the carrier of a call, for its block and its ship. The ones of a list have none.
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
  // Top row: each quay as it is now, from above, with its ships and the number of each crane where it
  // stands. The ones that work have their boom over the ship.
  function head() {
    const row = make("div", "quays"),
      here = moored();
    row.append(make("span", "hours"));
    for (const [i, q] of quays.entries()) {
      const box = make("div", "quay"),
        share = Math.round(100 * occupancy(calls, quays, i, now, now + days * day)),
        title = make("p", "", phrase(q.name)),
        water = make("div", "water"),
        ships = here.filter((c) => c.quay === i);
      title.title = `${phrase(q.name)}, ${t("{m} m, ocupación {share} %", { m: Math.round(q.length), share })}`;
      box.style.flexGrow = q.length / total;
      // As wide as its length says, as the list has no beam
      const beam = (c) => Math.round(9 + (c.to - c.from) * 0.052);
      for (const c of ships) {
        // A list does not say which way the ship looks.
        const hull = make("span", c.ship ? "hull" : "hull blunt");
        dye(hull, c);
        along(hull, c);
        hull.style.height = `${beam(c)}px`;
        hull.title = [c.visit, c.ship?.vessel ?? c.name].filter(Boolean).join(", ");
        water.append(hull);
      }
      box.append(title, water);
      for (const c of q.cranes) {
        const mark = make("i", "", c.id),
          ship = ships.find((s) => busy(s) && crew(s, quays).includes(c));
        mark.title = `STS ${c.id}`;
        mark.style.left = `${(100 * c.at) / q.length}%`;
        mark.classList.toggle("on", Boolean(ship));
        if (ship) mark.style.setProperty("--boom", `${beam(ship) + 10}px`);
        box.append(mark);
      }
      row.append(box);
    }
    return row;
  }
  // Button of a call: its height is its time at the quay and its width the metres that it takes. Its
  // cranes go where they stand, with a stripe from their first move to the last one.
  // `bad` has the ids of the ones that clash.
  function block(c, bad) {
    const b = make("button", "call"),
      name = c.ship?.vessel ?? c.name,
      top = Math.max(0, y(c.etb)),
      own = crew(c, quays),
      { slip = 0 } = times.get(c.id) ?? {};
    b.style.top = `${top}px`;
    b.style.height = `${y(c.etd) - top - 2}px`;
    along(b, c);
    dye(b, c);
    b.classList.toggle("light", c.ship?.line !== undefined && ink(colors[c.ship.line]) === "#fff");
    b.classList.toggle("past", c.etd < now);
    b.classList.toggle("clash", bad.has(c.id));
    // The text stays in sight while its block does.
    const label = make("div", ""),
      team = make("span", "team"),
      [from, to] = [c.etb + lines, c.etd - lines];
    for (const { id, at } of own) {
      const run = make("span", "run"),
        chip = make("i", "", id);
      run.style.left = chip.style.left = `${(100 * (at - c.from)) / (c.to - c.from)}%`;
      run.style.top = `${Math.max(0, y(from)) - top}px`;
      run.style.height = `${Math.max(0, y(to) - Math.max(0, y(from)))}px`;
      runs.push({ run, from: Math.max(start, from), to });
      team.append(chip);
      b.append(run);
    }
    if (own.length) label.append(team);
    // What does not fit goes away from the end: the styles count the rows. A narrow block has the code
    // and the voyage, and the two hours, one under the other.
    const row = (className, ...parts) => {
      const e = make("span", `line ${className}`);
      e.append(...parts.map((text) => make("span", "", text)));
      label.append(e);
    };
    row("code", ...(c.visit?.split(" ") ?? [name]));
    if (slip > 90) label.append(make("mark", "", `+${span(slip)}`));
    if (c.visit) label.append(make("span", "name", name));
    row("stay", at(c.etb), at(c.etd));
    if (c.moves) label.append(make("span", "", t("{n} mov.", { n: c.moves.in + c.moves.out })));
    b.append(label);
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
    // The ones taken, which can be dropped, and the ones that would help
    $("#berthFixes").replaceChildren(
      ...Object.entries(changes).flatMap(([id, { extra, after }]) => [
        ...(extra ? [fix(id, { extra })] : []),
        ...(after ? [fix(id, { after })] : []),
      ]),
    );
    // After the plan is on the screen, because they take a while
    fixing = setTimeout(
      () =>
        $("#berthFixes").append(
          ...remedies(placed, changes, now, cranes, admitted).map((o) => fix(o.id, o.set, o.saves)),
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
  // Works out what comes of the changes and draws all the plan in new elements, with the calls that
  // draw() took.
  function render() {
    const end = start + before + days * day,
      placed = planning.filter((c) => !c.loose);
    times = trying() ? replan(placed, changes, now, cranes) : new Map();
    calls = planning.map((c) => {
      const { etb, etd } = times.get(c.id) ?? c;
      return { ...c, etb, etd };
    });
    runs = [];
    shown = scene();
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
  // Puts the line of the present in its place and fills the stripes of the cranes up to it, after every
  // render() and every 20 s.
  const mark = () => {
    for (const e of all("#berthGrid .now")) e.style.top = `${y(now)}px`;
    // The hour of the present takes the place of the ones that it would cover.
    const label = $("#berthGrid span.now");
    text(label, at(now));
    for (const e of all("#berthGrid .body .hours span"))
      e.hidden = e !== label && Math.abs(Number.parseFloat(e.style.top) - y(now)) < 18;
    for (const { run, from, to } of runs)
      run.style.setProperty(
        "--done",
        `${100 * Math.max(0, Math.min(1, (now - from) / (to - from)))}%`,
      );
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
      team = berth ? teamAt(port, berth, c.call, planning.find((o) => o.id === c.id).etd) : [],
      done = berth ? teamAt(port, berth, c.call, now) : [],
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
      asked && c.cranes && [t("Grúas"), c.cranes.join(", ")],
      c.moves && [t("Descarga"), way("in")],
      c.moves && [t("Carga"), way("out")],
    ].filter(Boolean);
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
          bar = make("i", ""),
          [all, made] = [o.in + o.out, done[i].in + done[i].out];
        bar.style.setProperty("--done", `${(100 * made) / all}%`);
        box.append(make("b", "", `STS ${o.id}`), make("span", "", share(made, all)), bar);
        return box;
      }),
    );
    $("#berthJump").hidden = !c.ship;
  }
  // Forgets everything that was being tried
  $("#berthPlan").onclick = () => {
    changes = {};
    render();
  };
  // The view of its load, only for the simulated ships
  $("#berthCargo").onclick = () => stow(chosen);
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
    scroll.scrollTop = y(now) - (days > 3 ? 80 : 128);
  };
  return {
    // When the panel opens. What was being tried is still there.
    open() {
      now = serverNow();
      start = Math.floor((now - before) / hour) * hour;
      draw();
      home();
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
    // Opens the plan with something being tried on a call, such as { late } or { down } in seconds, in
    // as many days as it takes to have it in sight
    attempt(id, set) {
      changes = { [id]: set };
      chosen = { id };
      const list = fromList()
          ? listed(fleet.calls, quays)
          : callsBetween(port, serverNow() - day, serverNow() + 9 * day),
        far = list.find((c) => String(c.id) === String(id))?.etb > serverNow() + 2 * day;
      if (far !== days > 3) $(`[data-days="${far ? 7 : 3}"]`).click();
      changes = { [id]: set };
      chosen = { id };
      $('#menu [data-panel="berthing"]').click();
      const c = calls.find((o) => String(o.id) === String(id));
      if (c) scroll.scrollTop = y(c.etb) - 90;
    },
    // On every frame, and works every 20 s while the panel is open.
    // With another hour at the top or another list it draws again, and if not it moves the line.
    frame() {
      const t = serverNow();
      if ($("#berthing").hidden || Math.abs(t - now) < 20) return;
      now = t;
      const first = Math.floor((now - before) / hour) * hour;
      if (first !== start || seen !== listText()) {
        start = first;
        return draw();
      }
      // A ship has come to the quay or has left it, or its cranes start or finish.
      if (scene() !== shown) return render();
      mark();
      if (chosen) choose(chosen);
    },
  };
}
