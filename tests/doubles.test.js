import assert from "node:assert/strict";
import { test } from "node:test";
import * as T from "three";
import { portCalls } from "../src/model/calls.js";
import { movements } from "../src/model/history.ts";
import {
  bestColumns,
  draw,
  planLink,
  preset,
  repair,
  sharedPlan,
  terminal,
  validate,
} from "../src/model/layout.js";
import { place } from "../src/model/motion.js";
import { cargoAt, cycleSeconds, splitAt, turnsOf } from "../src/model/sim.js";
import {
  axles,
  bodies,
  clearance,
  coupled,
  craneTrucks,
  dispatch,
  doubleNotes,
  hook,
  kingpin,
  stationTrucks,
  trailerOf,
} from "../src/model/traffic.js";
import { fleet } from "../src/scene/yard.js";
import { aboard } from "./outlines.js";

const template = (changes) => terminal(validate(repair(Object.assign(preset(), changes))));
const both = { double: true, duo: true },
  G = template(both),
  traffic = dispatch(G);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Point u metres ahead of the centre of a trailer, v metres to one side
const from = (p, u, v = 0, a = p.angle) => [
  p.x - u * Math.cos(a) - v * Math.sin(a),
  p.z + u * Math.sin(a) - v * Math.cos(a),
];
const doubles = ({ cranes, stations }) => [
  ...cranes
    .filter((l) => l?.boxes === 2)
    .map((l) => ({ at: l.at, total: l.trucks * 300, axle: axles.terminal })),
  ...stations
    .filter((s) => s.boxes === 2 && !s.loose)
    .map((s) => ({ at: s.at, total: s.total, axle: axles.road })),
];

test("El plano guarda los dobles y los planos de antes siguen siendo sencillos", () => {
  const old = preset();
  assert.ok(!("double" in old) && !("duo" in old));
  const { cranes, stations } = dispatch(terminal(validate(old)));
  assert.ok([...cranes, ...stations].every((l) => l.boxes === 1 || l.loose));
  const plan = { ...preset(), ...both };
  assert.deepEqual(sharedPlan(planLink(plan)), plan);
  assert.equal(sharedPlan(planLink({ ...plan, duo: "sí" })), null);
});

test("En la plantilla caben en todas las STS del Muelle 1 y en parte de los de calle", () => {
  // The road of Muelle 2 is too narrow.
  for (const [i, c] of G.cranes.entries())
    assert.equal(traffic.cranes[i].boxes, c.ship.frame.angle ? 1 : 2);
  const duos = traffic.stations.filter((s) => s.boxes === 2 && !s.loose).length;
  assert.ok(duos > 0 && duos < traffic.stations.length / 2, `${duos}`);
  const solo = dispatch(template({}));
  assert.equal(traffic.stations.length, solo.stations.length);
});

test("Ningún eje de un doble resbala y el dolly no se suelta del primer remolque", () => {
  for (const { at, total, axle } of doubles(traffic)) {
    let last = at(0);
    for (let t = 0.1; t < total; t += 0.1) {
      const p = at(t);
      const wheels = (q) => [
        [from(q, kingpin - axle), q.angle],
        [from(q.rear, kingpin - axle), q.rear.angle],
        [from(q, kingpin), q.angle + q.hitch],
        [from(q.rear, kingpin), q.rear.angle + q.rear.hitch],
      ];
      const now = wheels(p);
      for (const [i, [a, h]] of wheels(last).entries()) {
        const [b, k] = now[i],
          m = h + wrap(k - h) / 2;
        assert.ok(
          Math.abs((b[0] - a[0]) * Math.sin(m) + (b[1] - a[1]) * Math.cos(m)) < 0.02,
          `eje ${i} en ${t.toFixed(1)}`,
        );
      }
      const pin = from(p.rear, kingpin),
        dolly = p.rear.angle + p.rear.hitch,
        bar = coupled - kingpin - hook,
        eye = [pin[0] - bar * Math.cos(dolly), pin[1] + bar * Math.sin(dolly)],
        tail = from(p, -hook);
      assert.ok(Math.hypot(eye[0] - tail[0], eye[1] - tail[1]) < 0.05, `enganche en ${t}`);
      assert.ok(
        Math.abs(p.steer) < 0.75 && Math.abs(p.hitch) < 1.2 && Math.abs(p.rear.hitch) < 1.2,
      );
      last = p;
    }
  }
});

