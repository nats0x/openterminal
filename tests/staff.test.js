// Where people come in and where the cranes work: nobody goes to an office through the yard. The
// streets of the staff leave the road of the port, go through the fence and step on nothing.
import assert from "node:assert/strict";
import test from "node:test";
import { automated } from "../src/model/automated.js";
import { accessOf, styles } from "../src/model/buildings.js";
import { groundOf } from "../src/model/circuit.js";
import { boxOf, pieces, roadBox } from "../src/model/drawing.js";
import { draw, preset, terminal, validate } from "../src/model/layout.js";
import { outskirts, roadHalf } from "../src/model/outskirts.js";
import { common, cornersOf } from "../src/model/polygon.js";
import { compose, mirror, shapes } from "../src/model/shapes.js";
import { staffOf } from "../src/model/staff.js";
import { circle } from "../src/model/viaduct.js";
import { waterside } from "../src/model/waterside.js";
import { wayBoxes } from "../src/model/ways.js";
import { angled, checked, fenced, gated } from "./outlines.js";

const flip = (p) => {
  mirror(p);
  return p;
};
// Whether two boxes share more than a hair, and whether a piece of the plan, which may have a `shape`
// inside its box, takes some of one
const meet = (a, b) =>
  a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01;
const onto = (piece, box) =>
  meet(piece.box, box) && (!piece.shape || common(piece.shape, cornersOf(box)).length > 2);
// Puts zones where they fit between the fence and the last street, from the gate outwards or, on the
// left, past its offices, and one more in the place of a block, in the middle of the yard.
function peopled(drawn) {
  const plan = structuredClone(draw(validate(drawn))),
    G = terminal(plan),
    solid = pieces(G),
    { rear, fence } = G.gate;
  const put = (zone, d) => {
    for (let u = G.gate.width / 2 + (d < 0 ? 130 : 50); u < G.half - 40; u += 11)
      for (let z = rear - 30; z > fence + 20; z -= 9) {
        const one = { ...zone, name: `${zone.name} ${d}`, x: G.gate.x + d * u, z },
          box = boxOf(one).map((v, i) => v + (i < 2 ? -1 : 1));
        if (box[2] > G.half || box[0] < -G.half || solid.some((p) => onto(p, box))) continue;
        solid.push({ box });
        return plan.zones.push(one);
      }
  };
  for (const d of [-1, 1]) {
    put({ name: "Coches", use: "parking", w: 62, d: 36, h: 3 }, d);
    put({ name: "Sede", use: "building", style: "headquarters", w: 44, d: 30, h: 20 }, d);
    put({ name: "Torre", use: "building", style: "tower", w: 26, d: 40, h: 30 }, d);
    put({ name: "Taller", use: "building", style: "workshop", w: 50, d: 30, h: 12 }, d);
  }
  const at = Math.floor(plan.blocks.length / 2),
    [x0, z0, x1, z1] = solid.find((p) => p.kind === "blocks" && p.index === at).box;
  if (x1 - x0 < 700) {
    const [w, d] = [x1 - x0 - 6, Math.min(40, z1 - z0 - 6)],
      place = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, w, d, h: 9 };
    plan.blocks.splice(at, 1);
    plan.zones.push({ name: "Cantina", use: "building", style: "terraces", ...place });
  }
  return plan;
}
const samples = {
  ejemplo: preset(),
  "sin tren": { ...preset(), rail: 0 },
  automática: automated(),
  demo: waterside(),
  ...Object.fromEntries(Object.entries(shapes).map(([k, f]) => [k, compose(f())])),
  ...Object.fromEntries(
    Object.entries(shapes).map(([k, f]) => [`${k} al revés`, flip(compose(f()))]),
  ),
  ...Object.fromEntries(Object.entries(gated).map(([k, f]) => [`varias puertas, ${k}`, f()])),
  ...Object.fromEntries(Object.entries(fenced).map(([k, f]) => [`${k}, hasta la valla`, f()])),
  ...Object.fromEntries(Object.entries(angled).map(([k, f]) => [k, compose(f())])),
  ...Object.fromEntries(Object.entries(checked).map(([k, p]) => [`pre-gates, ${k}`, p])),
};
const plans = {
  ...samples,
  ...Object.fromEntries(
    Object.entries(samples).map(([k, p]) => [`${k}, con edificios de gente`, peopled(p)]),
  ),
};
const isPeople = (z) => accessOf(z) === "out" || accessOf(z) === "foot";

