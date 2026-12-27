import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { density, kinds, maxWindow, movements, search, toCsv } from "../model/history.ts";
import { G, port, traffic } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { clock, serverNow } from "./clock.js";
import { connected } from "./connector.js";
import { $, all, make, notice, text } from "./dom.js";
import { kind, route, tone, unit } from "./moves.js";

const shown = 300;
const stamp = new Intl.DateTimeFormat(locale, {
  timeZone: zone,
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const week = 7 * 24 * 3600;
// When the plan of this browser was saved, in UTC seconds, or 0 if it never was. No simulated
// movement is told from before it.
const since = () => {
  try {
    return Number(localStorage.getItem("ot3d.since")) || 0;
  } catch {
    return 0; // storage blocked by the browser
  }
};
// Hour of the terminal as the fields write it, and back. The second turn is for the hours next to
// a change of the clocks.
const wall = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    dateStyle: "short",
    timeStyle: "short",
  }),
  // UTC seconds as the text of a datetime-local field
  local = (t) => wall.format(t * 1000).replace(" ", "T");
// From the text of a field to UTC seconds
function instant(text) {
  const utc = Date.parse(`${text}Z`),
    // Milliseconds that the terminal is ahead of UTC at t, also in ms
    off = (t) => Date.parse(`${local(t / 1000)}Z`) - Math.floor(t / 60000) * 60000;
  return (utc - off(utc - off(utc))) / 1000;
}

