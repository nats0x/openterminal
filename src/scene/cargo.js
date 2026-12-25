// A ship on its own, under way or at its quay, with its side open to look at its stowage plan. It has
// its own scene and camera, and the terminal is not drawn meanwhile.
import * as T from "three";
import { colors } from "../model/sim.js";
import { grip, half, long, longOf } from "../model/sizes.js";
import { draught } from "../model/stow.js";
import { box as size, water } from "../model/stowage.js";
import { wheelbase } from "../model/traffic.js";
import { crate, palettes, skins } from "./containers.js";
import { cutaway } from "./cutaway.js";
import { box, flush, group, tinted } from "./kit.js";
import { setLamps } from "./light.js";
import { ocean } from "./ocean.js";
import { orbit } from "./orbit.js";
import { craneLane, quayside } from "./quay.js";
import { dismantle } from "./ships.js";
import { r, software, scene as terminal } from "./stage.js";
import { crane, trolley } from "./sts.js";
import { tractors } from "./tractors.js";
import { carts, steered } from "./trailers.js";
import { drift, sea } from "./water.js";
import { truckColors } from "./yard.js";

const still = matchMedia("(prefers-reduced-motion: reduce)"),
  lane = -10, // of the trucks under the cranes
  bedded = 1.45 + size.height / 2, // centre of a container on its trailer
  high = 27.6; // and over the highest stack
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(30, 1, 5, 16000),
  toSun = new T.Vector3(-150, 260, 210),
  // It is always daytime here, to tell the colours apart.
  light = {
    day: { value: 1 },
    warmth: { value: 0 },
    sunlight: { value: toSun.clone().normalize() },
  },
  sun = new T.DirectionalLight(0xffeeda, 2.5),
  ambient = new T.HemisphereLight(0xe6f4ff, 0xa7b0be, 1.65),
  hulls = Array.from({ length: 2 }, () => new T.Vector4(1e5, 1e5, 1, 1)),
  tide = sea({
    hulls,
    headings: hulls.map(() => new T.Vector2(1, 0)),
    wall: "max(-p.y,0.)",
    alpha: "mix(.3,1.,smoothstep(10.,90.,coast))",
    haze: ".88,.94,.98", // of the sky at the horizon
    light,
  }),
  open = ocean(light),
  bed = new T.Mesh(
    new T.PlaneGeometry(1600, 900).rotateX(-Math.PI / 2),
    new T.MeshLambertMaterial({ color: 0x2f8791 }),
  ),
  // Without the far ranges, which hang from it and follow the hour of the terminal
  sky = terminal.getObjectByName("sky").clone(false),
  slots = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55 }),
  ),
  edges = new T.EdgesGeometry(new T.BoxGeometry(size.length, size.height, size.width)),
  frame = new T.LineSegments(
    edges,
    new T.LineBasicMaterial({ color: 0x2dffce, depthTest: false, transparent: true }),
  ),
  // From a box of 1 m to the container of a cell, which is one of 40 or 45 ft, or each of two of 20
  scaled = (feet, x = 0) =>
    new T.Matrix4().makeScale(longOf(feet), size.height - 0.05, size.width).setPosition(x, 0, 0),
  shapes = { 20: [scaled(20, half), scaled(20, -half)], 40: [scaled(40)], 45: [scaled(45)] },
  blank = skins();
r.localClippingEnabled = true;
sky.material = sky.material.clone();
Object.assign(sky.material.uniforms, light);
tide.material.transparent = true;
tide.renderOrder = 2;
frame.renderOrder = 5;
bed.receiveShadow = true;
slots.frustumCulled = false;
sun.castShadow = true;
sun.shadow.mapSize.setScalar(software ? 1024 : 2048);
// The same kind as in the terminal, so that the materials of both share their programs
scene.fog = new T.FogExp2(0xdceefa, 0.0006);
scene.add(sun, sun.target, ambient, tide, open, bed, sky, slots, frame);

let ship = null, // group with all that belongs to the call on show
  dock, // and the one of the quay with its cranes
  last = 0, // moment of the last frame
  design,
  hulk,
  ctrl,
  full, // containers with the skin of each carrier, after the ones that take any colour
  night,
  gantries = [],
  ahead = null, // where the ship is cut, if it is
  flight = null; // of the camera to another place

