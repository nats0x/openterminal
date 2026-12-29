// What falls in the incidents against what physics gives for it
import assert from "node:assert/strict";
import test from "node:test";
import { runOff } from "../src/model/incidents/runoff.js";
import { axesOf, contacts, tumble } from "../src/model/incidents/tumble.js";

const g = 9.81,
  [long, high, wide] = [12.12, 2.62, 2.44],
  size = [long, high, wide],
  floor = 0,
  from = 0,
  flat = high / 2, // height of the middle of one that lies on its bottom
  dot = (a, b) => a.reduce((n, v, i) => n + v * b[i], 0),
  // Degrees that a box leans
  leans = (p) => (Math.acos(Math.min(1, axesOf(p.q)[1][1])) * 180) / Math.PI,
  solid = (p) => ({ p: [p.x, p.y, p.z], half: size.map((v) => v / 2), axes: axesOf(p.q) }),
  close = (a, b, share, what) => assert.ok(Math.abs(a / b - 1) < share, `${what}: ${a} y no ${b}`);

test("Una caja cae en el tiempo, a la velocidad y con el rebote que da la gravedad", () => {
  const fall = tumble({
      boxes: [{ size, at: [0, 12 + flat, 0], mass: 9000 }],
      floor,
      from,
      most: 6,
    }),
    [{ t, speed }] = fall.hits;
  close(t, Math.sqrt(24 / g), 0.01, "segundos");
  close(speed, Math.sqrt(24 * g), 0.01, "m/s");
  let top = 0;
  for (let s = t + 0.1; s < 6; s += 0.01) top = Math.max(top, fall.at(0, s).y - flat);
  close(top, 0.16 ** 2 * 12, 0.05, "metros que rebota");
  assert.ok(Math.abs(fall.at(0, 6).y - flat) < 0.002, "se queda hundida o en el aire");
});
test("Resbala lo mismo en cualquier dirección, según el rozamiento", () => {
  for (const [vx, vz] of [
    [5, 0],
    [0, 5],
    [3, 4],
  ]) {
    const fall = tumble({
        boxes: [{ size, at: [0, flat, 0], mass: 9000, speed: [vx, 0, vz] }],
        ...{ floor, from, most: 8 },
      }),
      { x, z } = fall.at(0, 8);
    close(Math.hypot(x, z), 25 / (2 * 0.57 * g), 0.02, "metros");
  }
});
test("Vuelca cuando su peso pasa del borde en que se apoya", () => {
  const edge = (Math.atan(wide / high) * 180) / Math.PI,
    // Where it ends up when it is let go leaning so many degrees on its lower edge
    ends = (degrees) => {
      const a = (degrees * Math.PI) / 180,
        y = (high * Math.cos(a) + wide * Math.sin(a)) / 2,
        q = [Math.sin(a / 2), 0, 0, Math.cos(a / 2)],
        fall = tumble({ boxes: [{ size, at: [0, y, 0], q, mass: 9000 }], floor, from, most: 8 });
      return leans(fall.at(0, 8));
    };
  assert.ok(ends(edge - 1) < 1, "vuelca antes de tiempo");
  assert.ok(Math.abs(ends(edge + 1) - 90) < 1, "no vuelca");
});
test("En el aire conserva su giro, y la energía no crece en toda la caída", () => {
  // Around an axis of its own that is not steady, for ten seconds
  const inertia = [high ** 2 + wide ** 2, long ** 2 + wide ** 2, long ** 2 + high ** 2],
    fall = tumble({
      boxes: [{ size, at: [0, 900, 0], mass: 9000, spin: [1, 0.4, 0.7] }],
      ...{ from, most: 10 },
    }),
    // Its spin times its inertia, from two poses that are near
    carries = (t) => {
      const [p, q] = [t, t + 1 / 30].map((s) => axesOf(fall.at(0, s).q)),
        w = [0, 1, 2].map((k) => {
          const [a, b] = [(k + 1) % 3, (k + 2) % 3];
          return p.reduce((n, u, i) => n + (u[a] * q[i][b] - u[b] * q[i][a]) * 15, 0);
        }),
        middle = axesOf(fall.at(0, t + 1 / 60).q);
      return [0, 1, 2].map((k) => middle.reduce((n, u, i) => n + u[k] * dot(u, w) * inertia[i], 0));
    },
    first = carries(0);
  for (let t = 0; t < 9.9; t += 0.5) {
    const now = carries(t),
      gap = now.map((v, k) => v - first[k]);
    assert.ok(Math.sqrt(dot(gap, gap) / dot(first, first)) < 0.02, `cambia a los ${t} s`);
  }
  // Nothing that has fallen goes up again higher than the blows let it.
  const three = tumble({
    boxes: [0, 1, 2].map((i) => ({
      ...{ size, at: [i, 3 + 5 * i, i / 2], mass: 9000, spin: [0.5, 0, 0.6 - i / 2] },
    })),
    ...{ floor, from, most: 20 },
  });
  let lowest = Infinity;
  for (let t = 0; t < three.ends; t += 0.1) {
    const height = [0, 1, 2].reduce((n, i) => n + three.at(i, t).y, 0);
    lowest = Math.min(lowest, height);
    assert.ok(height < lowest + 0.35, `suben ${height - lowest} m a los ${t} s`);
  }
});
test("Una pila se queda quieta, sin temblar ni hundirse, también con la pesada arriba", () => {
  const stack = tumble({
    boxes: Array.from({ length: 6 }, (_, i) => ({
      ...{ size, at: [0, flat + high * i, 0], mass: i === 5 ? 24000 : 3800 },
    })),
    ...{ floor, from, most: 12 },
  });
  assert.ok(stack.ends < 2, `tarda ${stack.ends} s en pararse`);
  for (let i = 0; i < 6; i++) {
    const { x, y, z } = stack.at(i, stack.ends);
    assert.ok(Math.abs(y - flat - high * i) < 0.01, `la ${i} se hunde`);
    assert.ok(Math.hypot(x, z) < 0.01, `la ${i} se va de lado`);
  }
});
test("Lo que cae no se mete en el suelo ni en lo demás", () => {
  for (let k = 0; k < 6; k++) {
    const fall = tumble({
      boxes: [0, 1, 2].map((i) => ({
        ...{ size, at: [1.5 * Math.sin(k * i), 3 + 5 * i, Math.cos(k + i)], mass: 9000 },
        spin: [Math.sin(k), 0, Math.cos(2 * k)],
      })),
      ...{ floor, from, most: 20 },
    });
    for (let t = 0; t < fall.ends; t += 1 / 30) {
      const all = [0, 1, 2].map((i) => solid(fall.at(i, t)));
      for (const [i, a] of all.entries()) {
        const down = a.half.reduce((n, v, j) => n + v * Math.abs(a.axes[j][1]), 0) - a.p[1];
        assert.ok(down < 0.03, `la ${i} se hunde ${down} m`);
        for (const b of all.slice(i + 1))
          for (const [, , deep] of contacts(a, b)) assert.ok(deep < 0.06, `${deep} m dentro`);
      }
    }
  }
});
test("Un contenedor flota con el calado que le da su peso", () => {
  for (const mass of [3800, 12000, 24000]) {
    const fall = tumble({
        boxes: [{ size, at: [0, 1, 0], mass }],
        ...{ water: { level: 0, flow: [0, 0] }, from, most: 40 },
      }),
      sinks = flat - fall.at(0, 40).y;
    close(sinks, mass / (1025 * long * wide), 0.02, `metros con ${mass} kg`);
  }
});
test("El viento arrastra y vuelca con la fuerza que dan el peso y el rozamiento", () => {
  // Whether it stays on another container with a side push, in times its weight, and with a stop at its foot
  const stays = (push, stop) => {
    const fall = tumble({
        boxes: [{ size, at: [0, 5 + flat, 0], mass: 3800 }],
        fixed: [
          { size: [long, 5, 9], at: [0, 2.5, 0] },
          ...(stop ? [{ size: [long, stop, 1], at: [0, 5 + stop / 2, wide / 2 + 0.5] }] : []),
        ],
        push: (_, act, [o]) => act(o, [0, 0, push * 3800 * g]),
        ...{ from, most: 5 },
      }),
      { z } = fall.at(0, 5);
    return Math.abs(z) < 0.05;
  };
  assert.ok(stays(0.29) && !stays(0.32), "no resbala con 0,3 de su peso");
  const tips = (wide / 2 + 0.3 * 0.3) / (flat - 0.3);
  assert.ok(stays(0.95 * tips, 0.3) && !stays(1.05 * tips, 0.3), `no vuelca con ${tips}`);
});
test("Una caída no cambia con las últimas cifras de lo que recibe", () => {
  // Those in which two browsers may differ
  const fall = (tiny) =>
      tumble({
        boxes: [0, 1, 2].map((i) => ({
          ...{ size, at: [i / 3 + tiny, 3 + 4 * i, i / 7 - tiny], mass: 9000 },
          ...{ angle: 0.1 * i + tiny, spin: [0.4, tiny, 0.5] },
        })),
        ...{ floor, from, most: 12 },
      }),
    [a, b] = [fall(0), fall(1e-13)];
  for (let i = 0; i < 3; i++) assert.deepEqual(a.at(i, 12), b.at(i, 12));
});
test("Una locomotora que se lleva la topera acaba como la de Bromsgrove", () => {
  // RAIB report 14/2020: a class 66 of 127 t and 21.4 m went through a stop without any damper at 34 km/h. It
  // went on for some 20 m, with only its last two axles on the rails.
  const { lost, at, still } = runOff({
      cars: [
        {
          ...{ from: 0, to: 21.4, mass: 127000 },
          axles: [-7, 7].flatMap((d) => [-1.9, 0, 1.9].map((o) => [d, 127000 / 6, o])),
        },
      ],
      ...{ speed: 34 / 3.6, rails: 0, side: 1, stop: 0 },
    }),
    [u] = at(0, still);
  assert.equal(lost[0].filter((t) => t === Infinity).length, 2);
  assert.ok(10.7 - u > 14 && 10.7 - u < 23, `recorre ${10.7 - u} m`);
});
test("Solo se sale de la vía lo que llega a su final", () => {
  const wagon = (u) => ({
      ...{ from: u, to: u + 14.6, mass: 30000 },
      axles: [-4.9, 4.9].flatMap((d) => [-0.9, 0.9].map((o) => [d, 7500, o])),
    }),
    cars = Array.from({ length: 14 }, (_, i) => wagon(14.6 * i)),
    fall = (speed) => runOff({ cars, speed, rails: -1, side: 1 }),
    off = (speed) => fall(speed).lost.map((axles) => axles.filter((t) => t < Infinity).length);
  // The faster, the more axles off, and none when it goes slowly: the stop holds it.
  assert.equal(Math.max(...off(1)), 0);
  assert.deepEqual(off(4.5).slice(0, 3), [2, 0, 0]);
  // They push each other but do not get into each other.
  const { at, still } = fall(4.5);
  for (let i = 1; i < 14; i++) {
    const gap = at(i, still)[0] - at(i - 1, still)[0] - 14.6;
    assert.ok(gap > -0.25 && gap < 0.1, `${gap} m entre ${i - 1} y ${i}`);
  }
});
