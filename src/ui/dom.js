// First element of the page that matches, or null
const $ = (s) => document.querySelector(s),
  // All of them, as an array
  all = (s) => [...document.querySelectorAll(s)];
// The public demo has no connection to a TOS. The installed application does.
for (const e of all(__DEMO__ ? "[data-app]" : "[data-demo]")) e.hidden = true;
const icons = {
  edit: "M3 21l5-1L21 7l-4-4L4 16z M14 6l4 4",
  layers: "M2 8l10-5 10 5-10 5z M2 12l10 5 10-5M2 16l10 5 10-5",
  calendar: "M4 6h16v14H4zM4 10.500h16M8 3v4M16 3v4",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18 M12 7v5l3 3",
  past: "M4 5v5h5M4.500 10a8.500 8.500 0 1 1-1 4M12 8v5l3 2",
  menu: "M4 7h16M4 12h16M4 17h16",
  berth: "M3 4h18M6 8h6v5H6zM14 11h5v8h-5zM4 21h16",
  settings:
    "M4 7h9m5 0h2M4 17h2m5 0h9M13 7a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 17a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0",
  plug: "M9 3v5M15 3v5M6 8h12v4a6 6 0 0 1-12 0zM12 18v4",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.5M4 12h.5M4 18h.5",
  down: "M5 9l7 7 7-7",
  target: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0",
  cube: "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5m-9 5v10",
  ship: "M6 17l-3-6 9-3 9 3-3 6M6 10V5h12v5M12 5V2M3 20q3-3 6 0 3 3 6 0 3-3 6 0",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  sea: "M2 8q2.5-3 5 0t5 0 5 0 5 0M2 13q2.5-3 5 0t5 0 5 0 5 0M2 18q2.5-3 5 0t5 0 5 0 5 0",
  rtg: "M4 21V4h16v17M2 21h4m12 0h4M12 4v6M8 10h8v5H8z",
  gate: "M4 21V9h5v12M2 21h20M9 12l13-5M4 9l2.5-3L9 9",
  train: "M6 3h12v14H6zM6 11h12M9 14h.5M14.5 14h.5M8 17l-3 4M16 17l3 4",
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3z M9 2v17M15 5v17",
  home: "M2 11l10-9 10 9M5 9v12h14V9M10 21v-7h4v7",
  search: "M4 10.5a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0 M15.5 15.5L21 21",
  pointer: "M5 3l14 8-6 2-3 6z",
  several: "M3 8V3h5M12 3h3M19 3h2v3M21 10v3M3 12v3M3 19v2h2M9 21h3M12 11l9 4-4 1.500-1.500 4z",
  road: "M8 3L4 21M16 3l4 18M12 4v3m0 4v3m0 4v3",
  area: "M4 4h16v16H4zM4 12L12 4M4 20L20 4M12 20l8-8",
  undo: "M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6",
  redo: "M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6",
  plus: "M4 12h16M12 4v16",
  minus: "M4 12h16",
  play: "M8 5l11 7-11 7z",
  pause: "M9 5v14M15 5v14",
  // Movements
  discharge: "M12 3v12M7 10l5 5 5-5M4 20h16",
  load: "M12 16V4M7 9l5-5 5 5M4 20h16",
  truck:
    "M2 6h11v10H2zM13 9h4l4 4v3h-8M4.5 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M15.5 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  leave: "M10 4H4v16h6M9 12h12M16 7l5 5-5 5",
  next: "M4 12h15M14 7l5 5-5 5",
  check: "M4 13l5 5L20 7",
  cross: "M6 6l12 12M18 6L6 18",
  warning: "M12 3L2 21h20zM12 10v5M12 18h.5",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  turn: "M4 12a8 8 0 1 0 2.6-5.9M4 3v5h5",
  // The mark of GitHub, from its Octicons
  github:
    "M10.226 17.284c-2.965-.36-5.054-2.493-5.054-5.256 0-1.123.404-2.336 1.078-3.144-.292-.741-.247-2.314.09-2.965.898-.112 2.111.36 2.83 1.01.853-.269 1.752-.404 2.853-.404 1.1 0 1.999.135 2.807.382.696-.629 1.932-1.1 2.83-.988.315.606.36 2.179.067 2.942.72.854 1.101 2 1.101 3.167 0 2.763-2.089 4.852-5.098 5.234.763.494 1.28 1.572 1.28 2.807v2.336c0 .674.561 1.056 1.235.786 4.066-1.55 7.255-5.615 7.255-10.646C23.5 6.188 18.334 1 11.978 1 5.62 1 .5 6.188.5 12.545c0 4.986 3.167 9.12 7.435 10.669.606.225 1.19-.18 1.19-.786V20.63a2.9 2.9 0 0 1-1.078.224c-1.483 0-2.359-.808-2.987-2.313-.247-.607-.517-.966-1.034-1.033-.27-.023-.359-.135-.359-.27 0-.27.45-.471.898-.471.652 0 1.213.404 1.797 1.235.45.651.921.943 1.483.943.561 0 .92-.202 1.437-.719.382-.381.674-.718.944-.943",
  cone: "M10.800 4h2.400L18 19H6zM3 19.500h18M9.300 9.500h5.400M7.800 14.500h8.400",
};
// A new SVG with one of the icons above. A name that is not there draws nothing.
const icon = (name) => {
  const box = document.createElement("template");
  box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  return box.content.firstChild;
};
for (const b of all("[data-icon]")) b.prepend(icon(b.dataset.icon));
// New element with its class and its text, which never counts as HTML
const make = (tag, className, content = "") => {
  const e = document.createElement(tag);
  e.className = className;
  e.textContent = content;
  return e;
};
let timer;
// Shows a message for 3.8 s. There is only one, so a new one replaces it. stage.js stops `timer` to
// leave the one about WebGL for good.
function notice(s) {
  $("#toast").textContent = s;
  $("#toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#toast").hidden = true), 3800);
}
// Writes only when the text is another, so it can run on every frame. `v` goes as a string: a
// number never matches and is written every time.
const text = (el, v) => {
  if (el.textContent !== v) el.textContent = v;
};
// A key pressed in a field is text.
const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);

export { $, all, icon, make, notice, text, timer, typing };
