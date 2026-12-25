import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { orbit } from "../src/scene/orbit.js";
import { walk } from "../src/scene/walk.js";

// A camera at `eye` that looks at a point of the ground, the origin by default, with its keyboard
function scene(eye, at = [0, 0, 0]) {
  const page = new EventTarget(),
    cam = new PerspectiveCamera(),
    ctrl = orbit(cam),
    { target } = ctrl,
    out = { left: 0, writing: false, following: false };
  Object.assign(ctrl, { maxPolarAngle: 1.56, minDistance: 10, maxTargetRadius: 880 });
  target.set(...at);
  cam.position.set(...eye);
  const frame = () => {
    ctrl.update();
    cam.updateMatrixWorld();
  };
  frame();
  const move = walk(cam, ctrl, {
    ...{ page, ignored: () => out.writing, leave: () => out.left++, free: () => !out.following },
  });
  const key = (type, code, more) =>
    page.dispatchEvent(Object.assign(new Event(type), { code }, more));
  // The frames of main.js
  const run = (seconds) => {
    for (let i = 0; i < seconds * 40; i++) {
      move(1 / 40);
      frame();
    }
  };
  // Keeps a key down for a while, and waits until the view stops
  const press = (code, seconds) => {
    key("keydown", code);
    run(seconds);
    key("keyup", code);
    run(2);
  };
  // Degrees that the view is turned to the left, from the north, and over the horizon
  const look = () => {
    const { x, y, z } = cam.getWorldDirection(new Vector3());
    return [Math.atan2(-x, -z), Math.asin(y)].map((v) => (v * 180) / Math.PI);
  };
  return Object.assign(out, { cam, ctrl, target, key, run, press, look, frame, page });
}

test("W, A, S y D mueven la cámara hacia donde mira, y se para al soltarlas", () => {
  for (const [code, x, z] of [
    ["KeyW", 0, -1],
    ["KeyS", 0, 1],
    ["KeyA", -1, 0],
    ["KeyD", 1, 0],
  ]) {
    const s = scene([0, 60, 80]);
    s.key("keydown", code);
    s.run(1);
    const way = s.target.clone().normalize();
    assert.ok(Math.hypot(way.x - x, way.z - z) < 1e-6 && s.target.length() > 30, code);
    // The view does not turn or change its height.
    assert.ok(
      s.cam.position
        .clone()
        .sub(s.target)
        .distanceTo(new Vector3(0, 60, 80)) < 1e-6,
    );
    s.key("keyup", code);
    s.run(2);
    const stop = s.target.clone();
    s.run(1);
    assert.ok(s.target.distanceTo(stop) < 1e-9);
  }
});

test("dos teclas van en diagonal a la misma velocidad y las contrarias se anulan", () => {
  const one = scene([0, 60, 80]),
    two = scene([0, 60, 80]),
    none = scene([0, 60, 80]);
  one.key("keydown", "KeyW");
  for (const code of ["KeyW", "KeyD"]) two.key("keydown", code);
  for (const code of ["KeyW", "KeyS"]) none.key("keydown", code);
  for (const s of [one, two, none]) s.run(1);
  assert.ok(Math.abs(one.target.length() - two.target.length()) < 1e-6);
  assert.ok(two.target.x > 1 && two.target.z < -1);
  assert.equal(none.target.length(), 0);
});

test("también se mueve mirando desde arriba", () => {
  const s = scene([0, 300, 0.001]);
  s.key("keydown", "KeyW");
  s.run(1);
  assert.ok(s.target.z < -50 && Math.abs(s.target.x) < 1);
});

