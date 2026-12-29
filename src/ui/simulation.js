// The simulated incidents: a panel to choose what happens and, once it is seen, another one with what it
// costs and its line of time, which runs forwards and backwards. It only shows what is in
// src/model/incidents. animate() asks it for the hours of the lanes and lets it draw on every frame.

import words from "../i18n/en-incidents.js";
import { addWords, locale, t } from "../i18n/index.js";
import { stationsAt } from "../model/incidents/common.js";
import { placesOf } from "../model/incidents/impact.js";
import { recover } from "../model/incidents/recover.js";
import { stage } from "../scene/incident/index.js";
import { G, port, traffic } from "../scene/plan.js";
import { cam, ctrl, r, V, zone } from "../scene/stage.js";
import { clock, serverNow } from "./clock.js";
import { midnight } from "./dayfield.js";
import { $, make, notice, text } from "./dom.js";
import { icon } from "./incidents/icons.js";
import { answer, menu } from "./incidents/menu.js";
import { named, press, tile } from "./incidents/parts.js";
import "./simulation.css";

addWords(words);
const world = { G, port, traffic },
  still = matchMedia("(prefers-reduced-motion: reduce)"),
  hour = new Intl.DateTimeFormat(locale, {
    ...{ timeZone: zone, hour: "2-digit", minute: "2-digit", second: "2-digit" },
    hourCycle: "h23",
  }),
  day = new Intl.DateTimeFormat(locale, { timeZone: zone, weekday: "short", day: "numeric" }),
  // How fast the hours go by, in the incidents of minutes and in those of hours
  speedsOf = ({ window: [a, b] }) => (b - a > 5400 ? [1, 60, 240] : [1, 4, 12]),
  lead = 15, // seconds before the incident at which it begins to play
  phaseNames = {
    before: t("Antes"),
    incident: t("Incidente"),
    response: t("Respuesta"),
    clearing: t("Despeje"),
    normal: t("Normalidad"),
  };