test("La gente entra por fuera, las máquinas por el patio y a las instalaciones no llega un camino", () => {
  const to = (style) => accessOf({ use: "building", style });
  for (const style of ["headquarters", "terraces", "tower"]) assert.equal(to(style), "out", style);
  for (const style of [undefined, "workshop", "cfs", "store", "battery", "customs"])
    assert.equal(to(style), "yard", style);
  assert.equal(to("substation"), "none");
  assert.equal(accessOf({ use: "parking" }), "out");
  for (const use of ["apron", "empties", "reefer", "imo"]) assert.equal(accessOf({ use }), "yard");
  for (const style of styles) assert.ok(["out", "yard", "none"].includes(to(style)), style);
  // What the plan says goes first.
  assert.equal(accessOf({ use: "building", style: "tower", access: "yard" }), "yard");
  assert.equal(accessOf({ use: "building", style: "workshop", access: "foot" }), "foot");
});

test("Un plano guardado antes se abre igual, y un acceso inventado no vale", () => {
  const plan = preset();
  assert.ok(draw(plan).zones.every((z) => !("access" in z)));
  const zone = {
    name: "Sede",
    use: "building",
    style: "tower",
    x: 0,
    z: -150,
    w: 40,
    d: 26,
    h: 20,
  };
  for (const access of [undefined, "out", "yard", "foot"])
    assert.doesNotThrow(() =>
      validate({ ...draw(plan), blocks: [], zones: [{ ...zone, access }] }),
    );
  for (const access of ["", "dentro", 1, null])
    assert.throws(() => validate({ ...draw(plan), blocks: [], zones: [{ ...zone, access }] }));
});

test("La carretera del puerto puede quedar lejos de la valla, y las calles de personal llegan igual", () => {
  for (const [name, plan] of Object.entries({
    ejemplo: plans["ejemplo, con edificios de gente"],
    recta: plans["straight, con edificios de gente"],
  })) {
    const G = terminal(plan),
      to = (far) => {
        const front = G.gate.fence - far;
        return staffOf({ ...G, front }, [[-G.half, front - roadHalf, G.half, front + roadHalf]]);
      },
      near = to(86);
    assert.ok(near.streets.length >= 6 && near.mouths.length >= 2, name);
    for (const far of [120, 250, 500]) {
      const there = to(far);
      assert.deepEqual(there.mouths, near.mouths, `${name}, a ${far} m`);
      assert.deepEqual(there.doors, near.doors);
      for (const x of there.mouths)
        assert.ok(
          there.boxes.some((b) => b[0] < x && b[2] > x && b[1] === G.gate.fence - far + roadHalf),
        );
    }
  }
});

test("Los edificios vecinos comparten la calle y la barrera", () => {
  const G = terminal(plans["sin tren, con edificios de gente"]),
    { streets, mouths, doors } = outskirts(G).staff;
  assert.ok(streets.length >= 7);
  assert.equal(mouths.length, 2);
  assert.equal(doors.length, 2);
});

test("Los jardines de personal llegan al borde del terreno sin dejar huecos", () => {
  const base = draw({ ...preset(), rail: 0 }),
    { half, gate } = terminal(base),
    building = (name, style, from) => {
      return { name, use: "building", style, x: half - 42, z: from + 25, w: 60, d: 50, h: 18 };
    },
    zones = [
      building("Sede", "headquarters", gate.fence + 16),
      building("Aulas", "academy", gate.fence + 81),
    ],
    G = terminal(validate({ ...base, zones })),
    { grounds, streets } = outskirts(G).staff;
  assert.ok(zones.every((_, i) => streets.some((s) => s.zone === i)));
  for (let z = gate.fence + 1; z < gate.fence + 130; z += 2)
    assert.ok(
      grounds.some((b) => b[0] < half - 3 && b[2] > half - 3 && b[1] <= z && b[3] >= z),
      `hueco a ${Math.round(z - gate.fence)} m de la valla`,
    );
});

test("El jardín de las oficinas de la puerta deja sitio a la zona que tiene al lado", () => {
  const plan = draw(preset()),
    zone = { name: "Vacíos 9", use: "empties", x: -128.5, z: -375, w: 23, d: 50, h: 9 };
  plan.zones.push(zone);
  const { staff } = outskirts(terminal(validate(plan)));
  assert.ok(staff.offices.some((o) => o.d === -1));
  for (const lawn of staff.lawns) assert.ok(!meet(lawn, boxOf(zone)), lawn.join());
});