test("suelta lo que sigue una vez, y no se mueve al escribir ni con Ctrl", () => {
  const s = scene([0, 60, 80]);
  s.writing = true;
  s.key("keydown", "KeyA");
  s.writing = false;
  s.key("keydown", "KeyS", { ctrlKey: true });
  s.key("keydown", "KeyP");
  s.run(1);
  assert.equal(s.target.length(), 0);
  assert.equal(s.left, 0);
  for (let i = 0; i < 3; i++) s.key("keydown", "KeyA");
  assert.equal(s.left, 1);
  s.page.dispatchEvent(new Event("blur"));
  s.run(2);
  const { x } = s.target;
  s.run(1);
  assert.ok(Math.abs(s.target.x - x) < 1e-9);
});

test("Q y E giran la vista a los lados sin que la cámara se mueva del sitio", () => {
  // Also at the edge of the port, where what it looks at ends up farther than the mouse may take it
  for (const [eye, at] of [
    [[0, 60, 80], undefined],
    [
      [860, 40, 0],
      [860, 0, -120],
    ],
  ])
    for (const [code, way] of [
      ["KeyQ", 1],
      ["KeyE", -1],
    ]) {
      const s = scene(eye, at),
        [side, tilt] = s.look();
      s.press(code, 1);
      const [then, still] = s.look(),
        turned = ((way * (then - side) + 540) % 360) - 180;
      assert.ok(turned > 25 && turned < 70, `${code} gira ${turned}`);
      assert.ok(Math.abs(still - tilt) < 1e-6);
      assert.ok(s.cam.position.distanceTo(new Vector3(...eye)) < 1e-6);
      assert.equal(s.left, 1);
    }
});

test("R y F suben y bajan la vista sin moverse, hasta el cielo y hasta el suelo que se pisa", () => {
  const eye = new Vector3(0, 60, 80),
    s = scene([0, 60, 80]),
    [side, tilt] = s.look();
  s.press("KeyR", 0.5);
  assert.ok(s.look()[1] > tilt + 5 && s.look()[1] < 0);
  // What it looks at is still on the ground.
  assert.ok(Math.abs(s.target.y) < 1e-6);
  s.press("KeyR", 9);
  assert.ok(s.look()[1] > 45 && s.look()[1] < 70, `llega a ${s.look()[1]}`);
  s.press("KeyF", 9);
  assert.ok(s.look()[1] < -89);
  assert.ok(Math.abs(s.target.y) < 1e-6);
  // And from there it goes up again towards the same side.
  s.press("KeyR", 1);
  assert.ok(Math.abs(s.look()[0] - side) < 1e-3);
  assert.ok(s.cam.position.distanceTo(eye) < 1e-6);
});

test("Mirando hacia arriba, el ratón baja la vista y al alejarse no se mete bajo tierra", () => {
  const s = scene([0, 5, 20]);
  s.press("KeyR", 2);
  const [, tilt] = s.look();
  assert.ok(tilt > 20);
  // The wheel, away from what it looks at
  for (let i = 0; i < 40; i++) {
    s.ctrl.dispatchEvent({ type: "start" });
    s.cam.position.sub(s.target).multiplyScalar(1.05).add(s.target);
    s.run(0.05);
    assert.ok(s.cam.position.y > 1.5, `a ${s.cam.position.y} m`);
    assert.ok(Math.abs(s.look()[1] - tilt) < 1e-6);
  }
  // The mouse brings it down to the ground. After that it does not go over the horizon again.
  const drag = (angle) => {
    s.ctrl._rotateUp(angle);
    s.run(1);
  };
  drag(1.2);
  assert.ok(s.look()[1] < -10);
  drag(-3);
  assert.ok(s.look()[1] < 0);
});

test("Lo que se mira vuelve al suelo al tocar el ratón, salvo si la cámara sigue algo", () => {
  for (const following of [false, true]) {
    const s = scene([0, 60, 80]);
    s.press("KeyR", 1.5);
    const high = s.target.y;
    assert.ok(high > 20);
    s.ctrl._rotateUp(0.6);
    s.run(1);
    s.following = following;
    s.ctrl.dispatchEvent({ type: "start" });
    assert.ok(following ? s.target.y === high : Math.abs(s.target.y) < 1e-6, `a ${s.target.y} m`);
  }
});