test("Cada contenedor pasa por su plataforma sin saltos, en carga y en descarga", () => {
  G.cranes.forEach((c, i) => {
    const lane = traffic.cranes[i];
    for (const cycle of [0, 1, 2, 3, -1, 6, 6.5, 7, 7.5]) {
      if (cycle % 1 && !splitAt(lane, cycle)) continue;
      let before = null;
      const start = Math.floor(cycle) * cycleSeconds - lane.phase;
      for (let t = start; t < start + lane.delay + 2 * cycleSeconds; t += 0.05) {
        const m = cargoAt(t, lane, c, cycle);
        const p =
          m.where === "truck"
            ? aboard(m, trailerOf(lane, craneTrucks(lane, t), cycle))
            : m.where === "ship" || m.where === "sts"
              ? place(c.ship.frame, m.x, m.z)
              : m;
        if (before) {
          const far = Math.hypot(p.x - before.x, p.z - before.z);
          assert.ok(far < 1, `STS ${i + 1}, ciclo ${cycle}: ${far.toFixed(1)} m, ${m.where}`);
        }
        before = p;
      }
    }
  });
});

test("Las STS mueven lo mismo y el histórico cuadra contenedor a contenedor", () => {
  const log = (changes) => {
    const site = template(changes),
      port = portCalls(site, dispatch(site));
    // Long enough to see ships leave and others come
    return movements(site, port.traffic, 0, 24 * 3600, port);
  };
  const one = log({}),
    two = log(both);
  // Containers, because not all the cranes take two of 20 ft at once. The clocks of the two terminals
  // are some seconds apart, so one of the first or last minutes may be only in one of them.
  const quay = (l, edge) =>
    l
      .filter((e) => ["Descarga", "Carga"].includes(e.kind))
      .filter((e) => e.t >= edge && e.t < 24 * 3600 - edge)
      .flatMap((e) => e.unit.split(" + ").map((unit) => `${e.kind} ${unit}`));
  for (const [a, b] of [
    [one, two],
    [two, one],
  ]) {
    const others = new Set(quay(b, 0)),
      own = quay(a, 600);
    assert.ok(own.length > 1000);
    assert.deepEqual(
      own.filter((unit) => !others.has(unit)),
      [],
    );
  }
  // Each container appears once in every step, and in order.
  const steps = new Map();
  for (const e of two) {
    if (!["Descarga", "Carga", "Patio", "Puerta"].includes(e.kind) || / vacío$/.test(e.text))
      continue;
    for (const unit of e.unit.split(" + ")) {
      const list = steps.get(unit) || [];
      assert.ok(!list.includes(e.text), `${unit}: ${e.text} dos veces`);
      list.push(e.text);
      steps.set(unit, list);
    }
  }
  const whole = [
    "Descargado al camión>Apilado en bloque",
    "Sale del bloque>Estibado a bordo",
    ...["camión", "dúo tráiler"].map(
      (name) => `Entra ${name}>Apilado en bloque>Sale del bloque>Sale ${name}`,
    ),
  ];
  const seen = new Set();
  for (const [unit, list] of steps) {
    const path = list.join(">");
    // One that is not whole begins before the window or goes on after it.
    assert.ok(
      whole.some((w) => w.includes(path)),
      `${unit}: ${path}`,
    );
    if (whole.includes(path)) seen.add(path);
  }
  assert.equal(seen.size, whole.length);
  const gate = (text) => two.filter((e) => e.text === text).length;
  // Of five doubles, two leave empty, two come empty and one leaves a container and takes another.
  const [comes, leaves, out, back] = ["Entra %", "Sale %", "Sale % vacío", "Entra % vacío"].map(
    (text) => gate(text.replace("%", "dúo tráiler")),
  );
  assert.ok(comes > 100 && Math.abs(comes - leaves) <= 30, `${comes} y ${leaves}`);
  assert.ok(Math.abs(out - back) <= 12 && Math.abs(2 * comes - 5 * out) <= 60, `${out} y ${back}`);
});

