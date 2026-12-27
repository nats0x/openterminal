import assert from "node:assert/strict";
import test from "node:test";
import { clock, serverNow, serverTime, setServerTime, tick } from "../src/ui/clock.js";

test("La escena lleva la hora del servidor, sin saltos y también tras dormir el equipo", (t) => {
  let wall = 1_797_000_000_000, // the clock of the computer and the one of its frames, in ms
    page = performance.now();
  t.mock.method(Date, "now", () => wall);
  const pass = (seconds, asleep = 0) => {
      wall += (seconds + asleep) * 1000;
      page += seconds * 1000;
      return serverTime(page);
    },
    near = (a, b) => assert.ok(Math.abs(a - b) < 0.1, `${a - b} s`);
  near(pass(1), wall / 1000);
  // The computer is ten minutes fast.
  setServerTime(wall / 1000 - 600, 2);
  near(serverNow(), wall / 1000 - 600);
  near(pass(0.03), wall / 1000 - 600);
  // An answer that only has whole seconds, or none at all, does not move it.
  setServerTime(wall / 1000 - 601.5, 2);
  setServerTime(Number.NaN, 2);
  near(serverNow(), wall / 1000 - 600);
  // The clock of the frames stops while the computer sleeps.
  near(pass(0.03, 8 * 3600), wall / 1000 - 600);
  // A small difference is taken away little by little.
  wall += 500;
  const [a, b] = [pass(0.03), pass(0.03)];
  assert.ok(b - a > 0.03 && b - a < 0.05, `${b - a} s en un fotograma`);
  for (let i = 0; i < 400; i++) pass(0.03);
  near(pass(0.03), wall / 1000 - 600);
});
test("Lo que llega tarde no echa la escena atrás, y una hora que se repite sí cuenta", (t) => {
  const wall = 1_797_000_000_000;
  let page = performance.now();
  t.mock.method(Date, "now", () => wall);
  t.mock.method(performance, "now", () => page);
  // An hour that is `late`, some seconds after the last one
  const say = (late, seconds = 5, margin = 0.5) => {
    page += seconds * 1000;
    setServerTime(wall / 1000 - late, margin);
    return Math.round((serverNow() - wall / 1000) * 10) / 10;
  };
  say(0);
  assert.deepEqual([say(3), say(0), say(1.6), say(0.1)], [0, 0, 0, 0]);
  // After a cut, all that was waiting comes at once.
  assert.deepEqual([say(12), say(7, 0), say(2, 0), say(0, 3)], [0, 0, 0, 0]);
  // The connector gives whole seconds, and the positions give all of it.
  assert.deepEqual([say(0.9, 1, 2), say(1.2, 1), say(0, 1)], [0, 0, 0]);
  // The clock of the computer has been put forward.
  assert.deepEqual([say(60), say(60)], [0, -60]);
  // What comes sooner than expected is the good one: nothing arrives before it is sent.
  assert.equal(say(20), -20);
});
test("La hora de la escena sigue a la del servidor, corre más deprisa o repite un tramo hasta su final", () => {
  assert.equal(tick(1000, 0.2), 1000);
  assert.equal(tick(1001, 0.2), 1001);
  Object.assign(clock, { live: false, scale: 10 });
  assert.equal(tick(1002, 0.2), 1003);
  assert.equal(tick(1002, 0.2), 1005);
  Object.assign(clock, { time: 500, scale: 1, window: [500, 500.3] });
  assert.equal(tick(1003, 0.2), 500.2);
  assert.equal(tick(1003, 0.2), 500.3);
  assert.equal(tick(1003, 0.2), 500.3);
  Object.assign(clock, { live: true, window: null });
  assert.equal(tick(1004, 0.2), 1004);
});
test("Un tramo también corre hacia atrás, y se para en su principio y en su final", () => {
  // Hour after a frame of 0.2 s at a speed
  const after = (scale) => {
    clock.scale = scale;
    return Math.round(tick(1000, 0.2) * 1000) / 1000;
  };
  Object.assign(clock, { time: 505, live: false, window: [500, 600] });
  assert.deepEqual([-12, -12, -12, -12].map(after), [502.6, 500.2, 500, 500]);
  assert.deepEqual([4, 0, 1, -1].map(after), [500.8, 500.8, 501, 500.8]);
  clock.time = 599.9;
  assert.deepEqual([12, 12, -1].map(after), [600, 600, 599.8]);
  Object.assign(clock, { time: null, live: true, scale: 1, window: null });
});
