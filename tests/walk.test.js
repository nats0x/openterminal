import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { walk } from "../src/scene/walk.js";

// A camera at `eye` that looks at the origin, with its keyboard
function scene(eye) {
  const page = new EventTarget(),
    cam = new PerspectiveCamera(),
    target = new Vector3(),
    out = { left: 0, writing: false };
  cam.position.set(...eye);
  cam.lookAt(target);
  cam.updateMatrixWorld();
  const move = walk(
    cam,
    { target, getDistance: () => cam.position.distanceTo(target) },
    { page, ignored: () => out.writing, leave: () => out.left++ },
  );
  const key = (type, code, more) =>
    page.dispatchEvent(Object.assign(new Event(type), { code }, more));
  const run = (seconds) => {
    for (let i = 0; i < seconds * 40; i++) move(1 / 40);
  };
  return Object.assign(out, { cam, target, key, run, page });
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
    assert.ok(Math.hypot(way.x - x, way.z - z) < 1e-6 && s.target.length() > 40, code);
    // The view does not turn or change its height.
    assert.ok(
      s.cam.position
        .clone()
        .sub(s.target)
        .distanceTo(new Vector3(0, 60, 80)) < 1e-6,
    );
    s.key("keyup", code);
    s.run(2);
    const { x: stop } = s.target.clone();
    s.run(1);
    assert.equal(s.target.x, stop);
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
  s.key("keydown", "KeyQ");
  s.run(1);
  assert.equal(s.target.length(), 0);
  assert.equal(s.left, 0);
  for (let i = 0; i < 3; i++) s.key("keydown", "KeyA");
  assert.equal(s.left, 1);
  s.page.dispatchEvent(new Event("blur"));
  s.run(2);
  const { x } = s.target;
  s.run(1);
  assert.equal(s.target.x, x);
});
