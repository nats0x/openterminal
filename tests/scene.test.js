// Pieces of the scene without a browser. The page and what draws give way to the little that they
// ask of them.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { laneCargo } from "../src/model/calls.js";
import { gateTypes } from "../src/model/gates.js";
import { laneUnit } from "../src/model/history.ts";
import { terminal } from "../src/model/layout.js";
import { chassis } from "../src/model/sim.js";
import { craneTrucks, dispatch, trailerOf } from "../src/model/traffic.js";
import { aboard, gated } from "./outlines.js";

const stands = {
  "ui/live.js":
    'export const real = false, plan = undefined, fleet = null, zone = "Europe/Madrid";',
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  "scene/containers.js": `import * as T from "three"; export const storage = { visible: true },
    crate = new T.BoxGeometry(), made = [], palettes = [0, 1, 2, 3, 4, 5, 6, 7], reefers = (i) => palettes[i],
    resize = () => {}, container = (x, y, z, i, parent) => parent.add(new T.Mesh()).children.at(-1),
    skins = (i, n) => {
      const skin = { n, map: { dispose() {} }, dispose: () => made.splice(made.indexOf(skin), 1) };
      made.push(skin);
      return skin;
    };`,
  "scene/surroundings.js": "export const windows = [];",
  "scene/rtg.js": "export const machines = { get: () => () => {} };",
  "scene/vehicles.js": "export const trucks = { set() {} };",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
const ink = new Proxy({}, { get: () => () => ({ width: 99 }), set: () => true });
// The board with the name of the terminal is painted in a canvas.
globalThis.Path2D = class {};
globalThis.document = { createElement: () => ({ getContext: () => ink }) };
const { scene, V } = await import("../src/scene/stage.js"),
  { G, port, traffic } = await import("../src/scene/plan.js"),
  { hoist } = await import("../src/scene/hoist.js"),
  kit = await import("../src/scene/kit.js"),
  { bakeLights } = await import("../src/scene/light.js"),
  { box, flush, group, random } = kit,
  { entrance } = await import("../src/scene/access.js"),
  { made, palettes, storage } = await import("../src/scene/containers.js"),
  { updateLane } = await import("../src/scene/operations.js");

test("Los polipastos de todas las grúas se dibujan juntos, cada uno en su sitio", () => {
  // The most that a terminal has: a side berth without a ship keeps three cranes, and there are trains
  const quay = G.cranes.length + 3,
    heights = Array.from({ length: quay + G.blocks.length + 1 }, (_, i) => (i < quay ? 31 : 15)),
    seen = heights.map(() => []),
    m = new T.Matrix4();
  for (const [i, h] of heights.entries()) hoist(h, i % 3 > 0)(i, -i, 5 + i / 8, i % 2 > 0, 1);
  assert.ok(scene.children.length <= 6, `${scene.children.length} dibujos`);
  for (const mesh of scene.children) {
    assert.ok(mesh.count <= mesh.instanceMatrix.count, "no caben");
    for (let k = 0; k < mesh.count; k++) {
      mesh.getMatrixAt(k, m);
      const [x, y, z] = m.elements.slice(12);
      assert.equal(z, -x);
      if (m.determinant()) seen[x].push(y.toFixed(3));
    }
  }
  // Trolley, spreader and cables, which hang from the drums of the trolley
  for (const [i, h] of heights.entries())
    assert.deepEqual(
      seen[i].sort(),
      [h, 5 + i / 8, i < quay ? h : h + 3.6].map((v) => v.toFixed(3)).sort(),
    );
});

test("El ratón señala los mismos contenedores que three.js, y solo mira los cercanos", () => {
  // The deck of a ship that comes in at an angle
  const deck = group(),
    place = (i) => [13 * (i % 20), 2.64 * (Math.floor(i / 20) % 5), 2.7 * Math.floor(i / 100)];
  for (let i = 0; i < 4000; i++) box(...place(i), 12.12, 2.62, 2.44, 0).userData.cargo = {};
  flush(deck);
  deck.position.set(30, 8, -20);
  deck.rotation.y = 0.7;
  deck.updateMatrixWorld(true);
  const [mesh] = deck.children,
    ray = new T.Raycaster(),
    at = () => V(250 * random(), 13 * random(), 105 * random()).applyMatrix4(deck.matrixWorld),
    read = mesh.getMatrixAt;
  let looked = 0,
    hits = 0;
  mesh.getMatrixAt = function (...a) {
    looked++;
    return read.apply(this, a);
  };
  for (let k = 0; k < 300; k++) {
    // From far away and from inside the load
    const to = at(),
      from = k % 3 ? to.clone().add(V(300 * random() - 150, 90, 300 * random() - 150)) : at(),
      list = [];
    ray.set(from, to.sub(from).normalize());
    looked = 0;
    for (const raycast of [mesh.raycast, T.InstancedMesh.prototype.raycast]) {
      const found = [];
      raycast.call(mesh, ray, found);
      list.push(found.map((h) => [h.instanceId, h.distance, h.object === mesh].join()));
      if (list.length < 2) assert.ok(looked < mesh.count / 5, `${looked} de ${mesh.count}`);
    }
    assert.deepEqual(...list);
    hits += list[0].length;
  }
  assert.ok(hits > 300, `${hits}`);
});

test("Cada grupo de piezas iguales tiene su propia geometría, que se va con él", () => {
  const gone = [],
    [a, b] = [0, 1].map((x) => {
      const g = group();
      box(x, 0, 0, 1, 1, 1, 0);
      flush(g);
      return g.children[0];
    });
  // three.js prepares the buffers once for each geometry, and again on every draw if two share one
  assert.ok(a.geometry !== b.geometry);
  for (const m of [a, b]) m.geometry.addEventListener("dispose", () => gone.push(m === a));
  a.dispose();
  assert.deepEqual(gone, [true]);
});

test("La barra de cada carril de la puerta se dibuja de una vez, y sube para sus camiones", () => {
  const skip = () => {},
    { stations } = traffic,
    lamps = new T.MeshBasicMaterial(),
    before = scene.children.length,
    painted = { sign: skip, arrow: skip, surface: skip, strip: skip },
    booths = { ...G, gates: [{ ...G.gate, type: undefined }] },
    move = entrance({ ...kit, ...painted, G: booths, stations, lamps, corner: 9 }),
    arms = scene.children.slice(before).filter((o) => o.position.y === 1.8);
  assert.equal(arms.length, 2 * G.gate.lanes);
  for (const { children } of arms)
    assert.deepEqual(
      children.map((o) => o.count),
      [8],
    );
  // When a truck leaves the booth, the bar of its lane is right up
  const { lane, phase, passes } = stations[0],
    [dir, at] = passes[0],
    [arm] = arms.filter((o) => Math.abs(o.position.x - G.gate.lane(dir, lane) + 3.7) < 0.01);
  move(at - phase);
  assert.equal(arm.rotation.z, 1.52);
});

test("Con dos puertas, cada barra sube para los camiones de la suya", () => {
  const skip = () => {},
    plan = gated["la de ejemplo"](),
    twin = terminal({ ...plan, gate: { ...plan.gate, type: undefined } }),
    { stations } = dispatch(twin),
    lamps = new T.MeshBasicMaterial(),
    before = scene.children.length,
    painted = { sign: skip, arrow: skip, surface: skip, strip: skip },
    move = entrance({ ...kit, ...painted, G: twin, stations, lamps, corner: 9 }),
    arms = scene.children.slice(before).filter((o) => o.position.y === 1.8);
  assert.equal(arms.length, 2 * (3 + 2));
  for (const s of stations)
    for (const [dir, at] of s.passes) {
      move(at - s.phase);
      const x = twin.gates[s.gate].lane(dir, s.lane) - 3.7,
        [arm] = arms.filter((o) => Math.abs(o.position.x - x) < 0.01);
      assert.equal(arm.rotation.z, 1.52, s.block.name);
    }
  // A gate without trucks does not open.
  const own = stations.filter((s) => s.gate === 0),
    still = entrance({ ...kit, ...painted, G: twin, stations: own, lamps, corner: 9 }),
    others = scene.children.filter((o) => o.position.y === 1.8 && o.position.x > 180).slice(-4);
  assert.equal(others.length, 4);
  for (let t = 0; t < 600; t++) {
    still(t);
    assert.ok(others.every((o) => !o.rotation.z));
  }
});

test("Lo que se pinta para la escena vuelve después de perder la tarjeta gráfica", () => {
  let drawn = 0;
  const canvases = [],
    count = () => {
      drawn++;
      return { addColorStop() {} };
    },
    ink = new Proxy({}, { get: () => count, set: () => true });
  globalThis.document = {
    createElement() {
      canvases.push({ getContext: () => ink });
      return canvases.at(-1);
    },
  };
  const { map } = kit.paint(8, 8, (g) => g.fillRect(0, 0, 8, 8));
  bakeLights(0, 0, 10, 10);
  assert.equal(canvases.length, 2);
  // The browser leaves each canvas blank and then tells it that it is back.
  for (const canvas of [...canvases]) {
    const before = drawn;
    canvas.oncontextrestored();
    assert.ok(drawn > before);
  }
  assert.equal(map.version, 2, "la textura no se vuelve a subir");
  delete globalThis.document;
});
test("La barrera de un pre-gate sube cuando el conductor ya se ha identificado", () => {
  globalThis.document = { createElement: () => ({ getContext: () => ink }) };
  const skip = () => {},
    plan = gated["la de ejemplo"]();
  plan.gates[0].pregate = true;
  const twin = terminal(plan),
    { stations } = dispatch(twin),
    before = scene.children.length,
    painted = { sign: skip, arrow: skip, surface: skip, strip: skip },
    lamps = new T.MeshBasicMaterial(),
    move = entrance({ ...kit, ...painted, G: twin, stations, lamps, corner: 9 }),
    [, { pregate, avenue, x }] = twin.gates,
    arms = scene.children
      .slice(before)
      .filter((o) => o.position.y === 1.18 && Math.abs(o.position.z - pregate - 15) < 0.01);
  assert.equal(arms.length, 2, "una por carril de la avenida");
  assert.ok(arms.every((o) => Math.abs(o.position.x - x) < 8));
  // Its bar covers the lane from the island of the driver, and stays down until the truck goes.
  for (const s of stations) {
    if (!s.gate) {
      assert.deepEqual(s.checked, []);
      continue;
    }
    const [arm] = arms
      .filter((o) => o.position.x > avenue(1, s.lane)[0])
      .toSorted((a, b) => a.position.x - b.position.x);
    move(s.checked[0] - s.phase);
    assert.equal(arm.rotation.z, 1.52, s.block.name);
  }
  delete globalThis.document;
});
test("Un pre-gate de lado y para dos puertas abre a los camiones de las dos", () => {
  const ink = new Proxy(
    {},
    { get: () => () => ({ width: 99, addColorStop() {} }), set: () => true },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ink }) };
  const skip = () => {},
    plan = gated["la de ejemplo"]();
  plan.pregates = [{ x: -120, out: 210, turn: 1 }];
  plan.gate.via = plan.gates[0].via = [0];
  const twin = terminal(plan),
    { stations } = dispatch(twin),
    before = scene.children.length,
    painted = { sign: skip, arrow: skip, surface: skip, strip: skip },
    lamps = new T.MeshBasicMaterial(),
    move = entrance({ ...kit, ...painted, G: twin, stations, lamps, corner: 9 }),
    [{ x, z }] = twin.pregates,
    // Trucks go towards +X, so the bars stand 15 m further on, across the lanes on the side of the quay.
    arms = scene.children
      .slice(before)
      .filter((o) => o.position.y === 1.18 && Math.abs(o.position.x - x - 15) < 0.01)
      .toSorted((a, b) => a.position.z - b.position.z);
  assert.equal(arms.length, 2);
  assert.ok(arms.every((o) => o.position.z > z - 0.5 && o.position.z < z + 8));
  const used = new Set();
  for (const s of stations) {
    const inner = 2 * s.lane < twin.gates[s.gate].lanes;
    move(s.checked[0] - s.phase);
    assert.equal(arms[inner ? 0 : 1].rotation.z, 1.52, s.block.name);
    used.add(s.gate);
  }
  assert.equal(used.size, 2, "solo pasan los camiones de una puerta");
  delete globalThis.document;
});

