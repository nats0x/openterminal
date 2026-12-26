// The pilot boats: they meet every ship under way and touch nothing on their trips.
import assert from "node:assert/strict";
import test from "node:test";
import {
  callsBetween,
  pilotsAt,
  portCalls,
  shipAt,
  shipOf,
  shipsAt,
  tugsAt,
} from "../src/model/calls.js";
import { coastOf } from "../src/model/coast.js";
import { preset, terminal, validate } from "../src/model/layout.js";
import { within } from "../src/model/motion.js";
import { pilotBase } from "../src/model/pilot.js";
import { compose, mirror, shapes } from "../src/model/shapes.js";
import { fenced, hullOf, meet, pilotOf, tugOf } from "./outlines.js";

const start = 1_790_000_000,
  day = 86400,
  plans = {
    ejemplo: preset,
    ...Object.fromEntries(Object.entries(shapes).map(([k, f]) => [k, () => compose(f())])),
    "corner a la izquierda": () => {
      const p = compose(shapes.corner());
      mirror(p);
      return p;
    },
    "con los dos lados, hasta la valla": fenced["con los dos lados"],
    "que se abre, hasta la valla": fenced["que se abre hacia tierra"],
  };
for (const [name, make] of Object.entries(plans)) {
  const G = terminal(validate(make())),
    P = portCalls(G, { cranes: G.cranes.map(() => null), stations: [] }),
    edge = coastOf(G),
    base = pilotBase(P.base),
    moored = (g) => base.boats.some((b) => Math.hypot(b.x - g.x, b.z - g.z) < 1e-6),
    square = (x0, x1, z0, z1) => [
      [x0, z0],
      [x1, z0],
      [x1, z1],
      [x0, z1],
    ],
    { x, z, wide, long, walk } = base,
    pontoon = square(x - wide / 2, x + wide / 2, z - long / 2, z + long / 2),
    walkway = square(walk - 1, walk + 1, z - 84, z - long / 2);
  test(`Práctico, ${name}: los pantalanes están junto a la costa y no en medio del agua`, () => {
    const { x, z } = P.base;
    assert.ok(x - edge(z[1] - 52) < 105, `${x - edge(z[1] - 52)} m de pasarela`);
  });
  test(`Práctico, ${name}: embarca y desembarca al costado de cada barco sin tocar nada`, () => {
    for (const b of P.berths) {
      const c = callsBetween(P, start, start + 7 * day).find(
        (c) => c.berth === b.index && c.etb > start,
      );
      for (const [at, leaving] of [
        [c.etb, false],
        [c.etd, true],
      ]) {
        const { design: d } = c.ship;
        let alongside = 0;
        for (let t = at - 1000; t < at + 1200; t++) {
          const boats = pilotsAt(P, t),
            when = `a ${Math.round(t - at)} s de ${leaving ? "salir" : "atracar"} en ${b.ship.quay}`,
            own = shipAt(P, b, c.call, t),
            others = [
              pontoon,
              walkway,
              ...tugsAt(P, t).map(tugOf),
              ...P.berths.flatMap((o) =>
                shipsAt(P, o, t).map((s) => hullOf(s, shipOf(o, s.call).design)),
              ),
            ];
          assert.ok(!meet(...boats.map(pilotOf)), `las dos lanchas se tocan ${when}`);
          for (const g of boats) {
            const box = pilotOf(g);
            for (const [i, o] of others.entries())
              assert.ok(!meet(box, o), `la lancha toca ${i} ${when}`);
            for (const [x, z] of box) {
              const tip = G.sea?.tip ?? 276;
              if (z < 3.5) {
                assert.ok(x > edge(z) + 5, `encalla ${when}`);
                assert.ok(x < -G.half - 60 || x > G.half + 60, `toca el muelle ${when}`);
              }
              if (Math.abs(x) < Math.max(416, G.half + 106) + 20)
                assert.ok(z < tip - 18, `toca el rompeolas ${when}`);
              else if (x > 0) assert.ok(z < tip - 114, `pisa las boyas ${when}`);
            }
            if (!own || own.state === "moored") continue;
            const p = within(own, g),
              off = Math.abs(p.z - d.centre) - d.beam / 2;
            if (p.x > d.stern && p.x < d.bow && off < 3) alongside++;
          }
        }
        assert.ok(alongside >= 20 && alongside < 60, `${alongside} s al costado de ${c.visit}`);
      }
    }
  });
  test(`Práctico, ${name}: en toda la semana no salta, y vuelve a su pantalán`, () => {
    let a = null,
      home = 0;
    for (let t = start; t < start + 7 * day; t += 2) {
      const now = pilotsAt(P, t);
      for (const [i, g] of now.entries()) {
        if (moored(g)) home++;
        if (!a) continue;
        assert.ok(Math.hypot(g.x - a[i].x, g.z - a[i].z) < 28.5, `salto de ${i} en ${t}`);
        const turn = Math.atan2(Math.sin(g.angle - a[i].angle), Math.cos(g.angle - a[i].angle));
        assert.ok(Math.abs(turn) < 0.8, `giro de ${turn} en ${t}`);
      }
      a = now;
    }
    assert.ok(home > 7 * day * 0.5, `${home}`);
  });
}
