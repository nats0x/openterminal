// The 2D plan: how it is looked at, what it draws and the help to put a piece in its place.
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { draw, preset, terminal } from "../src/model/layout.js";
import { compose, shapes } from "../src/model/shapes.js";
import { waterside } from "../src/model/waterside.js";
import { drawPlan, sample } from "../src/ui/drawplan.js";
import { farFirst } from "../src/ui/planbrush.js";
import { gaps, levels, room } from "../src/ui/planhelp.js";
import { album } from "../src/ui/planpictures.js";
import { fitted, sight } from "../src/ui/planview.js";

const size = [900, 600],
  // Ways to look at a plan: from above, turned, and leaning towards each side
  ways = [
    [0, 0],
    [0.7, 0],
    [0, 0.8],
    [-0.45, 0.8],
    [2.5, 1.1],
    [4, 0.4],
  ];
const close = (a, b, by = 1e-6) =>
  assert.ok(
    a.every((v, i) => Math.abs(v - b[i]) < by),
    `${a} y ${b}`,
  );
// A context of a canvas that keeps its matrix, and fails with a measure that is not a number. In `calls`
// go the names of what it is told to draw.
function pen([width, height] = size) {
  let m = [1, 0, 0, 1, 0, 0];
  const kept = [],
    calls = [],
    times = ([a, b, c, d, e, f]) => {
      const [p, q, r, s, x, y] = m;
      m = [
        p * a + r * b,
        q * a + s * b,
        p * c + r * d,
        q * c + s * d,
        p * e + r * f + x,
        q * e + s * f + y,
      ];
    },
    own = {
      canvas: { width, height },
      save: () => kept.push(m),
      restore() {
        m = kept.pop();
      },
      translate: (x, y) => times([1, 0, 0, 1, x, y]),
      rotate: (v) => times([Math.cos(v), Math.sin(v), -Math.sin(v), Math.cos(v), 0, 0]),
      setTransform(...v) {
        m = v;
      },
      resetTransform() {
        m = [1, 0, 0, 1, 0, 0];
      },
      getTransform: () => Object.fromEntries([..."abcdef"].map((k, i) => [k, m[i]])),
      measureText: (text) => ({ width: 7 * text.length }),
    },
    sound = (name, values) =>
      assert.ok(
        [...values.flat(), ...m].every((v) => typeof v !== "number" || Number.isFinite(v)),
        `${name}(${values})`,
      );
  const g = new Proxy(own, {
    get: (_, name) =>
      own[name] ??
      ((...values) => {
        sound(name, values);
        calls.push(name);
      }),
    set(_, name, value) {
      sound(name, [value]);
      return true;
    },
  });
  return { g, calls };
}
// Draws a terminal as it is seen with a view, and gives the pen
function drawn(G, view, more) {
  const p = pen(),
    { matrix, up } = sight(view, size);
  p.g.setTransform(...matrix(1));
  drawPlan(p.g, G, { px: 1 / view.k, up, ...more });
  return p;
}
const whole = (G, turn = 0, tilt = 0) =>
  fitted([-G.half, G.gate.fence, G.half, 60], size, { turn, tilt, high: 20, room: 40 });