// From 0 to 1 while v goes from a to b, softly, and flat beyond both
const ease = (a, b, v) => {
  const u = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return u * u * (3 - 2 * u);
};
// Instances with a colour each, never culled. The first one starts with `color` and the rest white.
// The caller adds them to the scene.
const instanced = (geometry, material, count, color) => {
  const m = new T.InstancedMesh(geometry, material, count);
  m.castShadow = m.receiveShadow = true;
  m.frustumCulled = false;
  m.setColorAt(0, new T.Color(color)); // makes room for the colours
  return m;
};
// A crane with its hoist, the container that hangs from it and the truck that waits below
function station({ id, steps }, i, far) {
  const { g, raise, signal, wind } = crane(String(id).padStart(2, "0"), far),
    // Its cable comes out in the middle of the stretch where it works.
    places = steps.map(({ cell }) => cell.x),
    pit = (Math.min(...places) + Math.max(...places)) / 2,
    truck = new T.Group(),
    load = instanced(crate, blank, 2, 0xffffff),
    tractor = instanced(tractors[i % tractors.length].body, tinted, 1, truckColors[i % 5]),
    trailer = instanced(carts[i % carts.length].geometry, tinted, 1, 0x2b343b),
    wheels = instanced(steered, tinted, 2, 0xffffff);
  tractor.setMatrixAt(0, new T.Matrix4().makeTranslation(-5, 0, 0));
  trailer.setMatrixAt(0, new T.Matrix4());
  // The front wheels are not part of the tractor. The rim faces outwards on both sides.
  for (const [k, side] of [1, -1].entries()) {
    wheels.setColorAt(k, new T.Color(0xffffff));
    wheels.setMatrixAt(
      k,
      new T.Matrix4().makeRotationY(k * Math.PI).setPosition(-5 - wheelbase, 0.66, side * 1.07),
    );
  }
  truck.position.z = lane;
  truck.add(tractor, trailer, wheels);
  g.add(truck, load);
  return {
    ...{ g, raise, signal, wind, pit, truck, load, lift: trolley(g) },
    ...{ up: null, x: null, slip: [0, 0] },
  };
}

// The yard behind the quay, in faded colours so as not to be taken for the load
function yard(from, to) {
  const stacks = [];
  for (let z = -62; z > -150; z -= 28)
    for (let x = from; x < to; x += 14)
      for (let k = 0; k < 6; k++)
        for (let n = 1 + Math.floor(4.4 * ((stacks.length * 0.618) % 1)); n--; )
          stacks.push([x, n, z - 2.7 * k]);
  const m = instanced(crate, blank, stacks.length, 0xffffff),
    at = new T.Matrix4();
  for (const [i, [x, n, z]] of stacks.entries()) {
    m.setMatrixAt(i, at.makeTranslation(x, 1.4 + n * 2.64, z).multiply(shapes[40][0]));
    m.setColorAt(i, new T.Color(0x8c9aa2).lerp(new T.Color(colors[(i * 5) % 8]), 0.3));
  }
  return m;
}