test("Las puertas de cada tipo tienen una barrera por carril, que sube igual que en las cabinas", () => {
  // The panels of lights are painted on a canvas.
  const ink = new Proxy(
    {},
    { get: () => () => ({ width: 99, addColorStop() {} }), set: () => true },
  );
  globalThis.document = { createElement: () => ({ getContext: () => ink }) };
  const skip = () => {},
    { stations } = traffic,
    { lane, phase, passes } = stations[0],
    [dir, at] = passes[0],
    painted = { sign: skip, arrow: skip, surface: skip, strip: skip },
    kiosks = ["portal", "exchange"];
  for (const type of gateTypes.filter((v) => v !== "booths"))
    for (const lanes of [1, 2, 3, 4]) {
      const before = scene.children.length,
        gate = { ...G.gate, lanes, width: 20 + 20 * lanes },
        plan = { ...G.plan, gate: { ...G.plan.gate, type, lanes } },
        lamps = new T.MeshBasicMaterial(),
        move = entrance({
          ...kit,
          ...painted,
          G: { ...G, plan, gate, gates: [{ ...gate, type }] },
          stations,
          lamps,
          corner: 9,
        }),
        arms = scene.children.slice(before).filter((o) => o.position.y === 1.18);
      assert.equal(arms.length, 2 * lanes, `${type}, ${lanes}`);
      // Its cabinet stands on the side of the driver and the bar covers the lane.
      for (const { position, rotation } of arms) {
        const way = rotation.y ? 1 : -1,
          middle = position.x - way * (kiosks.includes(type) ? 2.95 : 2.9);
        assert.ok(
          [...Array(lanes).keys()].some((k) => Math.abs(gate.lane(way, k) - middle) < 0.01),
        );
      }
      if (lane >= lanes) continue;
      move(at - phase);
      const up = arms.filter((o) => o.rotation.z === 1.52).map((o) => (o.rotation.y ? 1 : -1));
      assert.ok(up.includes(dir), `${type}, ${lanes}`);
    }
  delete globalThis.document;
});

