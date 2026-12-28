// The menu of the simulation, one question after another: what happens, when, where and for how long.
// Everything has an answer from the start, so its button works at once.
import { locale, t } from "../../i18n/index.js";
import { span } from "../../model/arrivals.js";
import { scenarios } from "../../model/incidents/index.js";
import { atWork } from "../../model/incidents/quay.js";
import { zone } from "../../scene/stage.js";
import { serverNow } from "../clock.js";
import { make, text } from "../dom.js";
import { instant, local } from "../history.js";
import { named, press } from "./parts.js";
import { pictures } from "./pictures.js";

const day = 24 * 3600,
  quarter = 900,
  // What the plan can try, which goes by hours
  hours = [1, 2, 4, 8, 12, 24].map((h) => h * 3600),
  weekday = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "short", day: "numeric" }),
  clock = new Intl.DateTimeFormat(locale, {
    ...{ timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
  });
// Hour and minutes of a time in UTC seconds
export const timeOf = (time) => clock.format(time * 1000);
// Name of a day of the list, `k` days from today
const dayName = (k, time) =>
  [t("Ayer"), t("Hoy"), t("Mañana")][k + 1] ?? weekday.format(time * 1000).replace(",", "");

// `at` is the hour that it has first. `calls` are those of the connector, as { id, name, etb, etd,
// cranes }, or null when the ships are the simulated ones. run() is called with what has been chosen,
// { scenario, ids, base, long, feed }, where `feed` is the button of its picture. Gives { box, focus }.
export function menu({ world, at, calls, run, close }) {
  const today = serverNow(),
    days = Array.from({ length: 8 }, (_, i) => local(today + (i - 1) * day).slice(0, 10)),
    box = make("div", "menu"),
    state = {
      scenario: null,
      date: days.includes(local(at).slice(0, 10)) ? local(at).slice(0, 10) : days[1],
      step: Math.floor((at - instant(`${local(at).slice(0, 10)}T00:00`)) / quarter),
      exact: at, // the hour itself, until another one is chosen
      ids: [],
      long: 0,
    };
  // Hour that has been chosen, in UTC seconds
  const base = () => {
    if (state.exact) return state.exact;
    const two = (n) => String(n).padStart(2, "0");
    return instant(
      `${state.date}T${two(Math.floor(state.step / 4))}:${two((state.step % 4) * 15)}`,
    );
  };
  // Whether the chosen one is tried on the plan of the connector
  const planned = () => Boolean(calls && ["sts", "late"].includes(state.scenario.key)),
    asks = () => (planned() ? "ship" : state.scenario.asks);

  // A question with its number and the place of its answers
  const question = (n, className) => {
    const e = make("div", `ask ${className}`),
      title = make("h3", "");
    title.append(make("i", "", String(n)), make("span", ""));
    e.append(title);
    return [e, title.lastChild];
  };
  const [what, whatText] = question(1, "what"),
    [when, whenText] = question(2, "when"),
    [where, whereText] = question(3, "where"),
    [long, longText] = question(4, "long"),
    head = make("div", "intro"),
    title = make("div", ""),
    feeds = make("div", "feeds"),
    dates = named("div", "chips", "group", t("Día")),
    hour = make("div", "hour"),
    shown = make("output", ""),
    slider = named("input", "", "", t("Hora")),
    places = make("div", "places"),
    lasts = named("div", "chips", "group", t("Tiempo")),
    foot = make("div", "foot"),
    summary = make("p", ""),
    go = press("go", "play", "", () => run({ ...chosen(), base: base(), long: state.long }));
  whatText.textContent = t("¿Qué pasa?");
  title.append(
    make("h2", "", t("Simulación")),
    make("p", "", t("Prueba qué pasaría en la terminal. Es solo una prueba: no cambia nada.")),
  );
  head.append(title, press("close", "cross", t("Salir de la simulación"), close));
  go.append(t("Ver qué pasa"));
  summary.setAttribute("role", "status");
  slider.type = "range";
  slider.max = 95;
  hour.append(shown, slider);
  what.append(feeds);
  when.append(dates, hour);
  where.append(places);
  long.append(lasts);
  const how = make("div", "how");
  how.append(when, where, long);
  foot.append(summary, go);
  box.append(head, what, how, foot);

  // Button of an answer, on when it is the chosen one
  const chip = (label, on, action, className = "") => {
    const b = press(className, "", "", action, label);
    b.setAttribute("aria-pressed", on);
    return b;
  };
  for (const s of scenarios) {
    const why = calls && ["sts", "late"].includes(s.key) ? "" : s.places(world, today).why,
      feed = press("feed", "", "", () => why || pick(s)),
      name = make("span", "name", s.title());
    feed.dataset.key = s.key;
    if (pictures[s.key]) {
      const img = make("img", "");
      img.alt = "";
      img.src = pictures[s.key];
      feed.append(img);
    }
    feed.append(name);
    if (why) {
      feed.setAttribute("aria-disabled", "true");
      name.append(make("small", "", why));
    }
    feeds.append(feed);
  }
  // Another thing that happens. The place and how long are asked again, as they are others.
  function pick(scenario) {
    state.scenario = scenario;
    state.ids = [];
    const list = planned() ? hours : (scenario.lasts ?? []);
    if (!list.includes(state.long)) state.long = list[0] ?? 0;
    draw();
  }
  // What can be chosen as the place, in groups [{ name, list: [{ id, name }] }]
  function options() {
    const { scenario } = state,
      time = base();
    if (asks() === "ship") {
      const from = instant(`${state.date}T00:00`),
        late = scenario.key === "late",
        list = planned()
          ? calls
              .filter((c) =>
                late
                  ? c.etb > today && c.etb >= from && c.etb < from + day
                  : c.cranes && c.etb <= time && c.etd > time,
              )
              .map((c) => ({ id: c.id, name: c.name, at: c.etb }))
          : scenario.places(world, from).list;
      return [
        { list: list.map((p) => ({ ...p, name: late ? `${timeOf(p.at)} ${p.name}` : p.name })) },
      ];
    }
    if (!asks()) return [];
    const can = scenario.places(world, time).list;
    return atWork(world, time, asks() === "cranes" ? state.long + 2100 : 3000)
      .map(({ name, ids }) => ({ name, list: can.filter((p) => ids.includes(p.id)) }))
      .filter((g) => g.list.length);
  }
  // What has been chosen, with its places as the incident wants them
  const chosen = () => ({
    scenario: state.scenario,
    ids: state.ids,
    planned: planned(),
    feed: feeds.querySelector(`[data-key="${state.scenario.key}"]`),
  });
  // Writes all the answers again, after any change
  function draw() {
    const { scenario } = state,
      ask = asks(),
      time = base(),
      late = scenario.key === "late",
      several = ask === "cranes";
    for (const f of feeds.children) f.setAttribute("aria-pressed", f.dataset.key === scenario.key);
    text(whenText, late ? t("¿Qué día?") : t("¿Cuándo?"));
    dates.replaceChildren(
      ...(late
        ? []
        : [
            chip(t("Ahora"), state.exact && Math.abs(state.exact - serverNow()) < 60, () => {
              const now = serverNow(),
                date = local(now).slice(0, 10);
              Object.assign(state, {
                exact: now,
                date,
                step: Math.floor((now - instant(`${date}T00:00`)) / quarter),
              });
              draw();
            }),
          ]),
      ...days.map((date, i) =>
        chip(dayName(i - 1, today + (i - 1) * day), date === state.date, () => {
          Object.assign(state, { date, exact: 0 });
          draw();
        }),
      ),
    );
    hour.hidden = late;
    slider.value = state.step;
    text(shown, timeOf(time));
    slider.setAttribute("aria-valuetext", timeOf(time));

    // The place
    const groups = options(),
      ids = groups.flatMap((g) => g.list.map((p) => p.id));
    state.ids = state.ids.filter((id) => ids.includes(id));
    if (!state.ids.length && ids.length) state.ids = [ids[0]];
    text(
      whereText,
      several
        ? t("¿Qué grúas?")
        : ask === "crane"
          ? t("¿Qué grúa?")
          : ask
            ? t("¿Qué barco?")
            : t("¿Dónde?"),
    );
    if (ask)
      places.replaceChildren(
        ...groups.map(({ name, list }) => {
          const group = make("div", "group"),
            chips = named("div", "chips", "group", name ?? whereText.textContent),
            own = list.map((p) => p.id),
            all = own.every((id) => state.ids.includes(id));
          if (name) group.append(make("b", "", name));
          chips.append(
            ...list.map((p) =>
              chip(p.name, state.ids.includes(p.id), () => {
                // Of several cranes there is always one.
                const rest = state.ids.filter((id) => id !== p.id);
                state.ids = !several
                  ? [p.id]
                  : rest.length < state.ids.length
                    ? rest
                    : [...rest, p.id];
                if (!state.ids.length) state.ids = [p.id];
                draw();
              }),
            ),
          );
          if (several && list.length > 1)
            chips.append(
              chip(
                t("Todas"),
                all,
                () => {
                  const others = state.ids.filter((id) => !own.includes(id));
                  state.ids = all && others.length ? others : [...others, ...own];
                  draw();
                },
                "all",
              ),
            );
          group.append(chips);
          return group;
        }),
      );
    else {
      const list = document.createElement("select");
      list.setAttribute("aria-label", t("¿Dónde?"));
      list.append(
        new Option(t("Donde mejor se vea"), ""),
        ...scenario.places(world, time).list.map((p) => new Option(p.name, p.id)),
      );
      list.onchange = () => {
        // The ids are numbers in some and text in others.
        const found = scenario.places(world, time).list.find((p) => String(p.id) === list.value);
        state.ids = found ? [found.id] : [];
        say();
      };
      places.replaceChildren(list);
    }
    const none = Boolean(ask) && !ids.length;
    if (none)
      places.replaceChildren(
        make(
          "p",
          "none",
          late
            ? t("Ese día no llega ningún barco. Prueba con otro día.")
            : t("A esa hora no hay ningún barco trabajando. Prueba con otra hora."),
        ),
      );

    // How long
    const list = planned() ? hours : (scenario.lasts ?? []);
    long.hidden = !list.length;
    text(longText, late ? t("¿Cuánto se retrasa?") : t("¿Cuánto tiempo?"));
    lasts.replaceChildren(
      ...list.map((s) =>
        chip(s % 3600 ? span(s) : `${s / 3600} h`, s === state.long, () => {
          state.long = s;
          draw();
        }),
      ),
    );
    go.disabled = none;
    say();
  }
  // Says in a sentence what is going to be seen.
  function say() {
    const { scenario, long: s } = state,
      late = scenario.key === "late",
      names = options()
        .flatMap((g) => g.list)
        .filter((p) => state.ids.includes(p.id))
        .map((p) => p.name),
      name = scenario.places(world, base()).list.find((p) => p.id === state.ids[0])?.name,
      time = s % 3600 ? span(s) : `${s / 3600} h`,
      k = days.indexOf(state.date) - 1,
      which = dayName(k, today + k * day),
      date = which[0].toUpperCase() + which.slice(1);
    text(
      summary,
      go.disabled
        ? ""
        : [
            `${scenario.title()}${names.length || name ? `: ${names.join(", ") || name}` : ""}.`,
            late ? `${date}.` : t("{day} a las {time}.", { day: date, time: timeOf(base()) }),
            s ? (late ? t("Llega {time} tarde.", { time }) : t("Dura {time}.", { time })) : "",
          ]
            .filter(Boolean)
            .join(" "),
    );
  }
  slider.oninput = () => {
    Object.assign(state, { step: Number(slider.value), exact: 0 });
    draw();
  };
  pick(scenarios.find((s) => !s.places(world, today).why) ?? scenarios[0]);
  return {
    box,
    focus: () => feeds.querySelector('[aria-pressed="true"]').focus({ focusVisible: false }),
  };
}
