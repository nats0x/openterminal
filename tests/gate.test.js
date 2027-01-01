import assert from "node:assert/strict";
import test from "node:test";
import * as T from "three";
import { gateUnit, movements } from "../src/model/history.ts";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import { chassis, code, stacked, takes, yardAt } from "../src/model/sim.js";
import { half } from "../src/model/sizes.js";
import { dispatch, stationTrucks } from "../src/model/traffic.js";
import { waterside } from "../src/model/waterside.js";
import { yardSystem } from "../src/scene/yard.js";

const hourly = (stations) => stations.reduce((a, s) => a + 3600 / s.period, 0);

test("La puerta de la plantilla atiende a todos los bloques libres", () => {
  const G = terminal(preset()),
    { stations } = dispatch(G);
  assert.equal(stations.length, G.service.length);
  assert.equal(hourly(stations), 24 * G.service.length);
});

test("Un plano guardado con dos carriles también gana camiones", () => {
  // The previous version stopped at 240 per hour. Muelle 2 would take three of the blocks.
  const plan = Object.assign(preset(), { side: false, gate: { x: 0, lanes: 2 } });
  assert.ok(hourly(dispatch(terminal(validate(repair(plan)))).stations) >= 264);
});

test("Fuera de la puerta los camiones van por dos carriles en cada sentido, sin cruzarse", () => {
  const plan = Object.assign(preset(), { quay: 1600, bands: 12, gate: { x: 0, lanes: 6 } });
  plan.cols = Array(bestColumns(plan)).fill(1);
  const G = terminal(validate(repair(plan))),
    { stations } = dispatch(G),
    seen = new Set();
  assert.equal(G.gate.lanes, 6);
  for (const s of stations)
    for (let t = 0; t < s.period; t++)
      for (const { pose } of stationTrucks(s, t))
        if (pose.z < G.gate.portal - 170) seen.add(Math.round(10 * (pose.x - G.gate.x)) / 10);
  const lanes = [...seen].sort((a, b) => a - b);
  assert.equal(lanes.length, 4, lanes.join());
  assert.ok(lanes[1] < 0 && lanes[2] > 0);
  // Two trucks side by side are not too close, and the outer ones stay on the asphalt.
  for (const [i, x] of lanes.entries()) if (i) assert.ok(x - lanes[i - 1] > 4.5);
  assert.ok(lanes[3] + 1.3 < 9.2);
});

test("Una terminal grande mueve más de 500 camiones por hora y reparte los carriles", () => {
  const plan = Object.assign(preset(), { quay: 1600, bands: 12, gate: { x: 0, lanes: 4 } });
  plan.cols = Array(bestColumns(plan)).fill(1);
  const { stations } = dispatch(terminal(validate(repair(plan))));
  assert.ok(hourly(stations) >= 500, `${hourly(stations)} camiones por hora`);
  const use = [0, 1, 2, 3].map((k) => hourly(stations.filter((s) => s.lane === k)));
  assert.ok(Math.max(...use) - Math.min(...use) <= 48, use.join());
});

test("La etiqueta de una grúa de patio y lo que lleva en el gancho dicen si es una ASC o una RTG", () => {
  const G = terminal(waterside()),
    all = dispatch(G).stations,
    two = ["auto", "remote"].map((mode) => all.find((s) => s.block.mode === mode)),
    tags = [],
    { stations, pickables } = yardSystem({
      stations: two,
      trucks: { add: () => 0, set() {}, reefer: () => false },
      machines: new Map(G.blocks.map((b) => [b, () => {}])),
      tag: (name) => tags.push(name) && { pos: {} },
      container: () => new T.Mesh(),
      palettes: [],
      resize: () => {},
      storage: { visible: true },
    }),
    held = new Set();
  for (let t = 0; t < 1200; t++) {
    for (const s of stations) s.update(t);
    for (const m of pickables)
      if (m.visible && /^(ASC|RTG)-/.test(m.userData.details?.area))
        held.add(m.userData.details.area);
  }
  const names = [`ASC-${two[0].block.name.trim()}`, `RTG-${two[1].block.name.trim()}`];
  assert.deepEqual(tags, names);
  assert.deepEqual([...held].sort(), names.sort());
});

