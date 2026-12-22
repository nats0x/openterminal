import { lang, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { drive, driveStatus, startDrive, toggleLock } from "../model/drive.ts";
import { railCrane, trains } from "../model/rail.ts";
import { code } from "../model/sim.js";
import { railway } from "../scene/rail.js";
import { $, all, notice, text } from "./dom.js";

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

// Rail crane panel: follow the schedule or take the controls.
export function railPanel(onChange) {
  if (!railway) return { state: null, frame() {} };
  const { site } = railway,
    held = new Map(),
    panel = { state: null, frame };
  const typing = (e) => /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName);
  function mode(manual) {
    panel.state = manual ? startDrive(site) : null;
    held.clear();
    $("#railAuto").setAttribute("aria-pressed", String(!manual));
    $("#railManual").setAttribute("aria-pressed", String(manual));
    $("#railPad").hidden = !manual;
    onChange(manual);
  }
  function lock() {
    const { ok, text: message } = toggleLock(panel.state);
    if (!ok) notice(message);
  }
  $("#railAuto").onclick = () => mode(false);
  $("#railManual").onclick = () => mode(true);
  $("#railLock").onclick = lock;
  for (const b of all("[data-drive]")) {
    const [axis, d] = b.dataset.drive.split(":");
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId);
      held.set(b, [axis, Number(d)]);
    };
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"])
      b.addEventListener(end, () => held.delete(b));
  }
  addEventListener("keydown", (e) => {
    if (!panel.state || $("#railPanel").hidden || typing(e)) return;
    if (e.code === "Space") {
      e.preventDefault();
      if (!e.repeat) lock();
    } else if (keys[e.code]) {
      e.preventDefault();
      held.set(e.code, keys[e.code]);
    }
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  addEventListener("blur", () => held.clear());

  function frame(time, dt) {
    const s = panel.state;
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
        t("{load} · altura {height} m · {n} movimientos", {
          load: s.load === null ? t("Sin carga") : code(s.load),
          height: (s.y - 1.4).toFixed(1).replace(".", lang === "es" ? "," : "."),
          n: s.moves,
        }),
      );
      return;
    }
    const c = railCrane(site, time),
      now = trains(site, time).find((n) => n.turn === c.turn);
    text($("#railState"), phrase(c.stage));
    text(
      $("#railInfo"),
      now
        ? t("Vía {track} · {work} · {n} de {wagons} vagones", {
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
