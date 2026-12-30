// A train on its way, seen from beside it. It has its own scene and camera, as the load of a ship, and the
// terminal is not drawn meanwhile. The train stays still, going to +X, and the country goes by.
import * as T from "three";
import { ease } from "../model/coast.js";
import { longOf } from "../model/sizes.js";
import { countryside } from "./countryside.js";
import { setLamps } from "./light.js";
import { beside, orbit } from "./orbit.js";
import { railway } from "./rail.js";
import { ranges } from "./relief.js";
import { r, software, scene as terminal } from "./stage.js";

const still = matchMedia("(prefers-reduced-motion: reduce)"),
  toSun = new T.Vector3(150, 210, 230),
  light = {
    day: { value: 1 },
    warmth: { value: 0 },
    sunlight: { value: toSun.clone().normalize() },
  },
  beyond = 3400, // metres from which the trains of the other track come
  // Where each camera looks at and from where, in metres from the middle of the engine or, for the boxes, from
  // the one that it looks at
  views = {
    engine: { to: [-9, 2.6, 0], from: [25, 4.4, 21] },
    boxes: { to: [0, 2.5, 0], from: [9, 6.4, 25] },
    train: { to: [-95, 0, -10], from: [70, 58, 150] },
  };
// The chosen container, marked as in the terminal
const mark = new T.Group();
{
  const size = new T.BoxGeometry(1, 2.73, 2.55);
  mark.add(
    new T.LineSegments(
      new T.EdgesGeometry(size),
      new T.LineBasicMaterial({ color: 0x2dffce, depthTest: false, transparent: true }),
    ),
    new T.Mesh(
      size,
      new T.MeshBasicMaterial({
        ...{ color: 0x26ffcc, transparent: true, opacity: 0.22, depthWrite: false },
      }),
    ),
  );
  mark.children[0].renderOrder = 10;
}
// What stays from one train to the next, made the first time that one is seen
let scene, cam, sun, land, sky;
function prepare() {
  scene = new T.Scene();
  scene.fog = new T.FogExp2(0xdceefa, 0.00038);
  cam = new T.PerspectiveCamera(34, 1, 0.6, 16000);
  sun = new T.DirectionalLight(0xffeeda, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(software ? 1024 : 2048);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, {
    left: -120,
    right: 120,
    top: 60,
    bottom: -60,
    near: 1,
    far: 700,
  });
  sky = terminal.getObjectByName("sky").clone(false);
  sky.material = sky.material.clone();
  Object.assign(sky.material.uniforms, light);
  ranges(sky, light);
  land = countryside();
  scene.add(mark, sun, sun.target, new T.HemisphereLight(0xe6f4ff, 0x9aa07e, 1.55), land, sky);
}

const o = new T.Object3D(),
  tone = new T.Color();
