import assert from "node:assert/strict";
import test from "node:test";
import {
  callOf,
  currentCall,
  laneCargo,
  portCalls,
  shipAt,
  shipOf,
  shipsAt,
  tugLength,
  tugsAt,
} from "../src/model/calls.js";
import { movements } from "../src/model/history.ts";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import { cargoAt, clocks, jobAt, laneRtg, stsAt } from "../src/model/sim.js";
import { craneTrucks, dispatch } from "../src/model/traffic.js";

function port(quay, lengths) {
  const p = Object.assign(preset(), { quay });
  p.cols = Array(bestColumns(p)).fill(1);
  if (lengths)
    p.ships = lengths.map((length, i) => ({
      name: `Buque ${i + 1}`,
      length,
      x: Math.round(((i + 0.5) / lengths.length - 0.5) * quay),
      line: i % 8,
      cranes: [{ on: true, loading: i % 2 === 1 }],
    }));
  const G = terminal(validate(repair(p)));
  return { G, P: portCalls(G, { cranes: G.cranes.map(() => null), stations: [] }) };
}
const G = terminal(preset()),
  P = portCalls(G, dispatch(G)),
  lanes = P.traffic.cranes.map((l, i) => ({ l, c: G.cranes[i], berth: P.berths[l.berth] }));
const ports = [
  ["plantilla", { G, P }],
  ["un buque de 400 m", port(620, [400])],
  ["tres buques", port(1000, [250, 200, 300])],
  ["ocho buques", port(1600, Array(8).fill(130))],
  ["cuatro grandes", port(1600, Array(4).fill(330))],
];

test("Las escalas duran menos de media hora y dejan ver el relevo", () => {
  for (const [name, { P }] of ports) {
    assert.ok(P.period <= 1800, `${name}: ${P.period}`);
    assert.ok(P.stay >= 900, name);
  }
});

for (const [name, { G, P }] of ports)
  test(`Buques, ${name}: sin saltos, choques ni muelle vacío`, () => {
    const extent = Math.max(416, G.half + 106);
    let before = new Map();
    for (let t = -P.period; t < 2 * P.period; t += 2) {
      const now = new Map(),
        hulls = [];
      let moored = 0;
      for (const b of P.berths) {
        const list = shipsAt(P, b, t);
        assert.ok(list.length >= 1 && list.length <= 2, `${list.length} buques en ${t}`);
        for (const s of list) {
          const { design: d } = shipOf(b, s.call);
          moored += s.state === "moored";
          now.set(`${b.index}:${s.call}`, s);
          hulls.push([
            d.stern + s.x,
            d.bow + s.x,
            d.centre + s.z - d.beam / 2,
            d.centre + s.z + d.beam / 2,
          ]);
        }
        for (const g of tugsAt(P, b, t))
          hulls.push([g.x - 3, g.x + 3, g.z - tugLength / 2, g.z + tugLength / 2]);
      }
      if (P.berths.length > 1) assert.ok(moored > 0, `muelle vacío en ${t}`);
      for (const [k, s] of now) {
        const o = before.get(k);
        if (o) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) < 23, `salto en ${t}`);
        // They come and go beyond the haze.
        else if (before.size) assert.ok(Math.abs(s.x) > 1900, `aparece a ${s.x} m`);
      }
      for (const [k, o] of before) if (!now.has(k)) assert.ok(o.x > 1900, "desaparece cerca");
      for (const [i, a] of hulls.entries()) {
        assert.ok(a[2] >= 3.5, `toca el muelle en ${t}`);
        assert.ok(a[3] < 258, `toca el rompeolas en ${t}`);
        // Buoys east of the breakwater start at z = 162.5.
        if (a[1] > extent + 20) assert.ok(a[3] < 162, `pisa las boyas en ${t}`);
        for (const b of hulls.slice(i + 1))
          assert.ok(
            a[1] < b[0] || b[1] < a[0] || a[3] < b[2] || b[3] < a[2],
            `choque en ${t}: ${a.map(Math.round)} y ${b.map(Math.round)}`,
          );
      }
      before = now;
    }
  });

test("El buque que entra tiene otro nombre, otra naviera y otra carga", () => {
  for (const b of P.berths)
    for (let q = 0; q < 4; q++) {
      const [a, c] = [shipOf(b, q), shipOf(b, q + 1)];
      assert.notEqual(a.vessel, c.vessel);
      assert.notEqual(a.line, c.line);
      assert.notDeepEqual(a.design.load, c.design.load);
      assert.ok(c.design.load.length > 100);
    }
  const names = ports[3][1].P.berths.flatMap((b) => b.ships.map((s) => s.vessel));
  assert.equal(new Set(names).size, names.length);
});

