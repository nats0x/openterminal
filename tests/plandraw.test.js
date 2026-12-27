// The 2D plan: how it is looked at, what it draws and the help to put a piece in its place.
import assert from "node:assert/strict";
import test from "node:test";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { automated } from "../src/model/automated.js";
import { coverAt, coverFrom, funnelParts, gearParts, houseBox } from "../src/model/hull.js";
import { draw, preset, terminal } from "../src/model/layout.js";
import { inside } from "../src/model/polygon.js";
import { compose, shapes } from "../src/model/shapes.js";
import { models } from "../src/model/shipmodels.js";
import { funnels, hulls } from "../src/model/sim.js";
import { halfBreadth, shipDesign } from "../src/model/stowage.js";
import { waterside } from "../src/model/waterside.js";
import { drawPlan, ink, sample, silhouette } from "../src/ui/drawplan.js";
import { brush, farFirst } from "../src/ui/planbrush.js";
import { facing, gaps, levels, room } from "../src/ui/planhelp.js";
import { album } from "../src/ui/planpictures.js";
import { ship as shipPiece } from "../src/ui/planstacks.js";
import { fitted, sight } from "../src/ui/planview.js";
import { angled, gated } from "./outlines.js";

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
// go the names of what it is told to draw, in `paths` the points and the colour of each shape, in `texts`
// what it writes and in `places` where the middle of each text is.
function pen([width, height] = size) {
  let m = [1, 0, 0, 1, 0, 0],
    points = [];
  const kept = [],
    calls = [],
    paths = [],
    texts = [],
    places = {},
    styles = {},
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
        if (name === "fillText") {
          texts.push(values[0]);
          places[values[0]] = [m[4], m[5]];
        }
        if (name === "fillRect") {
          const [x, z, w, d] = values;
          paths.push({
            ...{ name, box: [x, z, x + w, z + d], color: styles.fillStyle },
            // Where its middle ends up on the canvas
            at: [
              m[0] * (x + w / 2) + m[2] * (z + d / 2) + m[4],
              m[1] * (x + w / 2) + m[3] * (z + d / 2) + m[5],
            ],
          });
        }
        if (name === "beginPath") points = [];
        if (name === "moveTo" || name === "lineTo") {
          const [x, z] = values;
          points.push([m[0] * x + m[2] * z + m[4], m[1] * x + m[3] * z + m[5]]);
        }
        if (name === "fill" || name === "stroke")
          paths.push({ name, points, color: styles[`${name}Style`], wide: styles.lineWidth });
      }),
    set(_, name, value) {
      sound(name, [value]);
      styles[name] = value;
      return true;
    },
  });
  return { g, calls, paths, texts, places };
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
    ...Object.fromEntries(
      ["en bisel", "que vuelve hacia atrás"].map((k) => [k, compose(angled[k]())]),
    ),
    "dos puertas": gated["la de ejemplo"](),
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
test("El suelo y los viales de la planta siguen a un muelle en ángulo", () => {
  const G = terminal(compose(angled["en bisel"]())),
    { g, paths } = pen(),
    [road] = G.roads.o,
    has = (list, p) => list.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.01);
  drawPlan(g, G);
  const yard = paths.find((o) => o.name === "fill" && o.color === ink.yard);
  assert.equal(yard.points.length, G.land.length);
  for (const p of G.land) assert.ok(has(yard.points, p), `${p}`);
  // Its paving, as a shape that has both edges of the road, 8 m from the middle
  const [dx, dz] = road.way,
    edges = [-8, 8].map((v) => [road.x + 40 * dx - v * dz, road.z + 40 * dz + v * dx]);
  const paved = paths.filter((o) => o.name === "fill" && o.color === ink.road),
    inside = (list, [x, z]) => {
      let odd = false;
      for (const [i, [a, b]] of list.entries()) {
        const [c, d] = list[(i + 1) % list.length];
        if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) odd = !odd;
      }
      return odd;
    };
  for (const [k, by] of [0.98, 1.02].entries())
    for (const [x, z] of edges) {
      const p = [road.x + 40 * dx, road.z + 40 * dz],
        q = [p[0] + (x - p[0]) * by, p[1] + (z - p[1]) * by];
      assert.equal(
        paved.some((o) => inside(o.points, q)),
        !k,
        `a ${8 * by} m del centro`,
      );
    }
});
for (const [name, make] of Object.entries(gated))
  test(`La planta de varias puertas, ${name}, tiene la avenida, los carriles y el nombre de cada una`, () => {
    const G = terminal(make()),
      { g, paths, texts } = pen();
    drawPlan(g, G, { px: 0.5 });
    const flats = paths.filter((o) => o.name === "fillRect"),
      // Asphalt from one Z to another, up to 6 m from the middle of a gate on both sides
      paved = (x, z0, z1) =>
        flats.some(
          ({ color, box: [a, b, c, d] }) =>
            color === ink.road && a <= x - 6 && c >= x + 6 && b <= z0 && d >= z1,
        );
    for (const { x, portal, rear, lanes, lane } of G.gates) {
      assert.ok(paved(x, G.city, portal), `sin avenida en ${x}`);
      assert.ok(paved(x, portal, rear), `sin calle en ${x}`);
      for (const d of [-1, 1])
        for (let k = 0; k < lanes; k++) {
          const u = lane(d, k);
          assert.ok(
            flats.some(
              ({ box: [a, b, c] }) =>
                Math.abs((a + c) / 2 - u) < 0.01 && c - a < 1 && Math.abs(b - portal) < 60,
            ),
            `sin flecha en ${u}`,
          );
        }
    }
    for (const n of G.gates.keys()) assert.ok(texts.includes(`Puerta ${n + 1}`), texts.join(", "));
  });
