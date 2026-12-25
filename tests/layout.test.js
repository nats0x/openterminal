import assert from "node:assert/strict";
import test from "node:test";
import {
  bestColumns,
  key,
  limits,
  maxCranes,
  planLink,
  preset,
  repair,
  sharedPlan,
  terminal,
  validate,
} from "../src/model/layout.js";
import { bodyPoints, craneTrucks, dispatch, stationTrucks } from "../src/model/traffic.js";

function plan(quay, bands, road = 16, rest = {}) {
  const p = Object.assign(preset(), { quay, bands, road }, rest);
  p.cols = Array(bestColumns(p)).fill(1);
  return validate(repair(p));
}
function busiest() {
  const p = plan(1600, 12);
  p.ships = Array.from({ length: 4 }, (_, i) => ({
    name: `Buque ${i + 1}`,
    length: 300,
    x: -600 + i * 400,
    line: i,
    cranes: Array.from({ length: 5 }, (_, k) => ({ on: true, loading: k % 2 === 1 })),
  }));
  return validate(repair(p));
}
const cases = {
  plantilla: () => preset(),
  mínima: () => plan(limits.quay[0], limits.bands[0]),
  "mínima con calle ancha": () => plan(200, 2, limits.road[1]),
  "corta con dos filas": () => plan(310, 2),
  mediana: () => plan(400, 4, limits.road[0]),
  máxima: () => plan(limits.quay[1], limits.bands[1]),
  "máxima con 20 STS": busiest,
  "puerta lateral": () => plan(620, 6, 14, { gate: { x: -250, lanes: 4 } }),
};

// Distance between the centre lines of two trucks, which are 2.5 m wide.
function gap(a, b) {
  let least = Infinity;
  if (Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3]) > 40) return least;
  for (let i = 0; i < 8; i += 2)
    for (let j = 0; j < 8; j += 2)
      least = Math.min(least, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1]));
  return least;
}

for (const [name, make] of Object.entries(cases))
  test(`Terminal ${name}: todos los equipos trabajan y ningún camión se toca`, () => {
    const G = terminal(make()),
      { cranes, stations } = dispatch(G);
    G.cranes.forEach((c, i) => {
      assert.equal(Boolean(cranes[i]), c.on, `STS ${i + 1}`);
    });
    assert.ok(stations.length > 0, "la puerta no tiene camiones");
    for (let t = 1000; t < 1300; t += 1.7) {
      const trucks = [
        ...cranes.filter(Boolean).flatMap((l) => craneTrucks(l, t)),
        ...stations.flatMap((s) => stationTrucks(s, t).map((v) => v.pose)),
      ].map(bodyPoints);
      for (let i = 0; i < trucks.length; i++)
        for (let j = i + 1; j < trucks.length; j++)
          assert.ok(gap(trucks[i], trucks[j]) > 3.5, `camiones ${i} y ${j} en ${t}`);
    }
  });

test("Un plano disparatado se repara y queda dentro de los límites", () => {
  let seed = 7;
  const random = (a, b) => {
    seed = (seed * 16807) % 2147483647;
    return a + (seed / 2147483647) * (b - a);
  };
  for (let i = 0; i < 400; i++) {
    const p = preset();
    p.quay = Math.round(random(-5000, 1e6));
    p.bands = Math.round(random(-3, 90));
    p.road = Math.round(random(...limits.road));
    p.cols = Array.from({ length: Math.ceil(random(0, 30)) }, () => random(0.001, 50));
    p.gate = { x: Math.round(random(-9999, 9999)), lanes: Math.round(random(1, 4)) };
    for (const s of p.ships) {
      s.x = Math.round(random(-9999, 9999));
      s.length = Math.round(random(1, 4000));
    }
    validate(repair(p));
    terminal(p);
  }
});

test("Un buque con nombre de bloque no impide añadir filas", () => {
  const p = preset();
  p.ships[0].name = "D01";
  p.bands = 8;
  validate(repair(p));
});

