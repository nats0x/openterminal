// The load of a call on its ship: what comes off, what goes on, by which crane and when. The ship is
// in the open sea as it arrives and as it leaves, and at its quay in between.
import { locale, t } from "../i18n/index.js";
import { colors, lines } from "../model/sim.js";
import { bayText, sizeOf } from "../model/sizes.js";
import { craneAt, hoistAt, stateOf, stowPlan } from "../model/stow.js";
import { cargoScene as view } from "../scene/cargo.js";
import { fleets } from "../scene/ships.js";
import { zone } from "../scene/stage.js";
import { serverNow } from "./clock.js";
import { $, all, make, text } from "./dom.js";
import { kind, tone, unit } from "./moves.js";
import { profile } from "./profile.js";

const stays = 0xdde3e5,
  // Told apart at a glance, also side by side
  teams = [0xe2622b, 0x1f6fae, 0x0f8f80, 0xd79a18, 0x7a4fc0, 0xc23a6b, 0x5d8a2a, 0x3b4a9c],
  // A colour given as a number, as CSS text
  hex = (c) => `#${c.toString(16).padStart(6, "0")}`,
  still = matchMedia("(prefers-reduced-motion: reduce)"),
  seconds = 24, // to play the whole stay
  trip = 1.5; // and each trip of a crane that is seen meanwhile