test("La STS solo sale sobre el agua con el buque amarrado y se mueve sin saltos", () => {
  for (const { l, c, berth } of lanes) {
    let a = null;
    for (let t = 0; t < 2 * P.period; t += 0.1) {
      const u = clocks(t, l, c.loading).sts,
        m = stsAt(u, c.loading, l.calls);
      if (a) {
        assert.ok(Math.abs(m.crane - a.crane) < 0.35, `carro en ${t}`);
        assert.ok(Math.abs(m.hook - a.hook) < 0.35, `gancho en ${t}`);
      }
      if (m.crane > -9.9 || m.locked) {
        const near = shipsAt(P, berth, t).some((s) => s.state === "moored");
        assert.ok(near, `STS sin buque en ${t.toFixed(1)}`);
      }
      a = m;
    }
  }
});

test("La pluma no pasa por encima del puente ni de la chimenea", () => {
  for (const b of P.berths)
    for (const { design: d } of b.ships)
      for (const c of G.cranes.filter((c) => c.ship === b.ship))
        for (const x of [d.bridge, d.funnel]) assert.ok(Math.abs(x - c.x) > 15);
});

test("Cada contenedor va del buque al bloque, o al revés, sin saltos ni quedar en el aire", () => {
  for (const { l, c, berth } of lanes)
    for (let k = 0; k < 5; k++) {
      const cycle = l.calls.first + l.calls.every + k,
        call = callOf(cycle, l.calls);
      let a = null;
      for (let t = P.period - 700; t < 2 * P.period + 700; t += 0.1) {
        const m = cargoAt(t, l, c, cycle),
          s = shipAt(P, berth, call, t);
        if (m.where === "sts") assert.equal(s?.state, "moored");
        if (m.where === "truck")
          Object.assign(m, craneTrucks(l, t)[((cycle % l.trucks) + l.trucks) % l.trucks]);
        if (m.where === "ship" && s) {
          m.x += s.x;
          m.z += s.z;
        }
        const gone = m.where === "ship" && !s;
        if (a && !gone) assert.ok(Math.hypot(m.x - a.x, m.z - a.z) < 1.6, `${m.where} en ${t}`);
        a = gone ? null : m;
      }
    }
});

test("La RTG de una STS sin buque descansa sin saltos", () => {
  for (const { l, c } of lanes) {
    let a = null;
    for (let t = 0; t < 2 * P.period; t += 0.1) {
      const m = laneRtg(clocks(t, l, c.loading).rtg, c.loading, c.block.stops, l.calls);
      if (a)
        for (const k of ["dx", "trolley", "height"])
          assert.ok(Math.abs(m[k] - a[k]) < 0.3, `${k} en ${t.toFixed(1)}`);
      a = m;
    }
  }
});

test("El histórico cita el buque atracado y anota atraques y salidas", () => {
  const log = movements(G, P.traffic, 0, 2 * P.period, P),
    quay = log.filter((e) => e.kind === "Descarga" || e.kind === "Carga");
  assert.equal(quay.length, 2 * 5 * lanes.length);
  for (const e of quay) {
    const { berth } = lanes[Number(e.equipment.slice(4)) - 1],
      s = shipsAt(P, berth, e.t).find((v) => v.state === "moored");
    assert.ok(`${e.from} ${e.to}`.includes(shipOf(berth, s.call).vessel));
  }
  const ships = log.filter((e) => e.kind === "Buque");
  assert.equal(ships.length, 2 * 2 * P.berths.length);
  for (const e of ships) {
    const [, code, name] = e.unit.match(/^(\w{3,4}) \d{3}E · (.+)$/);
    assert.ok(P.berths.some((b) => b.ships.some((s) => s.vessel === name && s.code === code)));
  }
});

test("El buque actual es el amarrado y siempre hay contenedores que seguir", () => {
  for (const { l, c, berth } of lanes)
    for (let t = 0; t < 2 * P.period; t += 7) {
      const moored = shipsAt(P, berth, t).find((s) => s.state === "moored");
      if (moored) assert.equal(currentCall(P, berth, t), moored.call);
      const list = laneCargo(P, { ...l, crane: c, loading: c.loading }, t);
      assert.ok(list.length >= 5, `sin contenedores en ${t}`);
      assert.equal(new Set(list.map(([k]) => k)).size, list.length);
    }
});

test("Fuera de la escala no hay orden de trabajo", () => {
  const { calls } = lanes[0].l;
  assert.ok(jobAt(calls.first, false, calls));
  assert.equal(jobAt(calls.first + 5, false, calls), undefined);
});
