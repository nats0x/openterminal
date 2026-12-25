import assert from "node:assert/strict";
import test from "node:test";
import { draw, preset, validate } from "../src/model/layout.js";
import { makerNames, makers, makersOf } from "../src/model/makers.js";

const changed = (fn) => {
  const plan = draw(preset());
  fn(plan);
  return plan;
};
const refused = (fn) => assert.throws(() => validate(changed(fn)), /no válid|incorrecto/);

test("Cada máquina admite los fabricantes que la hacen, y todos tienen nombre", () => {
  for (const list of Object.values(makers)) {
    assert.equal(new Set(list).size, list.length);
    for (const m of list) assert.ok(makerNames[m], m);
  }
  assert.deepEqual(makersOf("manual"), makers.rtg);
  assert.deepEqual(makersOf("remote"), makers.rtg);
  assert.deepEqual(makersOf("auto"), makers.asc);
});
test("La grúa de un bloque es de un fabricante de ese tipo de grúa", () => {
  for (const mode of ["manual", "remote", "auto"])
    for (const maker of [...makersOf(mode), undefined])
      validate(changed((p) => Object.assign(p.blocks[1], { mode, maker })));
  refused((p) => Object.assign(p.blocks[1], { mode: "manual", maker: "kunz" }));
  refused((p) => (p.blocks[1].maker = "toString"));
  refused((p) => (p.blocks[1].maker = null));
});
test("Las grúas de muelle son de un fabricante, con cabina o a distancia", () => {
  for (const maker of [...makers.sts, undefined])
    for (const remote of [true, false, undefined])
      validate(changed((p) => (p.sts = { maker, remote })));
  refused((p) => (p.sts = { maker: "kunz" }));
  refused((p) => (p.sts = { remote: 1 }));
  refused((p) => (p.sts = "zpmc"));
  refused((p) => (p.sts = null));
});
test("Entre el muelle y el patio van shuttles o AGV de quien los hace", () => {
  for (const type of ["shuttle", "agv"])
    for (const maker of makers[type]) validate(changed((p) => (p.carrier = { type, maker })));
  refused((p) => (p.carrier = { type: "agv", maker: "liebherr" }));
  refused((p) => (p.carrier = { type: "sts", maker: "zpmc" }));
  refused((p) => (p.carrier = { type: "shuttle" }));
  refused((p) => (p.carrier = []));
  // They take one container, so they do not go with trucks of two trailers.
  refused((p) => Object.assign(p, { double: true, carrier: { type: "agv", maker: "zpmc" } }));
});
