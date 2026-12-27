import { OrbitControls } from "three/addons/controls/OrbitControls.js";

// Whether a camera has moved since the last frame, for whatever reason. animate() clears it.
export const motion = { any: false };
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
  ctrl.addEventListener("change", () => {
    motion.any = true;
  });
  return ctrl;
}
