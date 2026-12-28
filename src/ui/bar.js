// The main view of the demo: everything in one bar at the lower edge, and each piece shows only when it
// has something to say. The pieces are the ones of the usual view, and they do what they do there.
import words from "../i18n/en-bar.js";
import { addWords, t } from "../i18n/index.js";
import { $, all, icon, make, notice, text, typing } from "./dom.js";
import "./bar.css";

addWords(words);

// `past` is the line of time.
export function bar(past) {
  const { body } = document,
    header = $("header"),
    find = $("#find"),
    row = $("#ships"),
    // With few ships there is a row of buttons and no list.
    own = $("#shipList") ? null : make("div", ""),
    shipList = own ?? $("#shipList"),
    berths = all("#ships button:not(#shipCount)"),
    lenses = ["#minus", "#plus", "#full"].map((q) => $(q)),
    time = make("div", ""),
    replay = make("button", ""),
    ships = make("button", ""),
    count = make("span", ""),
    close = make("button", "");

  // The hour, and beside it what opens the line of time
  const open = (timed) => {
    body.classList.toggle("timed", timed);
    replay.setAttribute("aria-expanded", String(timed));
  };
  time.id = "barTime";
  replay.title = t("Ver lo que ha pasado");
  replay.setAttribute("aria-controls", "timeline");
  replay.append(icon("past"), t("Historial"));
  replay.onclick = () => {
    open(!body.classList.contains("timed"));
    if (body.classList.contains("timed") && !$("#timeline").classList.contains("past"))
      notice(t("Elige un día, o arrastra hacia atrás el punto naranja"));
  };
  open(false);
  time.append(make("i", ""), $("#timeHour"), replay);
  $("#timeline").prepend(past.days());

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

  // Zooming and the full screen go to the settings, and the origin of the orders under them.
  $("#lens").append(...lenses);
  $("#credit").before($("#update"));
  $("#simInfo").after($("#sources"));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") open(false);
    else if (typing(e)) return;
    else if (e.key === "+" || e.key === "-") lenses[e.key === "+" ? 1 : 0].click();
  });
  body.classList.add("lowbar");
}