test("La planta enseña cada pre-gate mirando hacia donde van sus camiones, con sus kioscos y su nombre", () => {
  const plan = gated["la de ejemplo"](),
    // From above, up to the shore
    viewOf = (G) =>
      fitted([-G.half, G.shore, G.half, 60], size, { turn: 0, tilt: 0, high: 20, room: 40 }),
    seen = (G) => drawn(G, viewOf(G));
  assert.ok(!seen(terminal(plan)).texts.some((s) => /Pre-gate/.test(s)));
  // One by the bridge of the second gate, and two of the plan for the first one
  plan.gates[0].pregate = true;
  plan.pregates = [
    { x: -120, out: 260 },
    { x: -100, out: 160, turn: 1 },
  ];
  plan.gate.via = [0, 1];
  const G = terminal(plan),
    { texts, paths, places } = seen(G),
    { seen: pixel } = sight(viewOf(G), size),
    { x, pregate } = G.gates[1];
  assert.deepEqual(texts.filter((s) => /Pre-gate/.test(s)).toSorted(), [
    "Pre-gate",
    "Pre-gate 1",
    "Pre-gate 2",
  ]);
  // A kiosk for each lane that comes, 8 m past the middle of a truck that waits
  for (const [place, [a, b]] of [
    [{ x, z: pregate }, [0, 1]],
    [G.pregates[0], [0, 1]],
    [G.pregates[1], [1, 0]],
  ])
    for (const v of [0, 4.8]) {
      const [u, w] = pixel(place.x + 8 * a - v * b, place.z + 8 * b + v * a);
      assert.ok(
        paths.some((o) => o.color === "#f1f4f3" && Math.hypot(o.at?.[0] - u, o.at?.[1] - w) < 0.1),
        `sin kiosco en ${place.x}, ${place.z}`,
      );
    }
  // Its name is beside its road, where the way of the trucks does not cover it.
  const [at] = pixel(-120, G.pregates[0].z);
  assert.ok(
    Math.abs(places["Pre-gate 1"][0] - at) > 10 * viewOf(G).k + (7 * "Pre-gate 1".length) / 2,
  );
});
test("La planta pinta la carretera por donde pasan los camiones, con sus curvas", () => {
  const plan = draw(preset());
  plan.pregates = [
    { x: -150, out: 260 },
    { x: -60, out: 150, turn: 1 },
  ];
  plan.gate.via = [0, 1];
  const G = terminal(plan),
    view = fitted([-G.half, G.city, G.half, 60], size, { turn: 0, tilt: 0, high: 20, room: 40 }),
    { paths } = drawn(G, view),
    { seen } = sight(view, size),
    paved = paths.filter((o) => o.name === "fill" && o.color === ink.road).map((o) => o.points);
  for (const { x, z, h } of G.gate.way.flat())
    for (const v of [-8, 8]) {
      const at = seen(x - v * h[1], z + v * h[0]);
      assert.ok(
        paved.some((o) => inside(o, ...at)),
        `sin asfalto en ${Math.round(x)}, ${Math.round(z)}`,
      );
    }
});
test("Al arrastrar un pre-gate, el plano no guarda los árboles de cada paso", () => {
  setFlagsFromString("--expose-gc");
  const clean = runInNewContext("gc"),
    plan = draw(preset()),
    { x } = terminal(plan).gate,
    g = new Proxy({}, { get: () => () => ({ width: 0 }), set: () => true }),
    read = (from) => {
      for (let i = 0; i < 30; i++) {
        const G = terminal({
          ...plan,
          gate: { ...plan.gate, via: [0] },
          pregates: [{ x, out: from + i, turn: 0 }],
        });
        drawPlan(g, G, { px: 2, ratio: 1, up: [0, 0] });
      }
      clean();
      return process.memoryUsage().heapUsed / 1e6;
    },
    before = read(400),
    after = read(440);
  assert.ok(after - before < 1.5, `${(after - before).toFixed(1)} MB más en 30 pasos`);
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
test("En relieve, un barco y una grúa en ángulo se pintan en orden aunque sus cajas se pisen", () => {
  // The ship is on the water side of a quay at 45 degrees and the crane on it.
  const turned = (points) => {
      const [xs, zs] = [0, 1].map((k) => points.map((p) => p[k]));
      return {
        box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
        shape: points,
      };
    },
    crane = turned([
      [0, 0],
      [14, -14],
      [0, -28],
      [-14, -14],
    ]),
    ship = turned([
      [-100, 104],
      [104, -100],
      [130, -74],
      [-74, 130],
    ]);
  for (const list of [
    [crane, ship],
    [ship, crane],
  ]) {
    // `up` is the side away from the eye: seen from the water the ship is the near one.
    assert.deepEqual(farFirst(list, [0, -1]), [crane, ship]);
    assert.deepEqual(farFirst(list, [0, 1]), [ship, crane]);
    assert.deepEqual(farFirst(list, [-1, 0]), [crane, ship]);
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
test("La planta de un barco enseña las chimeneas, la caseta y las grúas de su modelo", () => {
  const keys = new Set(),
    base = draw(preset());
  for (const [model, { length }] of Object.entries(models)) {
    // The longest quay of the sample, with only this ship
    const plan = structuredClone(base);
    plan.quay = 900;
    plan.ships = [{ ...plan.ships[0], length: length[1], x: 0, model }];
    plan.ships[0].cranes = plan.ships[0].cranes.slice(0, 1);
    const [s] = terminal(plan).berths,
      piece = shipPiece(s),
      d = shipDesign({ ...s, stern: s.stern - s.x, bow: s.bow - s.x, x: 0 });
    assert.ok(!keys.has(piece.key), model);
    keys.add(piece.key);
    const flat = pen();
    piece.solid(brush(flat.g, {}));
    const boxes = flat.paths.filter((p) => p.box).map((p) => p.box),
      seen = ({ x, z, long, wide }) =>
        boxes.some((b) =>
          [x - long / 2, z - wide / 2, x + long / 2, z + wide / 2].every(
            (v, i) => Math.abs(v - b[i]) < 0.01,
          ),
        );
    // The stacks, and of its cranes the foot and the jib, over the load
    for (const part of [...funnelParts(d).slice(1), ...gearParts(d).filter((_, i) => i % 3 !== 1)])
      assert.ok(seen(part), model);
    // The deckhouse stays on the deck, also at the bow.
    const { x, long } = houseBox(d),
      house = boxes.find((b) => Math.abs((b[0] + b[2]) / 2 - x) < 0.01 && b[2] - b[0] > long);
    for (const at of [house[0], house[2]])
      assert.ok((house[3] - house[1]) / 2 <= halfBreadth(d, at) + 0.01, model);
    // Leaning, what rises over the bow is seen up to its top.
    const lean = pen();
    piece.solid(brush(lean.g, { up: [0, -1] }));
    const tops = lean.paths.filter((p) => p.points).flatMap((p) => p.points),
      wall = coverFrom(d);
    if (wall === null) continue;
    const [px, pz] = [wall + 0.1, d.centre + halfBreadth(d, wall + 0.1) - coverAt(d, wall + 0.1)];
    assert.ok(
      tops.some(([a, b]) => Math.hypot(a - s.x - px, b - pz) < 1),
      model,
    );
  }
  assert.equal(keys.size, Object.keys(models).length);
});
test("La silueta de cada modelo cabe en su imagen y lleva el casco y la chimenea de su naviera", () => {
  const was = globalThis.document;
  let one;
  globalThis.document = {
    createElement() {
      one = pen([0, 0]);
      one.g.canvas.getContext = () => one.g;
      return Object.assign(one.g.canvas, { toDataURL: () => "imagen" });
    },
  };
  const css = (n) => `#${n.toString(16).padStart(6, "0")}`,
    longest = [];
  for (const [model, { length, line }] of [["none", {}], ...Object.entries(models)]) {
    const own = model !== "none" && { model };
    assert.equal(silhouette({ length: length?.[1] ?? 220, line, ...own }, 270, 36), "imagen");
    const { width, height } = one.g.canvas,
      points = one.paths.flatMap((p) => p.points ?? []);
    assert.deepEqual([width, height], [540, 72]);
    for (const [x, y] of points)
      assert.ok(x >= 0 && x <= width && y >= 0 && y <= height + 1e-6, `${model}: ${x}, ${y}`);
    longest.push(Math.max(...points.map(([x]) => x)));
    if (line === undefined) continue;
    const used = one.paths.map((p) => p.color);
    assert.ok(used.includes(css(hulls[line])), model);
    assert.ok(used.includes(css(funnels[line])), model);
  }
  globalThis.document = was;
  // To the same scale: the longest one fills the picture and the feeder does not.
  assert.ok(Math.max(...longest) > 530);
  assert.ok(longest[1] < 200);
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
test("De un muelle en ángulo solo se mide lo que un bloque tiene enfrente a cada lado", () => {
  // The land under a line that goes from (0, 0) to (200, -200): a triangle
  const water = [
    [0, 0],
    [200, -200],
    [200, 0],
  ];
  // To its right it meets the line between X 80 and 200; below, between Z -100 and 0
  assert.deepEqual(facing(water, [20, -120, 60, -80]), [
    [80, -120, 200, -80],
    [20, -60, 60, 0],
  ]);
  // Nothing in front of one that is past its end, and only one side of one that is beside it
  assert.deepEqual(facing(water, [-100, -300, -50, -250]), []);
  assert.deepEqual(facing(water, [-100, -120, -50, -80]), [[80, -120, 200, -80]]);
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
