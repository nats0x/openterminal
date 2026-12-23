// The load of a call on its ship: what comes off, what goes on, by which crane and when.
import { locale, t } from "../i18n/index.js";
import { colors, lines } from "../model/sim.js";
import { craneAt, stateOf, stowPlan } from "../model/stow.js";
import { cargoScene as view } from "../scene/cargo.js";
import { fleets } from "../scene/ships.js";
import { zone } from "../scene/stage.js";
import { $, all, make, text } from "./dom.js";
import { kind, tone, unit } from "./moves.js";

const stays = 0x97a3ab,
  // Told apart at a glance, also side by side
  teams = [0xe2622b, 0x1f6fae, 0x0f8f80, 0xd79a18, 0x7a4fc0, 0xc23a6b, 0x5d8a2a, 0x3b4a9c],
  hex = (c) => `#${c.toString(16).padStart(6, "0")}`,
  seconds = 14; // to play the whole stay
const clock = new Intl.DateTimeFormat(locale, {
  ...{ timeZone: zone, weekday: "short", day: "numeric" },
  ...{ hour: "2-digit", minute: "2-digit", hourCycle: "h23" },
});

export function cargo() {
  const box = $("#cargo"),
    range = $("#cargoAt");
  let call = null,
    plan,
    by = "move",
    bay = "",
    picked = null,
    playing = false,
    last = 0,
    from; // what had the focus before
  const when = (u) => clock.format((call.etb + u * (call.etd - call.etb)) * 1000);

  function look(cell) {
    const u = Number(range.value),
      state = stateOf(cell, u),
      moves = state === "off" ? "Descarga" : state === "stay" ? null : "Carga",
      carrier = state === "on" || state === "due" ? cell.next : cell.line,
      team = cell.crane === undefined ? stays : teams[call.cranes.indexOf(cell.crane) % 8];
    const color = { move: moves ? tone(moves) : stays, line: colors[carrier], crane: team }[by];
    return { color, hint: state === "due" || (bay !== "" && cell.bay !== bay) };
  }
  function draw() {
    const u = Number(range.value);
    view.paint(plan.cells, look, picked);
    text($("#cargoWhen"), when(u));
    const now = plan.cranes.map((c) => craneAt(c, u));
    view.cranesAt(now.map((c) => (u > 0 && c.done < c.total ? c.cell.x : null)));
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
  const dot = (color) => {
    const e = make("i", "dot");
    e.style.background = hex(color);
    return e;
  };
  const row = (parts) => {
    const li = make("li", "");
    li.append(...parts);
    return li;
  };
  function tell() {
    const out = $("#cargoBox");
    out.hidden = !picked;
    if (!picked) return;
    const c = picked,
      gone = ["on", "due"].includes(stateOf(c, Number(range.value))),
      type = c.off === undefined ? null : gone ? "Carga" : "Descarga",
      place = t("Bahía {bay}, fila {row}, nivel {tier}", c);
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
    out.replaceChildren(mark, unit(place, lines[gone ? c.next : c.line]), does);
  }
  const play = (on) => {
    playing = on;
    text($("#cargoPlay"), on ? t("Pausa") : t("Reproducir"));
  };
  const jump = (u) => {
    play(false);
    range.value = u;
    draw();
  };
  const isolate = (value) => {
    bay = $("#cargoBay").value = value;
  };
  function close() {
    play(false);
    view.close();
    call = null;
    box.hidden = true;
    document.body.classList.remove("stowing");
    from?.focus();
  }
  $("#cargoClose").onclick = close;
  range.oninput = () => jump(range.value);
  $("#cargoIn").onclick = () => jump(0);
  $("#cargoOut").onclick = () => jump(1);
  $("#cargoPlay").onclick = () => {
    if (!playing && Number(range.value) >= 1) range.value = 0;
    play(!playing);
  };
  $("#cargoBay").onchange = (e) => {
    isolate(e.target.value);
    picked = null;
    draw();
  };
  for (const b of all("[data-by]"))
    b.onclick = () => {
      by = b.dataset.by;
      for (const o of all("[data-by]")) o.ariaPressed = String(o === b);
      draw();
    };
  // A press that does not turn the ship chooses a container and leaves its bay alone.
  let down = null;
  $("#cargoView").onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
  };
  $("#cargoView").onpointerup = (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    picked = view.pick(e.clientX, e.clientY);
    isolate(picked?.bay ?? "");
    draw();
  };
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
      call = c;
      from = document.activeElement;
      plan = stowPlan(c.ship, c.visit, c.moves.in, c.cranes);
      picked = null;
      const bays = [...new Set(plan.cells.map((o) => o.bay))].sort();
      $("#cargoBay").replaceChildren(...["", ...bays].map((v) => new Option(v || t("Todas"), v)));
      isolate("");
      text($("#cargoName"), `${c.visit}, ${c.ship.vessel}`);
      range.value = Math.max(0, Math.min(1, (Date.now() / 1000 - c.etb) / (c.etd - c.etb)));
      document.body.classList.add("stowing");
      box.hidden = false;
      view.open($("#cargoView"), c.ship.design, fleets[c.ship.line], plan.cells, plan.cranes);
      draw();
      $("#cargoClose").focus();
    },
    // Draws the ship instead of the terminal. False when it is not on show.
    frame(now) {
      if (!call) return false;
      const dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      if (playing) {
        range.value = Math.min(1, Number(range.value) + dt / seconds);
        if (Number(range.value) >= 1) play(false);
        draw();
      }
      view.frame();
      return true;
    },
  };
}
