// The menu of the simulation: what happens, when, to what and for how long, and what it would cost, which
// is worked out apart. Everything has an answer from the start, so its button works at once.
import { lang, locale, t } from "../../i18n/index.js";
import { span } from "../../model/arrivals.js";
import { lasting, lifts, spare } from "../../model/incidents/common.js";
import { scenarios } from "../../model/incidents/index.js";
import { atWork, craneName } from "../../model/incidents/quay.js";
import { layout } from "../../scene/plan.js";
import { zone } from "../../scene/stage.js";
import { serverNow } from "../clock.js";
import { after, dayField, midnight } from "../dayfield.js";
import { make, notice, text } from "../dom.js";
import { local } from "../history.js";
import { real } from "../live.js";
import Impact from "./impact.worker.js?worker";
import { named, press, tile } from "./parts.js";
import { draw as drawPhases, scaleOf, settle } from "./phases.js";
import { pictures } from "./pictures.js";

const hour = 3600,
  year = 365 * 24 * hour,
  step = 300, // seconds of each step of the line of the day
  slice = 900, // and of each of its bars
  clock = new Intl.DateTimeFormat(locale, {
    ...{ timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  }),
  date = new Intl.DateTimeFormat(locale, {
    ...{ timeZone: zone, weekday: "short", day: "numeric", month: "short" },
  });
// Hour and minutes of a time in UTC seconds
const timeOf = (time) => clock.format(time * 1000),
  // Name of its day
  dayOf = (time) => {
    const today = midnight(serverNow()),
      from = midnight(time);
    if (from === today) return t("Hoy");
    if (from === after(today)) return t("Mañana");
    if (after(from) === today) return t("Ayer");
    return date.format(time * 1000).replace(",", "");
  },
  long = (s) => (s % hour ? span(s) : `${s / hour} h`);
// Writes in an element which crane takes moves from another one, out of what recover() gives. When none has to
// because the ones that stop end before their ship, how long before.
export function answer(e, ships) {
  const [one, ...rest] = ships.flatMap((s) => s.takes),
    [crane, slack] = ships
      .flatMap((s) => [...s.slack])
      .reduce((a, b) => (b[1] < a[1] ? b : a), [0, Infinity]);
  e.replaceChildren();
  if (one) {
    const name = t(
      one.moves > 1
        ? "{time}, {crane} coge {n} movimientos de la {from}"
        : "{time}, {crane} coge un movimiento de la {from}",
      {
        ...{ time: `${dayOf(one.at)} ${timeOf(one.at)}`, n: one.moves },
        ...{ crane: craneName(one.crane), from: craneName(one.from) },
      },
    );
    e.append(
      make("b", "", t("Reparto calculado")),
      name,
      ...(rest.length
        ? [t(rest.length > 1 ? ", y {n} cambios más" : ", y un cambio más", { n: rest.length })]
        : []),
    );
  } else if (slack > 0 && slack < Infinity && ships.every((s) => s.late <= spare))
    e.append(
      t("La {crane} acaba {time} antes que el barco", {
        crane: craneName(crane),
        time: span(slack),
      }),
    );
}
// The same one of the options stays, if it is still there. The ids are numbers in some and text in others.
function fill(select, options, value) {
  select.replaceChildren(...options);
  select.value = String(value ?? "");
}

// A field of the menu, with its name over what is chosen
function field(name, ...controls) {
  const e = make("label", "field");
  e.append(make("span", "", name), ...controls);
  return e;
}
// A time of lasting(), with the usual ones and one to write. change() gets its seconds.
function timeField({ key, name, list, least, most, unit }, value, change) {
  const pick = make("select", "pick"),
    own = make("input", ""),
    units = make("i", "", unit === hour ? "h" : "min"),
    box = field(name(), pick, own, units);
  const show = () => {
    const all = [...new Set([...list, value])].sort((a, b) => a - b);
    fill(pick, [...all.map((s) => new Option(long(s), s)), new Option(t("A medida"), "")], value);
    pick.hidden = false;
    own.hidden = units.hidden = true;
  };
  own.type = "number";
  Object.assign(own, { min: least / unit, max: most / unit, step: unit === hour ? 0.5 : 1 });
  pick.onchange = () => {
    if (pick.value) {
      value = Number(pick.value);
      return change(value);
    }
    own.value = value / unit;
    own.hidden = units.hidden = false;
    pick.hidden = true;
    own.select();
  };
  // What is written counts when it is done, and Escape leaves it as it was.
  const done = () => {
    if (own.hidden) return;
    const n = Math.round(Number(own.value) / own.step) * own.step * unit;
    if (n) value = Math.min(most, Math.max(least, n));
    show();
    if (n) change(value);
  };
  own.onkeydown = (e) => {
    if (e.key === "Escape") own.value = "";
    else if (e.key !== "Enter") return;
    done();
    pick.focus();
  };
  own.onchange = own.onblur = done;
  box.dataset.key = key;
  show();
  return box;
}

// `at` is the hour that it has first. `calls` are those of the connector, as { id, name, etb, etd,
// cranes }, or null when the ships are the simulated ones. run() is called with what has been chosen,
// { scenario, ids, base, times }, and close() by its cross. Gives { box, focus, quit }.
export function menu({ world, at, calls, run, close }) {
  const today = serverNow(),
    // What the plan of the connector can try
    planned = (scenario = state.scenario) =>
      Boolean(calls && ["sts", "late"].includes(scenario.key)),
    can = scenarios.filter((s) => planned(s) || !s.places(world, today).why),
    state = {
      scenario: can[0],
      at,
      near: at, // the hour around which the containers are
      box: null, // the container that has been chosen, as `loads` gives it
      ids: [],
      times: {}, // those of each scenario, by its key
    },
    full = new Set(); // places where an accident has been seen not to fit
  const box = named("div", "panel menu", "group", t("Simulación")),
    top = make("div", "top"),
    cards = named("div", "cards", "group", t("¿Qué pasa?")),
    when = make("div", "when"),
    {
      pick: day,
      field: date,
      chosen,
    } = dayField((from) => {
      move(Math.min(after(from) - step, from + state.at - midnight(state.at)));
    }),
    shown = make("output", ""),
    now = press("now", "", "", () => move(serverNow()), t("Ahora")),
    line = make("div", "dayline"),
    bars = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    flag = make("i", ""),
    names = make("div", "hours"),
    slider = named("input", "", "", t("Hora")),
    ask = make("div", "ask"),
    fields = make("div", "fields"),
    where = make("select", "pick"),
    team = press("pick", "", "", () => {
      teams.hidden = !teams.hidden;
      team.setAttribute("aria-expanded", String(!teams.hidden));
    }),
    spot = field("", where, team),
    unit = make("select", "pick"),
    load = field(t("Contenedor"), unit),
    teams = make("div", "teams"),
    costs = make("div", "costs"),
    // From the hour at which it happens until the work goes on
    course = make("div", "course"),
    [starts, phases, ends] = ["", "phases", ""].map((name) => make("div", name)),
    toll = make("div", "toll"),
    tiles = make("ul", "tiles"),
    share = make("p", "share"),
    go = press("go", "play", "", () => run({ ...question(), scenario: state.scenario }));
  top.append(make("h2", "", t("Simulación")), press("close", "cross", t("Cerrar"), close));
  day.className = "day";
  date.min = local(calls ? today : today - year).slice(0, 10);
  date.max = local(today + year).slice(0, 10);
  slider.type = "range";
  bars.setAttribute("viewBox", "0 0 1000 100");
  bars.setAttribute("preserveAspectRatio", "none");
  bars.setAttribute("aria-hidden", "true");
  bars.append(document.createElementNS("http://www.w3.org/2000/svg", "path"));
  line.append(bars, flag, names, slider);
  when.append(day, shown, now, line);
  teams.hidden = true;
  team.setAttribute("aria-expanded", "false");
  costs.setAttribute("aria-live", "polite");
  go.append(t("Simular"));
  course.append(starts, phases, ends);
  toll.append(tiles, share);
  costs.append(course, toll);
  ask.append(fields, teams, costs, go);
  box.append(top, cards, when, ask);
  if (!can.length) {
    cards.replaceWith(make("p", "none", scenarios[0].places(world, today).why));
    for (const e of [when, ask]) e.hidden = true;
    return { box, focus: () => top.lastChild.focus({ focusVisible: false }), quit() {} };
  }

  for (const s of can) {
    const card = press("", "", "", () => choose(s)),
      img = make("img", "");
    card.dataset.key = s.key;
    img.alt = "";
    img.src = pictures[s.key];
    card.append(img, make("span", "", s.title()));
    cards.append(card);
  }
  cards.classList.toggle("odd", can.length > 8);

  // Hour that has been chosen, in UTC seconds, or the one that finds the container
  const base = () => state.box?.from ?? state.at,
    late = () => state.scenario.key === "late",
    several = () => state.scenario.asks === "cranes" && !planned(),
    question = () => ({
      key: state.scenario.key,
      ids: state.ids,
      base: base(),
      times: state.times[state.scenario.key],
      planned: planned(),
    });
  // Another hour. The containers are others.
  function move(time) {
    Object.assign(state, { at: time, near: time, box: null });
    full.clear();
    draw();
  }
  // Another thing that happens. The place is asked again, as they are others.
  function choose(scenario) {
    const list = planned(scenario)
      ? [
          lasting(
            "long",
            () => (scenario.key === "late" ? t("Retraso") : t("Parada")),
            [1, 2, 4, 8, 12, 24],
            1,
            24,
            hour,
          ),
        ]
      : scenario.times;
    state.times[scenario.key] ??= Object.fromEntries(list.map((o) => [o.key, o.list[0]]));
    const times = state.times[scenario.key];
    if (state.box) state.near = state.at;
    Object.assign(state, { scenario, box: null, ids: [] });
    full.clear();
    teams.hidden = true;
    team.setAttribute("aria-expanded", "false");
    spot.firstChild.textContent =
      { cranes: t("Grúas"), crane: t("Grúa"), ship: t("Barco") }[
        planned(scenario) ? "ship" : scenario.asks
      ] ?? t("Dónde");
    fields.replaceChildren(
      spot,
      load,
      ...list.map((o) =>
        timeField(o, times[o.key], (s) => {
          state.times[scenario.key] = { ...state.times[scenario.key], [o.key]: s };
          draw();
        }),
      ),
    );
    for (const c of cards.children) {
      const on = c.dataset.key === scenario.key;
      c.setAttribute("aria-pressed", on);
      // In the middle, where they go sideways
      if (on) cards.scrollLeft = c.offsetLeft - (cards.clientWidth - c.offsetWidth) / 2;
    }
    draw();
  }
  // What can be chosen as the place, in groups [{ name, list: [{ id, name }] }]
  function options() {
    const { scenario } = state,
      time = base(),
      from = midnight(time);
    if (planned())
      return [
        {
          list: calls
            .filter((c) =>
              late()
                ? c.etb > today && c.etb >= from && c.etb < after(from)
                : c.cranes && c.etb <= time && c.etd > time,
            )
            .map((c) => ({ id: c.id, name: late() ? `${timeOf(c.etb)} ${c.name}` : c.name })),
        },
      ];
    if (late())
      return [
        {
          list: scenario
            .places(world, from)
            .list.map((p) => ({ id: p.id, name: `${timeOf(p.at)} ${p.name}` })),
        },
      ];
    const list = scenario.places(world, time).list.filter((p) => !full.has(p.id));
    if (!scenario.asks) return [{ list }];
    const { comes = 0, mends = 0 } = state.times[scenario.key],
      groups = atWork(world, time, several() ? comes + mends + 2100 : 3000)
        .map(({ name, ids }) => ({ name, list: list.filter((p) => ids.includes(p.id)) }))
        .filter((g) => g.list.length);
    // Without a ship at work then, it is as soon as one of them has it.
    return groups.length ? groups : [{ list }];
  }
  // Writes all the answers again, after any change, and asks what it would cost
  function draw() {
    const { scenario } = state,
      from = midnight(state.at),
      to = after(from),
      live = Math.abs(state.at - serverNow()) < 60;
    text(chosen, dayOf(state.at));
    date.value = local(state.at).slice(0, 10);
    text(shown, timeOf(state.at));
    // With a ship that comes late the hour is that of its call.
    for (const e of [shown, slider]) e.hidden = late();
    now.hidden = late() || live;
    slider.max = (to - from) / step - 1;
    slider.value = (state.at - from) / step;
    slider.setAttribute("aria-valuetext", timeOf(state.at));
    chart(from, to);

    const groups = options(),
      list = groups.flatMap((g) => g.list),
      // Where it is best seen, unless it has to be somewhere: a crane, a ship or the bay of a container
      free = !scenario.asks && !scenario.loads && !planned();
    state.ids = state.ids.filter((id) => list.some((p) => p.id === id));
    if (!state.ids.length && list.length && !free) state.ids = [list[0].id];
    const none = !free && !list.length;
    spot.hidden = none;
    where.hidden = several();
    team.hidden = !several();
    if (several()) crew(groups);
    else {
      fill(
        where,
        [
          ...(free ? [new Option(t("Donde mejor se vea"), "")] : []),
          ...groups.flatMap(({ name, list: own }) => {
            const those = own.map((p) => new Option(p.name, p.id));
            if (!name) return those;
            const group = document.createElement("optgroup");
            group.label = name;
            group.append(...those);
            return [group];
          }),
        ],
        state.ids[0],
      );
    }
    // Its containers, with one crane
    const loads =
      scenario.loads && !planned() && state.ids.length === 1
        ? scenario.loads(world, state.ids[0], state.near)
        : [];
    load.hidden = !loads.length;
    unit.loads = loads;
    fill(
      unit,
      [
        new Option(t("Cualquiera"), ""),
        ...loads.map(
          (o) => new Option(`${timeOf(o.at)} ${o.unit}, ${o.line}, ${t("{size} pies", o)}`, o.unit),
        ),
      ],
      state.box?.unit,
    );
    if (none) {
      asked = "";
      turn++;
      flag.hidden = course.hidden = true;
      share.replaceChildren();
      tiles.replaceChildren(
        make(
          "li",
          "none",
          late()
            ? t("Ese día no llega ningún barco.")
            : t("A esa hora no hay ningún barco trabajando."),
        ),
      );
    }
    go.disabled = none;
    if (!none) reckon();
  }
  // The cranes of each ship, that stop one by one or all together
  function crew(groups) {
    const list = groups.flatMap((g) => g.list),
      names = list.filter((p) => state.ids.includes(p.id)).map((p) => p.name),
      chip = (label, on, action) => {
        const b = press("", "", "", action, label);
        b.setAttribute("aria-pressed", on);
        return b;
      },
      // There is always one.
      set = (ids) => {
        if (!ids.length) return;
        Object.assign(state, { ids, box: null });
        draw();
      };
    text(team, names.length > 2 ? `${names.length} STS` : names.join(", "));
    team.setAttribute("aria-label", `${t("Grúas")}: ${names.join(", ")}`);
    teams.replaceChildren(
      ...groups.map(({ name, list: own }) => {
        const group = named("div", "", "group", name ?? t("Grúas")),
          ids = own.map((p) => p.id),
          others = state.ids.filter((id) => !ids.includes(id)),
          all = ids.every((id) => state.ids.includes(id));
        group.append(
          make("b", "", name),
          ...own.map((p) =>
            chip(p.name, state.ids.includes(p.id), () => {
              const rest = state.ids.filter((id) => id !== p.id);
              set(rest.length < state.ids.length ? rest : [...rest, p.id]);
            }),
          ),
          ...(own.length > 1
            ? [chip(t("Todas"), all, () => set(all ? others : [...others, ...ids]))]
            : []),
        );
        return group;
      }),
    );
  }
  // The moves of the cranes of the quay along the day, and its hours
  let drawn = 0; // the day that is on the line
  function chart(from, to) {
    if (drawn === from) return;
    drawn = from;
    const counts = Array((to - from) / slice).fill(0);
    for (const lane of world.traffic.cranes)
      if (lane?.calls)
        for (const h of lifts(lane, from, to)) counts[Math.ceil((h - from) / slice) - 1]++;
    const high = Math.max(1, ...counts),
      wide = 1000 / counts.length;
    bars.firstChild.setAttribute(
      "d",
      counts
        .map(
          (n, i) =>
            `M${(i * wide).toFixed(2)} 100V${(100 - (92 * n) / high).toFixed(1)}h${(0.8 * wide).toFixed(2)}V100z`,
        )
        .join(""),
    );
    names.replaceChildren();
    for (let h = from + hour; h < to; h += hour) {
      const name = timeOf(h);
      if (Number(name.slice(0, 2)) % 3) continue;
      const e = make("span", Number(name.slice(0, 2)) % 6 ? "odd" : "", name);
      e.style.left = `${(100 * (h - from)) / (to - from)}%`;
      names.append(e);
    }
  }

  // What it costs. An answer that comes after another question does not count.
  const thread = new Impact({ name: lang });
  let turn = 0,
    timer = 0,
    asked = "", // what the last question was
    works = true; // whether this browser can work it out apart
  thread.postMessage({ layout, zone, real, at });
  thread.onerror = () => {
    works = false;
    course.hidden = true;
    tiles.replaceChildren();
  };
  thread.onmessage = ({ data }) => data.turn === turn && tell(data.found);
  function reckon() {
    const q = question(),
      same = JSON.stringify(q);
    if (same === asked) return;
    asked = same;
    turn++;
    clearTimeout(timer);
    flag.hidden = true;
    share.replaceChildren();
    course.hidden = !works || q.planned;
    if (course.hidden) return tiles.replaceChildren();
    // The last answer stays while the next one comes, so that nothing jumps.
    costs.classList.add("wait");
    if (!tiles.children.length || tiles.querySelector(".none"))
      tiles.replaceChildren(...Array.from({ length: 4 }, () => tile()));
    timer = setTimeout(() => thread.postMessage({ turn, ...q }), 250);
  }
  // Writes what it costs. The place and the container are the ones that it can be with.
  function tell(found) {
    costs.classList.remove("wait");
    go.disabled = !found;
    if (!found) {
      course.hidden = true;
      tiles.replaceChildren(make("li", "none", t("A esa hora no puede pasar.")));
      return;
    }
    const { scenario, ids, box: asks } = state,
      { list } = scenario.places(world, late() ? midnight(state.at) : base()),
      nameOf = (id) => list.find((p) => p.id === id)?.name,
      { place, figures, ships, teams: crews, back } = found;
    if (ids.length && ids[0] !== place) {
      notice(
        t("En {asked} no hay sitio. Pasa en {chosen}.", {
          ...{ asked: nameOf(ids[0]), chosen: nameOf(place) },
        }),
      );
      if (scenario.asks) full.add(ids[0]);
      Object.assign(state, { ids: [place], box: null });
    } else if (asks && asks.unit !== found.unit) {
      notice(
        t("Con el {asked} no puede ser. Pasa con el {chosen}.", {
          ...{ asked: asks.unit, chosen: found.unit },
        }),
      );
      state.box =
        scenario.loads(world, place, state.near).find((o) => o.unit === found.unit) ?? null;
    }
    if (ids !== state.ids || asks !== state.box) {
      if (state.box) state.at = state.box.at;
      asked = JSON.stringify(question()); // the answer is the same one
      draw();
    }
    const from = midnight(state.at),
      wide = after(from) - from,
      part = (found.at - from) / wide,
      until = found.at + back,
      // The day goes with the hour when it is not `day`, the one before it
      hourOf = (time, day) =>
        midnight(time) === midnight(day) ? timeOf(time) : `${dayOf(time)}, ${timeOf(time)}`;
    // On the line of the day, from the hour at which it really happens
    flag.hidden = part < 0 || part > 1;
    flag.style.left = `${100 * part}%`;
    flag.style.width = `${100 * Math.min(1 - part, back / wide)}%`;
    starts.replaceChildren(
      make("b", "", hourOf(found.at, state.at)),
      make(
        "span",
        "",
        [state.ids.length > 1 ? `${state.ids.length} STS` : nameOf(place), found.unit]
          .filter(Boolean)
          .join(", "),
      ),
    );
    ends.replaceChildren(make("b", "", hourOf(until, found.at)), make("span", "", span(back)));
    drawPhases(phases, found.phases, until, scaleOf({ ...found, window: [found.at, until] }));
    settle(phases);
    tiles.replaceChildren(
      ...figures.map(([n, words]) => tile(String(n), words, n ? "" : "zero")),
      ...(ships.length
        ? [
            tile(
              `+${span(ships[0].by)}`,
              ships.length > 1
                ? t("{name} y {n} más", { name: ships[0].name, n: ships.length - 1 })
                : ships[0].name,
            ),
          ]
        : []),
    );
    answer(share, crews);
  }

  slider.oninput = () => move(midnight(state.at) + Number(slider.value) * step);
  where.onchange = () => {
    const found = options()
      .flatMap((g) => g.list)
      .find((p) => String(p.id) === where.value);
    Object.assign(state, { ids: found ? [found.id] : [], near: state.at, box: null });
    draw();
  };
  unit.onchange = () => {
    state.box = unit.loads.find((o) => o.unit === unit.value) ?? null;
    if (state.box) state.at = state.box.at;
    draw();
  };
  choose(can[0]);
  return {
    box,
    focus: () => cards.querySelector('[aria-pressed="true"]').focus({ focusVisible: false }),
    quit: () => {
      clearTimeout(timer);
      thread.terminate();
    },
  };
}
