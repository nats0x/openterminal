// The same breakdown under three decisions, played side by side on small plans.
import { run, status } from "../model/whatif.js";

const W = 400,
  H = 268,
  quayY = 62,
  roadY = 82,
  gapX = 12, // half of the corridor between two blocks
  rowY = [126, 212],
  step = 8.5,
  craneX = (i, n) => 70 + ((i + 0.5) * (W - 120)) / n;
function blockAt(i, n) {
  const cols = Math.ceil(n / 2),
    w = (W - 24) / cols,
    left = 12 + (i % cols) * w;
  return {
    left: left + gapX,
    right: left + w - gapX,
    corridor: left,
    x: left + w * 0.62,
    lane: rowY[Math.floor(i / cols)],
  };
}
const toBlock = (x, b) => [
  [x, quayY],
  [x, roadY],
  [b.corridor + 3, roadY],
  [b.corridor + 3, b.lane],
  [b.x, b.lane],
];
const toQuay = (b, x) => [
  [b.x, b.lane],
  [b.corridor - 4, b.lane + 5],
  [b.corridor - 4, roadY + 7],
  [x - 9, roadY + 7],
  [x - 9, quayY],
  [x, quayY],
];
const between = (a, b) => [
  [a.x, a.lane],
  [a.corridor + 3, a.lane],
  [a.corridor + 3, roadY],
  [b.corridor + 3, roadY],
  [b.corridor + 3, b.lane],
  [b.x, b.lane],
];
const long = (path) =>
  path.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - path[i][0], p[1] - path[i][1]), 0);
function along(path, d) {
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]],
      l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === path.length - 1) {
      const u = l ? Math.max(0, Math.min(1, d / l)) : 0;
      return [
        a[0] + (b[0] - a[0]) * u,
        a[1] + (b[1] - a[1]) * u,
        Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]),
      ];
    }
    d -= l;
  }
}
const colours = { full: "#f05222", empty: "#8d99a1", gate: "#2f6f94" };
function draw(canvas, result, t) {
  const g = canvas.getContext("2d"),
    k = canvas.width / W,
    { cranes, yards, fail, repair, boxes } = result.options,
    down = repair > 0 && t >= fail && t < fail + repair,
    { count } = status(result, t);
  g.setTransform(k, 0, 0, k, 0, 0);
  g.fillStyle = "#dfe4e6";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#1c5a78";
  g.fillRect(0, 0, W, 48);
  g.fillStyle = "#c3cbcf";
  g.fillRect(0, roadY - 9, W, 24);
  // The ship empties from bow to stern
  g.fillStyle = "#101b23";
  g.beginPath();
  g.roundRect(26, 14, W - 52, 28, [6, 22, 22, 6]);
  g.fill();
  const bays = 44,
    left = (1 - count / boxes) * bays;
  for (let i = 0; i < bays; i++) {
    g.fillStyle = i < left ? ["#f05222", "#f3b13c", "#4c9bc4", "#e9eef0"][(i * 7) % 4] : "#33434e";
    g.fillRect(44 + i * 6.9, 18, 5.6, 20);
  }
  for (let i = 0; i < cranes; i++) {
    g.fillStyle = "#101b23";
    g.fillRect(craneX(i, cranes) - 2, 10, 4, quayY - 4);
  }
  for (let i = 0; i < yards; i++) {
    const b = blockAt(i, yards),
      out = down && i === 0;
    g.fillStyle = "#c3cbcf";
    g.fillRect(b.corridor - 9, roadY, 18, H - roadY);
    g.fillRect(b.corridor, b.lane - 6, b.right - b.corridor, 14);
    g.fillStyle = "#a9b4ba";
    g.fillRect(b.left, b.lane + 12, b.right - b.left, 34);
    g.fillStyle = out ? "#d21f1f" : "#101b23";
    g.fillRect(b.x - 2.5, b.lane - 9, 5, 60);
    if (out) {
      g.font = "700 12px Archivo, sans-serif";
      g.textAlign = "center";
      g.fillText("Averiada", (b.left + b.right) / 2, b.lane + 62);
    }
  }
  const now = result.trips.filter((s) => s.from <= t && s.to > t),
    queues = {};
  for (const s of now)
    if (s.kind === "yard" || s.kind === "quay") {
      const key = s.kind + (s.kind === "yard" ? s.yard : s.crane);
      queues[key] ??= [];
      s.rank = queues[key].push(s) - 1;
    }
  for (const s of now) {
    let p;
    const u = (t - s.from) / (Math.min(s.to, s.from + 60) - s.from);
    if (s.kind === "quay") p = [craneX(s.crane, cranes) - s.rank * step, quayY, true];
    else if (s.kind === "yard") {
      const path = toBlock(craneX(0, cranes), blockAt(s.yard, yards));
      p = along(path, Math.max(0, long(path) - s.rank * step));
    } else {
      const b = blockAt(Math.max(0, s.yard), yards),
        path =
          s.kind === "back"
            ? s.yard < 0
              ? [
                  [0, roadY + 7],
                  [craneX(s.crane, cranes) - 9, roadY + 7],
                  [craneX(s.crane, cranes) - 9, quayY],
                ]
              : toQuay(b, craneX(s.crane, cranes))
            : s.origin >= 0
              ? between(blockAt(s.origin, yards), b)
              : toBlock(craneX(s.crane, cranes), b),
        end = s.kind === "go" ? (queues[`yard${s.yard}`]?.length || 0) * step : 0;
      p = along(path, u * Math.max(10, long(path) - end));
    }
    g.fillStyle = s.gate
      ? colours.gate
      : s.kind === "go" || s.kind === "yard"
        ? colours.full
        : colours.empty;
    g.fillRect(p[0] - (p[2] ? 3.4 : 2), p[1] - (p[2] ? 2 : 3.4), p[2] ? 6.8 : 4, p[2] ? 4 : 6.8);
  }
}
const hours = (m) => {
  const n = Math.round(m);
  return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, "0")} min`;
};
export function futuros(el, still = false) {
  el.innerHTML = `<div class="cabeza"><h2>¿Y si metes 15 camiones más?</h2><p>El barco va con retraso, se avería una RTG y los camiones empiezan a hacer cola. Aquí tienes la misma avería con tres decisiones a la vez. Cambia los números y mira qué pasa antes de decidir.</p></div>