export const cargoScene = {
  // Builds the scene of a call with the cells and cranes of stowPlan(). `view` takes the pointer.
  // #cargoPanel has to be in sight already, because the camera measures it. The lamps, which the
  // terminal shares, stay out until close().
  open(view, vessel, fleet, cells, cranes) {
    this.close();
    design = vessel.design;
    night = setLamps(0);
    const { stern, bow, centre, beam } = design,
      middle = (stern + bow) / 2,
      length = bow - stern;
    ship = new T.Group();
    hulk = cutaway(vessel, fleet, cells, open.glass);
    dock = group(ship);
    const quay = group(dock);
    box(middle, -1.2, -80, length + 600, 2.4, 160, 0x8b979c);
    box(middle, -12, -80.2, length + 599, 19.4, 159.6, 0x2c5057);
    quayside(stern - 100, 1, length + 200, { bollards: 10 });
    craneLane(stern - 90, bow + 90);
    flush(quay);
    full = [blank, ...palettes].map((m) => instanced(crate, m, 2 * cells.length, 0xffffff));
    const far = Math.max(...cells.map((c) => c.z));
    gantries = cranes.map((c, i) => station(c, i, far));
    dock.add(yard(stern - 90, bow + 90), ...gantries.map((s) => s.g));
    ship.add(hulk.body, ...full);
    scene.add(ship);
    open.fit(design);
    hulls[0].set(middle, -centre, length / 2 - 9, beam / 2 - 5);
    bed.position.set(middle, water - draught(design) - 3, centre);
    // The shadows cover the ship and its cranes.
    const reach = length / 2 + 40;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
    Object.assign(sun.shadow.camera, { near: 1, far: 900 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = 0.12;
    sun.target.position.set(middle, 0, centre - 10);
    this.shine(1);
    ctrl = orbit(cam, view);
    Object.assign(ctrl, { maxPolarAngle: 1.55, minDistance: 25, maxDistance: 1100 });
    ctrl.addEventListener("start", () => {
      flight = null;
    });
    this.home();
    flight.start = -1e9;
  },
  // Under way in the open sea, or at the quay with its cranes. In the open sea the air is clearer.
  sail(on) {
    dock.visible = tide.visible = bed.visible = !on;
    open.visible = on;
    scene.fog.density = on ? 0.0002 : 0.0006;
    r.shadowMap.needsUpdate = true;
  },
  // The whole ship, from the sea side and some 35 degrees towards the bow, low enough to see the
  // horizon. With less free width than the height of the screen it is seen from the bow, where it
  // takes less room across.
  home() {
    const { stern, bow, centre } = design,
      length = bow - stern,
      middle = (stern + bow) / 2;
    // The bow is closer and looks longer than the stern.
    if (this.room() > 1)
      this.look([middle + length * 0.06, 10, centre], [0.7, 0.2, 1], length * 0.56);
    else this.look([middle, 10, centre], [1, 0.5, 0.6], length * 0.36);
  },
  // Takes the camera to look at a point from a direction, far enough to have so many metres on
  // each side of it
  look(target, from, reach) {
    const wide = Math.tan((cam.fov * Math.PI) / 360) * Math.min(2.2, this.room()),
      to = new T.Vector3(...target);
    flight = {
      start: still.matches ? -1e9 : performance.now(),
      ...{ to, target: ctrl.target.clone(), from: cam.position.clone() },
      eye: new T.Vector3(...from).setLength(reach / wide).add(to),
    };
  },
  // Cuts the ship ahead of a bay to see all of it, or puts it together again
  bay(x) {
    ahead = x === null ? null : x + 6.1;
    hulk.cut(ahead);
    this.shine(x === null ? 1 : -1);
    if (x === null) this.home();
    else this.look([x, 3, design.centre], [1, 0.3, 0.62], design.beam * 0.8 + 9);
  },
  // The sun comes from the stern, or from the bow to light the cut.
  shine(s) {
    sun.position.set(s * toSun.x, toSun.y, toSun.z).add(sun.target.position);
  },
  // Puts the view in the part of the screen that the panel leaves free. Returns the width of that
  // part over the height of the screen.
  room() {
    const [w, h] = [innerWidth, innerHeight],
      panel = document.querySelector("#cargoPanel").getBoundingClientRect(),
      beside = panel.width < w * 0.6,
      [x, y] = beside ? [(w - panel.left) / 2, 0] : [0, (h - panel.top) / 2];
    cam.aspect = w / h;
    cam.setViewOffset(w, h, x, y, w, h);
    // Seen from the free part, the height is always the one of the screen
    return beside ? panel.left / h : w / h;
  },
  // `look` gives the colour of the container of a cell or the carrier that paints it, and
  // whether its place is empty. With none of them nothing is drawn.
  paint(cells, look, picked, u) {
    const at = new T.Matrix4(),
      tint = new T.Color(),
      lines = [],
      tones = [],
      corners = edges.attributes.position;
    for (const m of full) m.userData.cells = [];
    for (const [i, cell] of cells.entries()) {
      if (ahead !== null && cell.x > ahead) continue;
      const { color, line, empty } = look(cell);
      if (empty) {
        tint.set(color);
        for (let k = 0; k < corners.count; k++) {
          lines.push(cell.x + corners.getX(k), cell.y + corners.getY(k), cell.z + corners.getZ(k));
          tones.push(tint.r, tint.g, tint.b);
        }
      } else if (color !== undefined || line !== undefined) {
        const mesh = full[line === undefined ? 0 : line + 1];
        for (const [j, shape] of shapes[cell.feet].entries()) {
          const k = mesh.userData.cells.push(cell) - 1;
          mesh.setMatrixAt(k, at.makeTranslation(cell.x, cell.y, cell.z).multiply(shape));
          // No two containers have worn alike
          mesh.setColorAt(
            k,
            tint.set(color ?? 0xffffff).multiplyScalar(0.9 + 0.2 * (((i + j / 2) * 0.618) % 1)),
          );
        }
      }
    }
    for (const m of full) {
      m.count = m.userData.cells.length;
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      m.boundingSphere = null;
    }
    slots.geometry.dispose();
    slots.geometry = new T.BufferGeometry();
    slots.geometry.setAttribute("position", new T.Float32BufferAttribute(lines, 3));
    slots.geometry.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
    slots.visible = lines.length > 0;
    hulk.hatches(u);
    frame.visible = Boolean(picked);
    if (picked) {
      frame.position.set(picked.x, picked.y, picked.z);
      frame.scale.x = picked.feet === 45 ? long[45] / long[40] : 1;
    }
    r.shadowMap.needsUpdate = true;
  },
  // Moves every crane: the cell that it serves, how far from it its hoist is, and the look of
  // what it carries. The spreader changes its length over the ship and the quay, with nothing on
  // it. The boom goes up when there is no work, and to pass the bridge or the funnel.
  work(jobs, dt) {
    // Goes towards a value at the same pace whatever the frame rate. From null it is there at once.
    const soft = (now, to, speed) =>
      now === null ? to : now + (to - now) * (1 - Math.exp(-dt * speed));
    for (const [i, s] of gantries.entries()) {
      const { cell, on, out, full: loaded, goes, was, look } = jobs[i],
        past =
          s.x !== null && [design.bridge, design.funnel].some((x) => (x - s.x) * (x - cell.x) < 0),
        busy = jobs[i].busy && !past,
        up = soft(s.up, busy ? 0 : 1, 3);
      if (!past || up > 0.6) s.x = soft(s.x, cell.x, 9);
      if (s.g.position.x !== s.x) s.wind(s.x, s.pit);
      s.g.position.x = s.x;
      s.g.visible = ahead === null || s.x < ahead;
      if (up !== s.up) s.raise(up);
      s.up = up;
      s.truck.visible = busy;
      s.load.visible = busy && loaded;
      const to = busy
        ? [
            cell.y + (high - cell.y) * ease(0, 0.42, out) - (high - bedded) * ease(0.72, 1, out),
            cell.z + (lane - cell.z) * ease(0.32, 0.82, out),
          ]
        : [24, -9];
      // Another job can start far from where the last one ended. The hoist slides there.
      if (s.job !== (busy && cell)) s.slip = s.at?.map((v, k) => v - to[k]) ?? [0, 0];
      s.job = busy && cell;
      s.slip = s.slip.map((v) => v * Math.exp(-dt * 6));
      s.at = to.map((v, k) => v + s.slip[k]);
      const [y, z] = s.at;
      const [a, b] = [was, goes].map(({ feet }) => grip(feet, feet === 20)),
        k = on ? ease(0.42, 0.72, out) : 1 - ease(0.42, 0.72, out);
      s.lift(0, z, y, busy && loaded, 0, {
        open: a.open + (b.open - a.open) * k,
        twin: a.twin + (b.twin - a.twin) * k,
      });
      s.signal(z, y, busy && loaded);
      if (!s.load.visible) continue;
      s.load.material = look.line === undefined ? blank : palettes[look.line];
      s.load.count = shapes[goes.feet].length;
      for (const [k, shape] of shapes[goes.feet].entries()) {
        s.load.setColorAt(k, new T.Color(look.color ?? 0xffffff));
        s.load.setMatrixAt(k, new T.Matrix4().makeTranslation(0, y, z).multiply(shape));
      }
      s.load.instanceMatrix.needsUpdate = s.load.instanceColor.needsUpdate = true;
    }
  },
  // The container under a point of the screen
  pick(x, y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), cam);
    const hit = ray.intersectObjects(full.filter((m) => m.visible))[0];
    return hit ? hit.object.userData.cells[hit.instanceId] : null;
  },
  // Draws this scene instead of the terminal, on every frame while it is open. now is in ms.
  frame(now) {
    drift(tide, now / 1000);
    // The ship stops to look at one of its bays.
    const going = ahead === null && !still.matches;
    open.sail(now / 1000, Math.min(0.1, (now - last) / 1000), Number(going));
    last = now;
    this.room();
    if (flight) {
      const { start, to, target, from, eye } = flight,
        k = ease(0, 700, now - start);
      ctrl.target.lerpVectors(target, to, k);
      cam.position.lerpVectors(from, eye, k);
      if (k === 1) flight = null;
    }
    ctrl.update();
    sky.position.copy(cam.position);
    hulk.face(cam.position.z);
    r.render(scene, cam);
  },
  // Frees what open() built and gives the lamps back. Without a ship on show it does nothing.
  close() {
    if (!ship) return;
    setLamps(night);
    ctrl.dispose();
    dismantle(ship);
    sun.shadow.dispose(); // three.js makes the map again when it draws with it
    ship = ahead = null;
  },
};
