// A simulated train on its way to the terminal, seen from beside it, with how fast it goes, what it has left
// and when it comes, and with what is on each wagon. Once it comes out of the tunnel it is followed in the terminal.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { drift } from "../model/arrivals.js";
import { shipFor } from "../model/departures.js";
import { code, lines } from "../model/sim.js";
import { trainLoad } from "../model/trainload.js";
import { routeOf, simulatedTrains } from "../model/traintrip.js";
import { rideScene as view } from "../scene/ride.js";
import { oneLine, when } from "./board.js";
import { $, all, text } from "./dom.js";
import { loadStrip } from "./loadstrip.js";
import { kind, unit } from "./moves.js";
import { railLine } from "./railline.js";

// `world` is { G, port } of the scene and `arrive` gets the row of the train when it is in sight there.
// Returns open(), for a row of simulatedTrains(), and frame(), which animate() calls on every frame.
export function ride({ G: { rail: site }, port }, arrive) {
  const box = $("#ride"),
    line = railLine($("#rideWay")),
    strip = loadStrip($("#rideLoad"), (place) => choose(place)),
    names = { reefer: t("Reefer"), tank: t("Cisterna") },
    tonnes = (n, digits) =>
      t("{n} t", { n: n.toLocaleString(locale, { maximumFractionDigits: digits }) });
  let row = null,
    places = [], // for a container, of trainLoad()
    picked, // the one of the container that is on the panel
    hour = 0, // of the scene
    asked = 0, // moment of the page at which the row was worked out
    from; // what had the focus before
  // Writes what changes on the way, at the hour `now` of the scene
  function tell(now) {
    hour = now;
    const { far, seen, arrival, eta, late, turn, engine } = row;
    text($("#rideSpeed"), `${Math.round(seen.speed)} km/h`);
    text($("#rideHour"), when(arrival ?? eta, now));
    text($("#rideLate"), typeof late === "number" ? drift(late) : t("Prevista"));
    line(far, 1000 * routeOf(turn).km, engine);
  }
  // Goes to the container of a place and tells what it is, or stops telling it
  function choose(place) {
    picked = place;
    strip.mark(place);
    view.show(place?.id, place?.feet);
    $("#rideBox").hidden = !place;
    box.classList.toggle("picked", Boolean(place));
    if (!place) return;
    press("boxes");
    const { n, cargo, mass, at, crane, road } = place.box;
    $("#rideUnit").replaceChildren(
      kind("Descarga"),
      unit(code(n), lines[n % 8], "b", String(place.feet)),
    );
    text($("#rideWagon"), t("{n} de {total}", { n: place.wagon, total: row.wagons }));
    text($("#rideMass"), oneLine([tonnes(mass, 1), names[cargo]]));
    text($("#rideOff"), `${when(at, hour)}, RMG-${String(crane).padStart(2, "0")}`);
    // The ship of the ones that go on, the same as in the list of departures
    const ship = road && shipFor(port, row.turn, { n, at })?.ship.vessel;
    text(
      $("#rideTo"),
      ship ? t("Camión, para el {ship}", { ship }) : road ? t("Camión") : t("Pila del tren"),
    );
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
      const name = b.dataset.ride;
      choose(name === "boxes" ? (picked ?? places.find((p) => p.box)) : undefined);
      if (!picked) view.look(name);
      press(name);
    };
  // A press that does not turn the view chooses a container.
  let down = null;
  $("#rideView").onpointerdown = (e) => {
    down = [e.clientX, e.clientY];
  };
  // Within 5 pixels it is a click.
  $("#rideView").onpointerup = (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const id = view.pick(e.clientX, e.clientY);
    choose(places.find((p) => p.id === id));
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
      const { long, places: all } = trainLoad(site, train.turn),
        full = all.filter((p) => p.box),
        sum = (list, of) => list.reduce((n, p) => n + of(p), 0);
      places = all;
      picked = undefined;
      $("#rideBox").hidden = true;
      box.classList.remove("picked");
      $('[data-ride="boxes"]').hidden = !full.length;
      text(
        $("#rideSum"),
        full.length
          ? oneLine([
              t("{n} contenedores", { n: full.length }),
              `${sum(full, (p) => p.feet / 20)} TEU`,
              tonnes(
                sum(full, (p) => p.box.mass),
                0,
              ),
              t("{n} huecos libres", { n: all.length - full.length }),
            ])
          : t("Viene vacío, a cargar"),
      );
      tell(now);
      document.body.classList.add("stowing");
      box.hidden = false;
      view.open($("#rideView"), $("#ridePanel"), train.turn, train.seen.speed / 3.6);
      strip.open(all, long, train.engine);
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