// The panel of the history and the bar of the replay. Returns what main.js needs to start and stop
// a replay, to open the panel and to run on every frame. `onReplay` runs as each replay starts.
export function history({ onReplay }) {
  let log = [],
    rows = [],
    range = [0, 0],
    seen = 0, // when it was read
    asked = 0; // times that the connector was asked, to know the last one
  for (const k of kinds) $("#logKind").add(new Option(t(k), k));
  if (connected) $("#logKind").add(new Option("TOS", "TOS"));

  // Reads a window, in UTC seconds, cut to its last 24 hours, to a week ago and to the present. If
  // nothing is left it only says so. What is simulated shows at once, and what the TOS sent is
  // added when it comes.
  function load(from, to) {
    const now = serverNow(),
      // What the TOS sent does not depend on the plan of this browser.
      first = connected ? now - week : Math.max(now - week, since());
    let [a, b] = [Math.max(from, first), Math.min(to, now)];
    if (!(b > a)) {
      const date = stamp.format(first * 1000);
      return notice(
        first > now - week
          ? t("Con este plano hay histórico desde el {date}.", { date })
          : t("Hay histórico desde el {date}.", { date }),
      );
    }
    if (b - a > maxWindow) {
      a = b - maxWindow;
      notice(t("La franja máxima es de 24 horas."));
    }
    range = [a, b];
    seen = now;
    $("#logFrom").value = local(a);
    $("#logTo").value = local(b);
    log = movements(G, traffic, Math.max(a, since()), b, port);
    addOrders(a, b);
    show();
  }
  // Orders recorded by the local TOS connector, when the viewer runs on it.
  async function addOrders(a, b) {
    if (!connected) return;
    const turn = ++asked;
    try {
      const res = await fetch(`/api/history?from=${a}&to=${b}`, {
        headers: { "x-quay-client": "viewer" },
      });
      if (!res.ok) throw Error();
      const { orders } = await res.json();
      if (turn !== asked || !orders.length) return;
      const own = orders.map((o) => ({
        ...o,
        text: o.text.split(", ").map(phrase).join(", "),
        from: phrase(o.from),
        to: phrase(o.to),
      }));
      log = [...log, ...own].sort((p, q) => p.t - q.t);
      show();
    } catch {
      if (turn === asked) notice(t("No se puede leer el histórico del TOS."));
    }
  }
  // Filters what has been read and draws its last 300 rows, on every key of the search. The summary
  // and the chart are of the whole window, whatever the filter says.
  function show() {
    rows = search(log, $("#logQuery").value, $("#logKind").value);
    const body = $("#logRows"),
      // With a plan that somebody has put in the middle of the range, only since then
      hours = Math.max(0, range[1] - Math.max(range[0], since())) / 3600 || 1;
    body.replaceChildren();
    for (const e of rows.slice(-shown).reverse()) {
      const row = body.insertRow();
      row.tabIndex = 0;
      const what = make("div", "what");
      what.append(kind(e.kind), make("span", "", e.text));
      for (const [name, v] of [
        [t("Hora"), stamp.format(e.t * 1000)],
        [t("Movimiento"), what],
        [t("Contenedor"), unit(e.unit, e.operator, "b", e.size)],
        [t("Equipo"), e.equipment],
        [t("Recorrido"), route({ type: e.kind, from: e.from, to: e.to })],
      ]) {
        const cell = row.insertCell();
        cell.dataset.field = name;
        cell.append(v);
      }
      row.title = t("Ver este momento en 3D");
      // Twelve seconds before, to see it happen
      row.onclick = () => replay(e.t - 12);
      // The same with the keyboard
      row.onkeydown = (k) => k.key === "Enter" && replay(e.t - 12);
    }
    // Movements of a kind in the whole window, whatever the filter says
    const count = (k) => log.filter((e) => e.kind === k).length;
    text(
      $("#logSummary"),
      t("{n} movimientos, {rate} por hora en muelle, {gate} pasos de puerta", {
        n: log.length,
        rate: ((count("Descarga") + count("Carga")) / hours).toFixed(0),
        gate: count("Puerta"),
      }) + (G.rail ? `, ${t("{n} de tren", { n: count("Tren") })}` : ""),
    );
    text(
      $("#logCount"),
      rows.length > shown
        ? t("Se muestran los {shown} más recientes de {n}, y el CSV los lleva todos.", {
            shown,
            n: rows.length,
          })
        : t("{n} resultados", { n: rows.length }),
    );
    $("#logCsv").disabled = !rows.length;
    draw($("#logChart"), 34);
  }
  // Chart of the window, `height` pixels tall, with the kinds one on top of the other. What comes
  // from the TOS stays out, because it is not one of `kinds`.
  function draw(canvas, height) {
    const w = canvas.clientWidth || 600,
      k = Math.min(2, devicePixelRatio),
      g = canvas.getContext("2d");
    canvas.width = w * k;
    canvas.height = height * k;
    canvas.oncontextrestored = () => draw(canvas, height); // blank after losing the graphics card
    g.scale(k, k);
    const slices = Math.max(12, Math.floor(w / 9)),
      table = density(
        log.filter((e) => kinds.includes(e.kind)),
        ...range,
        slices,
      ),
      totals = Array.from({ length: slices }, (_, i) =>
        kinds.reduce((s, n) => s + table.get(n)[i], 0),
      ),
      top = Math.max(1, ...totals);
    for (let i = 0; i < slices; i++) {
      let y = height;
      for (const n of kinds) {
        const h = (table.get(n)[i] / top) * (height - 2);
        g.fillStyle = tone(n);
        g.fillRect((i * w) / slices, y - h, w / slices - 1.5, h);
        y -= h;
      }
    }
  }
  // Moves the scene to a moment of a window, in UTC seconds, and plays on from there. With a title,
  // the window belongs to the berth plan and has no log.
  function replay(at, window = range, title = "") {
    const time = Math.min(window[1] - 1, Math.max(window[0], at));
    Object.assign(clock, { time, live: false, scale: Number($("#speed").value) || 1 });
    clock.window = [...window];
    text($("#replayTitle"), title || t("Histórico"));
    $("#replayChart").hidden = Boolean(title);
    $("#replay").hidden = false;
    document.body.classList.add("replaying");
    $("#replayAt").min = window[0];
    $("#replayAt").max = window[1];
    text($("#replayPlay"), t("Pausa"));
    if (!title) draw($("#replayChart"), 22);
    onReplay();
  }
  // Ends the replay: the scene goes back to the present, at its normal speed.
  function live() {
    Object.assign(clock, { live: true, scale: 1, window: null });
    $("#speed").value = "1";
    $("#replay").hidden = true;
    document.body.classList.remove("replaying");
  }
  // The end that somebody has just changed stays, and the other one follows it.
  const typed = ({ target }) => {
    const texts = [$("#logFrom"), $("#logTo")].map((e) => e.value);
    if (!texts.every(Boolean)) return;
    let [a, b] = texts.map(instant);
    if (b <= a || b - a > maxWindow) {
      if (target === $("#logFrom")) b = a + maxWindow;
      else a = b - maxWindow;
    }
    load(a, b);
  };
  $("#logFrom").onchange = typed;
  $("#logTo").onchange = typed;
  for (const b of all("[data-hours]"))
    b.onclick = () => {
      // The last hours, as many as the button says
      const now = serverNow();
      load(now - Number(b.dataset.hours) * 3600, now);
    };
  $("#logQuery").oninput = show;
  $("#logKind").onchange = show;
  // All the window, from its start
  $("#logReplay").onclick = () => replay(range[0]);
  // Downloads all that passes the filter, not only the 300 in sight. The address is freed later, so
  // that the download has already begun.
  $("#logCsv").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = t("OpenTerminal-historico.csv");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // The next frame shows that moment, also in pause.
  $("#replayAt").oninput = (e) => {
    clock.time = Number(e.target.value);
  };
  // A pause is a scale of 0. It goes on at the speed of #speed and, after the end, from the start.
  $("#replayPlay").onclick = () => {
    if (!clock.scale && clock.time >= clock.window[1]) clock.time = clock.window[0]; // again
    clock.scale = clock.scale ? 0 : Number($("#speed").value) || 1;
    text($("#replayPlay"), clock.scale ? t("Pausa") : t("Seguir"));
  };
  $("#replayLive").onclick = live;
  return {
    replay,
    live,
    // When the panel opens. What was read less than an hour ago stays, and if not it reads the last
    // hour.
    open() {
      const now = serverNow();
      if (Math.abs(now - seen) < 3600) show();
      else load(now - 3600, now);
    },
    // On every frame. In a replay it writes the hour, moves the bar and, at the end of the window,
    // pauses. In pause the bar is left to whoever has it.
    frame() {
      if (!clock.window || clock.incident) return;
      if (clock.scale && clock.time >= clock.window[1]) {
        clock.scale = 0;
        text($("#replayPlay"), t("Seguir"));
      }
      text($("#replayTime"), stamp.format(clock.time * 1000));
      if (document.activeElement !== $("#replayAt") || clock.scale)
        $("#replayAt").value = clock.time;
    },
  };
}