// A train as stock() of the railway gives it: its group, its length, each container by its number in the train, the
// number of a copy of one of its meshes, and the function that shakes what is on the springs, `run` metres after
// it left and as much as `much` from 0 to 1
function convoy(pieces, shadow) {
  const g = new T.Group(),
    kinds = Map.groupBy(pieces, ([mesh]) => mesh),
    loose = [];
  for (const [mesh, list] of kinds) {
    const m = new T.InstancedMesh(mesh.geometry, mesh.material, list.length);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    m.frustumCulled = false;
    for (const [i, [, x, y, angle, color]] of list.entries()) {
      o.position.set(x, y, 0);
      o.rotation.set(0, angle, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (color !== undefined) m.setColorAt(i, tone.setHex(color));
    }
    g.add(m);
    loose.push([m, list]);
  }
  return {
    g,
    long: -Math.min(...pieces.map(([, x]) => x)),
    boxes: new Map(pieces.filter((p) => p[5] !== undefined).map((p) => [p[5], p])),
    idOf: (mesh, i) => loose.find(([m]) => m === mesh)[1][i][5],
    shake(run, much) {
      for (const [m, list] of loose) {
        for (let i = 0; i < list.length; i++) {
          // Every fourteen metres of train are moved by another bump of the track.
          const p = list[i],
            bump = run / 9 + 2.4 * Math.round(p[1] / 14);
          o.position.set(
            p[1],
            p[2] + 0.012 * much * Math.sin(1.7 * bump),
            0.022 * much * Math.sin(bump),
          );
          o.rotation.set(0.0045 * much * Math.sin(0.8 * bump + 1), p[3], 0);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

let own = null, // the train on show
  others = [], // the ones of the other track, which come one after another
  coming = null, // { train, x } of the one that comes or goes by now
  rest = 0, // seconds to the next one
  ctrl,
  night,
  panel,
  kind = "engine",
  flight = null, // of the camera to another place
  goal = null, // X to which the camera goes along the train
  run = 0, // metres gone
  pace = null, // speed in metres a second, now
  last = 0; // moment of the last frame
const jolt = [0, 0]; // pixels that the view is moved by the track

export const rideScene = {
  // Shows the train of a turn at `speed` m/s. `view` takes the pointer, and `element` is the panel, already in
  // sight, that the camera leaves free.
  open(view, element, turn, speed) {
    this.close();
    if (!scene) prepare();
    panel = element;
    night = setLamps(0);
    own = convoy(railway.stock(turn), true);
    scene.add(own.g);
    pace = speed;
    sun.target.position.x = Number.NaN; // the first frame puts it in its place
    others = [turn + 2, turn + 3];
    if (!still.matches) this.send(900); // behind the camera, which looks back
    ctrl = orbit(cam, view);
    Object.assign(ctrl, { maxPolarAngle: 1.555, minDistance: 9, maxDistance: 620 });
    ctrl.addEventListener("start", () => {
      flight = goal = null;
    });
    mark.visible = false;
    this.look("engine");
    // It comes from ahead of the train, which catches up with it.
    if (!still.matches) {
      flight.from.set(118, 1.7, 8.5);
      flight.target.set(0, 2.6, 0);
      flight.seconds = 2.6;
    } else flight.start = -1e9;
  },
  // Goes to one of `views`, the one of the boxes at x. On a narrow screen the camera goes further away, for as
  // much to fit across.
  look(name, x = 0) {
    const { to, from } = views[name],
      wide = Math.max(1, 1.45 / beside(cam, panel)),
      target = new T.Vector3(...to);
    kind = name;
    goal = null;
    flight = {
      start: null,
      seconds: still.matches ? 0 : 1.1,
      ...{ to: target, target: ctrl.target.clone(), from: cam.position.clone() },
      eye: new T.Vector3(...from).sub(target).multiplyScalar(wide).add(target),
    };
    target.x += x;
    flight.eye.x += x;
  },
  // Marks the container `id` of the train, of so many feet, and goes along the train up to it. Whoever was looking at
  // another one keeps the angle. Without an id it only takes the mark away.
  show(id, feet) {
    mark.visible = id !== undefined;
    if (!mark.visible) return;
    const [, x, y] = own.boxes.get(id);
    mark.position.set(x, y, 0);
    mark.scale.x = longOf(feet) + 0.06;
    if (kind !== "boxes" || still.matches) this.look("boxes", x);
    else if (flight) {
      const more = x - flight.to.x;
      flight.to.x += more;
      flight.eye.x += more;
    } else goal = x;
  },
  // Number in the train of the container under a point of the screen, or undefined
  pick(x, y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), cam);
    const [hit] = ray.intersectObjects(own.g.children);
    return hit && own.idOf(hit.object, hit.instanceId);
  },
  // Draws this scene instead of the terminal, on every frame while it is open. now is in ms and `speed`, in
  // m/s, is the one that the train has to take.
  frame(now, speed) {
    const dt = Math.min(0.2, (now - last) / 1000);
    last = now;
    // As much as a freight train brakes and a bit more than it takes to speed up
    pace += Math.max(-0.9 * dt, Math.min(0.6 * dt, speed - pace));
    const going = still.matches ? 0 : pace,
      much = Math.min(1, going / 28);
    run += going * dt;
    land.run(going, dt, cam.position.x);
    own.shake(run, much);
    this.meet(going, dt);
    // The track also shakes who looks from near.
    const near = much * Math.max(0, 1 - ctrl.getDistance() / 90);
    jolt[0] = near * (Math.sin(run / 3.1) + Math.sin(run / 1.3));
    jolt[1] = near * (Math.sin(run / 2.3) + Math.sin(run / 0.9));
    beside(cam, panel, jolt);
    if (flight) {
      flight.start ??= now;
      const { start, seconds, to, target, from, eye } = flight,
        k = seconds ? ease(0, 1000 * seconds, now - start) : 1;
      ctrl.target.lerpVectors(target, to, k);
      cam.position.lerpVectors(from, eye, k);
      if (k === 1) flight = null;
    } else {
      // Whoever moves the view to the sides goes along the train, and never away from it.
      const { x, y, z } = ctrl.target,
        to = views[kind].to;
      let along = Math.max(-own.long, Math.min(0, x));
      if (goal !== null) {
        along += (goal - along) * (1 - Math.exp(-7 * dt));
        if (Math.abs(goal - along) < 0.01) goal = null;
      }
      ctrl.target.set(along, to[1], to[2]);
      cam.position.x += along - x;
      cam.position.y += to[1] - y;
      cam.position.z += to[2] - z;
    }
    ctrl.update();
    // Never under the ground
    cam.position.y = Math.max(0.9, cam.position.y);
    sky.position.copy(cam.position);
    // The shadows go with what is seen of the train.
    const x = Math.max(-own.long, Math.min(0, ctrl.target.x));
    if (x !== sun.target.position.x) {
      sun.target.position.x = x;
      sun.position.copy(toSun).add(sun.target.position);
      r.shadowMap.needsUpdate = true;
    }
    r.render(scene, cam);
  },
  // The trains of the other track: they come at their own speed, go by and leave some time without any.
  meet(going, dt) {
    if (coming) {
      coming.x -= (26 + going) * dt;
      coming.train.g.position.x = coming.x;
      if (coming.x + coming.train.long > -beyond) return;
      coming.train.g.removeFromParent();
      others.push(coming.turn);
      coming = null;
      rest = 14;
    } else if (!still.matches) {
      rest -= dt;
      if (rest < 0) this.send(beyond);
    }
  },
  // Puts the next one on the other track, x metres ahead
  send(x) {
    const turn = others.shift(),
      train = convoy(railway.stock(turn), false);
    train.g.rotation.y = Math.PI;
    train.g.position.set(x, 0, -4.3);
    scene.add(train.g);
    coming = { train, turn, x };
  },
  // Frees the trains and gives the lamps back. Without a train on show it does nothing.
  close() {
    if (!own) return;
    setLamps(night);
    ctrl.dispose();
    for (const { g } of [own, coming?.train].filter(Boolean)) {
      g.removeFromParent();
      for (const m of g.children) m.dispose(); // never what they share with the terminal
    }
    sun.shadow.dispose();
    own = coming = null;
  },
};
