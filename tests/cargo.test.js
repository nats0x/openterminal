import assert from "node:assert/strict";
import test from "node:test";
import { capacity, problems, surfaces } from "../src/model/drawing.js";
import { draw, openDrawing, preset, terminal, validate } from "../src/model/layout.js";
import { dispatch } from "../src/model/traffic.js";

// The example terminal as a drawing, with `fn` applied to it
const changed = (fn) => {
  const plan = draw(preset());
  fn(plan);
  return plan;
};
const refused = (fn) => assert.throws(() => validate(changed(fn)), /no válid|incorrecto/);

test("Un bloque puede ser de reefers o de mercancías peligrosas, y de nada más", () => {
  for (const cargo of ["reefer", "imo", undefined])
    validate(changed((p) => (p.blocks[2].cargo = cargo)));
  for (const cargo of ["frio", "", null, 1, "constructor"])
    refused((p) => (p.blocks[2].cargo = cargo));
});
test("Una zona puede ser de conexión reefer o IMO", () => {
  for (const use of ["reefer", "imo"]) {
    const plan = changed((p) => (p.zones[0].use = use));
    validate(plan);
    assert.equal(surfaces(terminal(plan)).zones[use].count, 1);
  }
  refused((p) => (p.zones[0].use = "frio"));
});
test("El plano por medidas pasa al dibujo lo que lleva cada bloque y quién hizo su grúa", () => {
  const plan = preset();
  Object.assign(plan.blocks[2], { cargo: "reefer", maker: "zpmc" });
  plan.blocks[4].cargo = "imo";
  plan.sts = { maker: "liebherr", remote: true };
  plan.carrier = { type: "shuttle", maker: "kalmar" };
  validate(plan);
  const drawn = draw(plan);
  validate(structuredClone(drawn));
  assert.equal(drawn.blocks[2].cargo, "reefer");
  assert.equal(drawn.blocks[2].maker, "zpmc");
  assert.equal(drawn.blocks[4].cargo, "imo");
  assert.deepEqual(drawn.sts, plan.sts);
  assert.deepEqual(drawn.carrier, plan.carrier);
  // Without them the drawing has no trace of the new fields.
  const bare = preset();
  for (const b of bare.blocks) delete b.cargo;
  const old = draw(bare);
  assert.ok(!("sts" in old) && !("carrier" in old));
  assert.ok(old.blocks.every((b) => !("cargo" in b) && !("maker" in b)));
});
test("El plano de ejemplo tiene reefers y mercancías peligrosas en bloques y una zona de conexión", () => {
  const { blocks, zones } = terminal(preset());
  for (const cargo of ["reefer", "imo"])
    assert.equal(blocks.filter((b) => b.cargo === cargo).length, 1, cargo);
  assert.ok(blocks.find((b) => b.cargo === "reefer").racks.length > 2);
  assert.equal(zones.filter((z) => z.use === "reefer").length, 1);
});
test("Una zona del plano por medidas también puede ser de conexión reefer o IMO", () => {
  const plan = preset();
  plan.blocks[13].use = "reefer";
  validate(plan);
  const zone = draw(plan).zones.find((z) => z.name === plan.blocks[13].name);
  assert.equal(zone.use, "reefer");
  assert.equal(Math.floor(zone.h / 2.64), plan.blocks[13].tiers);
  plan.blocks[13].use = "frio";
  assert.throws(() => validate(plan), /no válido/);
});

const long = 12.12, // of a container
  cold = (fn = () => {}) =>
    terminal(
      changed((p) => {
        for (const b of p.blocks) b.cargo = "reefer";
        fn(p);
      }),
    );
test("Los reefers van por parejas, con la máquina hacia el rack que hay entre los dos", () => {
  for (const b of cold().blocks) {
    assert.equal(b.face.length, b.bays.length);
    // Every bay looks at a rack that has it among its two
    for (const [i, u] of b.bays.entries()) {
      const rack = b.racks.find((r) => r.bays.includes(i));
      assert.ok(rack, `${b.name} ${i}`);
      const gap = (rack.u - u) * b.face[i] - long / 2;
      assert.ok(Math.abs(gap - 1.4) < 1e-9, `${b.name} ${i}: ${gap}`);
    }
    for (const r of b.racks) assert.ok(r.bays.length === 1 || r.bays[1] === r.bays[0] + 1);
    // They do not touch each other nor go out of the block, and neither do the racks.
    for (let i = 1; i < b.bays.length; i++) assert.ok(b.bays[i] - b.bays[i - 1] > long + 0.3);
    const ends = [b.bays[0] - long / 2, b.bays.at(-1) + long / 2, ...b.racks.map((r) => r.u)];
    assert.ok(Math.min(...ends) >= b.x0 - 0.01 && Math.max(...ends) <= b.x1 + 0.01, b.name);
  }
});
test("Lo que deja un camión en un bloque de reefers queda mirando a su rack", () => {
  for (const b of cold((p) => (p.blocks[0].dir *= -1)).blocks) {
    // On a truck the machinery travels in front
    assert.equal(b.face[b.rtgBay], b.heading, b.name);
    assert.equal(b.x, b.bays[b.rtgBay]);
    // The bays that the crane visits are where they are drawn
    for (const dx of b.stops)
      assert.ok(
        b.bays.some((u) => Math.abs(b.x + dx - u) < 1e-9),
        b.name,
      );
  }
});
test("Un bloque de reefers corto cabe con sus racks y sigue teniendo trabajo", () => {
  const G = cold((p) => {
    for (const b of p.blocks) b.w = 70;
  });
  for (const b of G.blocks) assert.ok(b.bays.length >= 4, `${b.name}: ${b.bays.length}`);
});
test("Una terminal con reefers, IMO y zonas de los dos funciona sin que se toque ningún camión", () => {
  const plan = changed((p) => {
    p.blocks[2].cargo = "reefer";
    p.blocks[4].cargo = "imo";
    p.zones[0].use = "reefer";
  });
  const G = terminal(plan);
  assert.deepEqual(problems(G), []);
  const { cranes, stations } = dispatch(G);
  assert.equal(cranes.filter(Boolean).length, G.cranes.filter((c) => c.on).length);
  assert.ok(stations.length > 0);
});
test("En un bloque de reefers caben las bahías que dejan sus racks", () => {
  // 156 m are twelve bays of 13 m, or eleven with racks
  const short = (cargo) => (p) => {
    for (const b of p.blocks) Object.assign(b, { w: 156, cargo });
  };
  const G = cold(short("reefer")),
    plain = terminal(changed(short()));
  for (const [i, b] of G.blocks.entries()) {
    assert.equal(capacity(b), 2 * 11 * b.rows * b.tiers);
    assert.equal(capacity(plain.blocks[i]), 2 * 12 * b.rows * b.tiers);
  }
  assert.ok(surfaces(G).blocks.manual.teu < surfaces(plain).blocks.manual.teu);
});
test("Un bloque general sigue sin racks ni cambios de sitio", () => {
  const plain = terminal(draw(preset())).blocks[2];
  assert.equal(plain.racks, undefined);
  assert.equal(plain.face, undefined);
  for (let i = 1; i < plain.bays.length; i++)
    assert.ok(Math.abs(plain.bays[i] - plain.bays[i - 1] - 13) < 1e-9);
});
test("Un dibujo a medias con un bloque de reefers también se abre", () => {
  const plan = changed((p) => {
    p.blocks[2].cargo = "reefer";
    p.blocks[3].x = p.blocks[2].x;
    p.blocks[3].z = p.blocks[2].z;
  });
  assert.throws(() => validate(plan));
  openDrawing(plan);
});
