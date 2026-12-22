// How late a ship finishes when a yard crane fails, under three decisions: one bar each, on
// the same scale. The website is built with the result, so the page has nothing to calculate.
import { run } from "../model/whatif.js";

const words = {
  es: {
    wait: "Esperar a que la arreglen",
    extra: "Meter 15 camiones más",
    spread: "Repartir a otros bloques",
    late: "tarde",
  },
  en: {
    wait: "Wait for the repair",
    extra: "Add 15 more trucks",
    spread: "Send boxes to other blocks",
    late: "late",
  },
};
const hours = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`);
export function futuros(lang) {
  const w = words[lang],
    o = { repair: 240, trucks: 30 },
    clean = run({ ...o, repair: 0 }).end,
    delay = (choice) => Math.round((run({ ...o, ...choice }).end - clean) / 5) * 5,
    rows = [
      [w.wait, delay({})],
      [w.extra, delay({ extra: 15 })],
      [w.spread, delay({ spread: true })],
    ],
    most = Math.ceil(Math.max(...rows.map(([, m]) => m)) / 60),
    ticks = Array.from({ length: most + 1 }, (_, i) => `<span>${i} h</span>`).join("");
  return `<div class="retrasos">
          <dl>${rows
            .map(
              ([name, m]) =>
                `<div><dt>${name}</dt><dd><i style="width: ${((100 * m) / (most * 60)).toFixed(1)}%"></i><b>${hours(m)} ${w.late}</b></dd></div>`,
            )
            .join("")}</dl>
          <p class="escala" aria-hidden="true">${ticks}</p>
        </div>`;
}