test("El punto que hay bajo un píxel se pinta en ese píxel, gire o se incline el plano", () => {
  for (const [turn, tilt] of ways) {
    const { seen, under, matrix, up } = sight({ x: 30, z: -200, k: 1.7, turn, tilt }, size),
      [a, b, c, d, e, f] = matrix(2);
    for (const [x, z, y] of [
      [30, -200, 0],
      [-180, -20, 0],
      [95, -310, 13],
    ]) {
      close(under(...seen(x, z)), [x, z]);
      // As the context takes it: metres up go along `up` on the ground.
      const [u, v] = [x + up[0] * y, z + up[1] * y];
      close(
        [a * u + c * v + e, b * u + d * v + f].map((v) => v / 2),
        seen(x, z, y),
      );
    }
  }
});
test("El plano entero cabe en la hoja con su margen, gire o se incline", () => {
  const box = [-300, -420, 380, 60];
  for (const [turn, tilt] of ways) {
    const { seen } = sight(fitted(box, size, { turn, tilt, high: 20, room: 40 }), size);
    let free = Infinity;
    for (const x of [box[0], box[2]])
      for (const z of [box[1], box[3]])
        for (const y of [0, 20]) {
          const [sx, sy] = seen(x, z, y);
          free = Math.min(free, sx, sy, size[0] - sx, size[1] - sy);
        }
    assert.ok(Math.abs(free - 40) < 0.01, `quedan ${free} píxeles con ${turn} y ${tilt}`);
  }
});
test("Todos los planos se dibujan enteros desde cualquier lado", () => {
  const plans = {
    ejemplo: preset(),
    automática: automated(),
    muelles: waterside(),
    ...Object.fromEntries(Object.entries(shapes).map(([k, make]) => [k, compose(make(), {})])),
  };
  for (const [name, plan] of Object.entries(plans)) {
    const G = terminal(draw(plan));
    for (const [turn, tilt] of ways)
      for (const quick of [false, true]) {
        const { calls } = drawn(G, whole(G, turn, tilt), { quick });
        assert.ok(calls.length > 1000, `${name} con ${turn} y ${tilt}: ${calls.length}`);
      }
  }
});
test("En relieve, lo que tapa a otro se pinta después", () => {
  const boxes = waterside()
      .blocks.map((b) => {
        const [w, d] = b.turn ? [3 * b.rows, b.w] : [b.w, 3 * b.rows];
        return { box: [b.x - w / 2, b.z - d / 2, b.x + w / 2, b.z + d / 2] };
      })
      .sort((a, b) => a.box[2] - b.box[2]),
    over = (a, b, i) => Math.min(a[i + 2], b[i + 2]) - Math.max(a[i], b[i]) > 0;
  // The eye is on the side away from `up`.
  for (const [up, axis, side] of [
    [[0, -1], 1, 1],
    [[0, 1], 1, -1],
    [[-1, 0], 0, 1],
    [[1, 0], 0, -1],
  ]) {
    const list = farFirst(boxes, up);
    assert.equal(list.length, boxes.length);
    for (const [i, { box: a }] of list.entries())
      for (const { box: b } of list.slice(i + 1))
        if (over(a, b, 1 - axis))
          assert.ok(side * (a[axis] + a[axis + 2] - b[axis] - b[axis + 2]) <= 0, `${a} y ${b}`);
  }
});
test("La imagen de cada pieza se aprovecha hasta que el plano gira o se queda a otra escala", () => {
  let made = 0;
  globalThis.document = {
    createElement() {
      made++;
      return { getContext: () => pen().g };
    },
  };
  const G = terminal(draw(preset())),
    pictures = album(),
    view = whole(G),
    // Canvases that a drawing makes
    fresh = (change, quick) => {
      const before = made;
      Object.assign(view, change);
      drawn(G, view, { album: pictures, quick });
      return made - before;
    };
  // Those that look alike share theirs.
  const first = fresh({});
  assert.ok(first > 20 && first < 45, `${first} imágenes`);
  assert.equal(fresh({}), 0, "igual");
  assert.equal(fresh({ x: view.x + 7 }), 0, "desplazado");
  assert.equal(fresh({ k: view.k * 1.1 }, true), 0, "mientras se acerca");
  const { calls } = drawn(G, view, { album: pictures, quick: true });
  assert.ok(calls.filter((name) => name === "drawImage").length > 20, "mientras se acerca");
  assert.ok(fresh({}) > 20, "al parar");
  assert.ok(fresh({ turn: 0.3 }) > 20, "girado");
  delete globalThis.document;
});
test("Cada modelo del catálogo se puede dibujar suelto, en su sitio", () => {
  const [one] = sample("blocks", {
    name: "",
    mode: "auto",
    w: 200,
    rows: 8,
    tiers: 5,
    dir: -1,
    turn: 1,
  });
  assert.ok(one.high > 13);
  close([one.box[0] + one.box[2], one.box[1] + one.box[3]], [0, 0], 8);
  const [hall] = sample("zones", { name: "", use: "building", w: 60, d: 36, h: 12 });
  assert.deepEqual(hall.box, [-30, -18, 30, 18]);
});
test("Al colocar una pieza se ve con cuáles queda a ras y a cuánto están sus vecinas", () => {
  const box = [0, 0, 100, 30],
    left = [-60, 5, -20, 25],
    below = [0, 50, 80, 90],
    apart = [300, 300, 320, 320];
  // Level with `below` on its left side: the line goes along both.
  assert.deepEqual(levels(box, [left, below, apart]), [[0, 0, 0, 90]]);
  assert.deepEqual(gaps(box, [left, below, apart], 160), [
    { gap: 20, line: [-20, 15, 0, 15] },
    { gap: 20, line: [40, 30, 40, 50] },
  ]);
  // The nearest one, unless it is too far or touches it
  assert.deepEqual(gaps(box, [below, [0, 40, 100, 45]], 160), [
    { gap: 10, line: [50, 30, 50, 40] },
  ]);
  assert.deepEqual(gaps(box, [below], 15), []);
  assert.deepEqual(gaps(box, [[100, 0, 130, 30]], 160), []);
});
test("El hueco libre alrededor de un punto llega hasta la pieza más cercana de cada lado", () => {
  const site = [-200, -200, 200, 0],
    others = [
      [-50, -120, -30, -80],
      [40, -200, 60, 0],
      [-20, -60, 30, -40],
      [-20, -30, 30, -10],
      [-25, -30, -10, -10], // beside it, but not at its height
    ];
  assert.deepEqual(room([0, -100], others, site), [-30, -200, 40, -60]);
  assert.equal(room([50, -100], others, site), null);
});