test("Cada contenedor de una grúa está en su sitio y, si va en marcha, con su número pintado", () => {
  const before = scene.children.length,
    own = (plan, index) => {
      const crane = G.cranes[index],
        view = { sts() {}, rigs: [], cargo: new Map() };
      return { ...plan, ...view, crane, x: crane.x, block: crane.block, index };
    },
    // Not in the order of the cranes, as when one of them is idle
    lanes = traffic.cranes.map(own).reverse();
  // A jump back in which a container on the move takes the mesh of another one, and then half an hour
  for (const t of [1790366324.6, ...Array.from({ length: 150 }, (_, i) => 1790217588.2 + 12 * i)]) {
    storage.visible = t % 24 < 12;
    let moving = 0,
      all = 0;
    for (const [i, l] of lanes.entries()) {
      const { track } = l;
      updateLane(l, i, t, 0);
      const poses = craneTrucks(l, t),
        list = laneCargo(port, l, t);
      assert.equal(l.cargo.size, list.length);
      all += list.length;
      for (const [cycle, p] of list) {
        const m = l.cargo.get(cycle),
          n = laneUnit(cycle, l.index),
          still = ["ship", "block"].includes(p.where),
          at = p.where === "truck" ? { ...aboard(p, trailerOf(l, poses, cycle)), y: chassis } : p;
        assert.ok(m.position.distanceTo(at) < 0.001, `STS ${l.index + 1}, ${p.where} en ${t}`);
        assert.equal(m.rotation.y, at.angle);
        assert.equal(m.material.n ?? m.material, still ? palettes[n % 8] : n);
        if (!still) moving++;
        // At rest it is hidden with the others, but for the one of the card.
        assert.equal(m.visible, !still || storage.visible || (!i && cycle === track));
      }
      assert.equal(l.load, l.cargo.get(l.track));
      assert.ok(l.load);
    }
    // Neither a picture nor a mesh stays when its container goes out of sight.
    assert.deepEqual([made.length, scene.children.length - before], [moving, all]);
  }
});
