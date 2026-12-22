import { density, kinds, maxWindow, movements, search, toCsv } from "../model/history.ts";
import { G, port, traffic } from "../scene/plan.js";
import { clock } from "./clock.js";
import { $, all, notice, text } from "./dom.js";

const tones = {
  Descarga: "#e2622b",
  Carga: "#1f6fae",
  Patio: "#0f8f80",
  Puerta: "#d79a18",
  Tren: "#7a4fc0",
  Buque: "#17303f",
};
const shown = 300;
const stamp = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
const week = 7 * 24 * 3600;
const since = () => {
  try {
    return Number(localStorage.getItem("ot3d.since")) || 0;
  } catch {
    return 0; // storage blocked by the browser
  }
};
const local = (t) => {
  const d = new Date(t * 1000);
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function history({ onReplay, onLive }) {
  let log = [],
    rows = [],
    range = [0, 0];
  for (const k of kinds) $("#logKind").add(new Option(k, k));

  function load(from, to) {
    const now = Date.now() / 1000,
      first = Math.max(now - week, since());
    let [a, b] = [Math.max(from, first), Math.min(to, now)];
    if (!(b > a)) {
      const why = first > now - week ? "Con este plano hay histórico" : "Hay histórico";
      return notice(`${why} desde el ${stamp.format(first * 1000)}.`);
    }
    if (b - a > maxWindow) {
      a = b - maxWindow;
      notice("La franja máxima es de 24 horas.");
    }
    range = [a, b];
    $("#logFrom").value = local(a);
    $("#logTo").value = local(b);
    log = movements(G, traffic, a, b, port);
    addOrders(a, b);
    show();
  }
  // Orders recorded by the local TOS connector, when the viewer runs on it.
  async function addOrders(a, b) {
    if (!["127.0.0.1", "localhost"].includes(location.hostname)) return;
    try {
      const res = await fetch(`/api/history?from=${a}&to=${b}`, {
        headers: { "x-quay-client": "viewer" },
      });
      if (!res.ok || !res.headers.get("content-type")?.includes("json")) return;
      const { orders } = await res.json();
      if (range[0] !== a || !orders.length) return;
      log = [...log, ...orders].sort((p, q) => p.t - q.t);
      show();
    } catch {
      // No connector: the simulated log is enough.
    }
  }
  function show() {
    rows = search(log, $("#logQuery").value, $("#logKind").value);
    const body = $("#logRows"),
      hours = (range[1] - range[0]) / 3600;
    body.replaceChildren();
    for (const e of rows.slice(-shown).reverse()) {
      const row = body.insertRow();
      row.tabIndex = 0;
      for (const [name, v] of [
        ["Hora", stamp.format(e.t * 1000)],
        ["Movimiento", e.text],
        ["Contenedor", e.unit],
        ["Equipo", e.equipment],
        ["Recorrido", `${e.from} → ${e.to}`],
      ]) {
        const cell = row.insertCell();
        cell.dataset.field = name;
        cell.textContent = v;
      }
      row.style.setProperty("--tone", tones[e.kind] || "#50777b");
      row.title = "Ver este momento en 3D";
      row.onclick = () => replay(e.t - 12);
      row.onkeydown = (k) => k.key === "Enter" && replay(e.t - 12);
    }
    const count = (k) => log.filter((e) => e.kind === k).length;
    text(
      $("#logSummary"),
      `${log.length} movimientos · ${((count("Descarga") + count("Carga")) / hours).toFixed(0)} por hora en muelle · ` +
        `${count("Puerta")} pasos de puerta${G.rail ? ` · ${count("Tren")} de tren` : ""}`,
    );
    text(
      $("#logCount"),
      rows.length > shown
        ? `Se muestran los ${shown} más recientes de ${rows.length}. El CSV los lleva todos.`
        : `${rows.length} resultados`,
    );
    $("#logCsv").disabled = !rows.length;
    draw($("#logChart"), 34);
  }
  function draw(canvas, height) {
    const w = canvas.clientWidth || 600,
      k = Math.min(2, devicePixelRatio),
      g = canvas.getContext("2d");
    canvas.width = w * k;
    canvas.height = height * k;
    g.scale(k, k);
    const slices = Math.max(12, Math.floor(w / 9)),
      table = density(
        log.filter((e) => tones[e.kind]),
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
        g.fillStyle = tones[n];
        g.fillRect((i * w) / slices, y - h, w / slices - 1.5, h);
        y -= h;
      }
    }
  }
  // With a title, the window belongs to the berth plan and has no log.
  function replay(at, window = range, title = "") {
    const t = Math.min(window[1] - 1, Math.max(window[0], at));
    Object.assign(clock, { time: t, live: false, scale: Number($("#speed").value) || 1 });
    clock.window = [...window];
    text($("#replayTitle"), title || "Histórico");
    $("#replayChart").hidden = Boolean(title);
    $("#replay").hidden = false;
    document.body.classList.add("replaying");
    $("#replayAt").min = window[0];
    $("#replayAt").max = window[1];
    text($("#replayPlay"), "Pausa");
    if (!title) draw($("#replayChart"), 22);
    onReplay(window, Boolean(title));
  }
  function live() {
    Object.assign(clock, { live: true, scale: 1, window: null });
    $("#speed").value = "1";
    $("#replay").hidden = true;
    document.body.classList.remove("replaying");
    onLive();
  }
  const typed = () => {
    const [a, b] = [$("#logFrom"), $("#logTo")].map((e) => new Date(e.value) / 1000);
    if (Number.isFinite(a) && Number.isFinite(b)) load(a, b);
  };
  $("#logFrom").onchange = typed;
  $("#logTo").onchange = typed;
  for (const b of all("[data-hours]"))
    b.onclick = () => {
      const now = Date.now() / 1000;
      load(now - Number(b.dataset.hours) * 3600, now);
    };
  $("#logQuery").oninput = show;
  $("#logKind").onchange = show;
  $("#logReplay").onclick = () => replay(range[0]);
  $("#logCsv").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
    a.download = "OpenTerminal-historico.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#replayAt").oninput = (e) => {
    clock.time = Number(e.target.value);
  };
  $("#replayPlay").onclick = () => {
    clock.scale = clock.scale ? 0 : Number($("#speed").value) || 1;
    text($("#replayPlay"), clock.scale ? "Pausa" : "Seguir");
  };
  $("#replayLive").onclick = live;
  return {
    replay,
    live,
    open() {
      const now = Date.now() / 1000;
      if (range[1]) show();
      else load(now - 3600, now);
    },
    frame() {
      if (!clock.window) return;
      text($("#replayTime"), stamp.format(clock.time * 1000));
      if (document.activeElement !== $("#replayAt") || clock.scale)
        $("#replayAt").value = clock.time;
    },
  };
}