test("El dúo tráiler deja cada contenedor parado bajo la RTG cuando esta lo coge", () => {
  for (const s of traffic.stations.filter((v) => v.boxes === 2 && !v.loose))
    for (const [k, x] of [
      [0, 0],
      [1, s.period],
    ])
      for (const e of [x + 11, x + 14]) {
        const p = s.at(e - s.start),
          q = k ? p.rear : p;
        assert.ok(Math.hypot(q.x - s.block.x, q.z - s.block.lane) < 0.01, `${k} en ${e}`);
        assert.ok(Math.abs(Math.sin(q.angle)) < 1e-3);
      }
});

test("Con calles de 16 y 17 m las ruedas del doble no pisan el bordillo ni los bloques", () => {
  const spare = 0.3; // one wheel over the edge line at the mouth of a block
  for (const road of [16, 17]) {
    const site = template({ ...both, road }),
      h = road / 2,
      lanes = site.rows.map((r) => r.lane);
    for (const { at, total, axle } of doubles(dispatch(site)))
      for (let t = 0; t < total; t += 0.5) {
        const p = at(t);
        for (const [q, u, a] of [
          [p, kingpin, p.angle + p.hitch],
          [p, kingpin - axle, p.angle],
          [p.rear, kingpin, p.rear.angle + p.rear.hitch],
          [p.rear, kingpin - axle, p.rear.angle],
        ])
          for (const v of [-1.25, 1.25]) {
            const [cx, cz] = from(q, u),
              x = cx - v * Math.sin(a),
              z = cz - v * Math.cos(a);
            if (z > site.roadsZ[0] + h || z < site.rear - h) continue;
            const across = Math.min(...site.aisles.map((w) => Math.abs(x - w))) - h,
              along = Math.min(...site.roadsZ.map((w) => Math.abs(z - w))) - h,
              lane = Math.min(...lanes.map((w) => Math.abs(z - w)));
            const ok =
              Math.min(across, along) < spare ||
              (across < 7 && along < 7 && Math.hypot(7 - across, 7 - along) > 7) ||
              lane < (across < 9 ? 9 : 4.6);
            assert.ok(ok, `calle de ${road} m, ${t} s: ${x.toFixed(1)}, ${z.toFixed(1)}`);
          }
      }
  }
});

test("Si no caben se quedan en sencillo y se dice el motivo", () => {
  for (const road of [13, 14, 15]) {
    const site = template({ ...both, road }),
      plan = dispatch(site);
    assert.equal(doubles(plan).length, 0);
    assert.match(doubleNotes(site, plan).join(" "), /calles de 16 m o más/);
  }
  const narrow = template({ ...both, quay: 620, cols: [1, 1, 1, 1, 1] }),
    plan = dispatch(narrow);
  assert.equal(doubles(plan).length, 0);
  assert.match(
    doubleNotes(narrow, plan).join(" "),
    /0 de 8 STS.*4: bloque de menos de 104 m.*1: bloque de menos de 113 m/,
  );
  const drawn = (w, cargo) => {
    const p = draw(validate(repair(Object.assign(preset(), both))));
    for (const b of p.blocks) Object.assign(b, { w, cargo });
    const site = terminal(p);
    return doubleNotes(site, dispatch(site)).join(" ");
  };
  assert.match(drawn(103), /bloque de menos de 104 m/);
  assert.doesNotMatch(drawn(104), /bloque de menos/, "el largo que se pide es el que hace falta");
  // The racks of the reefers take room.
  assert.match(drawn(112, "reefer"), /bloque de menos de 113 m/);
  assert.doesNotMatch(drawn(113, "reefer"), /bloque de menos/);
  assert.match(
    doubleNotes(G, traffic).join(" "),
    /^Doble remolque en 5 de 8 STS\. En sencillo, 3: .*Muelle 2 .*\. Dúo tráiler en/,
  );
  assert.deepEqual(doubleNotes(template({}), traffic), []);
});

