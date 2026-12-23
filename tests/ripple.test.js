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
test("Una grúa más solo ayuda mientras el muelle tenga una libre", () => {
  const calls = [call("A", 10, 20), call("D", 10, 20, { from: 250, to: 400 })];
  near(hours(replan(calls, { A: { extra: true } }, 0, [4]), "A"), [10, 20]);
  // 19 crane hours between three
  near(hours(replan(calls, { A: { extra: true } }, 0, [5]), "A"), [10, 10.5 + 19 / 3]);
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
