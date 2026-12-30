// A simulated train on its way to the terminal, seen from beside it, with how fast it goes, what it has left
// and when it comes. Once it comes out of the tunnel it is followed in the terminal.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { drift } from "../model/arrivals.js";
import { routeOf, simulatedTrains } from "../model/traintrip.js";
import { rideScene as view } from "../scene/ride.js";
import { oneLine, when } from "./board.js";
import { $, all, text } from "./dom.js";
import { railLine } from "./railline.js";

// `site` is the rail terminal of the scene and `arrive` gets the row of the train when it is in sight there.
// Returns open(), for a row of simulatedTrains(), and frame(), which animate() calls on every frame.
export function ride(site, arrive) {
  const box = $("#ride"),
    line = railLine($("#rideWay"));
  let row = null,
    asked = 0, // moment of the page at which the row was worked out
    from; // what had the focus before
  // Writes what changes on the way, at the hour `now` of the scene
  function tell(now) {
    const { far, seen, arrival, eta, late, turn, engine } = row;
    text($("#rideSpeed"), `${Math.round(seen.speed)} km/h`);
    text($("#rideHour"), when(arrival ?? eta, now));
    text($("#rideLate"), typeof late === "number" ? drift(late) : t("Prevista"));
    line(far, 1000 * routeOf(turn).km, engine);
  }
  // Frees the scene of the train and goes back to the terminal, with the focus where it was
  function close() {
    view.close();
    row = null;
    box.hidden = true;
    document.body.classList.remove("stowing");
    from?.focus();
  }
  // Marks the button of a camera
  const press = (name) => {
    for (const b of all("[data-ride]")) b.ariaPressed = String(b.dataset.ride === name);
  };
  $("#rideClose").onclick = close;
  for (const b of all("[data-ride]"))
    b.onclick = () => {
      view.look(b.dataset.ride);
      press(b.dataset.ride);
    };
  // Before any other listener, so that Escape closes this view and not the panels behind it
  addEventListener(
    "keydown",
    (e) => {
      if (!row || e.key !== "Escape") return;
      e.stopImmediatePropagation();
      close();
    },
    true,
  );
  return {
    open(train, now) {
      row = train;
      asked = performance.now();
      from = document.activeElement;
      text($("#rideName"), `${train.operator} ${train.name}`);
      text(
        $("#rideFrom"),
        oneLine([
          t("Desde {place}", { place: train.origin }),
          phrase(`Vía ${train.track}`),
          t("{n} vagones", { n: train.wagons }),
        ]),
      );
      tell(now);
      document.body.classList.add("stowing");
      box.hidden = false;
      view.open($("#rideView"), $("#ridePanel"), train.turn, train.seen.speed / 3.6);
      press("engine");
      $("#rideClose").focus();
    },
    // Draws the train instead of the terminal, at the hour `time` of the scene. False when it is not on show.
    frame(now, time) {
      if (!row) return false;
      if (performance.now() - asked > 500) {
        asked = performance.now();
        const next = simulatedTrains(site, time).find((r) => r.turn === row.turn);
        if (next?.far === undefined) {
          close();
          if (next) arrive(next);
          return false;
        }
        row = next;
        tell(time);
      }
      view.frame(now, row.seen.speed / 3.6);
      return true;
    },
  };
}
