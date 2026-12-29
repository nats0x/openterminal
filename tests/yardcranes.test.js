// The yard cranes of each maker, without a browser. The stage gives way to the little they ask of it.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";
import { makers } from "../src/model/makers.js";

const stands = {
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v);`,
  // The terminal of the example, with the cranes of its first line and of the one behind by Kalmar
  "ui/live.js": `import { draw, preset } from "../model/layout.js"; const plan = draw(preset());
    for (const b of plan.blocks.slice(0, 6)) b.maker = "kalmar";
    plan.blocks[6].maker = "liebherr"; // the electric one
    export const real = false, fleet = null, zone = "Europe/Madrid"; export { plan };`,
  "scene/blocks.js": `import { G } from "./plan.js"; export const gantries = G.blocks;`,
  "scene/containers.js": `import * as T from "three"; export const storage = { visible: true },
    container = () => new T.Mesh();`,
  "scene/sts.js": "export const lanes = [];",
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
// A canvas where nothing is painted
globalThis.Path2D = class {};
const pen = new Proxy({}, { get: (_, key) => () => (key === "measureText" ? { width: 1 } : pen) });
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { craneOf } = await import("../src/scene/makers/yard.js"),
  { ownColours, painted } = await import("../src/scene/makers/colores.js"),
  { scene } = await import("../src/scene/stage.js"),
  { G } = await import("../src/scene/plan.js"),
  { machines } = await import("../src/scene/rtg.js");
const paint = { body: 0x112233, second: 0x445566 },
  all = [
    ...makers.rtg.map((maker) => ({ mode: "manual", maker })),
    ...makers.asc.map((maker) => ({ mode: "auto", maker })),
  ],
  // Rows of the narrowest crane, of the usual one and of the widest ones
  widths = [2, 5, 10, 12],
  backOf = (rows) => -6.6 - 3 * rows,
  lastRow = (rows) => -3.5 - 3 * rows,
  boxOf = (x, y0, y1, z0, z1) => new T.Box3(new T.Vector3(-x, y0, z0), new T.Vector3(x, y1, z1));
// First corner of a triangle of the geometry that touches a box, as text, or undefined
function touches(geometry, box) {
  const { index, attributes } = geometry,
    face = new T.Triangle();
  for (let i = 0; i < index.count; i += 3) {
    face.setFromAttributeAndIndices(
      attributes.position,
      index.getX(i),
      index.getX(i + 1),
      index.getX(i + 2),
    );
    if (box.intersectsTriangle(face))
      return [face.a, face.b, face.c].map((v) => v.toArray().map((n) => n.toFixed(2))).join(" / ");
  }
}

test("Cada fabricante tiene su grúa de patio, y sin fabricante no hay ninguna", () => {
  for (const b of all) assert.equal(craneOf(b)?.maker, b.maker);
  for (const mode of ["manual", "remote", "auto"]) assert.equal(craneOf({ mode }), undefined);
  assert.equal(
    craneOf({ mode: "manual", maker: "zpmc" }).tower,
    craneOf({ mode: "remote", maker: "zpmc" }).tower,
  );
});
for (const b of all) {
  const crane = craneOf(b),
    name = `${b.mode === "auto" ? "ASC" : "RTG"} ${b.maker}`;
  test(`${name}: deja libre el carril, la pila y el paso de la carga`, () => {
    for (const rows of widths) {
      const tower = crane.tower([6, backOf(rows)], paint),
        last = lastRow(rows);
      const free = {
        // The paving of the lane, with the highest container on a truck
        carril: boxOf(20, 0.15, 4.6, -2.7, 2.7),
        // Six tiers, over the whole block
        pila: boxOf(20, 0, 15.9, last - 1.25, -5.25),
        // The container and the spreader at rest, from the lane to the last row
        carga: boxOf(6.3, 0.15, 14.1, last - 1.5, 1.5),
      };
      for (const [what, box] of Object.entries(free))
        assert.equal(touches(tower, box), undefined, `${what} con ${rows} filas`);
      // Outside, up to the masts on the side of the lane and to the fence on the other one
      tower.computeBoundingBox();
      const { min, max } = tower.boundingBox;
      assert.ok(max.z <= 8, `sale ${max.z.toFixed(2)} por delante`);
      assert.ok(
        min.z >= backOf(rows) - 1.55,
        `sale ${(backOf(rows) - min.z).toFixed(2)} por detrás`,
      );
      assert.ok(min.y >= 0 && max.x <= 10.1 && min.x >= -10.1);
    }
  });
  test(`${name}: el carro no toca la carga ni se sale de las vigas`, () => {
    for (const cab of b.mode === "auto" ? [false] : [true, false]) {
      const trolley = crane.trolley(paint, cab);
      assert.equal(touches(trolley, boxOf(6.3, -15, 14.1 - 15.6, -1.5, 1.5)), undefined);
      trolley.computeBoundingBox();
      const { min, max } = trolley.boundingBox;
      // Over the last row it stays within the legs of that side, and over the lane within the others.
      assert.ok(min.z > -3.4 && max.z < 5.4, `de ${min.z.toFixed(2)} a ${max.z.toFixed(2)}`);
    }
  });
  test(`${name}: nada tapa el nombre del bloque en su letrero`, () => {
    const tower = crane.tower([6, backOf(5)], paint),
      [y, out] = crane.sign;
    for (const [z0, z1] of [
      [6 + out + 0.03, 12],
      [backOf(5) - 6, backOf(5) - out - 0.03],
    ])
      assert.equal(touches(tower, boxOf(1.5, y - 0.4, y + 0.4, z0, z1)), undefined);
  });
  test(`${name}: los cables miden un metro, desde el tambor hacia abajo`, () => {
    const ropes = crane.ropes.build(paint);
    ropes.computeBoundingBox();
    const { min, max } = ropes.boundingBox;
    assert.ok(Math.abs(max.y) < 0.03 && Math.abs(min.y + 1) < 0.03);
  });
}
test("El color de cada fabricante se pone y se quita sin cambiar las formas", () => {
  const pieces = all.map((b) => {
      const { kind, maker, tower } = craneOf(b);
      return painted(kind, maker, "prueba", (p) => tower([6, backOf(5)], p));
    }),
    read = (name) => pieces.map((g) => [...g.attributes[name].array]),
    [before, places] = [read("color"), read("position")];
  ownColours(true);
  for (const [i, colours] of read("color").entries())
    assert.notDeepEqual(colours, before[i], all[i].maker);
  assert.deepEqual(read("position"), places);
  ownColours(false);
  assert.deepEqual(read("color"), before);
});
test("La cabina mira al carril también en los bloques que tienen la pila al otro lado", () => {
  const { kind, maker, tower } = craneOf({ mode: "manual", maker: "kalmar" }),
    turnOf = (geometry, i) => {
      const m = new T.Matrix4();
      scene.children.find((o) => o.geometry === geometry).getMatrixAt(i, m);
      return Math.round(m.elements[0]); // 1, or -1 when it is turned round
    },
    own = [...machines].filter(([b]) => b.maker === "kalmar");
  assert.deepEqual([...new Set(own.map(([b]) => b.dir))].sort(), [-1, 1]);
  for (const [i, [, move]] of own.entries()) {
    move({ dx: 0, trolley: 18.5, height: 11, locked: false, moved: [] });
    const [body, cab] = [
      painted(kind, maker, 5, (p) => tower([6, backOf(5)], p)),
      painted(kind, maker, "trolley true"),
    ];
    assert.equal(turnOf(cab, i), turnOf(body, i));
  }
  // The same without a maker: the trolley, which rides at 15.6 m, turns with its crane.
  const plain = [...machines].filter(([b]) => !b.maker);
  assert.deepEqual([...new Set(plain.map(([b]) => b.dir))].sort(), [-1, 1]);
  for (const [b, move] of plain) {
    move({ dx: 0, trolley: 18.5, height: 11, locked: false, moved: [] });
    const p = b.at(b.x, b.lane + b.dir * 18.5),
      m = new T.Matrix4(),
      turns = [];
    for (const o of scene.children.filter((o) => o.isInstancedMesh))
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        const [x, y, z] = m.elements.slice(12);
        if (Math.hypot(x - p.x, y - 15.6, z - p.z) < 0.01) turns.push([...m.elements]);
      }
    assert.equal(turns.length, 1, b.name);
    // The way out of the cab, on the side of the lane
    const out = { x: turns[0][8], z: turns[0][10] },
      lane = b.at(b.x, b.lane);
    assert.ok(out.x * (lane.x - p.x) + out.z * (lane.z - p.z) > 0, `${b.name} mira a la pila`);
  }
});
// What the reel and its cable take, seen from the crane: nothing of the tower goes through the drum, and
// the cable comes down clear of the wheels and of the lane
for (const b of all.filter((b) => craneOf(b).reel)) {
  const crane = craneOf(b);
  test(`${b.mode === "auto" ? "ASC" : "RTG"} ${b.maker}: el carrete gira sin tocar la grúa`, () => {
    const back = backOf(5),
      reel = { z: back + crane.reel.in, ...crane.reel },
      tower = crane.tower([6, back], paint),
      { x, y, z, R } = reel;
    assert.ok(y - R > 0.5);
    // The square inside the drum but its hub, and nearly all of its width
    for (const [x0, x1, y0, y1] of [
      [-0.7, 0.7, 0.3, 0.7],
      [-0.7, 0.7, -0.7, -0.3],
      [-0.7, -0.3, -0.7, 0.7],
    ]) {
      const box = new T.Box3(
        new T.Vector3(x + x0 * R, y + y0 * R, z - 0.15),
        new T.Vector3(x + x1 * R, y + y1 * R, z + 0.15),
      );
      assert.equal(touches(tower, box), undefined);
    }
  });
}
test("El cable de las automáticas se tiende y se recoge al moverse la grúa", () => {
  const auto = G.blocks.filter((b) => b.mode === "auto" || craneOf(b)?.reel);
  assert.equal(auto.length, 1);
  const [b] = auto,
    // The instances that change with a move
    state = (dx) => {
      machines.get(b)({ dx, trolley: 9, height: 20, locked: false, moved: [] });
      return scene.children
        .filter((m) => m.isInstancedMesh && m.count === 1)
        .map((m) => [...m.instanceMatrix.array]);
    },
    // Metres of cable on the ground: the longest scale of an instance along X
    long = (dx) => Math.max(...state(dx).map((a) => Math.hypot(a[0], a[1], a[2])));
  const [near, far] = [long(-10 * b.dir), long(10 * b.dir)];
  assert.ok(Math.abs(far - near - 20) < 1e-3, `${near} ${far}`);
});
