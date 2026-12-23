// A ship on its own, with its hull seen through, to look at its stowage plan. It has its own
// scene and camera, and the terminal is not drawn meanwhile.
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { deckY, funnelParts, hullForm, railAt, stemAt } from "../model/hull.js";
import { breadthIn, floorAt } from "../model/stow.js";
import { box, water } from "../model/stowage.js";
import { shell } from "./hull.js";
import { r } from "./stage.js";

const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(32, 1, 5, 4000),
  sun = new T.DirectionalLight(0xfff4e2, 2.4),
  sky = new T.HemisphereLight(0xffffff, 0x9aa6b2, 1.9),
  crate = new T.BoxGeometry(box.length, box.height - 0.12, box.width),
  // Its far faces must not show through the near ones
  ghostly = new T.MeshLambertMaterial({ transparent: true, opacity: 0.16, depthWrite: false }),
  solid = new T.MeshLambertMaterial(),
  frame = new T.LineSegments(
    new T.EdgesGeometry(crate),
    new T.LineBasicMaterial({ color: 0xffffff, depthTest: false }),
  ),
  sea = new T.Mesh(
    new T.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.2, depthWrite: false }),
  );
sun.position.set(-90, 160, 120);
frame.renderOrder = 5;
sea.position.y = water;
scene.background = new T.Color();
scene.add(sun, sky, sea, frame);

let ship = null, // group with the hull of the call on show
  ctrl,
  full,
  faint,
  seen = [], // cell of each solid container
  gantries = [];

function hullOf(d, color) {
  const { patch, geometry } = shell(),
    f = hullForm(d),
    top = stemAt(d, deckY).x,
    line = [];
  for (let k = 0; k <= 48; k++) {
    // Closer together towards the ends, where the shape changes
    const u = (1 - Math.cos((Math.PI * k) / 48)) / 2;
    line.push(d.stern + u * (top - 0.05 - d.stern));
  }
  for (const s of [-1, 1])
    patch(
      line.map((x) => {
        const low = floorAt(d, x);
        return Array.from({ length: 13 }, (_, i) => {
          const y = low + ((deckY - low) * i) / 12,
            // The stem leans, so each height ends at its own point
            at =
              x > f.wall ? f.wall + ((x - f.wall) * (stemAt(d, y).x - f.wall)) / (top - f.wall) : x;
          return [at, y, d.centre + s * Math.max(0, breadthIn(d, y, at))];
        });
      }),
      color,
    );
  const g = geometry();
  g.deleteAttribute("color");
  const plating = new T.Mesh(
    g,
    new T.MeshLambertMaterial({
      color,
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
    }),
  );
  plating.renderOrder = 3;
  const edges = [-1, 1].flatMap((s) =>
    [() => deckY, (x) => railAt(d, x), () => water].map((y) => {
      const points = line.map(
        (x) => new T.Vector3(x, y(x), d.centre + s * Math.max(0, breadthIn(d, y(x), x))),
      );
      return new T.Line(
        new T.BufferGeometry().setFromPoints(points),
        new T.LineBasicMaterial({ color: 0x6f8c9e }),
      );
    }),
  );
  return [plating, ...edges];
}
const block = (x, y, z, w, h, l, color) => {
  const m = new T.Mesh(new T.BoxGeometry(w, h, l), new T.MeshLambertMaterial({ color }));
  m.position.set(x, y, z);
  return m;
};
// House and funnel, in the plain shapes of the ship of the terminal
function upper(d, paint) {
  const wide = d.house === "aft" ? d.beam * 0.72 : Math.min(d.beam * 0.6, 32),
    floor = d.eye - 1.5,
    house = paint.house ?? 0xf3f5f5;
  return [
    block(d.bridge, (deckY + floor) / 2, d.centre, 9, floor - deckY, wide, house),
    block(d.bridge + 0.6, d.eye, d.centre, 8, 2.4, d.beam - 0.8, house),
    block(d.bridge + 0.7, d.eye + 0.1, d.centre, 8.2, 1.1, d.beam - 1.6, 0x1c2830),
    ...funnelParts(d).map((p, i) =>
      block(
        ...[p.x, (p.from + p.to) / 2, p.z, p.long, p.to - p.from, p.wide],
        i ? paint.funnel : house,
      ),
    ),
  ];
}
// A crane over the bay that it works, no more than its outline
function gantry(d, color) {
  const g = new T.Group(),
    quay = d.centre - d.beam / 2,
    [back, front] = [quay - 30, d.centre + d.beam / 2 + 4],
    high = d.eye + 14;
  for (const x of [-8, 8]) {
    for (const z of [quay - 5, back]) g.add(block(x, high / 2, z, 1.1, high, 1.1, color));
    g.add(block(x / 2, high, (back + front) / 2, 1, 1.6, front - back, color));
  }
  for (const z of [quay - 5, back]) g.add(block(0, high - 3, z, 16, 1.4, 1, color));
  return g;
}

