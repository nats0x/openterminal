import { Vector3 } from "three";

// W, A, S and D: how much forward and how much to the right
const keys = { KeyW: [1, 0], KeyS: [-1, 0], KeyA: [0, -1], KeyD: [0, 1] };
// They carry the camera over the ground, faster the farther it is from what it looks at.
// ignored tells the keys that belong to something else, and leave drops what it follows.
export function walk(cam, ctrl, { ignored, leave, page = window }) {
  const held = new Set(),
    speed = new Vector3(),
    wish = new Vector3(),
    right = new Vector3();
  page.addEventListener("keydown", (e) => {
    if (!keys[e.code] || e.ctrlKey || e.metaKey || e.altKey || ignored(e)) return;
    if (!held.size) leave();
    held.add(e.code);
  });
  page.addEventListener("keyup", (e) => held.delete(e.code));
  page.addEventListener("blur", () => held.clear());
  return (dt) => {
    // From its right side, because looking straight down the camera has no direction ahead.
    right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    wish.set(0, 0, 0);
    for (const code of held) {
      const [ahead, side] = keys[code];
      wish.x += ahead * right.z + side * right.x;
      wish.z += side * right.z - ahead * right.x;
    }
    wish.setLength(wish.lengthSq() > 0.01 ? Math.max(15, 0.45 * ctrl.getDistance()) : 0);
    speed.lerp(wish, 1 - Math.exp(-9 * dt));
    if (!held.size && speed.length() < 0.05) speed.set(0, 0, 0);
    wish.copy(speed).multiplyScalar(dt);
    cam.position.add(wish);
    ctrl.target.add(wish);
  };
}
