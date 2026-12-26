// The ships as they are drawn, every model and every carrier, without a browser: the canvas only
// takes note of what is written and filled.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import * as T from "three";

const stands = {
  "ui/live.js": "export const real = false, plan = undefined, fleet = null;",
  "ui/tags.js":
    "export const tag = () => ({ pos: {}, el: { classList: { toggle() {} } } }), untag = () => {}, tags = [], pins = [];",
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    lamps = new T.MeshBasicMaterial(), V = (...v) => new T.Vector3(...v), r = { capabilities: {}, shadowMap: {} },
    skyLight = { day: { value: 1 }, warmth: { value: 0 }, sunlight: { value: new T.Vector3() } },
    shadeArea = () => {}, zone = "UTC";`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
let written = [],
  filled = [];
const pen = new Proxy(
  {},
  {
    get: (_, name) =>
      name === "fillText"
        ? (text) => written.push(text)
        : name === "fill"
          ? (path) => path && filled.push(path.d)
          : () => ({ width: 1, addColorStop() {} }),
    set: () => true,
  },
);
globalThis.Path2D = class {
  constructor(d) {
    this.d = d;
  }
};
globalThis.document = { createElement: () => ({ getContext: () => pen }) };
const { deckY, hullForm, railAt, stemAt } = await import("../src/model/hull.js"),
  { craneColumns, maxCranes } = await import("../src/model/layout.js"),
  { models } = await import("../src/model/shipmodels.js"),
  { lines } = await import("../src/model/sim.js"),
  { stowPlan } = await import("../src/model/stow.js"),
  { bay, box, row, shipDesign, topOf, water } = await import("../src/model/stowage.js"),
  { cutaway } = await import("../src/scene/cutaway.js"),
  { names, shapes } = await import("../src/scene/liveries.js"),
  { build, dismantle, fleets, volumes } = await import("../src/scene/ships.js");

// A ship ready to be drawn, with the most cranes that it takes
function draw(length, line, model) {
  const ship = { stern: -length / 2, bow: length / 2, x: 0, line, vessel: "Prueba", model };
  ship.columns = craneColumns(length, maxCranes(length, model), model);
  ship.design = shipDesign(ship);
  written = [];
  filled = [];
  return { ship, d: ship.design, body: build(ship, fleets[line]) };
}
function* all() {
  for (const [model, m] of Object.entries(models))
    yield { ...draw(m.length[1], m.line ?? 1, model), name: model };
  for (const [i, length] of [130, 200, 260, 300, 340, 366, 400, 400].entries())
    yield { ...draw(length, i), name: `${length} m, ${lines[i]}` };
}

test("Ninguna parte del barco atraviesa su carga ni le cuelga por fuera de la manga", () => {
  const m = new T.Matrix4(),
    p = new T.Vector3(),
    size = new T.Vector3();
  for (const { d, body, name } of all()) {
    const stacks = new Map(d.stacks.map((s) => [`${s.col}/${Math.round((s.z - 25) / row)}`, s]));
    body.traverse((o) => {
      if (!o.isInstancedMesh) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        size.setFromMatrixScale(m);
        const steps = size.toArray().map((v) => Math.min(12, Math.ceil(v / 1.2) + 1));
        for (let a = 0; a <= steps[0]; a++)
          for (let b = 0; b <= steps[1]; b++)
            for (let c = 0; c <= steps[2]; c++) {
              p.set(a / steps[0] - 0.5, b / steps[1] - 0.5, c / steps[2] - 0.5)
                .multiplyScalar(0.98)
                .applyMatrix4(m);
              assert.ok(Math.abs(p.z - d.centre) < d.beam / 2 + 0.8, `${name}: ${p.toArray()}`);
              const s = stacks.get(`${Math.round(p.x / bay)}/${Math.round((p.z - 25) / row)}`);
              if (!s || p.y > topOf(s.levels) - 0.05 || p.y < deckY + 0.3) continue;
              const inside =
                Math.abs(p.x - s.x) < box.length / 2 - 0.05 &&
                Math.abs(p.z - s.z) < box.width / 2 - 0.05;
              assert.ok(!inside, `${name}: ${p.toArray().map((v) => v.toFixed(1))}`);
            }
      }
    });
    dismantle(body);
  }
});

test("El nombre del casco y el logo de la chimenea salen de su trazado y no de las letras del equipo", () => {
  // Of Maersk, all but the square behind its star
  const maersk = shapes.maersk.filter((_, i) => i !== 6),
    paths = [maersk, "msc", shapes.hl, "one", "evergreen", "cma", "cosco", shapes.oocl];
  for (const [i, own] of paths.entries()) {
    const { body } = draw(366, i);
    for (const [, d] of typeof own === "string" ? [["", names[own][1]]] : own)
      assert.ok(filled.includes(d), lines[i]);
    for (const text of written) assert.ok(!text.includes(lines[i].toUpperCase()), text);
    dismantle(body);
  }
});

test("El nombre de OOCL va en el centro del casco, y el de las demás detrás de la línea de carga", () => {
  // Ends along the hull of what is painted with an area of the sheet, as [u0, v0, u1, v1]
  const ends = (body, [u0, v0, u1, v1]) => {
    let [a, b] = [Infinity, -Infinity];
    body.traverse((o) => {
      const { uv, position } = o.geometry?.attributes ?? {};
      if (!uv || !o.material.polygonOffset) return;
      for (let i = 0; i < uv.count; i++) {
        const [u, v] = [uv.getX(i), uv.getY(i)];
        if (u < u0 || u > u1 || v < v0 || v > v1) continue;
        a = Math.min(a, position.getX(i));
        b = Math.max(b, position.getX(i));
      }
    });
    return [a, b];
  };
  for (const line of lines.keys())
    for (const length of [130, 200, 300, 400]) {
      const { d, body } = draw(length, line),
        middle = (d.bow + d.stern) / 2,
        name = ends(body, [0, 0.645, 1, 1]),
        mark = ends(body, [0.733, 0.16, 0.806, 0.31]),
        what = `${lines[line]}, ${length} m`;
      assert.ok(Math.abs((mark[0] + mark[1]) / 2 - middle) < 0.01, `${what}: ${mark}`);
      if (line === 7) {
        // On the OOCL Spain its middle is 2 % of the length ahead of that of the ship.
        assert.ok(name[0] > mark[1] && name[0] < mark[1] + 4, `${what}: ${name}`);
        if (length === 400) assert.ok((name[0] + name[1]) / 2 - middle < 0.035 * length, what);
      } else assert.ok(name[1] < mark[0], `${what}: ${name}`);
      dismantle(body);
    }
});

test("El deflector de ONE lleva también su nombre, y el de las demás no", () => {
  const times = (length, line, model) => {
    dismantle(draw(length, line, model).body);
    return filled.filter((d) => d === names.one[1]).length;
  };
  // On the hull and on the funnel, and on the deflector of the ones that have it
  assert.equal(times(400, 3), 2);
  assert.equal(times(400, 3, "innovation"), 3);
  assert.equal(times(170, 3, "feederGas"), 3);
  assert.equal(times(400, 5, "saade"), 0);
});

test("Ningún modelo se dibuja con más llamadas que un barco sin modelo", () => {
  const count = (body) => {
    let n = 0;
    body.traverse((o) => {
      if (o.isMesh) n++;
    });
    return n;
  };
  const usual = count(draw(366, 1).body);
  for (const { body, name } of all()) assert.ok(count(body) <= usual, `${name}: ${count(body)}`);
});

test("La proa se levanta con el deflector y con la caseta de proa, y el bulbo solo sale donde lo hay", () => {
  for (const { d, body, name } of all()) {
    const { array } = body.children.find((o) => !o.isInstancedMesh && !o.material.map).geometry
        .attributes.position,
      f = hullForm(d),
      stem = stemAt(d, water).x;
    let [high, bulb] = [0, false];
    for (let i = 0; i < array.length; i += 3) {
      const [x, y] = [array[i], array[i + 1]];
      if (x > d.bow - 20) high = Math.max(high, y - railAt(d, x));
      if (y < water && x > stem + 1) bulb = true;
    }
    assert.equal(high > 2, Boolean(d.shield || d.cowl), `${name}: ${high}`);
    assert.equal(bulb, f.bulb, name);
    dismantle(body);
  }
});

test("El deflector tiene grueso: con las dos caras en el mismo sitio, una daría sombra a la otra", () => {
  for (const { d, body, name } of all()) {
    if (!d.shield && !d.cowl) continue;
    const { position, normal } = body.children.find((o) => !o.isInstancedMesh && !o.material.map)
        .geometry.attributes,
      seen = new Map();
    for (let i = 0; i < position.count; i++) {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      // Without the stem, where the faces of both sides meet
      if (y < railAt(d, x) + 0.5 || x > d.bow - 2) continue;
      const key = [x, y, z].map((v) => v.toFixed(2)).join(),
        n = new T.Vector3().fromBufferAttribute(normal, i);
      for (const other of seen.get(key) ?? []) assert.ok(n.dot(other) > -0.9, `${name}: ${key}`);
      seen.set(key, [...(seen.get(key) ?? []), n]);
    }
    assert.ok(seen.size, name);
    dismantle(body);
  }
});

test("Las cajas que evita la cámara tapan la caseta, la chimenea, las grúas y la proa del barco", () => {
  const m = new T.Matrix4(),
    p = new T.Vector3(),
    size = new T.Vector3();
  for (const { d, body, name } of all()) {
    const boxes = volumes(d),
      // With the margin of the camera
      covered = (v) =>
        boxes.some((b) =>
          v.every((n, i) => n > b[i] - 1.4 && n < b[i + 3] + (i === 1 ? 0.8 : 1.4)),
        );
    body.traverse((o) => {
      if (!o.isInstancedMesh) return;
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        size.setFromMatrixScale(m);
        // Only what is large, and not what stands on the open deck
        if (Math.min(...size) < 1.4 || size.y * size.x < 24) continue;
        for (const [u, v] of [
          [0, 0],
          [-0.45, 0.45],
          [0.45, 0.45],
        ]) {
          p.set(u, v, 0).applyMatrix4(m);
          assert.ok(covered(p.toArray()), `${name}: ${p.toArray().map((n) => n.toFixed(1))}`);
        }
      }
    });
    const { array } = body.children.find((o) => !o.isInstancedMesh && !o.material.map).geometry
      .attributes.position;
    for (let i = 0; i < array.length; i += 3) {
      const at = [...array.slice(i, i + 3)];
      if (at[1] > railAt(d, at[0]) + 2) assert.ok(covered(at), `${name}: ${at}`);
    }
    dismantle(body);
  }
});

test("La cámara pasa por la popa abierta de los barcos con la chimenea en una esquina", () => {
  const { d, body } = draw(351, 0, "bowLarge"),
    [x, z] = [d.funnel, d.centre - d.beam / 4];
  for (const [a, , c, b, high, e] of volumes(d))
    assert.ok(x < a || x > b || z < c || z > e || high < deckY + 1, `caja de ${high} m de alto`);
  dismantle(body);
});

test("Al cortar el barco ningún contenedor de la bodega queda dentro del acero", () => {
  const at = new T.Vector3(),
    corners = [0, 1, 2].map(() => new T.Vector3());
  for (const { ship, d, body, name } of all()) {
    dismantle(body);
    const { cells } = stowPlan(
        ship,
        "a",
        400,
        ship.columns.map((_, i) => i + 1),
      ),
      hold = cells.filter((c) => c.hold),
      cut = cutaway(ship, fleets[ship.line], cells, new T.MeshBasicMaterial());
    for (const x of new Set(hold.map((c) => c.x))) {
      cut.cut(x);
      // The section of the double hull goes first, on the middle line of the ship.
      const { index, attributes } = cut.body.children
        .at(-1)
        .children.find((o) => o.geometry?.type === "ShapeGeometry").geometry;
      for (const c of hold) {
        if (c.x !== x) continue;
        at.set(0, c.y, c.z - d.centre);
        for (let i = 0; i < index.count; i += 3) {
          for (const [k, v] of corners.entries())
            v.fromBufferAttribute(attributes.position, index.getX(i + k)).setX(0);
          const inside = T.Triangle.containsPoint(at, ...corners);
          assert.ok(!inside, `${name}: bahía ${c.bay}, ${at.z.toFixed(1)} m`);
        }
      }
    }
    cut.cut(null);
    dismantle(cut.body);
  }
});