const clock = new Intl.DateTimeFormat(locale, {
  ...{ timeZone: zone, weekday: "short", day: "numeric" },
  ...{ hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
});

// The view of the load in #cargo. Returns open(), for a simulated call of callsBetween(), and
// frame(), which animate() calls on every frame.
export function cargo() {
  const box = $("#cargo"),
    range = $("#cargoAt");
  let call = null,
    plan,
    by = "line",
    bay = "",
    picked = null,
    at = 0, // moment of the stay, from the arrival to the departure
    live = false, // it is the present one
    playing = false,
    sailing, // in the open sea, and not at the quay
    mist, // from 0 to 1, of the bank of fog between both
    flying = new Set(), // containers that a crane has already taken
    last = 0,
    told = "", // moves done by each crane when it was last drawn
    from; // what had the focus before
  // Day and hour of a moment of the stay, from 0 to 1
  const when = (u) => clock.format((call.etb + u * (call.etd - call.etb)) * 1000),
    // The present as a moment of the stay: under 0 before it berths and over 1 once it has left
    present = () => (serverNow() - call.etb) / (call.etd - call.etb);

  // How a container looks, on board or on its way
  function coat(cell, coming) {
    const carrier = coming ? cell.next : cell.line;
    if (by === "line") return { line: carrier, color: undefined };
    if (cell.crane === undefined) return { color: stays };
    return {
      color:
        by === "crane"
          ? teams[call.cranes.indexOf(cell.crane) % 8]
          : tone(coming ? "Carga" : "Descarga"),
    };
  }
  // How a cell is painted at the moment `at`: its colour or its carrier, an outline for one that is
  // still to come, and nothing for the one that a crane carries. For every cell on each draw().
  function look(cell) {
    const state = stateOf(cell, at),
      coming = state === "on" || state === "due";
    if (state === "due")
      return { empty: true, color: by === "line" ? colors[cell.next] : coat(cell, true).color };
    return flying.has(cell) ? {} : coat(cell, coming);
  }
  const ship = profile($("#cargoBays"), (value) => {
    picked = null;
    isolate(value);
    draw();
  });
  // Paints the ship, its profile, the key and the cranes at the moment `at`. It goes several times
  // through all the cells, about 1,400 in a ship of 228 m and 6,800 in one of 400. It runs on every
  // frame while it plays, and if not only when something changes.
  function draw() {
    const u = at,
      now = plan.cranes.map((c) => craneAt(c, u));
    flying = new Set(now.filter((c) => u > 0 && !c.loading).map((c) => c.cell));
    view.paint(plan.cells, look, picked, u);
    ship.draw(
      (cell) => {
        const { color, line, empty } = look(cell),
          c = line === undefined ? color : colors[line];
        return { color: typeof c === "number" ? hex(c) : c, empty };
      },
      now.filter((c) => u > 0 && c.done < c.total).map((c) => c.cell.x),
      bay && plan.cells.find((c) => c.bay === bay).x + 6.1,
      hex(fleets[call.ship.line].hull),
      getComputedStyle(box).getPropertyValue("--accent"),
    );
    text($("#cargoWhen"), when(u));
    $("#cargoNow").hidden = !(present() > 0 && present() < 1);
    // Cells that are now in a state of stateOf()
    const count = (want) => plan.cells.filter((c) => stateOf(c, u) === want).length,
      { length } = plan.cells.filter((c) => c.off !== undefined);
    const key = {
      move: [
        [kind("Descarga"), t("Por descargar"), count("off")],
        [kind("Carga"), t("Cargados"), t("{n} de {total}", { n: count("on"), total: length })],
        [dot(stays), t("Siguen a bordo"), count("stay")],
      ],
      line: lines
        .map((name, i) => {
          const own = plan.cells.filter((c) => {
            const s = stateOf(c, u);
            return s !== "due" && (s === "on" ? c.next : c.line) === i;
          });
          return [dot(colors[i]), name, own.length];
        })
        .filter(([, , n]) => n),
      crane: [],
    }[by];
    $("#cargoKey").replaceChildren(
      ...key.map(([mark, name, n]) =>
        row([mark, make("span", "", name), make("b", "", String(n))]),
      ),
    );
    // Each crane with its bay and its moves done
    $("#cargoCranes").replaceChildren(
      ...plan.cranes.map((c, i) => {
        const { done, total, cell, loading } = now[i],
          bar = make("i", ""),
          at = !done
            ? t("Empieza en la bahía {bay}", { bay: cell.bay })
            : done === total
              ? t("Ha terminado")
              : loading
                ? t("Carga la bahía {bay}", { bay: cell.bay })
                : t("Descarga la bahía {bay}", { bay: cell.bay });
        bar.style.setProperty("--part", done / total);
        const li = row([
          make("b", "", `STS ${c.id}`),
          make("span", "", at),
          make("small", "", `${done} / ${total}`),
          bar,
        ]);
        li.style.setProperty("--tone", by === "crane" ? hex(teams[i % 8]) : "var(--ink)");
        return li;
      }),
    );
    tell();
  }
  // Mark for the key of a colour given as a number
  const dot = (color) => {
    const e = make("i", "dot");
    e.style.background = hex(color);
    return e;
  };
  // Item of a list with those pieces in it
  const row = (parts) => {
    const li = make("li", "");
    li.append(...parts);
    return li;
  };
  // What the chosen container does in this call, with its crane and its hour. Hidden without one.
  function tell() {
    const out = $("#cargoBox");
    out.hidden = !picked;
    if (!picked) return;
    const c = picked,
      gone = ["on", "due"].includes(stateOf(c, at)),
      type = c.off === undefined ? null : gone ? "Carga" : "Descarga",
      place = t("Bahía {bay}, fila {row}, nivel {tier}", { ...c, bay: bayText(c.bay, c.feet) });
    const mark = type ? kind(type) : dot(stays),
      does = make(
        "p",
        "",
        type
          ? gone
            ? t("Lo carga la STS {id}, {when}", { id: c.crane, when: when(c.on) })
            : t("Lo descarga la STS {id}, {when}", { id: c.crane, when: when(c.off) })
          : t("Sigue a bordo"),
      );
    out.replaceChildren(
      mark,
      unit(place, lines[gone ? c.next : c.line], "b", sizeOf(c.feet, c.feet === 20)),
      does,
    );
  }
  // Starts or stops the playing. frame() is what moves the time.
  const play = (on) => {
    playing = on;
    text($("#cargoPlay"), on ? t("Pausa") : t("Reproducir"));
  };
  // Goes to a moment of the stay, from 0 to 1, and stays there unless it is to follow the present.
  const jump = (u, follow = false) => {
    play(false);
    live = follow;
    range.value = at = Math.max(0, Math.min(1, u));
    draw();
  };
  // Takes the ship to the open sea or to its quay, as the moment asks, inside a bank of fog that
  // comes and goes. For every frame, dt seconds after the last one.
  function voyage(dt) {
    const sea = at <= 0 || at >= 1,
      before = mist;
    mist = sea === sailing ? Math.max(0, mist - dt / 0.7) : Math.min(1, mist + dt / 0.25);
    if (sea !== sailing && (mist === 1 || still.matches)) {
      sailing = sea;
      view.sail(sea);
    }
    if (still.matches) mist = 0;
    if (mist !== before) $("#cargoView").style.opacity = mist;
  }
  // Cuts the ship at a bay and takes the camera there, or puts it together with an empty text. Call
  // draw() afterwards, because the cells that are seen change.
  const isolate = (value) => {
    if (value !== bay) view.bay(plan.cells.find((c) => c.bay === value)?.x ?? null);
    bay = value;
    for (const b of all("[data-bay]")) b.ariaPressed = String(b.dataset.bay === bay);
  };
  // Frees the scene of the ship and goes back to the terminal, with the focus where it was
  function close() {
    play(false);
    view.close();
    call = null;
    box.hidden = true;
    document.body.classList.remove("stowing");
    from?.focus();
  }
  $("#cargoClose").onclick = close;
  // Dragging the bar also stops the playing.
  range.oninput = () => jump(Number(range.value));
  // As it arrives,
  $("#cargoIn").onclick = () => jump(0);
  // as it is now
  $("#cargoNow").onclick = () => jump(present(), true);
  // and as it leaves
  $("#cargoOut").onclick = () => jump(1);
  // Plays or pauses. At the end it starts again from the arrival.
  $("#cargoPlay").onclick = () => {
    if (!playing && at >= 1) at = 0;
    live = false;
    play(!playing);
  };
  for (const b of all("[data-by]"))
    b.onclick = () => {
      // Paints by movement, by carrier or by crane
      by = b.dataset.by;
      for (const o of all("[data-by]")) o.ariaPressed = String(o === b);
      draw();
    };
  // A press that does not turn the ship chooses a container and cuts the ship at its bay.
  let down = null;
  // Where the press begins, to tell a click from a turn of the ship
  $("#cargoView").onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
  };
  // Within 5 pixels it is a click. On no container it puts the ship together again.
  $("#cargoView").onpointerup = (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    picked = view.pick(e.clientX, e.clientY);
    isolate(picked?.bay ?? "");
    draw();
  };
  // Before any other listener, so that Escape closes this view and not the panels behind it
  addEventListener(
    "keydown",
    (e) => {
      if (!call || e.key !== "Escape") return;
      e.stopImmediatePropagation();
      close();
    },
    true,
  );
  return {
    open(c) {
      // First what may fail, so that a frame never finds a call without its plan.
      plan = stowPlan(c.ship, c.visit, c.places, c.cranes);
      call = c;
      from = document.activeElement;
      picked = null;
      bay = "";
      text($("#cargoName"), `${c.visit}, ${c.ship.vessel}`);
      live = false;
      range.value = at = present() < 1 ? 0 : 1;
      document.body.classList.add("stowing");
      box.hidden = false;
      ship.open(c.ship.design, plan.cells);
      view.open($("#cargoView"), c.ship, fleets[c.ship.line], plan.cells, plan.cranes);
      sailing = true;
      view.sail(true);
      $("#cargoView").style.opacity = mist = 0;
      draw();
      $("#cargoClose").focus();
    },
    // Draws the ship instead of the terminal. False when it is not on show.
    frame(now) {
      if (!call) return false;
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      if (playing) at = Math.min(1, at + dt / seconds);
      else if (live) at = Math.min(1, present());
      const turns = plan.cranes.map((c) => craneAt(c, at)),
        steps = turns.map((c) => c.done).join();
      if (playing || live) range.value = at;
      if (playing || (live && steps !== told)) draw();
      if (at >= 1) {
        live = false;
        if (playing) play(false);
      }
      told = steps;
      voyage(dt);
      view.work(
        plan.cranes.map((c, i) => {
          const job = hoistAt(c, at, playing ? Math.ceil((c.steps.length * trip) / seconds) : 1),
            busy = at > 0 && turns[i].done < turns[i].total;
          return { ...job, busy, look: coat(job.cell, job.on) };
        }),
        dt,
      );
      view.frame(now);
      return true;
    },
  };
}
