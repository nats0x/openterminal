// The phases of an incident in colours, as in its line of time and in the menu
import { t } from "../../i18n/index.js";
import { make } from "../dom.js";

const names = {
  before: () => t("Antes"),
  incident: () => t("Incidente"),
  response: () => t("Respuesta"),
  clearing: () => t("Despeje"),
  normal: () => t("Normalidad"),
};
// Share of the line of time that takes each hour of an incident, from 0 to 1, and the hour at a share.
// Some phases last twenty times more than others, so the short ones take more than their due: with
// all of them at the same scale nobody could stop in the middle of a fall.
export function scaleOf({ phases, window }) {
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
// Writes in an element the phases [key, hour, name] up to the hour `end`. The names are those of an
// incident that has its own ones.
export function draw(box, phases, end, { share }) {
  box.replaceChildren(
    ...phases.map(([key, begins, name], i) => {
      const e = make("span", key, name || names[key]());
      e.style.flex = `${share(phases[i + 1]?.[1] ?? end) - share(begins)} 1 0`;
      return e;
    }),
  );
}
// Leaves out the names that do not fit.
export function settle(box) {
  for (const e of box.children) {
    e.classList.remove("tight");
    e.classList.toggle("tight", e.scrollWidth > e.clientWidth);
  }
}
