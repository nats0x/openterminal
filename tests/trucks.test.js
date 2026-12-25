import assert from "node:assert/strict";
import test from "node:test";
import { bestColumns, preset, repair, terminal, validate } from "../src/model/layout.js";
import {
  axles,
  bodyPoints,
  craneTrucks,
  dispatch,
  kingpin,
  stationTrucks,
} from "../src/model/traffic.js";

const template = (road) => terminal(validate(repair(Object.assign(preset(), { road }))));
// One truck of each route: its pose at any second, how long it lasts and its trailer.
const routes = ({ cranes, stations }) => [
  ...cranes.filter(Boolean).map((l) => ({ at: l.at, total: l.trucks * 150, axle: axles.terminal })),
  ...stations.map((s) => ({ at: s.at, total: s.total, axle: axles.road })),
];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Point u metres ahead of the kingpin along a heading, v metres to one side.
const from = (x, z, a, u, v = 0) => [
  x - u * Math.cos(a) - v * Math.sin(a),
  z + u * Math.sin(a) - v * Math.cos(a),
];
// Distance between the centre lines of two trucks, which are 2.5 m wide.
function gap(a, b) {
  let least = Infinity;
  if (Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]) > 40) return least;
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      least = Math.min(least, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]));
  return least;
}
const pin = (p) => from(p.x, p.z, p.angle, kingpin);

test("Las ruedas ruedan: ni el eje del remolque ni el de la cabeza se mueven de lado", () => {
  for (const { at, total, axle } of routes(dispatch(template(16)))) {
    let last = at(0);
    for (let t = 0.1; t < total; t += 0.1) {
      const p = at(t);
      for (const [a, b, h] of [
        [
          from(...pin(last), last.angle, -axle),
          from(...pin(p), p.angle, -axle),
          (last.angle + p.angle) / 2,
        ],
        [
          pin(last),
          pin(p),
          last.angle + last.hitch + wrap(p.angle + p.hitch - last.angle - last.hitch) / 2,
        ],
      ]) {
        // Skip the instant in which an angle goes round from -π to π.
        if (Math.abs(last.angle - p.angle) > 3) continue;
        const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
        assert.ok(Math.abs(dx * Math.sin(h) + dz * Math.cos(h)) < 0.02, `${t} s`);
      }
      last = p;
    }
  }
});

test("El volante gira sin saltos y dentro de lo que gira un camión", () => {
  for (const { at, total } of routes(dispatch(template(16)))) {
    let last = at(0);
    for (let t = 0.1; t < total; t += 0.1) {
      const p = at(t);
      assert.ok(Math.abs(p.steer - last.steer) < 0.06, `${t} s: ${last.steer} → ${p.steer}`);
      assert.ok(Math.abs(p.steer) < 0.75 && Math.abs(p.hitch) < 1.2, `${p.steer} ${p.hitch}`);
      last = p;
    }
  }
});

test("Las ruedas delanteras giran hacia donde va la cabeza", () => {
  for (const { at, total } of routes(dispatch(template(16)))) {
    let turns = 0;
    for (let t = 0.5; t < total; t += 0.5) {
      const [a, b] = [at(t - 0.25), at(t + 0.25)],
        turned = wrap(b.angle + b.hitch - a.angle - a.hitch),
        { steer } = at(t);
      if (Math.abs(turned) < 0.02 || Math.abs(steer) < 0.05) continue;
      turns++;
      assert.equal(Math.sign(steer), Math.sign(turned), `${t} s: ${steer} y ${turned}`);
    }
    assert.ok(turns > 5, `${turns} giros`);
  }
});

test("El remolque llega recto a cada parada", () => {
  for (const road of [12, 14, 17])
    for (const { at, total } of routes(dispatch(template(road)))) {
      let stops = 0;
      for (let t = 1; t < total; t++) {
        const p = at(t),
          q = at(t - 0.5);
        if (p.x !== q.x || p.z !== q.z) continue;
        stops++;
        assert.ok(Math.abs(p.hitch) < 1e-6 && Math.abs(p.steer) < 0.01);
        assert.ok(Math.abs(Math.sin(p.angle) * Math.cos(p.angle)) < 1e-6);
      }
      assert.ok(stops > 0);
    }
});

