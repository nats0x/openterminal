import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Raycaster, Vector3 } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { chase } from "../src/scene/camera.js";

// The camera of the scene, 58 m away from what it looks at, and the solids around it
function view(...solids) {
  const cam = new PerspectiveCamera(38, 16 / 9, 1, 4000),
    ctrl = new OrbitControls(cam);
  ctrl.maxTargetRadius = 880;
  const camera = chase(cam, ctrl, [solids]);
  cam.position.set(0, 18, 55);
  ctrl.update();
  return { cam, ctrl, camera };
}

test("la cámara solo sube por encima de lo que estorba al seguir un contenedor o un camión", () => {
  // As main.js follows a container, and as it follows a crane, a ship, the gate or the train
  for (const over of [true, undefined]) {
    const { cam, ctrl, camera } = view([-40, 0, 20, 40, 30, 24]);
    camera.set(true, ctrl.target, over);
    for (let i = 0; i < 60; i++) {
      camera.avoid(1 / 30);
      if (i < 59) camera.restore();
    }
    assert.equal(cam.position.y > 40, Boolean(over));
    assert.equal(ctrl.enablePan, !over);
  }
});

test("un clic da en lo que se ve, aunque la cámara haya subido para dibujarlo", () => {
  const { cam, ctrl, camera } = view([-40, 0, 20, 40, 30, 24]),
    point = new Vector3(9, 0, -6),
    drawn = new Vector3(),
    ray = new Raycaster();
  camera.set(true, ctrl.target, true);
  // The frames of main.js. `drawn` is where the point is on the screen.
  for (let i = 0; i < 60; i++) {
    ctrl.update();
    camera.avoid(1 / 30);
    cam.updateMatrixWorld();
    drawn.copy(point).project(cam);
    camera.restore();
  }
  assert.ok(Math.abs(cam.position.y - 18) < 1e-6);
  ray.setFromCamera(drawn, cam);
  assert.ok(ray.ray.distanceToPoint(point) < 0.01);
});

test("la cámara va con un barco hasta que se pierde de vista y de ahí a otra cosa sin saltos", () => {
  const { cam, ctrl, camera } = view(),
    ship = new Vector3(2200, 10, 110),
    crane = new Vector3(-150, 18, -4),
    from = new Vector3(),
    want = new Vector3();
  // Takes the camera to `to` in 25 frames, as main.js does, or in fewer when somebody stops it
  const fly = (to, frames = 25) => {
    from.copy(ctrl.target);
    for (let i = 1; i <= frames; i++) {
      to.x -= to === ship ? 0.4 : 0;
      ctrl.target.lerpVectors(from, to, i / 25);
      want.copy(ctrl.target);
      ctrl.update();
      assert.ok(ctrl.target.distanceTo(want) < 1e-6, `${ctrl.target.x} en vez de ${want.x}`);
    }
  };
  const still = () => {
    want.copy(ctrl.target);
    camera.track(crane);
    ctrl.update();
    assert.ok(ctrl.target.distanceTo(want) < 1e-6);
  };
  camera.set(true, ship);
  fly(ship);
  camera.set(true, ship);
  for (let i = 0; i < 200; i++) {
    ship.x -= 0.4;
    assert.ok(camera.track(ship));
    ctrl.update();
    assert.ok(ctrl.target.distanceTo(ship) < 1e-6);
  }
  // To a crane, but it is stopped on the way.
  camera.set(true, crane);
  fly(crane, 10);
  camera.set(true, crane);
  still();
  assert.ok(ctrl.target.x > 900);
  // Let go there, it can only come back: walking away takes it no further.
  camera.set(false, crane);
  still();
  const { x } = ctrl.target;
  for (const step of [30, 30, -30]) {
    ctrl.target.x += step;
    cam.position.x += step;
    camera.track(crane);
    ctrl.update();
  }
  assert.ok(Math.abs(ctrl.target.x - x + 30) < 1);
  // In the terminal the limit is the usual one.
  ctrl.target.set(100, 0, 0);
  camera.track(crane);
  ctrl.target.set(3000, 0, 0);
  ctrl.update();
  assert.ok(Math.abs(ctrl.target.x - 880) < 1e-6);
});

test("soltar un contenedor con la cámara subida no la devuelve atrás a mitad del vuelo siguiente", () => {
  const { cam, ctrl, camera } = view([-40, 0, 20, 40, 30, 24]);
  camera.set(true, ctrl.target, true);
  for (let i = 0; i < 60; i++) {
    camera.avoid(1 / 30);
    camera.restore();
  }
  // main.js does not call avoid() during a flight, and it draws and restores all the same
  camera.set(false, ctrl.target);
  cam.position.set(100, 50, 100);
  camera.restore();
  assert.deepEqual(cam.position.toArray(), [100, 50, 100]);
});

test("al soltar un contenedor la cámara se queda donde se ha dibujado", () => {
  const { cam, ctrl, camera } = view([-40, 0, 20, 40, 30, 24]);
  camera.set(true, ctrl.target, true);
  let drawn;
  for (let i = 0; i < 60; i++) {
    camera.avoid(1 / 30);
    drawn = cam.position.clone();
    camera.restore();
  }
  assert.ok(drawn.y > cam.position.y + 10);
  camera.set(false, ctrl.target);
  assert.ok(cam.position.distanceTo(drawn) < 1e-6);
});

test("al empezar a seguir una grúa la cámara sale ya por encima de lo que la tapa", () => {
  const { camera } = view([-40, 0, 20, 40, 30, 24]),
    from = new Vector3(0, 18, 55),
    at = new Vector3(0, 5, 0),
    way = camera.above(at, from);
  assert.ok(way.y > 30);
  assert.ok(Math.abs(way.length() - from.length()) < 1e-6);
  // With nothing in between it stays as it was.
  assert.ok(view([400, 0, 400, 410, 9, 410]).camera.above(at, from).distanceTo(from) < 1e-6);
});