<div class="mandos3"><div><label for="fDura">Avería <output></output></label><input id="fDura" type="range" min="0" max="360" step="30" value="240"></div><div><label for="fFlota">Camiones en marcha <output></output></label><input id="fFlota" type="range" min="16" max="48" value="30"></div><div><label for="fMas">Camiones de más <output></output></label><input id="fMas" type="range" min="1" max="30" value="15"></div></div>
<div class="tres">${["Esperar al taller", "", "Repartir a otros bloques"].map((n) => `<figure><figcaption>${n}</figcaption><canvas role="img"></canvas><dl><div class="fin"><dt>El barco acaba</dt><dd></dd></div><div><dt>Parados en la avería</dt><dd></dd></div><div><dt>Movimientos por hora</dt><dd></dd></div></dl></figure>`).join("")}</div>
<div class="tiempo"><button class="btn" type="button"></button><input id="fHora" type="range" step="1" aria-label="Momento de la avería"><output for="fHora"></output></div>
<p class="supuestos">Simulación de colas simplificada, sin calibrar con una terminal real: 800 contenedores, 4 STS a 25 movimientos por hora, 8 RTG a 24 y 5 camiones de calle por hora en cada una. A partir del quinto camión, la cola ocupa el vial y frena a los demás.</p>`;
  const $ = (s) => el.querySelector(s),
    figures = [...el.querySelectorAll("figure")],
    canvases = figures.map((f) => f.querySelector("canvas")),
    clock = $("#fHora"),
    button = $(".tiempo button");
  let runs = [],
    t = 0,
    playing = !still,
    visible = false,
    prev = 0;
  function show() {
    clock.value = t;
    const since = t - 60;
    $(".tiempo output").textContent =
      since < 0 ? `${hours(-since)} antes de la avería` : `${hours(since)} desde la avería`;
    runs.forEach((r, i) => {
      draw(canvases[i], r, t);
      const s = status(r, t),
        [, stuck, rate] = figures[i].querySelectorAll("dd");
      stuck.textContent = `${s.stuck} ${s.stuck === 1 ? "camión" : "camiones"}`;
      rate.textContent = s.rate;
    });
  }
  function compute() {
    const [repair, trucks, extra] = ["#fDura", "#fFlota", "#fMas"].map((s) => Number($(s).value)),
      o = { repair, trucks },
      clean = run({ ...o, repair: 0 }).end;
    runs = [run(o), run({ ...o, extra }), run({ ...o, spread: true })];
    const [a, b, c] = el.querySelectorAll(".mandos3 output");
    a.textContent = repair ? hours(repair) : "ninguna";
    b.textContent = trucks;
    c.textContent = extra;
    figures[1].firstChild.textContent =
      extra === 1 ? "Meter un camión más" : `Meter ${extra} camiones más`;
    const ends = runs.map((r) => Math.round((r.end - clean) / 5) * 5),
      best = Math.min(...ends);
    figures.forEach((f, i) => {
      const late = ends[i];
      f.querySelector("dd").textContent =
        Math.abs(late) < 5
          ? "a su hora"
          : `${hours(Math.abs(late))} ${late > 0 ? "tarde" : "antes"}`;
      f.classList.toggle("mejor", repair > 0 && late === best);
      canvases[i].setAttribute("aria-label", `Plano de la terminal: ${f.firstChild.textContent}`);
    });
    clock.min = 30;
    clock.max = 60 + repair + 60;
    t = Math.min(Math.max(t, 30), Number(clock.max));
    show();
  }
  function size() {
    for (const c of canvases) {
      c.width = Math.round(c.clientWidth * Math.min(2, devicePixelRatio));
      c.height = Math.round((c.width * H) / W);
    }
    show();
  }
  const label = () => (button.textContent = playing ? "Pausa" : "Reproducir");
  function frame(now) {
    if (!playing || !visible) return;
    const dt = Math.min(100, now - prev);
    if (dt >= 30) {
      prev = now;
      t += dt * 0.007;
      if (t > Number(clock.max)) t = 30;
      show();
    }
    requestAnimationFrame(frame);
  }
  const go = () => {
    prev = performance.now();
    requestAnimationFrame(frame);
  };
  button.onclick = () => {
    playing = !playing;
    label();
    go();
  };
  clock.oninput = () => {
    playing = false;
    label();
    t = Number(clock.value);
    show();
  };
  for (const s of ["#fDura", "#fFlota", "#fMas"]) $(s).oninput = compute;
  t = still ? 270 : 45;
  compute();
  size();
  label();
  addEventListener("resize", size);
  new IntersectionObserver(([e]) => {
    const was = visible;
    visible = e.isIntersecting;
    if (visible && !was) go();
  }).observe(el);
}
