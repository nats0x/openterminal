// The main view of the demo: everything in one bar at the lower edge, and each piece shows only when it
// has something to say. The pieces are the ones of the usual view, and they do what they do there.
import words from "../i18n/en-bar.js";
import { addWords, locale, t } from "../i18n/index.js";
import { clock, serverNow } from "./clock.js";
import { $, all, icon, make, notice, text, typing } from "./dom.js";
import { zone } from "./live.js";
import "./bar.css";

addWords(words);

// Name of the time of the terminal at a moment, in one of the styles of Intl
const zoneIn = (timeZoneName) => {
  const format = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName });
  return (at) => format.formatToParts(at * 1000).find((p) => p.type === "timeZoneName").value;
};
const brief = zoneIn("short"),
  offset = zoneIn("shortOffset"),
  whole = zoneIn("long");
// Such as «CET, UTC+1», which in summer is «CEST, UTC+2». Many places have no letters of their own.
function zoneText(at) {
  const letters = brief(at),
    hours = offset(at).replace("GMT", "UTC");
  return /^GMT./.test(letters) ? hours : `${letters}, ${hours}`;
}

// `past` is the line of time, closePanels() closes all the panels, and `rail` tells whether trains come.
export function bar(past, closePanels, rail) {
  const { body } = document,
    header = $("header"),
    find = $("#find"),
    row = $("#ships"),
    card = $("#card"),
    // With few ships there is a row of buttons and no list.
    own = $("#shipList") ? null : make("div", ""),
    shipList = own ?? $("#shipList"),
    lenses = ["#minus", "#plus", "#full"].map((q) => $(q)),
    time = make("div", ""),
    hour = make("div", ""),
    season = make("small", ""),
    replay = make("button", ""),
    ships = make("button", ""),
    // The cross of a panel
    cross = (onclick) => {
      const e = make("button", "close");
      e.ariaLabel = t("Cerrar");
      e.append(icon("cross"));
      e.onclick = onclick;
      return e;
    };

  // The name goes with the address, whose end has the colours of the flag of the European Union.
  const name = $(".wordmark");
  name.role = "img";
  name.ariaLabel = "openterminal.eu";
  name.append(make("i", "dot"), make("span", "eu", "eu"));

  // In their corner, the name and the hour of what is seen, and under it the time that the terminal goes by
  // then
  time.id = "barTime";
  hour.append($("#timeHour"), season);
  time.append($(".logo"), name, hour);
  const tell = () => {
    const at = clock.live ? serverNow() : clock.time;
    text(season, zoneText(at));
    hour.title = whole(at).replace(/^./, (c) => c.toUpperCase());
  };
  tell();
  setInterval(tell, 1000);

  // What opens the line of time
  const open = (timed) => {
    body.classList.toggle("timed", timed);
    replay.setAttribute("aria-expanded", String(timed));
  };
  replay.id = "barPast";
  replay.title = t("Ver lo que ha pasado");
  replay.setAttribute("aria-controls", "timeline");
  replay.append(icon("past"), t("Historial"));
  replay.onclick = () => {
    open(!body.classList.contains("timed"));
    if (body.classList.contains("timed") && !$("#timeline").classList.contains("past"))
      notice(t("Elige un día, o arrastra hacia atrás el punto naranja"));
  };
  open(false);
  $("#timeline").prepend(past.day());
  // Without the line the scene is in the present.
  const now = cross(() => {
    if (!clock.live) past.live();
    open(false);
  });
  now.title = now.ariaLabel = t("Cerrar y volver al directo");
  $("#timeline").append(now);

  ships.id = "barShips";
  ships.title = ships.ariaLabel = rail ? t("Barcos y trenes") : t("Barcos");
  ships.append(icon("ship"));
  if (own) {
    const berths = all("#ships button:not(#shipCount)");
    own.id = "shipList";
    own.popover = "auto";
    for (const b of berths) b.addEventListener("click", () => own.hidePopover());
    own.append(...berths);
    row.append(own);
  }
  ships.popoverTargetElement = shipList;
  // The ships, the trains and the departures share the list, which begins with the ships.
  function tabs() {
    const box = make("div", "seg"),
      parts = [
        [t("Barcos"), "ships"],
        ...(rail ? [[t("Trenes"), "trains"]] : []),
        [t("Salidas"), "leaves"],
      ];
    const buttons = parts.map(([name, part]) => {
      const b = make("button", "", name);
      b.onclick = () => choose(part);
      return b;
    });
    function choose(chosen) {
      shipList.dataset.part = chosen;
      for (const [i, b] of buttons.entries()) {
        const own = parts[i][1] === chosen;
        b.classList.toggle("active", own);
        b.ariaPressed = String(own);
      }
    }
    choose("ships");
    box.append(...buttons);
    shipList.append($("#trainBoard"), $("#leaveBoard"));
    return box;
  }
  const title = make("div", "row");
  title.append(
    tabs(),
    cross(() => shipList.hidePopover()),
  );
  shipList.prepend(title);
  find.append(cross(() => find.classList.remove("open")));
  header.insertBefore(time, find);
  header.insertBefore(replay, find);
  header.insertBefore(ships, find);
  $("#findButton").dataset.short = t("Buscar");

  // Closes the card. What the camera follows goes on, and then the capsule above says it.
  $("#card > .row").append(cross(() => card.classList.add("fold")));

  // What opens from the bar, as [whether it is open, what closes it]
  const panels = all("aside"),
    panel = () => panels.find((a) => !a.hidden),
    pieces = [
      [() => body.classList.contains("timed"), () => open(false)],
      [() => shipList.matches(":popover-open"), () => shipList.hidePopover()],
      [() => find.classList.contains("open"), () => find.classList.remove("open")],
      [() => Boolean(panel()), closePanels],
    ],
    carded = () => !card.classList.contains("fold"),
    // Whether two pieces of the page are one over the other
    meet = (a, b) =>
      a.offsetLeft < b.offsetLeft + b.offsetWidth &&
      b.offsetLeft < a.offsetLeft + a.offsetWidth &&
      a.offsetTop < b.offsetTop + b.offsetHeight &&
      b.offsetTop < a.offsetTop + a.offsetHeight;
  let shown, // the one that is open
    told = false; // whether the card was
  // Only one is open at a time: the last one closes the one before, whatever opens it, and the simulation
  // closes them all. A panel and the card do the same when there is no room for both.
  function alone() {
    const now = pieces.filter(([isOpen]) => isOpen()),
      last = body.classList.contains("simulating")
        ? undefined
        : (now.find((p) => p !== shown) ?? now[0]);
    for (const p of now) if (p !== last) p[1]();
    shown = last;
    if (carded() && panel() && meet(card, panel())) {
      if (told) card.classList.add("fold");
      else closePanels();
    }
    told = carded();
  }
  const watch = new MutationObserver(alone);
  for (const e of [body, find, card, ...panels])
    watch.observe(e, { attributeFilter: ["class", "hidden"] });
  shipList.addEventListener("toggle", alone);

  // Zooming and the full screen go to the settings, and the origin of the orders under them.
  $("#lens").append(...lenses);
  $("#credit").before($("#update"));
  $("#simInfo").after($("#sources"));

  // Each button of the bar has its number, from left to right.
  const keyed = [replay, ships, $("#findButton"), ...all("#menu button:not([hidden])")];
  for (const [i, b] of keyed.entries()) {
    b.dataset.key = i + 1;
    b.setAttribute("aria-keyshortcuts", i + 1);
  }
  addEventListener("keydown", (e) => {
    // Neither a tick box nor a slider takes any text.
    const writes = typing(e) && !/^(checkbox|range)$/.test(e.target.type),
      covered = body.matches(".stowing") || !$("#editor").hidden || !$("#setup").hidden,
      // By its place on the keyboard, because in some of them the numbers go with the shift key
      button = keyed[e.code.match(/^(?:Digit|Numpad)([1-9])$/)?.[1] - 1];
    if (e.key === "Escape") open(false);
    else if (writes || e.ctrlKey || e.metaKey || e.altKey) return;
    else if (e.key === "+" || e.key === "-") lenses[e.key === "+" ? 1 : 0].click();
    else if (button && !covered) {
      e.preventDefault(); // the field of the search would take the number
      if (!e.repeat) button.click();
    }
  });
  body.classList.add("lowbar");
}
