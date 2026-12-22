const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)];
const icons = {
  edit: "M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4",
  layers: "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5M2 16l10 5 10-5",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18 M12 7v5l3 3",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.5M4 12h.5M4 18h.5",
  down: "M5 9l7 7 7-7",
  target: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
  cube: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10",
  ship: "M6 17l-3-6 9-3 9 3-3 6M6 10V5h12v5M12 5V2M3 20q3-3 6 0 3 3 6 0 3-3 6 0",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17",
  home: "M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
};
for (const b of all("[data-icon]"))
  b.insertAdjacentHTML(
    "afterbegin",
    `<svg viewBox="0 0 24 24"><path d="${icons[b.dataset.icon]}"/></svg>`,
  );
let timer;
function notice(s) {
  $("#toast").textContent = s;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 3800);
}
const text = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};

export { $, all, notice, text, timer };
