// What stands around the terminal and nobody edits: no plot may take the avenue, the tracks, the
// water of the ships or the terminal itself.
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { serviceOf } from "../src/model/coast.js";
import { pieces, roadBox } from "../src/model/drawing.js";
import { hillsOf } from "../src/model/hills.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import { circle, outskirts, pavement, roadHalf } from "../src/model/outskirts.js";
import { compose, mirror, shapes } from "../src/model/shapes.js";
import { tugBase } from "../src/model/tugs.js";
import { waterside } from "../src/model/waterside.js";
import { wayBoxes } from "../src/model/ways.js";

const flip = (p) => {
  mirror(p);
  return p;
};
const plans = {
  ejemplo: preset(),
  "sin tren": { ...preset(), rail: 0 },
  "sin muelle lateral": { ...preset(), side: false },
  automática: automated(),
  "varios muelles": waterside(),
  ...Object.fromEntries(Object.entries(shapes).map(([k, f]) => [k, compose(f())])),
  ...Object.fromEntries(
    Object.entries(shapes).map(([k, f]) => [`${k} al revés`, flip(compose(f()))]),
  ),
};
// Whether two boxes [x0, z0, x1, z1] share more than a hair
const meet = (a, b) =>
  a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;

for (const [name, plan] of Object.entries(plans)) {
  const G = terminal(validate(plan)),
    around = outskirts(G),
    { road, shore, belt, cruise, marina, turn, lanes, lots, ways } = around,
    { x: gx, fence: F, width } = G.gate,
    plots = [...road, ...shore, ...belt],
    r = G.rail;
  // Strip of the tracks from the terminal to the water, and the square of their curve
  const tracks = r
    ? [
        [Math.min(...r.lineX) - 4, G.shore, Math.max(...r.lineX) + 4, F],
        [
          Math.min(r.curve.x, ...r.lineX) - 3,
          F,
          Math.max(r.curve.x, ...r.lineX) + 3,
          r.curve.z + Math.max(...r.radius),
        ],
      ]
    : [];
  test(`Alrededores, ${name}: ninguna parcela pisa la avenida, las vías ni la terminal`, () => {
    assert.ok(road.length >= 2 && shore.length >= 1);
    for (const p of plots) {
      const where = `${p.kind} en ${Math.round(p.x)}, ${Math.round(p.z)}`;
      assert.ok(!meet(p.box, [gx - 14, G.city, gx + 14, F - 62]), `${where} pisa la avenida`);
      for (const t of tracks) assert.ok(!meet(p.box, t), `${where} pisa las vías`);
      assert.ok(p.box[0] > -G.half - 14 && p.box[2] < G.half + 60, `${where} se sale`);
    }
    // Between the shore and the fence, clear of the road that crosses the belt
    const way = [-1e4, F - 86 - 5.5, 1e4, F - 86 + 2.5];
    for (const { box } of [...road, ...shore]) {
      assert.ok(box[1] >= G.shore && box[3] <= F);
      assert.ok(!meet(box, way));
    }
    // Inside the fence, between the gate and the last street
    for (const { x, box } of belt) {
      const d = Math.sign(x - gx);
      assert.ok(box[1] >= F && box[3] <= G.inland(d) + 0.01);
      assert.ok(d * (x - gx) - 35 > width / 2 + 70);
    }
    for (const [i, a] of plots.entries())
      for (const b of plots.slice(i + 1)) assert.ok(!meet(a.box, b.box), `${a.kind} y ${b.kind}`);
  });
  test(`Alrededores, ${name}: a cada parcela se entra desde la carretera del puerto`, () => {
    const front = F - 86;
    for (const p of [...road, ...shore]) {
      const where = `${p.kind} en ${Math.round(p.x)}`,
        south = p.box[1] > front;
      assert.ok(p.gates.length >= 1 && p.gates.length <= 2, where);
      for (const g of p.gates) {
        const h = g.wide / 2;
        assert.ok(g.wide >= 5 && g.deep > 3, `${where}: entrada pequeña`);
        // It goes from the edge of the road, over the pavement, into the plot and not into another one.
        assert.equal(Math.abs(g.z - front), roadHalf);
        assert.equal(Math.abs(p.box[south ? 1 : 3] - g.z), pavement);
        assert.ok(g.x - h > p.box[0] - 0.01 && g.x + h < p.box[2] + 0.01, `${where}: se sale`);
        assert.ok(g.deep < p.box[3] - p.box[1], `${where}: atraviesa la parcela`);
        // The road is there: on the right it ends at the circle and at the tracks.
        assert.ok(g.x + h + pavement < turn - circle, `${where}: sin carretera`);
        assert.ok(Math.abs(g.x - gx) - h - pavement > 10, `${where}: en el cruce`);
        for (const t of tracks.slice(0, 1))
          assert.ok(g.x + h < t[0] || g.x - h > t[2], `${where}: en las vías`);
      }
      const [a, b] = p.gates;
      if (b) assert.ok(Math.abs(a.x - b.x) > (a.wide + b.wide) / 2 + 2 * pavement);
    }
    // The circle has room between the plots, the edge of the land and the tracks.
    const round = [turn - circle - 2, front - circle - 2, turn + circle + 2, front + circle + 2];
    assert.ok(round[2] < G.half + 14 + (G.side ? 45 : 0));
    for (const b of [...plots.map((p) => p.box), ...tracks]) assert.ok(!meet(round, b));
  });
  // Everything that a way inside the terminal may not cross
  const solid = [
      ...pieces(G).filter((p) => p.kind !== "roads"),
      ...G.offices.map((d) => {
        const x = gx + d * (width / 2 + 38);
        return {
          kind: "office",
          box: [x - 30.5, G.gate.portal - 28, x + 30.5, G.gate.portal + 28],
        };
      }),
      ...belt.map((p) => ({ ...p, kind: "plot" })),
      ...lots.map((l) => ({ ...l, kind: "lot" })),
    ],
    street = [
      ...[...G.roads.h, ...G.roads.v].map(roadBox),
      [gx - G.R, G.gate.portal + 62, gx + G.R, G.rear],
    ],
    lane = lanes.map((l) => [
      Math.min(l.from, l.to),
      l.z - l.wide / 2,
      Math.max(l.from, l.to),
      l.z + l.wide / 2,
    ]);
  // Whether a way ends on the edge of a road, across all of its width
  const joins = (w, list) => {
    const [x, z] = w.points.at(-1),
      [p, q] = w.points.at(-2),
      h = w.wide / 2,
      flat = z === q;
    return list.some(([a, b, c, d]) =>
      flat
        ? Math.abs((x > p ? a : c) - x) < 0.1 && z - h > b - 0.1 && z + h < d + 0.1
        : Math.abs((z > q ? b : d) - z) < 0.1 && x - h > a - 0.1 && x + h < c + 0.1,
    );
  };
  test(`Alrededores, ${name}: todo lo de dentro tiene un vial hasta una calle`, () => {
    for (const [i, z] of G.zones.entries())
      assert.ok(
        ways.some((w) => w.zone === i),
        `${z.name} no tiene vial`,
      );
    assert.equal(ways.filter((w) => w.of === "office").length, G.offices.length);
    for (const p of belt) assert.ok(p.gates.length, `${p.kind} no tiene entrada`);
    for (const l of lots) assert.ok(l.kind === "garden" || l.gate !== undefined, l.kind);
    for (const w of ways) assert.ok(joins(w, [...street, ...lane]), `${w.of}: ${w.points}`);
    // And the road of a belt gets to a street: from the way out of the gate, from a way that crosses it
    // or, by the tracks, on the ground of the rail yard
    for (const [i, l] of lanes.entries()) {
      if (l.made) continue;
      const [x] = [l.from],
        half = width / 2 + ((G.R - width / 2) * (l.z - G.gate.portal - 24)) / 38;
      assert.ok(
        Math.abs(Math.abs(x - gx) - half) < 1.1 ||
          ways.some((w) => joins(w, street) && wayBoxes(w).some((b) => meet(b, lane[i]))) ||
          ways.some((w) => w.of === "lane" && joins(w, street)),
        "el vial del cinturón no llega a ninguna calle",
      );
    }
  });
  test(`Alrededores, ${name}: ningún vial atraviesa la valla, las vías, un edificio ni el agua`, () => {
    const water = (b) =>
      G.land?.some(([a, , c, z]) => b[0] < c - 0.1 && b[2] > a + 0.1 && b[3] > z + 0.1);
    for (const w of [...ways, ...lanes.map((l, i) => ({ of: "lane", made: l.made, box: lane[i] }))])
      for (const b of w.box ? [w.box] : wayBoxes(w)) {
        assert.ok(b[1] >= F && b[0] >= -G.half && b[2] <= G.half, `${w.of} se sale`);
        assert.ok(!water(b), `${w.of} cae al agua`);
        for (const s of solid) {
          // The service road of a rail yard is on its ground, beside the tracks.
          if (s.kind === "rail" && (w.made || lanes.some((l) => l.made && l.z > b[1]))) continue;
          assert.ok(!meet(b, s.box), `${w.of} en ${b.map(Math.round)} pisa ${s.name ?? s.kind}`);
        }
      }
    // What takes the ground left over stays apart from the rest too.
    for (const [i, l] of lots.entries()) {
      // The box of the curve of the tracks takes the ground inside it as well: see below.
      const curve = solid.findLast((s) => s.kind === "rail");
      for (const s of solid)
        if (s.box !== l.box && s !== curve)
          assert.ok(!meet(l.box, s.box), `${l.kind} pisa ${s.name ?? s.kind}`);
      assert.ok(!lots.slice(i + 1).some((o) => meet(o.box, l.box)));
      if (r)
        for (const x of [l.box[0], l.box[2]])
          assert.ok(
            r.dir * (x - r.curve.x) <= 0 ||
              l.b <= r.curve.z ||
              Math.hypot(x - r.curve.x, l.b - r.curve.z) < Math.min(...r.radius) - 3 ||
              r.dir * (x - gx) < 0,
            `${l.kind} pisa la curva`,
          );
    }
  });
  test(`Alrededores, ${name}: dos parcelas seguidas nunca son iguales`, () => {
    for (const list of [road, shore, belt])
      for (const side of [-1, 1]) {
        const row = list.filter((p) => Math.sign(p.x - gx) === side).map((p) => p.kind);
        for (const [i, kind] of row.entries())
          assert.ok(!row.slice(i + 1, i + 5).includes(kind), `${kind} se repite`);
      }
    assert.equal(shore.filter((p) => p.kind === "authority").length, 1);
  });
  if (r)
    test(`Alrededores, ${name}: el tren se mete bajo tierra entre la carretera y el agua`, () => {
      assert.ok(r.tunnel > G.shore + 26 + 12, "un vagón asoma por el agua");
      assert.ok(r.tunnel + 12 < F - 86 - 5.5, "la boca toca la carretera");
    });
  test(`Alrededores, ${name}: los montes de los túneles tapan lo que va por dentro y no pisan nada`, () => {
    const { rail: under, road: through } = hillsOf(G),
      front = F - 86;
    assert.equal(!under, !r);
    for (const h of [under, through].filter(Boolean))
      for (let v = 0; v > (h === under ? -26 : -13); v--)
        for (const u of [-1, -0.5, 0, 0.5, 1])
          assert.ok(h.at(u * h.half, v) > h.spring + h.arch, `a ${v} m queda a la vista`);
    // The road to the harbour services joins the other one before the portal.
    const [end] = serviceOf(G, tugBase(G)).way.at(-1);
    assert.ok(end - 9 > through.x + through.front(through.wide));
    if (!under) return;
    const box = [under.x - under.wide, G.shore, under.x + under.wide, under.z];
    assert.ok(box[0] > -G.half - 14 && box[2] < G.half + 14 + (G.side ? 45 : 0), "se sale");
    for (const p of plots) assert.ok(!meet(p.box, box), `pisa ${p.kind}`);
    for (let u = -under.wide; u <= under.wide; u += 0.5) {
      const z = under.z + under.front(u);
      assert.ok(z < front - roadHalf - pavement, "toca la carretera");
      assert.ok(Math.hypot(under.x + u - turn, z - front) > circle + 2.6, "toca la rotonda");
    }
  });
  test(`Alrededores, ${name}: lo amarrado no toca el puente ni la orilla`, () => {
    for (const s of [cruise, marina].filter(Boolean)) {
      assert.ok(s.box[1] >= G.city - 1 && s.box[3] < G.shore - 100);
      assert.ok(!meet(s.box, [gx - 25, G.city, gx + 25, G.shore]), "toca el puente");
    }
    if (cruise && marina) assert.ok(!meet(cruise.box, marina.box));
    // The ship can only leave to the east, without passing under the bridge.
    if (cruise) assert.ok(cruise.box[0] > gx);
  });
}
test("La terminal de ejemplo tiene crucero y puerto deportivo", () => {
  const { cruise, marina } = outskirts(terminal(validate(preset())));
  assert.ok(cruise && marina);
});