test("Lo que no es un plano se rechaza", () => {
  for (const p of [null, "hola", [], {}, { ...preset(), blocks: [null] }])
    assert.throws(() => validate(p), /Formato de plano incorrecto/);
});
// What a plan from a file or a link may bring, and what the user reads about it
for (const [what, spoil, text] of [
  ["con un lado que no se entiende", (p) => (p.side = "sí"), /Formato de plano incorrecto/],
  ["de muelle infinito", (p) => (p.quay = Infinity), /El muelle debe medir/],
  ["de muelle negativo", (p) => (p.quay = -40), /El muelle debe medir/],
  ["con filas de más", (p) => (p.bands = 99), /filas de bloques/],
  ["con calles anchísimas", (p) => (p.road = 99), /Ancho de calle/],
  ["con columnas de más", (p) => (p.cols = Array(7).fill(1)), /Número de columnas/],
  ["con un bloque estrecho", (p) => (p.cols = [1, 9, 9]), /Cada bloque debe medir/],
  ["con la puerta fuera", (p) => (p.gate.x = 5000), /La puerta no cabe/],
  ["sin buques", (p) => (p.ships = []), /entre uno y ocho buques/],
  ["con un buque de un kilómetro", (p) => (p.ships[0].length = 1000), /Revisa la eslora/],
  ["con grúas de más", (p) => p.ships[0].cranes.push(...p.ships[0].cranes), /Demasiadas STS/],
  ["con una grúa a medias", (p) => (p.ships[0].cranes[0].on = "sí"), /Estado de equipo/],
  ["con dos buques encimados", (p) => (p.ships[1].x = p.ships[0].x), /no caben en el muelle/],
  [
    "con todas las grúas paradas",
    (p) => p.ships.flatMap((s) => s.cranes).forEach((c) => (c.on = false)),
    /al menos una STS/,
  ],
  ["con un bloque de menos", (p) => p.blocks.pop(), /número de bloques no coincide/],
  ["con un bloque de 30 alturas", (p) => (p.blocks[0].tiers = 30), /bloque no válido/],
  ["con dos bloques en el mismo sitio", (p) => (p.blocks[1].col = p.blocks[0].col), /solapar/],
  ["con dos nombres iguales", (p) => (p.blocks[1].name = p.ships[0].name), /duplicado/],
  [
    "sin bloques de contenedores",
    (p) => p.blocks.forEach((b) => (b.use = "apron")),
    /un bloque de contenedores por STS/,
  ],
  ["con vías de más", (p) => (p.rail = 9), /Elige entre 0 y 3 vías/],
  [
    "con un tren que no cabe",
    (p) => (repair(Object.assign(p, { quay: 200, rail: 0 })).rail = 1),
    /No queda sitio para el tren/,
  ],
])
  test(`Rechaza un plano ${what}`, () => {
    const p = preset();
    spoil(p);
    assert.throws(() => validate(p), text);
  });

test("Cada bloque de contenedores cabe entre calles y las STS no se pisan", () => {
  for (const make of Object.values(cases)) {
    const G = terminal(make());
    for (const b of G.blocks) assert.ok(b.x1 - b.x0 > 0 && b.bays.length > 0, b.name);
    for (const s of G.berths) {
      assert.ok(s.columns.length <= maxCranes(s.length));
      s.columns.forEach((c, k) => {
        if (k) assert.ok(Math.abs(c - s.columns[k - 1]) * 12.8 >= 24);
      });
    }
  }
});

test("Los planos de la versión anterior conservan nombres y sentido de las STS", () => {
  const old = {
    version: 2,
    road: 15,
    quays: [{ name: "Norte", loading: true, on: true }],
    yards: [{ name: "Reefers" }],
  };
  const p = validate(old);
  assert.equal(p.road, 15);
  assert.equal(p.ships[0].cranes[0].loading, true);
  assert.deepEqual(p.blocks.filter((b) => ["Norte", "Reefers"].includes(b.name)).length, 2);
});

test("Un plano viaja en la dirección y uno dañado se ignora", () => {
  const plan = preset();
  plan.quay = 900;
  repair(plan);
  assert.deepEqual(sharedPlan(planLink(plan)), plan);
  for (const bad of ["", "#otro", "#plano=%7B", "#plano=%", planLink({ ...plan, bands: 99 })])
    assert.equal(sharedPlan(bad), null);
});

test("Un plano guardado que no vale se dice, y con el almacén bloqueado no", async (t) => {
  const own = Object.getOwnPropertyDescriptor(globalThis, "localStorage"),
    open = async (get, common) => {
      Object.defineProperty(globalThis, "localStorage", { configurable: true, get });
      const layout = await import(`../src/model/layout.js?${Math.random()}`);
      return [layout.readLayout(common), layout.refused];
    },
    keeping = (value) => () => ({
      getItem: (k) => (k === key ? value : null),
    });
  t.after(() => {
    if (own) Object.defineProperty(globalThis, "localStorage", own);
    else delete globalThis.localStorage;
  });
  const [seen, why] = await open(keeping(JSON.stringify({ ...preset(), quay: 5 })));
  assert.deepEqual(seen, preset());
  assert.match(why, /./);
  const blocked = () => {
    throw Error("SecurityError");
  };
  assert.deepEqual(await open(blocked, plan(900, 6)), [plan(900, 6), ""]);
  // A damaged one does not hide the one of the version before.
  const older = () => ({
    getItem: (k) => (k === key ? "{" : JSON.stringify(plan(900, 6))),
  });
  assert.deepEqual(await open(older), [plan(900, 6), ""]);
});