// Seconds from the incident as +04:12, or as +1:04:12 from an hour on
const since = (s) => {
  const n = Math.abs(Math.round(s)),
    two = (v) => String(v).padStart(2, "0"),
    hours = n < 3600 ? "" : `${Math.floor(n / 3600)}:`;
  return `${s <= -0.5 ? "−" : "+"}${hours}${two(Math.floor(n / 60) % 60)}:${two(n % 60)}`;
};
// Share of the line of time that takes each hour of an incident, from 0 to 1, and the hour at a share.
// Some phases last twenty times more than others, so the short ones take more than their due: with
// all of them at the same scale nobody could stop in the middle of a fall.
function scaleOf({ phases, window }) {
  const hours = [...phases.map(([, h]) => h), window[1]],
    wide = hours.slice(1).map((h, i) => (h - hours[i]) ** 0.6),
    all = wide.reduce((a, b) => a + b),
    begins = wide.map((_, i) => wide.slice(0, i).reduce((a, b) => a + b, 0) / all),
    last = wide.length - 1;
  return {
    share(h) {
      const i = Math.max(
        0,
        hours.slice(0, -1).findLastIndex((v) => v <= h),
      );
      return begins[i] + ((wide[i] / all) * (h - hours[i])) / (hours[i + 1] - hours[i]);
    },
    hour(u) {
      const i = Math.max(
        0,
        Math.min(
          last,
          begins.findLastIndex((v) => v <= u),
        ),
      );
      return hours[i] + ((u - begins[i]) * all * (hours[i + 1] - hours[i])) / wide[i];
    },
  };
}
// Opens the menu, with the hour `at`. leave() is called when somebody closes it all, and `berths` is what
// berthing() gives, where a delay can be tried too. Returns what animate() uses: the lane
// lane(i, t, own) of a crane, what stationsAt() gives as station(j, t), hour(t) and boom(i, t) of the
// incident, frame(t) and `tied`, whether the camera goes where the incident says. loose(), for the keys that
// move the camera, leaves the chosen one.
export function simulation({ at: first, berths, leave }) {
  const from = document.activeElement,
    eye = cam.position.clone(),
    look = ctrl.target.clone(),
    light = $("#lighting").value;
  let open = null, // { scenario, place, incident, drawn, base, times, scale, gates, undo }
    speeds = [1],
    speed = 1,
    flight = null,
    view = null, // key of the chosen camera, until it is moved by hand
    held = null, // speed that it had when the line was taken
    moved = false, // whether an incident has taken the camera from where it was
    busy = false; // while an incident is worked out
  const box = named("div", "", "region", t("Simulación de incidentes"));
  box.id = "incident";

  const wall = menu({ world, at: first, calls: berths.calls(), run, close });

  // The incident, where it is and the cameras
  const dock = named("div", "panel see", "group", t("Incidente")),
    top = make("div", "top"),
    title = make("h2", ""),
    where = named("select", "pick", "", t("Dónde")),
    views = named("div", "seg", "group", t("Cámaras"));
  where.onchange = () => {
    const { scenario, base, times } = open,
      // The ids are numbers in some and text in others.
      id = scenario.asks === "ship" ? where.value : Number(where.value);
    start(scenario, [id], base, times, true);
  };
  // The same on the plan of the next days, with all that comes after
  const inPlan = press("round", "plan", t("Ver en el plan de atraques"), () => {
    const { id, set } = open.incident.plan;
    close();
    berths.attempt(id, set);
  });
  top.append(
    press("round", "back", t("Cambiar la simulación"), () => show("wall")),
    title,
    where,
    views,
    inPlan,
    press("round lamp", "sun", t("De día o de noche"), () => {
      $("#lighting").value = document.body.classList.contains("dark") ? "13" : "23";
    }),
    press("close", "cross", t("Cerrar"), close),
  );

  // What it costs, and the line of time
  const tiles = make("ul", "tiles"),
    share = make("p", "share"),
    now = tile("", "", "at"),
    [past, told] = now.children,
    at = make("small", ""), // the hour, where there is no bar that says it
    pace = tile(),
    controls = make("div", "run"),
    keys = named("div", "keys", "group", t("Reproducción")),
    rates = named("div", "seg", "group", t("Velocidad")),
    line = named("div", "line", "slider", t("Línea de tiempo")),
    phases = make("div", "phases"),
    toggle = press("play", "play", t("Reproducir"), () => play(clock.scale ? 0 : 1));
  now.append(at);
  tiles.append(now, pace);
  keys.append(
    press("", "previous", t("Hito anterior"), () => hop(-1)),
    toggle,
    press("", "following", t("Hito siguiente"), () => hop(1)),
  );
  line.tabIndex = 0;
  line.append(phases, make("i", "knob"));
  controls.append(keys, line, rates);
  dock.append(top, tiles, share, controls);
  box.append(wall.box, dock);
  document.body.append(box);

  // Plays forwards with 1, backwards with -1 and stops with 0. At the end it begins again.
  function play(way) {
    const [a, b] = clock.window;
    if (way > 0 && clock.time >= b) clock.time = a;
    if (way < 0 && clock.time <= a) clock.time = b;
    clock.scale = way * speed;
    pressed();
  }
  // Which buttons are on
  function pressed() {
    const name = clock.scale ? t("Pausa") : t("Reproducir");
    if (toggle.title !== name) {
      toggle.title = toggle.ariaLabel = name;
      toggle.replaceChildren(icon(clock.scale ? "pause" : "play"));
    }
    for (const [i, b] of [...rates.children].entries())
      b.setAttribute("aria-pressed", speeds[i] === speed);
  }
  // Goes to an hour of the incident
  function seek(time) {
    const [a, b] = clock.window;
    clock.time = Math.min(b, Math.max(a, time));
  }
  // To the next milestone with 1 and to the one before with -1. While it plays, one that has just gone
  // by does not count.
  function hop(way) {
    const list = open.incident.marks.map(([h]) => h),
      to =
        way > 0
          ? list.find((h) => h > clock.time + 0.5)
          : list.findLast((h) => h < clock.time - (clock.scale ? 2 * speed : 0.5));
    seek(to ?? clock.window[way > 0 ? 1 : 0]);
  }
  // Shows the menu or the line of time.
  function show(which) {
    box.dataset.show = which;
    if (which === "wall") {
      if (open) play(0);
      wall.focus();
    } else line.focus({ focusVisible: false });
    fit();
  }
  // Sees what has been chosen, which with the calls of the connector is on their plan.
  async function run({ scenario, ids, base, times, planned }) {
    if (busy) return;
    if (planned) {
      close();
      berths.attempt(ids[0], { [scenario.key === "late" ? "late" : "down"]: times.long });
    } else if (await start(scenario, ids, base, times)) show("line");
  }
  // Works out an incident at some places, or at the first one that can have it, from the hour `base` on
  // and goes there. With `again` it is the open one at another place. Gives false when it cannot be.
  async function start(scenario, ids, base, times, again = false) {
    let place, incident;
    busy = true;
    box.classList.add("loading");
    // It is worked out with the terminal as it always is.
    open?.undo?.();
    for (place of again ? ids : placesOf(world, { key: scenario.key, ids, base })) {
      // A frame for the ring to be seen, and between one place and the next
      await new Promise((ready) => requestAnimationFrame(() => setTimeout(ready)));
      if (!box.isConnected) return false;
      incident = scenario.make(world, place, base, {
        ids: place === ids[0] ? ids : [place],
        ...times,
      });
      if (incident) break;
    }
    busy = false;
    box.classList.remove("loading");
    if (!incident) {
      notice(t("Aquí no se puede ver. Prueba en otro sitio o a otra hora."));
      if (open) open.undo = open.incident.starts?.();
      if (again) {
        where.selectedOptions[0].remove();
        where.value = open.place;
      }
      return false;
    }
    // At another place of the same incident it goes on from the same moment.
    const moment = again ? clock.time - open.incident.at : -lead;
    // The ships have in the list the hour of the plan.
    const { list } = scenario.places(
      world,
      scenario.asks === "ship" ? incident.at - 6 * 3600 : base,
    );
    open?.drawn.close();
    speeds = speedsOf(incident);
    if (!speeds.includes(speed) || !again) speed = speeds[speeds[1] === 60 ? 2 : 0];
    const scale = again ? clock.scale : still.matches ? 0 : speed;
    open = {
      ...{ scenario, place, incident, base, times, drawn: stage(incident) },
      ...{ scale: scaleOf(incident), undo: incident.starts?.() },
      gates: stationsAt(world, incident.stops, incident.delay),
    };
    const { window } = incident;
    Object.assign(clock, { live: false, incident: true, scale, window });
    seek(incident.at + moment);
    title.textContent = scenario.title();
    if (!again) where.replaceChildren(...list.map((p) => new Option(p.name, p.id)));
    where.value = place;
    where.hidden = ids.length > 1;
    tiles.replaceChildren(now, ...incident.effect(incident.at).map(() => tile()), pace);
    pace.title = incident.scope;
    answer(share, recover(world, incident.stops, incident.delay));
    inPlan.hidden = !incident.plan;
    rates.replaceChildren(
      ...speeds.map((n) => {
        const button = press("", "", "", () => {
          speed = n;
          play(Math.sign(clock.scale));
        });
        button.textContent = `${n}×`;
        return button;
      }),
    );
    write();
    pressed();
    see((again && view) || incident.views[0].key, !again);
    return true;
  }
  // What does not change in the panel of the open incident: its phases and its cameras
  function write() {
    const { incident, scale } = open,
      { at: zero, window, phases: list } = incident;
    phases.replaceChildren(
      ...list.map(([key, begins], i) => {
        const name = incident.names?.[key] ?? (key === "normal" && incident.ends),
          e = make("span", key, name || phaseNames[key]);
        e.style.flex = `${scale.share(list[i + 1]?.[1] ?? window[1]) - scale.share(begins)} 1 0`;
        return e;
      }),
    );
    views.replaceChildren(
      ...incident.views.map(({ key, name, icon: picture }) => {
        const button = press("", picture, name, () => see(key));
        button.append(make("span", "", name));
        button.dataset.view = key;
        return button;
      }),
    );
    line.setAttribute("aria-valuemin", Math.round(window[0] - zero));
    line.setAttribute("aria-valuemax", Math.round(window[1] - zero));
    settle();
  }
  // Leaves out the names of the phases that do not fit.
  function settle() {
    for (const e of phases.children) {
      e.classList.remove("tight");
      e.classList.toggle("tight", e.scrollWidth > e.clientWidth);
    }
  }
  let tall = 1; // how much higher than wide is what is seen of the scene, from 1 to 2
  // The scene of an incident is in the middle of what its panel leaves in sight. On a tall screen the same
  // has to fit in less width: the camera opens a little and goes a little farther.
  function fit() {
    const low = open && box.dataset.show === "line" ? innerHeight - dock.offsetTop : 0;
    tall = low ? Math.min(2, Math.max(1, (1.3 * (innerHeight - low)) / innerWidth)) : 1;
    cam.zoom = tall ** -0.65;
    cam.setViewOffset(innerWidth, innerHeight, 0, low / 2, innerWidth, innerHeight);
    if (open) settle();
  }
  // Goes to one of the cameras of the incident, at once with `now`.
  function see(key, now) {
    const next = open.incident.views.find((v) => v.key === key) ?? open.incident.views[0];
    view = next.key;
    moved = true;
    for (const b of views.children) b.setAttribute("aria-pressed", b.dataset.view === view);
    flight = {
      next,
      start: performance.now(),
      long: now || still.matches ? 0 : 1100,
      eye: cam.position.clone(),
      look: ctrl.target.clone(),
    };
  }
  // Moves the camera of a frame, in a flight or tied to something.
  const goal = V(0, 0, 0),
    place = V(0, 0, 0);
  function fly(time) {
    const next = flight?.next ?? open.incident.views.find((v) => v.key === view);
    if (!flight && !next?.tied) return;
    const to = next.at(time),
      far = next.tied && !next.afar ? 1 : tall ** 0.35,
      f = flight?.long ? Math.min(1, (performance.now() - flight.start) / flight.long) : 1,
      k = f * f * (3 - 2 * f);
    goal.set(...to.look);
    place
      .set(...to.eye)
      .sub(goal)
      .multiplyScalar(far)
      .add(goal);
    ctrl.target.copy(flight?.look ?? goal).lerp(goal, k);
    cam.position.copy(flight?.eye ?? place).lerp(place, k);
    if (f === 1) flight = null;
  }
  // Whoever moves the camera by hand leaves the chosen one.
  function loose() {
    flight = view = null;
    for (const b of views.children) b.setAttribute("aria-pressed", false);
  }
  ctrl.addEventListener("start", loose);

  // The line can be taken by any of its points, and it goes on at its speed when it is let go.
  const pull = (e) => {
    const { left, width } = line.getBoundingClientRect();
    seek(open.scale.hour(Math.min(1, Math.max(0, (e.clientX - left) / width))));
  };
  line.onpointerdown = (e) => {
    if (e.button) return;
    line.setPointerCapture(e.pointerId);
    held = clock.scale;
    clock.scale = 0;
    pull(e);
  };
  line.onpointermove = (e) => held !== null && pull(e);
  line.onpointerup = line.onpointercancel = () => {
    if (held === null) return;
    clock.scale = held;
    held = null;
  };
  // Again the same way it goes to the next speed, as in the video editors.
  const faster = (way) => {
    if (Math.sign(clock.scale) === way) speed = speeds[speeds.indexOf(speed) + 1] ?? speed;
    play(way);
  };
  const does = {
    " ": () => play(clock.scale ? 0 : 1),
    ArrowLeft: () => seek(clock.time - 5),
    ArrowRight: () => seek(clock.time + 5),
    Home: () => seek(clock.window[0]),
    End: () => seek(clock.window[1]),
    PageUp: () => hop(-1),
    PageDown: () => hop(1),
    j: () => faster(-1),
    k: () => play(0),
    l: () => faster(1),
  };
  // Before the rest of the page, whose Escape and arrows are other things
  function key(e) {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.type === "number") return;
    if (e.key === "Escape") {
      if (box.dataset.show === "wall") close();
      else show("wall");
    } else {
      const action = does[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!action || box.dataset.show === "wall" || e.target.tagName === "SELECT") return;
      if (e.key === " " && e.target.tagName === "BUTTON") return;
      action();
    }
    e.preventDefault();
    e.stopPropagation();
  }
  // Any other button of the bar closes it first, and its own one only does that.
  const bar = $("header"),
    own = $("#simulate"),
    other = (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      close();
      if (button === own) e.stopPropagation();
    };
  bar.addEventListener("click", other, true);
  own.setAttribute("aria-expanded", "true");
  addEventListener("keydown", key, true);
  addEventListener("resize", fit);
  document.body.classList.add("simulating");
  show("wall");

  // Leaves it all as it was, at the present hour.
  function close() {
    wall.quit();
    bar.removeEventListener("click", other, true);
    own.setAttribute("aria-expanded", "false");
    removeEventListener("keydown", key, true);
    removeEventListener("resize", fit);
    ctrl.removeEventListener("start", loose);
    open?.drawn.close();
    open?.undo?.();
    open = null;
    box.remove();
    document.body.classList.remove("simulating");
    $("#lighting").value = light;
    Object.assign(clock, { live: true, scale: 1, window: null, incident: false });
    cam.zoom = 1;
    if (moved) {
      cam.position.copy(eye);
      ctrl.target.copy(look);
    }
    r.shadowMap.needsUpdate = true;
    leave();
    from?.focus?.();
  }
  const lanes = []; // those of the scene
  return {
    lane(i, time, own) {
      lanes[i] = own;
      return open?.incident.lane?.(i, time, own);
    },
    station: (j, time) => open?.gates(j, time),
    hour: (time) => open?.incident.hour?.(time),
    boom: (i, time) => open?.incident.boom?.(i, time) ?? 0,
    loose,
    get tied() {
      return Boolean(flight || open?.incident.views.find((v) => v.key === view)?.tied);
    },
    // Runs on every frame, with the hour of the scene
    frame(time) {
      if (!open) return;
      const { incident, drawn } = open,
        [a, b] = clock.window;
      if (time === (clock.scale > 0 ? b : clock.scale < 0 ? a : null)) play(0);
      const s = time - incident.at,
        done = `${(100 * open.scale.share(time)).toFixed(3)}%`,
        words = incident.marks.findLast(([h]) => h <= time + 0.01)?.[1] ?? t("Trabajo normal"),
        value = String(Math.round(s)),
        today = midnight(serverNow()) === midnight(time),
        name = `${today ? "" : `${day.format(time * 1000).replace(",", "")}, `}${hour.format(time * 1000)}`;
      if (line.style.getPropertyValue("--done") !== done) line.style.setProperty("--done", done);
      text(past, since(s));
      text(told, words);
      text(at, name);
      text($("#timeHour"), name);
      if (line.getAttribute("aria-valuenow") !== value) {
        line.setAttribute("aria-valuenow", value);
        line.setAttribute("aria-valuetext", `${since(s)}, ${words}`);
      }
      for (const [i, [n, what]] of incident.effect(time).entries()) {
        const item = tiles.children[i + 1];
        text(item.firstChild, String(n));
        text(item.lastChild, what);
        item.classList.toggle("zero", !n);
      }
      // Against the same hour without the incident
      const [without, within] = incident.rate(time).map(Math.round);
      text(pace.firstChild, String(within));
      text(pace.lastChild, t("de {n} mov. por hora", { n: without }));
      drawn.frame(time, Math.max(1, Math.abs(clock.scale)), lanes);
      fly(time);
    },
  };
}
