import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { density, kinds, maxWindow, movements, search, toCsv } from "../model/history.ts";
import { G, port, traffic } from "../scene/plan.js";
import { serverNow } from "./clock.js";
import { connected } from "./connector.js";
import { $, make, notice, text } from "./dom.js";
import { zone } from "./live.js";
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
const day = 24 * 3600,
  // What the simulated movements go back, also in one go. The log of the TOS keeps a week and gives a day.
  back = connected ? 7 * day : 30 * day,
  widest = connected ? maxWindow : back;
// When the plan of this browser was saved, in UTC seconds, or 0 if it never was. No simulated
// movement is told from before it.
export const since = () => {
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
});
// UTC seconds as the text of a datetime-local field
export const local = (t) => wall.format(t * 1000).replace(" ", "T");
// From the text of a field to UTC seconds
export function instant(text) {
  const utc = Date.parse(`${text}Z`),
    // Milliseconds that the terminal is ahead of UTC at t, also in ms
    off = (t) => Date.parse(`${local(t / 1000)}Z`) - Math.floor(t / 60000) * 60000;
  return (utc - off(utc - off(utc))) / 1000;
}

// The panel of the history. replay(at, window) shows a moment of a window in the scene, in UTC
// seconds. Returns what main.js calls when the panel opens.
export function history(replay) {
  let log = [],
    rows = [],
    range = [0, 0],
    first = 0, // moment from which it has been read, while the rest comes
    seen = 0, // when it was read
    asked = 0, // times that the connector was asked, to know the last one
    reads = 0; // the same with the windows
  for (const k of kinds) $("#logKind").add(new Option(t(k), k));
  if (connected) $("#logKind").add(new Option("TOS", "TOS"));
  for (const o of [...$("#logSpan").options]) if (o.value * 3600 > widest) o.remove();

  // Reads a window, in UTC seconds, cut to the longest one, to how far back it goes and to the present. If
  // nothing is left it only says so. What is simulated shows at once, but for that of several days, which
  // comes day by day from the last one, and what the TOS sent is added when it comes.
  async function load(from, to) {
    const now = serverNow(),
      // What the TOS sent does not depend on the plan of this browser.
      oldest = connected ? now - back : Math.max(now - back, since());
    let [a, b] = [Math.max(from, oldest), Math.min(to, now)];
    if (!(b > a)) {
      const date = stamp.format(oldest * 1000);
      return notice(
        oldest > now - back
          ? t("Con este plano hay histórico desde el {date}.", { date })
          : t("Hay histórico desde el {date}.", { date }),
      );
    }
    if (b - a > widest) {
      a = b - widest;
      notice(t("La franja máxima es de 24 horas."));
    }
    range = [a, b];
    seen = now;
    $("#logFrom").value = local(a);
    $("#logTo").value = local(b);
    const turn = ++reads,
      start = Math.max(a, since()),
      days = [];
    for (let end = b; end > start || !days.length; end -= day) {
      days.unshift(movements(G, traffic, Math.max(start, end - day), end, port));
      if (days.length === 1) {
        log = days[0];
        first = Math.max(start, end - day);
        show();
      }
      if (end - day <= start) break;
      // The scene goes on between one day and the next.
      await new Promise((go) => setTimeout(go));
      if (turn !== reads) return;
    }
    if (days.length > 1) {
      log = days.flat();
      first = start;
      show();
    }
    addOrders(a, b);
  }
  // The part of the window that the line of time shows around a moment: a day at the most
  const around = (at) => {
    const [a, b] = range;
    if (b - a <= maxWindow) return range;
    const from = Math.min(Math.max(a, at - maxWindow / 2), b - maxWindow);
    return [from, from + maxWindow];
  };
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
      hours = Math.max(0, range[1] - Math.max(range[0], since(), first)) / 3600 || 1;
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
      row.onclick = () => replay(e.t - 12, around(e.t));
      // The same with the keyboard
      row.onkeydown = (k) => k.key === "Enter" && replay(e.t - 12, around(e.t));
    }
    // Movements of a kind in the whole window, whatever the filter says
    const count = (k) => log.filter((e) => e.kind === k).length;
    text(
      $("#logSummary"),
      t("{n} movimientos, {rate} por hora en muelle, {gate} pasos de puerta", {
        n: log.length.toLocaleString(locale),
        rate: ((count("Descarga") + count("Carga")) / hours).toFixed(0),
        gate: count("Puerta").toLocaleString(locale),
      }) + (G.rail ? `, ${t("{n} de tren", { n: count("Tren").toLocaleString(locale) })}` : ""),
    );
    text(
      $("#logCount"),
      rows.length > shown
        ? t("Se muestran los {shown} más recientes de {n}, y el CSV los lleva todos.", {
            shown,
            n: rows.length.toLocaleString(locale),
          })
        : t("{n} resultados", { n: rows.length.toLocaleString(locale) }),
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
  // The end that somebody has just changed stays, and the other one follows it.
  const typed = ({ target }) => {
    const texts = [$("#logFrom"), $("#logTo")].map((e) => e.value);
    if (!texts.every(Boolean)) return;
    let [a, b] = texts.map(instant);
    if (b <= a || b - a > widest) {
      if (target === $("#logFrom")) b = a + widest;
      else a = b - widest;
    }
    load(a, b);
  };
  $("#logFrom").onchange = typed;
  $("#logTo").onchange = typed;
  // The last hours, as many as the list says, or the ones that both fields say
  $("#logSpan").onchange = ({ target: { value } }) => {
    $("#logHours").hidden = Boolean(value);
    const now = serverNow();
    if (value) load(now - Number(value) * 3600, now);
  };
  // With several days in it, only when the typing stops
  let typing;
  $("#logQuery").oninput = () => {
    clearTimeout(typing);
    if (log.length < 1e5) return show();
    typing = setTimeout(show, 300);
  };
  $("#logKind").onchange = show;
  // The window from its start
  $("#logReplay").onclick = () => replay(range[0], around(range[0]));
  // Downloads all that passes the filter, not only the 300 in sight. The address is freed later, so
  // that the download has already begun.
  $("#logCsv").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = t("OpenTerminal-historico.csv");
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return {
    // When the panel opens. What was read less than an hour ago stays, and if not it reads the last
    // hour.
    open() {
      const now = serverNow();
      if (Math.abs(now - seen) < 3600) return show();
      $("#logSpan").value = "1";
      $("#logHours").hidden = true;
      load(now - 3600, now);
    },
  };
}
