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

  function frame(t, dt) {
    const s = panel.state;
    if (s) {
      const input = { x: 0, y: 0, z: 0 };
      for (const [axis, d] of held.values()) input[axis] = d;
      drive(s, site, input, dt);
    }
    railway.update(t, s);
    if ($("#railPanel").hidden) return;
    if (s) {
      text($("#railState"), driveStatus(s));
      text($("#railLock"), s.load === null ? "Bloquear" : "Soltar");
      text(
        $("#railInfo"),
        `${s.load === null ? "Sin carga" : code(s.load)} · altura ${(s.y - 1.4).toFixed(1).replace(".", ",")} m · ${s.moves} movimientos`,
      );
      return;
    }
    const c = railCrane(site, t),
      now = trains(site, t).find((n) => n.turn === c.turn);
    text($("#railState"), c.stage);
    text(
      $("#railInfo"),
      now
        ? `Vía ${now.track + 1} · ${now.loading ? "carga" : "descarga"} · ${c.move} de ${site.wagons} vagones`
        : "Esperando al siguiente tren",
    );
  }
  mode(false);
  return panel;
}