test("Los aparcamientos abren sus filas donde llega una calle", () => {
  const zone = { name: "Coches", use: "parking", x: 190, z: -396, w: 80, d: 50, h: 3 },
    office = {
      name: "Sede",
      use: "building",
      style: "tower",
      x: 200,
      z: -346,
      w: 40,
      d: 30,
      h: 20,
    },
    base = { ...draw({ ...preset(), rail: 0 }) },
    G = terminal(validate({ ...base, zones: [zone, office] })),
    { parks, streets } = outskirts(G).staff;
  assert.equal(parks.length, 1);
  assert.equal(parks[0].zone, 0);
  assert.ok(parks[0].x > 160 && parks[0].x < 220);
  assert.deepEqual(parks[0].open, [streets.find((s) => s.zone === 1).points.at(-1)[0]]);
});

for (const [name, plan] of Object.entries(plans)) {
  const G = terminal(validate(plan)),
    around = outskirts(G),
    { staff, ways, lanes, lots, belt, road, shore, turn, waits } = around,
    trucks = [...G.gates.flatMap((g) => groundOf(g, 12)), ...waits.map((w) => w.shape)],
    F = G.gate.fence,
    solid = pieces(G),
    yard = [...G.roads.h, ...G.roads.v].map(roadBox),
    kerbs = staff.streets.map(wayBoxes),
    called = (s) => (s.zone === undefined ? `oficina ${s.d}` : G.zones[s.zone].name);
  test(`Personal, ${name}: ningún edificio de gente ni aparcamiento da a una calle de las grúas`, () => {
    assert.ok(ways.every((w) => w.of !== "office"));
    for (const w of ways) if (w.zone !== undefined) assert.equal(accessOf(G.zones[w.zone]), "yard");
    for (const [i, s] of staff.streets.entries())
      for (const box of kerbs[i])
        for (const o of yard) {
          // Not even against one
          const [a, b, c, d] = [o[0] - 0.5, o[1] - 0.5, o[2] + 0.5, o[3] + 0.5];
          assert.ok(!meet([a, b, c, d], box), `${called(s)} toca una calle del patio`);
        }
    // Each one has its street or, without a free passage, only a path. Never both.
    for (const [i, z] of G.zones.entries()) {
      const street = staff.streets.some((s) => s.zone === i),
        path = staff.paths.some((s) => s.zone === i);
      assert.ok(!(street && path), z.name);
      if (!isPeople(z)) assert.ok(!street && !path, z.name);
      else if (accessOf(z) === "foot") assert.ok(!street, z.name);
    }
    // Between the ways of two gates that share a pre-gate there is none for some offices.
    for (const d of G.offices)
      if (G.bridges.length === G.gates.length)
        assert.ok(staff.streets.some((s) => s.of === "office" && s.d === d));
  });
  test(`Personal, ${name}: sus calles no pisan nada, y cruzan la valla de frente`, () => {
    const tracks = G.rail
      ? [[Math.min(...G.rail.lineX) - 4, G.shore, Math.max(...G.rail.lineX) + 4, F]]
      : [];
    for (const [i, s] of staff.streets.entries()) {
      const where = called(s),
        // With its pavements
        whole = wayBoxes({ points: s.points, wide: s.wide + 4 });
      assert.ok(s.room >= 5, where);
      for (const box of whole) {
        for (const p of solid) assert.ok(!onto(p, box), `${where} pisa ${p.name ?? p.kind}`);
        for (const t of tracks) assert.ok(!meet(t, box), `${where} pisa las vías`);
        for (const g of G.gates)
          assert.ok(
            !meet([g.x - g.width / 2, F - 62, g.x + g.width / 2, F], box),
            `${where}: puerta`,
          );
        for (const shape of trucks)
          assert.ok(
            common(shape, cornersOf(box)).length < 3,
            `${where} pisa el paso a un pre-gate`,
          );
        for (const p of [...road, ...shore, ...belt, ...lots])
          assert.ok(!meet(p.box, box), `${where} pisa ${p.kind}`);
        for (const w of ways)
          for (const b of wayBoxes(w)) assert.ok(!meet(b, box), `${where} pisa el vial de ${w.of}`);
        for (const l of lanes) {
          const [a, b] = [l.from, l.to].sort((p, q) => p - q);
          assert.ok(!meet([a, l.z - l.wide / 2, b, l.z + l.wide / 2], box), `${where}: cinturón`);
        }
        assert.ok(box[0] > -G.half && box[2] < G.half, `${where} se sale por un lado`);
        assert.ok(box[1] >= G.front + roadHalf - 0.01, `${where} se sale por delante`);
      }
      for (const [x0, z0, x1, z1] of kerbs[i])
        if (z0 < F && z1 > F) assert.ok(z1 - z0 > x1 - x0, `${where} va por encima de la valla`);
      // Whoever draws something else outside has it in the list.
      for (const box of whole)
        assert.ok(
          staff.boxes.some((b) =>
            box.every((v, k) => (k < 2 ? b[k] <= v + 0.01 : b[k] >= v - 0.01)),
          ),
          `${where}: falta en la lista`,
        );
    }
  });
  test(`Personal, ${name}: sus calles llegan a la carretera del puerto`, () => {
    const out = [];
    for (const [i, s] of staff.streets.entries()) {
      const [x, z] = s.points.at(-1),
        from = s.points.at(-2);
      assert.ok(from[0] === x || from[1] === z);
      if (z === G.front + roadHalf) {
        assert.ok(x + 5 < turn - circle && x - 5 > -G.half - 14, `${called(s)}: sin carretera`);
        for (const at of G.bridges) assert.ok(Math.abs(at - x) > 18, `${called(s)}: en un cruce`);
        assert.ok(staff.mouths.includes(x));
        out.push(i);
      }
    }
    assert.equal(out.length, staff.mouths.length);
    // Those that come to another one, or go through a car park
    for (let n = 0; n !== out.length; ) {
      n = out.length;
      for (const [i, s] of staff.streets.entries()) {
        if (out.includes(i)) continue;
        const [x, z] = s.points.at(-1),
          beside = ([a, b, c, d]) => x > a - 0.02 && x < c + 0.02 && z > b - 0.02 && z < d + 0.02;
        if (
          out.some((k) => kerbs[k].some(beside)) ||
          staff.parks.some(
            (p) => beside(p.box) && out.some((k) => staff.streets[k].zone === p.zone),
          )
        )
          out.push(i);
      }
    }
    for (const [i, s] of staff.streets.entries()) assert.ok(out.includes(i), called(s));
    for (const x of staff.doors)
      assert.ok(staff.boxes.some((b) => b[0] < x - 5 && b[2] > x + 5 && b[1] < F && b[3] > F));
  });
  test(`Personal, ${name}: lo que no tiene salida queda cerrado, con su acera hasta una calle`, () => {
    for (const { zone, points, wide, crossing } of staff.paths) {
      const { name: who } = G.zones[zone],
        [x, z] = points.at(-1);
      assert.ok(wide > 2 && wide < 3, who);
      const street = yard.find(
        ([a, b, c, d]) => x > a - 0.02 && x < c + 0.02 && z > b - 0.02 && z < d + 0.02,
      );
      assert.ok(street, `${who}: la acera no llega a una calle`);
      for (const box of wayBoxes({ points, wide }))
        for (const p of solid) assert.ok(!onto(p, box), `${who} pisa ${p.name}`);
      if (!crossing) continue;
      // It takes the whole street, and nothing stands on the other side.
      const [w, d] = [crossing[2] - crossing[0], crossing[3] - crossing[1]];
      assert.ok(Math.abs(Math.min(w, d) - wide) < 0.01, who);
      assert.ok(
        yard.some((r) => Math.abs(Math.max(w, d) - Math.min(r[2] - r[0], r[3] - r[1])) < 0.01),
        who,
      );
    }
    // The fence goes round everything that is not the yard, on the ground of nothing else, though it may
    // go along its edge.
    for (const [a, b, c, d] of staff.fences) {
      assert.ok(a === c || b === d);
      for (const p of solid) {
        const [x0, z0, x1, z1] = p.box,
          inner = { ...p, box: [x0 + 0.2, z0 + 0.2, x1 - 0.2, z1 - 0.2] };
        assert.ok(!onto(inner, [a - 0.02, b - 0.02, c + 0.02, d + 0.02]), p.name);
      }
      for (const box of staff.streets.flatMap(wayBoxes))
        assert.ok(
          !meet(box, [a - 0.05, b - 0.05, c + 0.05, d + 0.05]),
          "una valla corta una calle",
        );
    }
  });
}
