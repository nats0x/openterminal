import assert from "node:assert/strict";
import test from "node:test";
import { callsBetween, portCalls, shipOf, shipsAt, tugsAt } from "../src/model/calls.js";
import { coastOf } from "../src/model/coast.js";
import { terminal, validate } from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import { compose, mirror, shapes } from "../src/model/shapes.js";
import { tugBase } from "../src/model/tugs.js";
import { angled, ashore, fenced, hullOf, meet, tugOf } from "./outlines.js";

const start = 1_790_000_000,
  day = 24 * 3600,
  quay = (dir, length, berth = true) => ({ dir, length, berth });
const flip = (front) => {
  const p = compose(front);
  mirror(p);
  return p;
};
const plans = {
  ...Object.fromEntries(Object.entries(shapes).map(([k, f]) => [k, () => compose(f())])),
  "corner a la izquierda": () => flip(shapes.corner()),
  "mixed al revés": () => flip(shapes.mixed()),
  // Two ships in a row on each wall and another one across the bottom
  "dársena larga con fondo": () =>
    compose([quay(0, 300), quay(1, 640), quay(0, 420), quay(-1, 640), quay(0, 300)]),
  // The wall is so far from the pontoon that the tugs take long to be back
  "muelle largo en L": () => compose([quay(0, 1600), quay(1, 345)], { bands: 2, tracks: 0 }),
  // Near the pontoon but so deep that the tugs take long to be back
  "dársena honda": () =>
    compose([quay(0, 380), quay(1, 540), quay(0, 270), quay(-1, 710), quay(0, 100)], {
      bands: 2,
      tracks: 1,
    }),
  escalones: () => compose([quay(-1, 200), quay(0, 400), quay(-1, 300), quay(0, 400)]),
  ...Object.fromEntries(
    Object.entries(angled).map(([k, f]) => [`muelle ${k}`, () => compose(f())]),
  ),
  ...Object.fromEntries(Object.entries(fenced).map(([k, f]) => [`${k}, hasta la valla`, f])),
  "muelle que vuelve, al revés": () => flip(angled["que vuelve hacia atrás"]()),
  "muelle con un espigón, al revés": () => flip(angled["con un espigón inclinado"]()),
};
for (const [name, make] of Object.entries(plans)) {
  const G = terminal(validate(make())),
    P = portCalls(G, { cranes: G.cranes.map(() => null), stations: [] }),
    { half } = G,
    edge = coastOf(G),
    base = tugBase(G),
    { tip, wide } = G.sea || { tip: 276, wide: Math.max(416, half + 106) },
    booms = G.cranes.map((c) => ({
      quay: c.ship.quay,
      box: [
        [-9, 0],
        [9, 0],
        [9, 48.5],
        [-9, 48.5],
      ].map(([u, v]) => {
        const p = place(c.ship.frame, c.x + u, v);
        return [p.x, p.z];
      }),
    }));
  test(`Maniobras, ${name}: ni tierra, ni otros barcos, ni plumas, ni saltos`, () => {
    for (const b of P.berths) {
      const c = callsBetween(P, start, start + 7 * day).find(
        (c) => c.berth === b.index && c.etb > start,
      );
      for (const [at, from, to] of [
        [c.etb, c.eta - 60, c.etb + 800],
        [c.etd, c.etd - 800, c.etd + 1500],
      ]) {
        let before = null;
        for (let t = from; t < to; t += 1) {
          const ships = P.berths.flatMap((o) =>
              shipsAt(P, o, t).map((s) => ({
                s,
                own: o,
                box: hullOf(s, shipOf(o, s.call).design),
              })),
            ),
            tugs = tugsAt(P, t),
            when = `${c.visit} en ${b.ship.quay}, ${Math.round(t - at)} s`;
          const all = [...ships.map((o) => o.box), ...tugs.map(tugOf)];
          for (const [i, box] of all.entries()) {
            for (const [x, z] of box) {
              assert.ok(
                ashore(G, x, z) > 2.9,
                `toca el muelle, ${i} ${when}: ${Math.round(x)}, ${Math.round(z)}`,
              );
              if (z < 3.5) assert.ok(x > edge(z) + 5, `encalla, ${i} ${when}`);
              if (Math.abs(x) < wide + 20)
                assert.ok(z < tip - 18, `toca el rompeolas, ${i} ${when}`);
              else if (x > 0) assert.ok(z < 162 + tip - 276, `pisa las boyas, ${i} ${when}`);
            }
            for (const [k, o] of all.slice(i + 1).entries())
              assert.ok(!meet(box, o), `chocan ${i} y ${i + 1 + k}, ${when}`);
          }
          // Its own booms are up. The ones of the other quays may be working.
          for (const { s, own, box } of ships)
            if (s.state !== "moored")
              for (const o of booms)
                assert.ok(o.quay === own.ship.quay || !meet(box, o.box), `bajo una pluma, ${when}`);
          // At rest the tugs are all the same, so any of them may take the place of another.
          const now = [tugs, ships.filter((o) => o.own === b).map((o) => o.s)];
          for (const [k, most] of [7, 13].entries())
            for (const g of now[k]) {
              if (!before?.[k].length) continue;
              const [was] = before[k].toSorted(
                (o, p) => Math.hypot(o.x - g.x, o.z - g.z) - Math.hypot(p.x - g.x, p.z - g.z),
              );
              assert.ok(Math.hypot(g.x - was.x, g.z - was.z) < most, `salto, ${k} ${when}`);
              const turn = Math.atan2(Math.sin(g.angle - was.angle), Math.cos(g.angle - was.angle));
              assert.ok(Math.abs(turn) < 0.3, `giro, ${k} ${when}`);
            }
          before = now;
        }
      }
    }
    // Nobody else moves meanwhile, and between two manoeuvres the tugs are at home.
    const calls = callsBetween(P, start, start + 7 * day),
      times = calls
        .flatMap((c) => [c.etb, c.etd])
        .filter((t) => t > start && t < start + 7 * day)
        .sort((a, b) => a - b);
    for (const [i, t] of times.entries()) {
      const later = times[i + 1];
      if (later)
        for (const side of [-1, 1])
          for (const g of tugsAt(P, (t + later) / 2 + side))
            assert.ok(Math.abs(g.x - base.x) < 8, `lejos del pontón entre ${t} y ${later}`);
    }
  });
}