// The edge of the quay, so that the cranes stand on something
const quayOf = ({ stern, bow, centre, beam }) =>
  block((stern + bow) / 2, -5, centre - beam / 2 - 19, bow - stern + 60, 10, 34, 0xaeb7ba);

export const cargoScene = {
  open(view, design, paint, cells, cranes) {
    this.close();
    ship = new T.Group();
    ship.add(...hullOf(design, paint.hull), ...upper(design, paint), quayOf(design));
    full = new T.InstancedMesh(crate, solid, cells.length);
    faint = new T.InstancedMesh(crate, ghostly, cells.length);
    faint.renderOrder = 4;
    for (const m of [full, faint]) {
      m.frustumCulled = false;
      m.setColorAt(0, scene.background); // makes room for the colours
    }
    gantries = cranes.map(() => gantry(design, 0xe8641f));
    ship.add(full, faint, ...gantries);
    scene.add(ship);
    ctrl = new OrbitControls(cam, view);
    Object.assign(ctrl, { enableDamping: true, dampingFactor: 0.16, maxPolarAngle: 1.75 });
    Object.assign(ctrl, { minDistance: 25, maxDistance: 1500 });
    this.home(design);
  },
  // The whole ship, from the quarter of the sea side
  home({ stern, bow, centre }) {
    const length = bow - stern,
      { fov } = cam,
      wide = Math.tan((fov * Math.PI) / 360) * Math.min(2.2, this.room());
    ctrl.target.set((stern + bow) / 2, 6, centre);
    cam.position
      .set(0.5, 0.42, 1)
      .normalize()
      .multiplyScalar((length * 0.56) / wide)
      .add(ctrl.target);
    ctrl.update();
  },
  // Proportions of the part of the screen that the panel leaves free, with the view in it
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
  // `look` gives the colour of a cell, and whether it is only hinted at, or nothing.
  paint(cells, look, picked) {
    const at = new T.Matrix4(),
      tint = new T.Color();
    let hints = 0;
    seen = [];
    for (const cell of cells) {
      const { color, hint } = look(cell),
        mesh = hint ? faint : full,
        k = hint ? hints++ : seen.push(cell) - 1;
      mesh.setMatrixAt(k, at.makeTranslation(cell.x, cell.y, cell.z));
      mesh.setColorAt(k, tint.set(color));
    }
    full.count = seen.length;
    faint.count = hints;
    for (const m of [full, faint]) {
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      m.boundingSphere = null;
    }
    frame.visible = Boolean(picked);
    if (picked) frame.position.set(picked.x, picked.y, picked.z);
  },
  cranesAt(places) {
    for (const [i, g] of gantries.entries()) {
      g.visible = places[i] !== null;
      if (g.visible) g.position.x = places[i];
    }
  },
  // The container under a point of the screen
  pick(x, y) {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2((2 * x) / innerWidth - 1, 1 - (2 * y) / innerHeight), cam);
    return seen[ray.intersectObject(full)[0]?.instanceId] ?? null;
  },
  frame() {
    const dark = document.body.classList.contains("dark");
    scene.background.set(dark ? 0x0f1a21 : 0xe6ecef);
    sea.material.color.set(dark ? 0x2c6f8f : 0x3f93b5);
    this.room();
    ctrl.update();
    r.render(scene, cam);
  },
  close() {
    if (!ship) return;
    ctrl.dispose();
    ship.removeFromParent();
    ship.traverse((o) => {
      if (o.geometry && o.geometry !== crate) o.geometry.dispose();
      if (o.material && o.material !== solid && o.material !== ghostly) o.material.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    ship = null;
  },
};