test("En planos variados los dobles no se tocan con nadie ni paran una STS", () => {
  let seed = 11;
  const pick = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + (seed % (b - a + 1));
  };
  let found = 0;
  for (let k = 0; k < 8; k++) {
    const plan = Object.assign(preset(), both, {
      quay: pick(40, 120) * 10,
      bands: pick(2, 8),
      road: pick(16, 17),
      queue: pick(0, 3),
      rail: pick(0, 2),
      gate: { x: pick(-400, 400), lanes: pick(1, 4) },
    });
    plan.cols = Array(bestColumns(plan)).fill(1);
    const site = terminal(validate(repair(plan))),
      { cranes, stations } = dispatch(site),
      solo = dispatch({ ...site, plan: { ...site.plan, double: false, duo: false } });
    assert.ok(cranes.filter(Boolean).length >= solo.cranes.filter(Boolean).length);
    found += doubles({ cranes, stations }).length;
    for (let t = 0; t < 600; t += 1.25) {
      const all = [
        ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      ].map(bodies);
      for (const [i, a] of all.entries())
        for (const b of all.slice(i + 1))
          for (const p of a)
            for (const q of b) {
              if (Math.abs(p[2] - q[2]) + Math.abs(p[3] - q[3]) > 40) continue;
              for (let m = 0; m < 8; m += 2)
                for (let n = 0; n < 8; n += 2)
                  assert.ok(
                    Math.hypot(p[m] - q[n], p[m + 1] - q[n + 1]) > clearance - 1,
                    `plano ${k}, ${t} s`,
                  );
            }
    }
  }
  assert.ok(found > 10, `${found}`);
});

test("El doble se dibuja con dos remolques y un dolly bajo el segundo", () => {
  const geometry = new T.BoxGeometry(),
    dolly = new T.BoxGeometry(),
    material = new T.MeshBasicMaterial(),
    scene = new T.Scene(),
    kind = { cabs: [{ body: geometry }], trailers: [{ geometry }] };
  const trucks = fleet({
    scene,
    tinted: material,
    terminal: kind,
    road: kind,
    steered: geometry,
    dolly,
    count: 4,
  });
  const p = traffic.cranes[0].at(20);
  trucks.set(trucks.add({ lane: 0 }, 0xffffff), p);
  trucks.set(trucks.add({ lane: 1 }, 0xffffff, false, true), p);
  const at = (mesh, i) => {
    const m = new T.Matrix4();
    mesh.getMatrixAt(i, m);
    return [m.elements[12], m.elements[14]];
  };
  const carts = trucks.meshes[1],
    [low] = scene.children.filter((m) => m.geometry === dolly);
  assert.equal(carts.count, 3);
  assert.equal(low.count, 1);
  for (const [got, want] of [
    [at(carts, 2), [p.rear.x, p.rear.z]],
    [at(low, 0), from(p.rear, kingpin)],
  ])
    assert.ok(Math.hypot(got[0] - want[0], got[1] - want[1]) < 1e-3);
});

test("Con los bloques muy lejos se queda en camiones sencillos", () => {
  // The yard is a kilometre from the water, in the corner that is furthest from the ship.
  const deep = 1000,
    p = Object.assign(preset(), { quay: 1600, bands: 12, side: false, rail: 0 });
  p.cols = Array(bestColumns(p)).fill(1);
  p.gate = { x: 300, lanes: 2 };
  const cranes = [{ on: true, loading: false }];
  p.ships = [{ name: "Lejano", length: 250, x: -600, line: 0, cranes }];
  const d = structuredClone(draw(repair(p))),
    xs = d.roads.flatMap((r) => r.x ?? []).sort((a, b) => a - b),
    [first, near, last] = [xs[0], xs.at(-2), xs.at(-1)],
    width = 16;
  d.double = true;
  d.roads = [first, near, last].map((x) => ({ x, from: -deep, to: -26, width }));
  d.roads.push({ z: -deep, from: first, to: last, width });
  d.blocks = [0, 1].map((k) => ({
    name: `L0${k + 1}`,
    x: (near + last) / 2,
    z: 25.65 - deep + k * 33.3,
    w: last - near - width - 18,
    rows: 5,
    tiers: 4,
    dir: 1,
    turn: 0,
    mode: "manual",
  }));
  d.gate = { x: 300, z: -deep - 93, lanes: 2 };
  const [lane] = dispatch(terminal(validate(d))).cranes;
  assert.ok(turnsOf(lane) <= 6, `${lane.trucks} camiones de ${lane.boxes}`);
});
