import { lang, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { drive, driveStatus, startDrive, toggleLock } from "../model/drive.ts";
import { railCrane, trains } from "../model/rail.ts";
import { yardTrains, yardWork } from "../model/railyard.ts";
import { code } from "../model/sim.js";
import { railway } from "../scene/rail.js";
import { $, all, notice, text, typing } from "./dom.js";

const keys = {
  ArrowLeft: ["x", -1],
  ArrowRight: ["x", 1],
  ArrowUp: ["z", -1],
  ArrowDown: ["z", 1],
  KeyR: ["y", 1],
  PageUp: ["y", 1],
  KeyF: ["y", -1],
  PageDown: ["y", -1],
};

// Rail crane panel: follow the schedule or take the controls. `onChange` gets true by hand and
// false on the schedule. With a rail terminal it also runs once before this returns.
export function railPanel(onChange) {
  // Without a rail terminal there is nothing to move.
  if (!railway) return { state: null, frame() {}, takes: () => false };
  const { site } = railway,
    held = new Map(),
    panel = { state: null, frame, takes };
  // The schedule or the controls. By hand the rail terminal starts afresh, with the containers of
  // startDrive(), and what was moved before is lost.
  function mode(manual) {
    panel.state = manual ? startDrive(site) : null;
    held.clear();
    $("#railAuto").setAttribute("aria-pressed", String(!manual));
    $("#railManual").setAttribute("aria-pressed", String(manual));
    $("#railPad").hidden = !manual;
    onChange(manual);
  }
  // Takes or leaves a container, and says why when it cannot
  function lock() {
    const { ok, text: message } = toggleLock(panel.state);
    if (!ok) notice(message);
  }
  // Back to the schedule, whatever was done by hand
  $("#railAuto").onclick = () => mode(false);
  // Takes the controls, or starts again if they were already taken
  $("#railManual").onclick = () => mode(true);
  $("#railLock").onclick = lock;
  for (const b of all("[data-drive]")) {
    const [axis, d] = b.dataset.drive.split(":");
    // The capture keeps it pressed when the pointer slides off the button.
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      held.set(b, [axis, Number(d)]);
    };
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(end, () => held.delete(b));
  }
  // Whether a key belongs to the crane: only by hand, with its panel open and out of the fields
  function takes(e) {
    if (!panel.state || $("#railPanel").hidden || typing(e)) return false;
    return e.code === "Space" || e.code in keys;
  }
  // Space locks once, however long it is held.
  addEventListener("keydown", (e) => {
    if (!takes(e)) return;
    e.preventDefault();
    if (e.code !== "Space") held.set(e.code, keys[e.code]);
    else if (!e.repeat) lock();
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  addEventListener("blur", () => held.clear());

  // On every frame, with the hour of the scene and the seconds since the last one, 0.2 at most. It
  // also draws the trains, so it runs with the panel hidden. By hand the crane does not speed up
  // with the clock, and it waits while an incident of the simulation moves the trains.
  function frame(time, dt) {
    const s = railway.held ? null : panel.state;
    if (s) {
      const input = { x: 0, y: 0, z: 0 };
      for (const [axis, d] of held.values()) input[axis] = d;
      drive(s, site, input, dt);
    }
    railway.update(time, s);
    if ($("#railPanel").hidden) return;
    if (s) {
      text($("#railState"), driveStatus(s));
      text($("#railLock"), s.load === null ? t("Bloquear") : t("Soltar"));
      text(
        $("#railInfo"),
        t("{load}, altura {height} m, {n} movimientos", {
          load: s.load === null ? t("Sin carga") : code(s.load),
          height: (s.y - 1.4).toFixed(1).replace(".", lang === "es" ? "," : "."),
          n: s.moves,
        }),
      );
      return;
    }
    if (site.yard) {
      // The train on the move or, if none does, how many there are, and what each crane is doing
      const list = yardTrains(site, time),
        moving = list.find((n) => n.moving);
      text(
        $("#railState"),
        moving
          ? t(
              moving.s < 0
                ? "Entra un tren en la vía {track}"
                : moving.shift
                  ? "Sale el tren de la vía {track}"
                  : "Maniobra en la vía {track}",
              { track: moving.track + 1 },
            )
          : t("{n} trenes en las vías", { n: list.length }),
      );
      text(
        $("#railInfo"),
        yardWork(site, time)
          .map((c, j) =>
            t("Grúa {n}, vía {track}: {work}", {
              n: j + 1,
              track: c.track + 1,
              work: phrase(c.stage).toLowerCase(),
            }),
          )
          .join("\n"),
      );
      return;
    }
    const c = railCrane(site, time),
      now = trains(site, time).find((n) => n.turn === c.turn);
    text($("#railState"), phrase(c.stage));
    text(
      $("#railInfo"),
      now
        ? t("Vía {track}: {work}, {n} de {wagons} vagones", {
            track: now.track + 1,
            work: now.loading ? t("carga") : t("descarga"),
            n: c.move,
            wagons: site.wagons,
          })
        : t("Esperando al siguiente tren"),
    );
  }
  mode(false);
  return panel;
}
