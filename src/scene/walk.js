import { Spherical, Vector3 } from "three";

// How much each key takes the camera forward and to the right, and how much it turns the view to the
// left and up without leaving the spot
const keys = {
    KeyW: [1, 0, 0, 0],
    KeyS: [-1, 0, 0, 0],
    KeyA: [0, -1, 0, 0],
    KeyD: [0, 1, 0, 0],
    KeyQ: [0, 0, 1, 0],
    KeyE: [0, 0, -1, 0],
    KeyR: [0, 0, 0, 1],
    KeyF: [0, 0, 0, -1],
  },
  eyes = 1.6; // metres over the ground from which the camera does not go down
// They carry the camera over the ground, faster the farther it is from what it looks at, or turn it on
// the spot. `ignored` tells the keys that belong to something else, `leave` drops what it follows and
// `free` tells whether it follows nothing.
export function walk(cam, ctrl, { ignored, leave, free, page = window }) {
  const held = new Set(),
    speed = new Vector3(),
    turn = new Vector3(), // to the left and up, in radians per second
    wish = new Vector3(),
    right = new Vector3(),
    ball = new Spherical(), // from what it looks at to the camera
    level = ctrl.maxPolarAngle; // as high as the mouse may look
  let aloft = false; // whether a key has left up in the air what it looks at
  const measure = () => ball.setFromVector3(wish.subVectors(cam.position, ctrl.target));
  // Turns the view on the spot. What it looks at goes round the camera and, unless the view only turns
  // to a side, it is put on the ground, or not much farther than now when that is too far.
  function look(side, up) {
    const { y } = cam.position;
    measure();
    ball.theta += side;
    if (up || aloft) {
      ball.phi = Math.min(2.6, Math.max(1e-4, ball.phi + up));
      const down = Math.cos(ball.phi),
        most = Math.min(ctrl.maxDistance, Math.max(ball.radius, 4 * y + 20));
      ball.radius = Math.max(ctrl.minDistance, down > 0 ? Math.min(y / down, most) : most);
    }
    ctrl.target.copy(cam.position).sub(wish.setFromSpherical(ball));
    aloft = ctrl.target.y > 0.1;
    // Or it would be brought nearer, and the camera with it.
    ctrl.maxTargetRadius = Math.max(ctrl.maxTargetRadius, ctrl.target.length());
  }
  page.addEventListener("keydown", (e) => {
    if (!keys[e.code] || e.ctrlKey || e.metaKey || e.altKey || ignored(e)) return;
    if (!held.size) leave();
    held.add(e.code);
  });
  page.addEventListener("keyup", (e) => held.delete(e.code));
  page.addEventListener("blur", () => held.clear());
  // The mouse turns round something on the ground, and goes as near it as always.
  ctrl.addEventListener("start", () => {
    if (aloft && free()) look(0, 0);
  });
  // On going away from something high, the camera slides over the ground instead of going under it.
  ctrl.addEventListener("change", () => {
    const low = Math.max(0, eyes - cam.position.y);
    cam.position.y += low;
    ctrl.target.y += low;
  });
  // On every frame, with dt in seconds. The camera and its target move together, at 15 m/s or more,
  // and slow down smoothly once the keys are up.
  return (dt) => {
    // From its right side, because looking straight down the camera has no direction ahead.
    right.setFromMatrixColumn(cam.matrixWorld, 0).setY(0).normalize();
    wish.set(0, 0, 0);
    let side = 0,
      up = 0;
    for (const code of held) {
      const [ahead, aside, left, above] = keys[code];
      wish.x += ahead * right.z + aside * right.x;
      wish.z += aside * right.z - ahead * right.x;
      side += 0.8 * left;
      up += 0.55 * above;
    }
    wish.setLength(wish.lengthSq() > 0.01 ? Math.max(15, 0.45 * ctrl.getDistance()) : 0);
    const soft = 1 - Math.exp(-9 * dt);
    speed.lerp(wish, soft);
    turn.lerp(wish.set(side, up, 0), soft);
    if (!held.size && speed.length() < 0.05) speed.set(0, 0, 0);
    if (!held.size && turn.length() < 0.001) turn.set(0, 0, 0);
    wish.copy(speed).multiplyScalar(dt);
    cam.position.add(wish);
    ctrl.target.add(wish);
    if (turn.x || turn.y) look(turn.x * dt, turn.y * dt);
    // Over the horizon the mouse may only bring the view down.
    ctrl.maxPolarAngle = Math.max(level, measure().phi);
  };
}
