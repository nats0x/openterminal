// The quay cranes hour by hour: how much of each stretch every one worked, waited for an AGV or stood still, and
// the longest waits, each one with the way to its minute in the scene.
import { locale, t } from "../i18n/index.js";
import { shifts, total, waitsOf } from "../model/waits.js";
import { traffic } from "../scene/plan.js";
import { serverNow } from "./clock.js";
import { $, make, text } from "./dom.js";
import { since } from "./history.js";
import { zone } from "./live.js";

const columns = 48, // of the chart of each crane
  longest = 8; // waits on the list
const clock = new Intl.DateTimeFormat(locale, {
  timeZone: zone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});
const percent = (part) =>
  part.toLocaleString(locale, { style: "percent", maximumFractionDigits: 0 });
export const named = (index) => `STS-${String(index + 1).padStart(2, "0")}`;
// Seconds as minutes and seconds
export const lasting = (seconds) => {
  const s = Math.round(seconds);
  return [s >= 60 && `${Math.floor(s / 60)} min`, (s % 60 || s < 60) && `${s % 60} s`]
    .filter(Boolean)
    .join(" ");
};
// Fills a list with the longest of some waits, as { index, from, to, agv } with the crane of each one, by the
// hour. `visit` gets the one that is pressed.
export function waitList(box, waits, visit) {
  const chosen = waits
    .toSorted((a, b) => b.to - b.from - (a.to - a.from))
    .slice(0, longest)
    .sort((a, b) => b.from - a.from);
  box.replaceChildren(
    ...chosen.map((w) => {
      const li = make("li", ""),
        b = make("button", "");
      b.append(
        make("span", "", clock.format(w.from * 1000)),
        make("b", "", named(w.index)),
        make("span", w.agv ? "agv" : "still", w.agv ? t("Espera un AGV") : t("Parada")),
        make("span", "", lasting(w.to - w.from)),
      );
      b.title = t("Ver este momento en 3D");
      b.onclick = () => visit(w);
      li.append(b);
      return li;
    }),
  );
}

// The panel. visit(wait, range) shows a wait in the scene, in the hours of the chart. Returns what main.js calls when it opens and on
// every frame.
export function waits(visit) {
  const cranes = traffic.cranes.flatMap((lane, index) => (lane ? [{ lane, index }] : [])),
    rows = cranes.map(({ index }) => {
      const row = make("div", "crane"),
        chart = make("div", "chart"),
        share = make("span", "");
      chart.append(...Array.from({ length: columns }, () => make("i", "")));
      row.append(make("b", "", named(index)), share, chart);
      return { row, chart, share };
    });
  let read = 0, // hour of the last reading, in UTC seconds
    range = [0, 0];
  $("#craneRows").append(...rows.map(({ row }) => row));
  function show() {
    read = serverNow();
    const wide = (Number($("#craneSpan").value) * 3600) / columns,
      end = read,
      begin = end - wide * columns,
      from = Math.max(begin, since()), // nothing is told from before this plan
      found = [],
      idle = []; // the ones without a ship in all these hours
    range = [begin, end];
    for (const [k, { lane, index }] of cranes.entries()) {
      const { row, chart, share } = rows[k],
        worked = shifts(lane, from, end),
        waited = waitsOf(lane, from, end).map((w) => ({ ...w, index })),
        busy = total(worked);
      found.push(...waited);
      row.hidden = !busy;
      if (!busy) idle.push(named(index));
      else text(share, percent(1 - total(waited) / busy));
      for (const [i, bar] of [...chart.children].entries()) {
        const a = begin + i * wide,
          // Part of the column that some stretches take
          part = (list) =>
            list.reduce(
              (s, o) => s + Math.max(0, Math.min(o.to, a + wide) - Math.max(o.from, a)),
              0,
            ) / wide,
          all = part(worked),
          agv = part(waited.filter((w) => w.agv)),
          still = part(waited.filter((w) => !w.agv));
        bar.style.setProperty("--work", `${(100 * Math.max(0, all - agv - still)).toFixed(1)}%`);
        bar.style.setProperty("--agv", `${(100 * (all - still)).toFixed(1)}%`);
        bar.style.setProperty("--still", `${(100 * all).toFixed(1)}%`);
      }
      // The longest wait of the column that is pressed. The keyboard has them on the list.
      chart.onclick = (e) => {
        const { left, width } = chart.getBoundingClientRect(),
          a = begin + Math.floor(((e.clientX - left) / width) * columns) * wide,
          [w] = waited
            .filter((o) => o.to > a && o.from < a + wide)
            .sort((p, q) => q.to - q.from - (p.to - p.from));
        if (w) visit(w, range);
      };
    }
    $("#craneIdle").hidden = !idle.length;
    text($("#craneIdle"), t("Sin barco: {names}", { names: idle.join(", ") }));
    $("#craneHours").hidden = idle.length === rows.length;
    text($("#craneFrom"), clock.format(begin * 1000));
    text($("#craneMiddle"), clock.format(((begin + end) / 2) * 1000));
    waitList($("#craneWaits"), found, (w) => visit(w, range));
    $("#craneLongest").hidden = !found.length;
    $("#craneNone").hidden = found.length > 0;
  }
  $("#craneSpan").onchange = show;
  return {
    open: show,
    // Once a minute while it is open
    frame() {
      if (!$("#cranes").hidden && Math.abs(serverNow() - read) > 60) show();
    },
  };
}
