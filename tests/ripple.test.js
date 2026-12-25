import assert from "node:assert/strict";
import test from "node:test";
import { planned, quaysOf } from "../src/model/berthing.js";
import { callsBetween, portCalls } from "../src/model/calls.js";
import { maxCranes, preset, terminal } from "../src/model/layout.js";
import { cost, remedies, replan } from "../src/model/ripple.js";
import { dispatch } from "../src/model/traffic.js";

const h = 3600,
  // Ten hours of stay with two cranes: nine and a half of work and a quarter at each end
  call = (id, etb, etd, more) => ({
    id,
    quay: 0,
    from: 0,
    to: 200,
    etb: etb * h,
    etd: etd * h,
    cranes: [1, 2],
    ...more,
  }),
  hours = (times, id) => [times.get(id).etb / h, times.get(id).etd / h],
  near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.03, `${a} y no ${b}`));

test("Sin cambios sale el plan, también con barcos que ya trabajan", () => {
  const G = terminal(preset()),
    port = portCalls(G, dispatch(G)),
    from = Date.parse("2026-12-22T06:00Z") / 1000,
    calls = planned(callsBetween(port, from, from + 7 * 24 * h), quaysOf(G));
  for (const now of [from, from + 20 * h]) {
    const times = replan(calls, {}, now, [5, 3]);
    for (const c of calls) {
      assert.ok(Math.abs(times.get(c.id).etb - c.etb) < 1, c.visit);
      assert.ok(Math.abs(times.get(c.id).etd - c.etd) < 1, c.visit);
    }
    assert.ok(cost(times) < 1);
    assert.deepEqual(
      remedies(calls, {}, now, [5, 3], () => 4),
      [],
    );
  }
});
test("Un barco tarde empuja a los que van detrás en su sitio y no a los demás", () => {
  const calls = [
      call("A", 10, 20),
      call("B", 22, 32),
      call("C", 40, 50),
      call("D", 21, 31, { from: 250, to: 400 }),
      call("E", 21, 31, { quay: 1 }),
    ],
    times = replan(calls, { A: { late: 6 * h } }, 0, [4, 2]);
  near(hours(times, "A"), [16, 26]);
  near(hours(times, "B"), [27, 37]); // an hour after A
  near(hours(times, "C"), [40, 50]); // the time between ships takes the delay in
  near(hours(times, "D"), [21, 31]);
  near(hours(times, "E"), [21, 31]);
  assert.ok(Math.abs(times.get("B").wait - 5 * h) < 100);
  assert.ok(Math.abs(cost(times) - 11 * h) < 200);
});
test("El que llega cuando su sitio ya está ocupado espera", () => {
  const times = replan([call("A", 10, 20), call("B", 22, 32)], { A: { late: 13 * h } }, 0);
  near(hours(times, "B"), [22, 32]);
  near(hours(times, "A"), [33, 43]);
});
test("Una STS parada alarga la escala lo que deja de mover", () => {
  const calls = [call("A", 10, 20)];
  // Two hours with one crane instead of two are one hour more.
  near(hours(replan(calls, { A: { down: 2 * h } }, 0), "A"), [10, 21]);
  // From now on, when the ship is already at work
  near(hours(replan(calls, { A: { down: 2 * h } }, 15 * h), "A"), [10, 21]);
  // Broken at the end, it only counts what was left: 45 minutes become an hour and a half.
  near(hours(replan(calls, { A: { down: 9 * h } }, 19 * h), "A"), [10, 20.75]);
  // The only crane of the ship: it stands still.
  near(
    hours(replan([call("A", 10, 20, { cranes: [1] })], { A: { down: 3 * h } }, 0), "A"),
    [10, 23],
  );
});
test("Un barco que ya está atracado no llega tarde, y salir antes no tapa el retraso de otro", () => {
  near(hours(replan([call("A", 10, 20)], { A: { late: 6 * h } }, 15 * h), "A"), [10, 20]);
  assert.equal(cost(new Map(Object.entries({ A: { slip: -h }, B: { slip: 2 * h } }))), 2 * h);
});
test("No propone que ceda el paso un barco ya atracado, ni una grúa donde no cabe", () => {
  const one = { cranes: [1] },
    calls = [call("A", 10, 16, one), call("B", 17, 23, one), call("C", 24, 30, one)],
    // The only crane of A breaks for 40 hours while it works, with the other two behind.
    offer = (most) => remedies(calls, { A: { down: 40 * h } }, 15 * h, [2], () => most);
  assert.deepEqual(offer(1), []);
  assert.deepEqual([offer(2)[0].kind, offer(2)[0].id], ["extra", "A"]);
});
test("Una grúa más solo ayuda mientras el muelle tenga una libre", () => {
  const calls = [call("A", 10, 20), call("D", 10, 20, { from: 250, to: 400 })];
  near(hours(replan(calls, { A: { extra: true } }, 0, [4]), "A"), [10, 20]);
  // 19 crane hours between three
  near(hours(replan(calls, { A: { extra: true } }, 0, [5]), "A"), [10, 10.5 + 19 / 3]);
  // If both ships ask for it, it goes to the second one when the first one ends: 19 / 3 hours with
  // two cranes and the rest with three.
  const both = replan(calls, { A: { extra: true }, D: { extra: true } }, 0, [5]);
  near(hours(both, "A"), [10, 10.5 + 19 / 3]);
  near(hours(both, "D"), [10, 10.5 + 19 / 3 + 19 / 9]);
});
test("Propone lo que más retraso quita, y se cumple al aplicarlo", () => {
  const calls = [call("A", 10, 34), call("B", 36, 42)],
    changes = { A: { late: 20 * h } },
    whole = cost(replan(calls, changes, 0, [3])),
    list = remedies(calls, changes, 0, [3], () => 3);
  assert.ok(list.some((o) => o.kind === "extra" && o.id === "A"));
  assert.ok(list.some((o) => o.kind === "after" && o.id === "A" && o.first === "B"));
  for (const [i, o] of list.entries()) {
    const next = replan(calls, { ...changes, [o.id]: { ...changes[o.id], ...o.set } }, 0, [3]);
    assert.ok(Math.abs(whole - cost(next) - o.saves) < 1);
    assert.ok(o.saves >= h / 4, `${o.kind} ${o.id} ahorra ${o.saves} s`);
    if (i) assert.ok(o.saves <= list[i - 1].saves);
  }
  assert.ok(maxCranes(172) === 3);
});
test("El plan de una semana se rehace en lo que dura un fotograma", () => {
  const G = terminal(preset()),
    port = portCalls(G, dispatch(G)),
    from = Date.parse("2026-12-22T06:00Z") / 1000,
    calls = planned(callsBetween(port, from, from + 7 * 24 * h), quaysOf(G)),
    at = performance.now();
  for (let i = 0; i < 10; i++) replan(calls, { [calls[3].id]: { late: i * h } }, from, [5, 3]);
  assert.ok(performance.now() - at < 1000);
});
test("Un barco que lleva semanas en el muelle no deja a los demás sin hora", () => {
  const day = 24 * h;
  for (const long of [15, 60, 20000]) {
    const calls = [
        call("PARADO", 0, 0, { from: 300, to: 500, etb: -long * day, etd: 5 * day }),
        call("A", 10, 20),
        call("B", 22, 32),
      ],
      at = performance.now(),
      times = replan(calls, { A: { late: 6 * h } }, 0, [4]);
    near(hours(times, "PARADO"), [-24 * long, 120]);
    near(hours(times, "A"), [16, 26]);
    near(hours(times, "B"), [27, 37]);
    assert.ok(performance.now() - at < 1000);
  }
});
test("Al ceder el paso nadie se queda esperando en círculo", () => {
  const calls = [call("A", 4, 14), call("X", 16, 26), call("B", 28, 33)];
  for (const late of [23.5, 20, 11.5, 5, 0]) {
    const times = replan(calls, { A: { late: late * h, after: "B" } }, 0, [2]);
    for (const { id } of calls) assert.ok(times.get(id).etd < 100 * h, `${id}, ${late} h tarde`);
    assert.ok(times.get("A").etb >= times.get("B").etd + h - 60, `${late} h tarde`);
  }
  // The other one is no longer in the list.
  near(hours(replan(calls.slice(0, 2), { A: { after: "B" } }, 0, [2]), "A"), [4, 14]);
});
test("Ninguna propuesta deja barcos esperándose en círculo", () => {
  // ALFA already waits for HOY. If HOY waited for MAÑANA, the three would wait for each other.
  const calls = [call("HOY", 2, 6), call("ALFA", 8, 24), call("MAÑANA", 26, 30)],
    changes = { HOY: { late: 8 * h }, ALFA: { after: "HOY" } },
    list = remedies(calls, changes, 0, [8], () => 3);
  assert.ok(list.length);
  for (const { id, set } of list) {
    const all = [
      ...replan(calls, { ...changes, [id]: { ...changes[id], ...set } }, 0, [8]).values(),
    ].sort((a, b) => a.etb - b.etb);
    for (const [i, s] of all.slice(1).entries())
      assert.ok(all[i].etd <= s.etb, `${id}, ${JSON.stringify(set)}`);
  }
});
test("Un barco con dos semanas de escala también puede dejar pasar a otro", () => {
  const calls = [call("CORTO", 30, 47), call("LARGO", 56, 56 + 13.7 * 24)],
    changes = { CORTO: { late: 30 * h } },
    [best] = remedies(calls, changes, 0, [8], () => 2);
  assert.deepEqual([best?.id, best?.set], ["LARGO", { after: "CORTO" }]);
  assert.ok(best.saves > 300 * h, `ahorra ${best.saves} s`);
});
test("Con cualquier listado y cualquier cambio todas las horas son fechas", () => {
  let seed = 7;
  const pick = (a, b) => {
    seed = (seed * 48271) % 2147483647;
    return a + (seed % (b - a + 1));
  };
  for (let n = 0; n < 60; n++) {
    const calls = Array.from({ length: pick(2, 9) }, (_, i) => {
        const etb = pick(-40, 90),
          from = 50 * pick(0, 6);
        return call(`C${i}`, etb, etb + pick(1, 60), { from, to: from + 50 * pick(2, 6) });
      }),
      changes = Object.fromEntries(
        calls.map(({ id }) => [
          id,
          {
            late: pick(-6, 30) * h,
            down: pick(0, 1) * pick(0, 400) * h,
            extra: pick(0, 3) === 0,
            after: pick(0, 2) === 0 ? `C${pick(0, 9)}` : undefined,
          },
        ]),
      );
    for (const [id, s] of replan(calls, changes, 0, [4]))
      for (const v of Object.values(s)) assert.ok(Number.isFinite(v), `${n}, ${id}: ${v}`);
  }
});