test("Ningún camión pisa un bordillo ni invade el carril contrario", () => {
  const spare = 0.15; // the narrowest road leaves no margin at all
  for (const road of [12, 13, 15, 17]) {
    const G = template(road),
      h = road / 2,
      near = (v, list) => list.some((w) => Math.abs(v - w) < h + spare);
    const lanes = G.rows.map((r) => r.lane);
    for (const { at, total } of routes(dispatch(G)))
      for (let t = 0; t < total; t += 0.5) {
        const p = at(t),
          [kx, kz] = pin(p),
          cab = p.angle + p.hitch;
        if (Math.abs(p.hitch) < 0.002) continue;
        for (const v of [-1.25, 1.25])
          for (const [x, z, a] of [
            ...[4.3, 2, -0.5].map((u) => [...from(kx, kz, cab, u, v), cab]),
            ...[0, -4, -8, -11].map((u) => [...from(kx, kz, p.angle, u, v), p.angle]),
          ]) {
            // Inside the yard, away from the crossings. In its lane once it is in line with it.
            const across = near(x, G.aisles),
              along = near(z, G.roadsZ);
            if (x < G.aisles[0] - h || x > G.aisles.at(-1) + h) continue;
            if (z > G.roadsZ[0] + h || z < G.rear - h || (across && along)) continue;
            const where = `calle de ${road} m, ${t} s: ${x.toFixed(1)}, ${z.toFixed(1)}`;
            const mouth = lanes.some((l) => Math.abs(z - l) < 9);
            if (across && !mouth) {
              const mid = G.aisles.find((w) => Math.abs(x - w) < h + spare);
              if (Math.abs(Math.sin(a)) > 0.5) assert.ok((x - mid) * Math.sin(a) < spare, where);
            } else if (along) {
              if (z < G.rear + h && Math.abs(x - G.gate.x) < road) continue;
              const mid = G.roadsZ.find((w) => Math.abs(z - w) < h + spare);
              if (Math.abs(Math.cos(a)) > 0.5) assert.ok((z - mid) * Math.cos(a) < spare, where);
            } else if (!across) {
              // On a block: only its lane, or the 9 m in front of it.
              const edge = Math.min(...G.aisles.map((w) => Math.abs(x - w) - h)),
                kerb = Math.min(...G.roadsZ.map((w) => Math.abs(z - w) - h)),
                corner = edge < 7 && kerb < 7 && Math.hypot(7 - edge, 7 - kerb) > 7;
              const lane = lanes.some((l) => Math.abs(z - l) < (edge < 9 ? 9 : 4.6));
              assert.ok(lane || corner || Math.min(edge, kerb) < spare, where);
            }
          }
      }
  }
});

test("En planos variados los camiones no se tocan y sirven a sus grúas", () => {
  let seed = 7;
  const pick = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + (seed % (b - a + 1));
  };
  for (let k = 0; k < 16; k++) {
    const plan = Object.assign(preset(), {
      quay: pick(20, 120) * 10,
      bands: pick(2, 9),
      road: pick(12, 17),
      queue: pick(0, 3),
      rail: pick(0, 2),
      gate: { x: pick(-400, 400), lanes: pick(1, 4) },
    });
    plan.cols = Array(bestColumns(plan)).fill(1);
    const G = terminal(validate(repair(plan))),
      { cranes, stations } = dispatch(G);
    assert.ok(cranes.filter(Boolean).length >= G.cranes.filter((c) => c.on).length - 1);
    assert.ok(stations.length > 0);
    for (let t = 0; t < 300; t += 1.25) {
      const all = [
        ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      ].map(bodyPoints);
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1)) assert.ok(gap(a, b) > 3.5, `plano ${k}, ${t} s`);
    }
  }
});
