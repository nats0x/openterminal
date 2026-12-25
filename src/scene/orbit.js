import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// Controls of a camera with the mouse and the fingers, which stop softly. With a finger a whole turn
// takes as many pixels as the view is high, and with the mouse two and a half times as many.
export function orbit(cam, canvas) {
  const ctrl = new OrbitControls(cam, canvas);
  ctrl.enableDamping = true;
  ctrl.dampingFactor = 0.16;
  ctrl.addEventListener("start", () => {
    // From 3 on, its states are those of the fingers.
    ctrl.rotateSpeed = ctrl.state > 2 ? 1 : 0.4;
  });
  return ctrl;
}