for (const duo of [false, true]) {
  const G = terminal(validate(repair({ ...preset(), duo }))),
    traffic = dispatch(G),
    kind = duo ? "dúo tráiler" : "camión sencillo";

  test(`Con ${kind}, el remolque está parado bajo la RTG mientras le quita o le pone el contenedor`, () => {
    assert.equal(
      traffic.stations.some((s) => s.boxes === 2 && !s.loose),
      duo,
    );
    for (const st of traffic.stations) {
      const { block, period, boxes, phase } = st,
        under = block.at(block.x, block.lane);
      for (let t = 0; t < 10 * period; t += 0.5) {
        const { cycle, s, take } = yardAt(t + phase, period);
        // Down on it from second 11, and well up at 29. With one to take away, from 6 to 35.
        if (take ? s < 6 || s > 34 : s < 9 || s > 29) continue;
        const own = stationTrucks(st, t).find((v) => cycle >= v.turn && cycle < v.turn + boxes),
          p = own && (cycle > own.turn && !st.loose ? own.pose.rear : own.pose);
        assert.ok(p, `${block.name}: nadie bajo la RTG en ${t}`);
        assert.ok(Math.hypot(p.x - under.x, p.z - under.z) < 0.05, `${block.name} en ${t}`);
        // Its clock is the one that takes the container off the trailer in the scene.
        assert.ok(Math.abs(own.e - (cycle - own.turn) * period - s) < 1e-6, `${own.e} y ${s}`);
      }
    }
  });

  test(`Con ${kind}, la barrera y el histórico van con el camión que está en la cabina`, () => {
    const from = 1_790_000_000,
      log = movements(G, traffic, from, from + 1200).filter((e) => e.kind === "Puerta");
    assert.ok(log.length > 40);
    for (const e of log) {
      const comes = e.text.startsWith("Entra"),
        name = comes ? e.to : e.from,
        i = traffic.stations.findIndex((s) => s.block.name.trim() === name),
        st = traffic.stations[i],
        near = Math.floor((e.t + st.phase) / st.period) - 20,
        // A container comes in with one truck and goes out with another.
        taken = comes === e.text.endsWith("vacío"),
        turn = Array.from({ length: 40 }, (_, k) => near + k).find(
          (k) => code(gateUnit(k, i)) === e.unit.split(" + ")[0] && takes(k) === taken,
        ),
        // The truck of a turn, some seconds after the one of the log
        at = (d) =>
          stationTrucks(st, e.t + d).find((v) => turn >= v.turn && turn < v.turn + st.boxes)?.pose,
        [there, before, after] = [at(-2.5), at(-0.5), at(3)];
      assert.ok(there && before && after, `${e.text} en ${e.t}: no hay camión`);
      assert.deepEqual([there.x, there.z], [before.x, before.z], `${e.text}: no está parado`);
      assert.ok(Math.abs(before.x - G.gate.lane(comes ? 1 : -1, st.lane)) < 0.05, "otro carril");
      assert.ok(Math.abs(before.z - G.gate.portal) < 7, `a ${before.z - G.gate.portal} m`);
      assert.ok((after.z - before.z) * (comes ? 1 : -1) > 0.5, `${e.text}: no arranca`);
      assert.equal(e.equipment, `Carril ${st.lane + 1}`);
    }
  });

  test(`Con ${kind}, cada contenedor va en su remolque, en el gancho o posado, y su ficha no lo pierde`, () => {
    const storage = { visible: true },
      hooks = new Map(),
      poses = [],
      { stations, pickables } = yardSystem({
        stations: traffic.stations.slice(0, 4),
        trucks: {
          add: () => poses.push(null) - 1,
          // With a trailer of 20 ft, where that one is
          set: (i, pose, short) => (poses[i] = short ? { ...pose, brief: true } : pose),
          reefer: () => false,
        },
        machines: new Map(G.blocks.map((b) => [b, (state) => hooks.set(b, state)])),
        tag: () => ({ pos: {} }),
        container: () => new T.Mesh(),
        palettes: [],
        resize: () => {},
        storage,
      });
    let last = new Map(),
      seen = new Set();
    for (let t = 0; t < 1500; t += 0.25) {
      storage.visible = t < 750;
      for (const s of stations) s.update(t);
      const now = new Map(),
        trailers = poses.flatMap((p) => (p ? [p, p.rear ?? p] : []));
      for (const m of pickables.filter((o) => o.visible)) {
        const { details } = m.userData,
          { n, area, truck } = details,
          at = m.position.clone(),
          { block } = stations.find((s) => area.endsWith(s.id)),
          hook = hooks.get(block),
          place = area.startsWith("RTG-") ? "gancho" : truck ? "remolque" : "bloque",
          // Metres in a quarter of a second: a truck drives at 13 m/s at most.
          far = place === "remolque" ? 3.4 : 0.6,
          before = last.get(n);
        assert.ok(!now.has(n), `${code(n)} está dos veces en ${t}`);
        if (place === "gancho") {
          const p = block.at(block.x + hook.dx, block.lane + block.dir * hook.trolley);
          assert.ok(hook.locked && at.distanceTo({ ...p, y: hook.height }) < 0.01, `en ${t}`);
        } else if (place === "remolque") {
          // One of 20 ft on its own goes on a half: when it comes alone the back one, or the front
          // one of a short trailer.
          const { loose } = stations.find((s) => area.endsWith(s.id)),
            alone = details.feet === 20 && details.mate === undefined,
            own = trailers.find(({ x, z, angle, brief }) =>
              (alone ? (loose ? [half, -half] : [brief ? -half : half]) : [0]).some(
                (d) =>
                  at.distanceTo({
                    x: x + d * Math.cos(angle),
                    y: chassis,
                    z: z - d * Math.sin(angle),
                  }) < 0.01,
              ),
            );
          assert.equal(m.rotation.y, own?.angle, `fuera de su remolque en ${t}`);
        } else assert.ok(storage.visible && at.y === stacked, `posado en ${t}`);
        if (before) {
          assert.ok(at.distanceTo(before.at) < far, `salta en ${t}, en el ${place}`);
          // The card goes with this object.
          assert.equal(details, before.details);
        }
        now.set(n, { details, at });
        seen.add(place);
      }
      // They come and go by road. In the block one only goes out of sight when all of them do.
      const far = ({ at }) => at.z < G.gate.portal - 100;
      for (const [n, o] of last)
        assert.ok(
          now.has(n) || far(o) || (!storage.visible && o.at.y === stacked),
          `${code(n)} desaparece en ${t}`,
        );
      if (t)
        for (const [n, o] of now)
          assert.ok(last.has(n) || far(o) || !storage.visible, `${code(n)} aparece en ${t}`);
      last = now;
    }
    assert.equal(seen.size, 3);
  });
}
