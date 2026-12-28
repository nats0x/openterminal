// The main view of the demo: everything in one bar at the lower edge, and each piece shows only when it
// has something to say. The pieces are the ones of the usual view, and they do what they do there.
import words from "../i18n/en-bar.js";
import { addWords, t } from "../i18n/index.js";
import { $, all, icon, make, notice, text, typing } from "./dom.js";
import "./bar.css";

addWords(words);

export function bar() {
  const { body } = document,
    header = $("header"),
    find = $("#find"),
    row = $("#ships"),
    // With few ships there is a row of buttons and no list.
    own = $("#shipList") ? null : make("div", ""),
    shipList = own ?? $("#shipList"),
    berths = all("#ships button:not(#shipCount)"),
    lenses = ["#minus", "#plus", "#full"].map((q) => $(q)),
    lens = make("div", ""),
    time = make("div", ""),
    past = make("button", ""),
    ships = make("button", ""),
    count = make("span", ""),
    close = make("button", ""),
    moved = () => body.classList.add("moved");

  // The hour, and beside it what opens the line of time
  const open = (timed) => {
    body.classList.toggle("timed", timed);
    past.setAttribute("aria-expanded", String(timed));
  };
  time.id = "barTime";
  past.title = t("Ver lo que ha pasado");
  past.setAttribute("aria-controls", "timeline");
  past.append(icon("past"), t("Historial"));
  past.onclick = () => {
    open(!body.classList.contains("timed"));
    if (body.classList.contains("timed") && !$("#timeline").classList.contains("past"))
      notice(t("Arrastra hacia atrás la raya naranja y verás lo que pasó"));
  };
  open(false);
  time.append(make("i", ""), $("#timeHour"), past);

  ships.id = "barShips";
  ships.title = ships.ariaLabel = t("Barcos");
  ships.append(icon("ship"), count);
  if (own) {
    own.id = "shipList";
    own.popover = "auto";
    own.addEventListener("click", () => own.hidePopover());
    own.append(...berths);
    row.append(own);
  }
  ships.popoverTargetElement = shipList;
  const show = () => text(count, String(berths.filter((b) => b.dataset.state !== "due").length));
  show();
  setInterval(show, 1000);
  header.insertBefore(time, find);
  header.insertBefore(ships, find);
  $("#findButton").dataset.short = t("Buscar");

  // Closes the card. What the camera follows goes on, and then the capsule above says it.
  close.id = "barClose";
  close.ariaLabel = t("Cerrar");
  close.append(icon("cross"));
  close.onclick = () => $("#card").classList.add("fold");
  $("#card > .row").append(close);

  // Zooming, the full screen and the link to a later version go to the settings.
  lens.id = "barLens";
  lens.append(...lenses, $("#update"));
  $("#guideOpen").before(lens);

  // The way back to the whole terminal only shows once the camera has left it.
  $("#reset").append(make("span", "", t("Ver todo")));
  const canvas = $("body > canvas");
  canvas.addEventListener("wheel", moved, { passive: true });
  canvas.addEventListener("pointermove", (e) => e.buttons && moved());
  for (const b of [...lenses.slice(0, 2), ...all("[data-view]")])
    b.addEventListener("click", moved);
  for (const q of ["#reset", "#focusExit"])
    $(q).addEventListener("click", () => body.classList.remove("moved"));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") open(false);
    else if (typing(e)) return;
    else if (/^(Arrow|Key[WASD])/.test(e.code)) moved();
    else if (e.key === "+" || e.key === "-") lenses[e.key === "+" ? 1 : 0].click();
  });
  body.classList.add("lowbar");
}
