// The second way to the city: where there is one, and that it goes over the water and meets nothing
import assert from "node:assert/strict";
import { test } from "node:test";
import { baltic } from "../src/model/baltic.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import { cityOf, outskirts } from "../src/model/outskirts.js";
import { rotterdam } from "../src/model/rotterdam.js";
import { circle, control, viaductHalf } from "../src/model/viaduct.js";
import { waterside } from "../src/model/waterside.js";

const plans = { rotterdam, baltic, waterside };
for (const [name, plan] of Object.entries(plans)) {
  const G = terminal(validate(plan())),
    { viaduct, turn, cruise, road, shore } = outskirts(G),
    steps = Array.from({ length: 400 }, (_, i) => viaduct.at((i * viaduct.long) / 399));

  test(`${name}: el puente curvo va del final de la carretera del puerto al paseo de la ciudad`, () => {
    assert.equal(turn, viaduct.turn);
    const [first, last] = [steps[0], steps.at(-1)];
    assert.ok(Math.abs(first.x - G.half - 14) < 0.01 && Math.abs(first.z - G.front) < 0.01);
    assert.ok(Math.abs(last.z - G.city) < 0.01 && Math.abs(last.x - viaduct.x) < 0.01);
    assert.ok(Math.abs(first.y) < 0.01 && Math.abs(last.y) < 0.01);
    const { cx, wide } = cityOf(G);
    assert.ok(viaduct.x + 200 < cx + wide / 2, "la ciudad acaba antes que él");
  });

  test(`${name}: el puente curvo no da saltos ni cuestas que un camión no suba`, () => {
    for (const [i, b] of steps.entries()) {
      if (!i) continue;
      const a = steps[i - 1],
        flat = Math.hypot(b.x - a.x, b.z - a.z);
      assert.ok(flat < viaduct.long / 300, `un salto de ${flat} m`);
      assert.ok(Math.abs(b.y - a.y) / flat < 0.08, "una cuesta de más del 8 %");
    }
  });

  test(`${name}: el puente curvo va sobre el agua, lejos de los demás y del crucero`, () => {
    for (const { x, z } of steps.slice(1)) {
      assert.ok(x >= G.half + 14 || z < G.shore, "pasa por encima del suelo");
      for (const other of G.bridges) assert.ok(Math.abs(x - other) > 100);
    }
    if (cruise) assert.ok(cruise.box[0] > viaduct.x + viaductHalf + 10);
  });

  test(`${name}: el mástil está en el agua, por dentro de la curva, y ningún tirante cruza la calzada`, () => {
    const { s, aside, reach } = viaduct.mast,
      beside = (s, u) => {
        const { x, z, angle } = viaduct.at(s);
        return [x + u * Math.sin(angle), z + u * Math.cos(angle)];
      },
      far = ([x, z]) => Math.min(...steps.map((p) => Math.hypot(p.x - x, p.z - z))),
      foot = beside(s, -aside);
    assert.ok(foot[0] > viaduct.edge + 12 && foot[1] > G.city + 40);
    assert.ok(far(foot) > viaductHalf + 5);
    for (const d of [-1, 1])
      for (let k = 0.1; k <= 1; k += 0.1) {
        const [x, z] = beside(s + d * reach * k, -viaductHalf - 0.1);
        for (let f = 0; f <= 1; f += 0.1)
          assert.ok(far([x + (foot[0] - x) * f, z + (foot[1] - z) * f]) > viaductHalf - 0.2);
      }
    assert.ok(s - reach - 10 > 20 && s + reach + 10 < viaduct.long - 30);
  });

  test(`${name}: al control de la policía no lo pisan ni las vías ni las parcelas`, () => {
    const from = turn - circle,
      to = turn + circle + control + 10;
    if (G.rail) assert.ok(Math.max(...G.rail.lineX) + 5 < from);
    for (const p of [...road, ...shore]) assert.ok(p.x < from || p.x > to, `una parcela en ${p.x}`);
  });
}
test("Sin sitio a la derecha no hay puente curvo", () => {
  // The example has a quay on that side.
  assert.equal(outskirts(terminal(validate(preset()))).viaduct, null);
});
