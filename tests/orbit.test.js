import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera } from "three";
import { motion, orbit } from "../src/scene/orbit.js";

// Degrees that the camera turns when a pointer of a kind is dragged 90 pixels to the right on a canvas
// 900 pixels high
function turned(pointerType) {
  const canvas = Object.assign(new EventTarget(), {
      ...{ clientHeight: 900, style: {}, getRootNode: () => new EventTarget() },
      ...{ setPointerCapture() {}, releasePointerCapture() {} },
    }),
    cam = new PerspectiveCamera(),
    ctrl = orbit(cam, canvas),
    send = (type, x) =>
      canvas.dispatchEvent(
        Object.assign(new Event(type), {
          ...{ pointerType, pointerId: 1, button: 0, clientX: x, clientY: 50, pageX: x, pageY: 50 },
        }),
      );
  cam.position.set(0, 60, 80);
  ctrl.update();
  const from = ctrl.getAzimuthalAngle();
  send("pointerdown", 100);
  for (let x = 110; x <= 190; x += 10) send("pointermove", x);
  send("pointerup", 190);
  for (let i = 0; i < 200; i++) ctrl.update();
  return ((from - ctrl.getAzimuthalAngle()) * 180) / Math.PI;
}

test("Con el ratón se gira menos de la mitad que con el dedo", () => {
  const [finger, mouse, pen] = ["touch", "mouse", "pen"].map(turned);
  // A tenth of the height of the canvas is a tenth of a turn.
  assert.ok(Math.abs(finger - 36) < 0.1, `con el dedo, ${finger}`);
  assert.ok(mouse > 10 && mouse < 18, `con el ratón, ${mouse}`);
  assert.equal(pen, mouse);
});

test("Se sabe si una cámara se ha movido, y deja de moverse poco después de soltarla", () => {
  motion.any = false;
  turned("mouse");
  assert.ok(motion.any);
  const cam = new PerspectiveCamera(),
    ctrl = orbit(cam, Object.assign(new EventTarget(), { style: {}, getRootNode: () => cam }));
  cam.position.set(0, 60, 80);
  ctrl.update();
  motion.any = false;
  for (let i = 0; i < 10; i++) ctrl.update();
  assert.ok(!motion.any);
  // As a flight or something followed moves it
  cam.position.x += 0.5;
  ctrl.update();
  assert.ok(motion.any);
});
