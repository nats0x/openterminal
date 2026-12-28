// The line of time of the lower edge: the last day of the terminal, with the present at its end. Taken
// back, the scene shows what happened then, and only there it has a speed and a pause.
import { locale, t } from "../i18n/index.js";
import { maxWindow, movements } from "../model/history.ts";
import { G, port, traffic } from "../scene/plan.js";
import { zone } from "../scene/stage.js";
import { clock, serverNow } from "./clock.js";
import { $, icon, text } from "./dom.js";
import { since } from "./history.js";

const slice = 600, // seconds of each bar of the chart
  hour = 3600,
  shortest = 60; // seconds of the line when the plan has just been saved
const format = (options) =>
    new Intl.DateTimeFormat(locale, { timeZone: zone, hourCycle: "h23", ...options }),
  time = format({ hour: "2-digit", minute: "2-digit" }),
  exact = format({ hour: "2-digit", minute: "2-digit", second: "2-digit" }),
  date = format({ weekday: "short", day: "numeric" });

// Returns what main.js needs: live() goes back to the present, replay(at, window) shows a moment of a
// window, both in UTC seconds, and frame() runs on every frame. `onPast` runs as the scene leaves the
// present.
export function timeline({ onPast }) {
  const box = $("#timeline"),
    line = $("#timeAt"),
    chart = $("#timeChart"),
    play = $("#timePlay"),
    speed = $("#speed"),
    saved = since(), // a new plan loads the page again
    counts = new Map(); // moves of each slice, by the number since 1970 of the first one of its hour
  let fixed = null, // window of the history that is on the line, instead of the last day
    playing = true, // whether the past goes on when nobody holds the handle
    held = false, // somebody has the handle
    drawn = "", // what the chart shows
    waiting = false; // for the next hour of the chart

  // Start and end of the line now. No simulated movement is told from before the plan was saved.
  function span() {
    if (fixed) return fixed;
    const now = serverNow();
    return [Math.min(now - shortest, Math.max(now - maxWindow, saved)), now];
  }
  // The scene at a moment, in UTC seconds
  function go(at) {
    const [a, b] = span();
    if (clock.live) onPast();
    clock.live = false;
    clock.window = [a, b];
    clock.time = Math.min(b, Math.max(a, at));
    run();
  }
  // Puts the clock at the speed that it has to have in the past. It waits while the handle is held.
  function run() {
    clock.scale = playing && !held ? Number(speed.value) : 0;
    show();
  }
  // Back to the present, at its own speed
  function live() {
    fixed = null;
    playing = true;
    Object.assign(clock, { live: true, scale: 1, window: null });
    show();
  }
  // What the buttons say
  function show() {
    const past = !clock.live,
      name = playing ? t("Pausa") : t("Reproducir");
    box.classList.toggle("past", past);
    text($("#timeLive span"), past ? t("Volver al directo") : t("En directo"));
    $("#timeLive").disabled = !past;
    play.hidden = speed.hidden = !past;
    if (play.title === name) return;
    play.title = play.ariaLabel = name;
    play.replaceChildren(icon(playing ? "pause" : "play"));
  }

  // Counts one more hour of the line, from the present backwards, and asks for the next one. A whole
  // day at once would stop the scene for a quarter of a second.
  function count() {
    waiting = false;
    const [a, b] = span(),
      wide = hour / slice;
    for (let k = Math.floor(b / hour); (k + 1) * hour > a; k--) {
      const first = k * wide,
        until = Math.min(b, (k + 1) * hour),
        // The present hour is not over, so it counts again every ten minutes and once it ends.
        late = until < b ? 0 : slice;
      if (counts.get(first)?.until >= until - late) continue;
      const bars = Array(wide).fill(0);
      for (const e of movements(G, traffic, k * hour, until, port))
        bars[Math.floor((e.t - k * hour) / slice)]++;
      counts.set(first, { bars, until });
      drawn = "";
      return;
    }
    for (const first of counts.keys())
      if ((first + wide) * slice < Math.min(a, b - maxWindow)) counts.delete(first);
  }
  // Draws the bars of the line and its hours, only when something of it is another
  function draw() {
    const [a, b] = span(),
      w = chart.clientWidth,
      h = chart.clientHeight,
      dark = document.body.classList.contains("dark"),
      key = [w, h, dark, counts.size, Math.floor(b / 60), Math.floor(a / 60)].join();
    if (!w || key === drawn) return;
    drawn = key;
    const k = Math.min(2, devicePixelRatio),
      g = chart.getContext("2d"),
      style = getComputedStyle(box),
      x = (at) => ((at - a) / (b - a)) * w,
      foot = h - 15, // of the bars, over the hours
      top = Math.max(1, ...[...counts.values()].flatMap((c) => c.bars));
    chart.width = w * k;
    chart.height = h * k;
    g.scale(k, k);
    g.fillStyle = style.getPropertyValue("--line");
    for (const [first, { bars }] of counts)
      for (const [i, n] of bars.entries()) {
        const from = Math.max(0, x((first + i) * slice)),
          to = Math.min(w, x((first + i + 1) * slice)),
          tall = (n / top) * (foot - 2);
        if (to > from) g.fillRect(from, foot - tall, Math.max(1, to - from - 1), tall);
      }
    // An hour every so many, so that their names do not touch
    const every = [1, 2, 3, 6, 12].find((n) => x(a + n * hour) > 56) ?? 24;
    g.fillStyle = style.getPropertyValue("--soft");
    g.font = `12px ${style.fontFamily}`;
    g.textAlign = "center";
    for (let at = Math.ceil(a / hour) * hour; at < b; at += hour) {
      const name = time.format(at * 1000);
      if (Number(name.slice(0, 2)) % every || Number(name.slice(3))) continue;
      const label = name.startsWith("00") ? date.format(at * 1000).replace(",", "") : name;
      if (x(at) > 24 && x(at) < w - 24) g.fillText(label, x(at), h - 2);
    }
  }

  line.oninput = () => {
    const [a, b] = span(),
      at = a + (line.value / 1000) * (b - a);
    // The end of the line is the present, unless it is that of a window of the history.
    if (Number(line.value) >= 1000 && !fixed) return live();
    go(at);
  };
  line.onpointerdown = () => {
    held = true;
    if (!clock.live) run();
  };
  // A drag may end out of the line, and then only the change is told.
  for (const end of ["pointerup", "pointercancel", "change"])
    line.addEventListener(end, () => {
      held = false;
      if (!clock.live) run();
    });
  $("#timeLive").onclick = live;
  play.onclick = () => {
    playing = !playing;
    if (playing && clock.time >= clock.window[1]) clock.time = clock.window[0]; // again
    run();
  };
  speed.onchange = run;
  show();

  return {
    live,
    replay(at, [a, b]) {
      // What is within the last day goes on the usual line.
      fixed = a > serverNow() - maxWindow - hour ? null : [a, b];
      playing = true;
      if (!clock.live) onPast();
      go(at);
    },
    // The simulated incidents have a line of their own.
    frame() {
      if (clock.incident) return;
      const [a, b] = span();
      if (!waiting) {
        waiting = true;
        (globalThis.requestIdleCallback ?? setTimeout)(count);
      }
      draw();
      if (!clock.live) {
        clock.window = [a, b];
        if (clock.scale && clock.time >= b - 0.5) {
          // It has caught up with the present, or it is the end of a window of the history.
          if (!fixed) return live();
          playing = false;
          run();
        }
      }
      const at = clock.live ? b : clock.time,
        name = exact.format(at * 1000);
      if (!held) line.value = clock.live ? 1000 : ((at - a) / (b - a)) * 1000;
      text(
        $("#timeHour"),
        clock.live ? name : `${date.format(at * 1000).replace(",", "")}, ${name}`,
      );
      if (line.ariaValueText !== $("#timeHour").textContent)
        line.ariaValueText = $("#timeHour").textContent;
    },
  };
}
