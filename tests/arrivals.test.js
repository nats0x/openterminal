import assert from "node:assert/strict";
import test from "node:test";
import { match, readShips } from "../src/model/ais.js";
import {
  alongside,
  away,
  distance,
  drift,
  pair,
  remember,
  sort,
  status,
  tardy,
} from "../src/model/arrivals.js";
import { knot, locate, quaySite, readEnds } from "../src/model/site.js";

const near = (a, b, d = 1) => assert.ok(Math.abs(a - b) <= d, `${a} no es ${b}`),
  now = 1797937740; // 22-12-2026 11:09 UTC

// Vuosaari, the container port of Helsinki. Saved from Digitraffic (CC BY 4.0).
const ends = readEnds("60.2111324, 25.1941971; 60.2159992, 25.1859245"),
  site = quaySite(ends),
  half = site.length / 2,
  point = (mmsi, lon, lat, heading, more = {}) => ({
    mmsi,
    type: "Feature",
    geometry: { type: "Point", coordinates: [lon, lat] },
    properties: {
      mmsi,
      sog: 0,
      cog: 139,
      navStat: 5,
      heading,
      timestamp: 19,
      timestampExternal: (now - 60) * 1000,
      ...more,
    },
  }),
  size = (a, b, c, d) => ({
    referencePointA: a,
    referencePointB: b,
    referencePointC: c,
    referencePointD: d,
  });
const seen = {
  marburg: [point(305978000, 25.188508, 60.214512, 139), size(148, 10, 10, 14)],
  pampero: [point(228492900, 25.188112, 60.214982, 140), size(11, 137, 10, 17)],
  elbstrom: [point(255805577, 25.192195, 60.212397, 139), size(131, 9, 12, 11)],
  tide: [point(1, 25.18806, 60.216718, 140), size(111, 7, 9, 9)],
};
const hull = ([place, sizes]) => {
  const [a] = readShips({ features: [place] }, now),
    [b] = readShips([{ mmsi: a.mmsi, name: "X", ...sizes }], now);
  return locate({ ...b, ...a }, site);
};

test("El muelle sale de sus dos extremos, con el agua hacia Z positiva", () => {
  near(site.length, 708);
  const [left, right] = ends.map(([lat, lon]) => site.local(lat, lon));
  near(left.x, -half);
  near(right.x, half);
  near(left.z, 0, 0.1);
  // The water of this quay is to the north-east.
  assert.ok(site.local(60.217, 25.196).z > 0);
  near(site.course(319.8).x, 1, 0.01);
  assert.throws(() => readEnds("60.21, 25.19"), /dos extremos/);
  assert.throws(() => readEnds("60.21, 25.19; 60.21, 25.19"), /hay 0 m/);
  assert.throws(() => readEnds("60.21, 25.19; 60.26, 25.19"), /hay 5560 m/);
  assert.throws(() => readEnds("90.21, 25.19; 90.215, 25.19"), /dos extremos/);
  // A ship on the other side of the 180th meridian
  near(quaySite(readEnds("0, 179.98; 0, 179.99")).local(0, -179.995).x, 2224);
});

test("Los barcos reales de Vuosaari caen junto a su muelle y no se pisan", () => {
  const [marburg, pampero, elbstrom, tide] = Object.values(seen).map(hull);
  for (const h of [marburg, pampero, elbstrom]) {
    assert.ok(alongside(h, half));
    near(h.z, h.beam / 2, 12);
  }
  assert.deepEqual([marburg.length, marburg.beam], [158, 24]);
  // Bow to the south-east, which is the left of the quay.
  near(Math.cos(marburg.angle), -1, 0.01);
  near(marburg.x, 67, 3);
  near(pampero.x, 253, 3);
  near(elbstrom.x, -236, 3);
  assert.ok(pampero.x - 74 > marburg.x + 79 && marburg.x - 79 > elbstrom.x + 70);
  // Another quay, on the other side of the dock.
  assert.ok(!alongside(tide, half) && tide.z > 130);
});

test("El casco se coloca desde la antena, a proa, a popa y a cada banda", () => {
  const plain = quaySite([
      [0, -0.005],
      [0, 0.005],
    ]),
    ship = { mmsi: 1, lat: -0.01, lon: 0, heading: 90, speed: 0, a: 150, b: 50, c: 10, d: 30 },
    h = locate(ship, plain);
  // The quay looks south, and so does Z. Heading east: bow to +X and starboard to the water.
  near(h.x, 50, 0.1);
  near(h.z, 1111.9 + 10, 0.5);
  near(h.angle, 0, 0.001);
  const back = locate({ ...ship, heading: 270 }, plain);
  near(back.x, -50, 0.1);
  near(back.z, 1111.9 - 10, 0.5);
  // Position of the antenna not known: the ship stays centred on it.
  near(locate({ ...ship, a: 0, b: 200, c: 0, d: 40 }, plain).x, 0, 0.1);
  assert.equal(locate({ ...ship, heading: undefined }, plain).angle, null);
});

test("La proa y la marcha de un barco real van a donde dicen su rumbo y su compás", () => {
  const plain = quaySite([
      [0, -0.005],
      [0, 0.005],
    ]),
    at = (more) => locate({ mmsi: 1, lat: -0.01, lon: 0, ...more }, plain);
  // The quay looks south. A turn around Y of `angle` takes +X to [cos, -sin].
  for (const [heading, x, z] of [
    [0, 0, -1],
    [53.13, 0.8, -0.6],
    [90, 1, 0],
    [180, 0, 1],
    [233.13, -0.8, 0.6],
  ]) {
    const { angle } = at({ heading, speed: 0, a: 50, b: 50 }),
      moved = at({ course: heading, heading: 90, speed: 10 });
    near(Math.cos(angle), x, 0.001);
    near(-Math.sin(angle), z, 0.001);
    // Ten knots are 5.14 m/s, over the ground and not to where the bow points.
    near(moved.vx, 5.144 * x, 0.01);
    near(moved.vz, 5.144 * z, 0.01);
    near(moved.angle, 0, 0.001);
  }
  // Without a compass its course is the bow, but not while it drifts.
  near(at({ course: 180, speed: 3 }).angle, -Math.PI / 2, 0.001);
  assert.equal(at({ course: 180, speed: 1 }).angle, null);
});

test("Un barco amarrado que no dice su manga queda junto al muelle, y no dentro", () => {
  const plain = quaySite([
      [0, -0.005],
      [0, 0.005],
    ]),
    end = plain.length / 2;
  // Length and beam of the class, with the antenna amidships and the hull 3.5 m from the quay
  for (const [length, beam] of [
    [180, 28.4],
    [400, 58.6],
  ]) {
    const ship = { mmsi: 1, lat: -(3.5 + beam / 2) / 111195, lon: 0, heading: 90, speed: 0 },
      h = locate({ ...ship, a: length / 2, b: length / 2, c: 0, d: 0 }, plain);
    assert.ok(alongside(h, end), `${length} m`);
    near(away(h, end), 3.5, 0.1);
  }
});

test("Un solo lector entiende AIS-catcher, AISHub y Digitraffic", () => {
  const same = { mmsi: 305978000, imo: 9387592, callsign: "V2GK8", name: "MARBURG", a: 148, d: 14 };
  const catcher = {
    count: 1,
    ships: [
      {
        mmsi: 305978000,
        lat: 60.2,
        lon: 25.1,
        heading: 139,
        cog: null,
        speed: 0.1,
        to_bow: 148,
        to_stern: 10,
        to_port: 10,
        to_starboard: 14,
        status: 5,
        imo: 9387592,
        callsign: "V2GK8",
        shipname: "MARBURG",
        last_signal: 12,
        last_position: 40,
      },
    ],
  };
  const hub = [
    { ERROR: false, USERNAME: "x", RECORDS: 1 },
    [
      {
        MMSI: 305978000,
        TIME: "2026-12-22 11:08:20 GMT",
        LONGITUDE: 25.1,
        LATITUDE: 60.2,
        COG: 360,
        SOG: 0.1,
        HEADING: 139,
        NAVSTAT: 5,
        IMO: 9387592,
        NAME: "MARBURG",
        CALLSIGN: "V2GK8",
        A: 148,
        B: 10,
        C: 10,
        D: 14,
      },
    ],
  ];
  for (const json of [catcher, hub]) {
    const [ship] = readShips(json, now);
    for (const [k, v] of Object.entries(same)) assert.equal(ship[k], v, k);
    assert.deepEqual([ship.lat, ship.lon, ship.speed, ship.t], [60.2, 25.1, 0.1, now - 40]);
    assert.ok(!("course" in ship));
  }
  // Not available: heading 511, speed 102.3, no position.
  const [none] = readShips(
    [{ mmsi: 1, heading: 511, sog: 102.3, lat: 91, lon: 181, imo: 0, navStat: 15 }],
    now,
  );
  assert.deepEqual(none, { mmsi: 1 });
  assert.throws(
    () => readShips([{ ERROR: true, ERROR_MESSAGE: "Too frequent requests!" }], now),
    /Too frequent/,
  );
  assert.throws(() => readShips({ hola: 1 }, now), /No se entiende/);
});

test("Una posición sin hora no vale, y una con la hora adelantada cuenta como de ahora", () => {
  const place = { mmsi: 1, lat: 60.2, lon: 25.1 };
  assert.deepEqual(readShips([place], now), []);
  const [ship] = readShips([{ ...place, time: new Date((now + 86400) * 1000).toISOString() }], now);
  assert.equal(ship.t, now);
});

test("Cada escala se cuadra por IMO, MMSI, indicativo o nombre, y con dudas se dice", () => {
  const ships = [
    { mmsi: 305978000, imo: 9387592, callsign: "V2GK8", name: "MARBURG" },
    { mmsi: 255805577, callsign: "CQHB", name: "ELBSTROM" },
    { mmsi: 3, imo: 9344722, name: "NORTE" },
    { mmsi: 4, name: "NORTE" },
  ];
  assert.deepEqual(match({ imo: "9387592", mmsi: "111111111", name: "Otro" }, ships), {
    mmsi: 305978000,
    by: "imo",
  });
  assert.equal(match({ imo: "", mmsi: "255805577", name: "x" }, ships).by, "mmsi");
  assert.equal(match({ imo: "9369007", callsign: "cq-hb", name: "x" }, ships).by, "callsign");
  assert.equal(match({ name: "M/V Marburg" }, ships).by, "name");
  assert.match(match({ name: "Norte" }, ships).doubt, /Hay 2 barcos/);
  assert.match(match({ imo: "9344722", name: "Marburg" }, ships.slice(0, 2)).doubt, /no el IMO/);
  assert.deepEqual(match({ name: "Vala" }, ships), {});
  // AIS only has room for 20 letters.
  const long = [{ mmsi: 5, name: "MSC MEDITERRANEAN SH" }];
  assert.equal(match({ name: "MSC Mediterranean Shipping" }, long).by, "name");
});

test("Un barco con varias escalas va con la más cercana en el tiempo", () => {
  const ships = [{ mmsi: 1, name: "UNO" }],
    call = (id, eta, etd) => ({ id, name: "Uno", eta: now + eta, etd: now + etd }),
    rows = pair(
      [call("ayer", -90000, -80000), call("hoy", -3600, 7200), call("semana", 600000, 700000)],
      ships,
      now,
    );
  assert.deepEqual(
    rows.map((r) => r.ship),
    [null, 1, null],
  );
  assert.deepEqual(
    rows.map((r) => r.next),
    [true, false, true],
  );
});

const base = { x: 0, angle: 0, length: 200, beam: 30, vx: 0, vz: 0, speed: 0, t: now, mmsi: 7 },
  sailing = (z, knots, more = {}) => ({
    ...base,
    z,
    vz: -knots * knot,
    speed: Math.abs(knots) * knot,
    ...more,
  }),
  row = (call, h, more = {}) =>
    status({ id: "a", name: "A", eta: now, etd: now + 36000, ...call }, h, {
      half: 300,
      now,
      ais: true,
      ...more,
    });

test("Estados de un barco según su posición", () => {
  const coming = row({ eta: now + 3600 }, sailing(20 * 1852 + 15, 12));
  assert.equal(coming.state, "En camino");
  near(coming.arrival - now, 6000, 1);
  near(coming.late, 2400, 1);
  assert.ok(tardy(coming) && !tardy({ ...coming, late: 600 }));
  assert.equal(row({}, sailing(2 * 1852, 6)).state, "Entrando");
  assert.equal(row({}, sailing(3000, 0, { status: 1 })).state, "Fondeado");
  assert.equal(row({}, sailing(3000, 0)).state, "Parado");
  assert.deepEqual(
    [row({}, sailing(15, 0)).state, row({}, sailing(15, 0)).main],
    ["Atracado", true],
  );
  assert.equal(row({}, sailing(900, 0, { status: 5 })).main, false);
  assert.equal(row({ etd: now + 600 }, sailing(3000, -8)).state, "Zarpó");
  assert.equal(row({}, sailing(3000, -8), { stay: { in: null, left: now - 900 } }).state, "Zarpó");
  // Made fast in another port, or gone from here on an earlier call
  assert.equal(row({}, sailing(20000, 0, { status: 5 })).state, "Parado");
  const before = { in: null, left: now - 7 * 86400 };
  assert.equal(row({}, sailing(3000, 6), { stay: before }).state, "Entrando");
  // Away from the quay there is no hour of arrival.
  assert.equal(row({ eta: now + 9000 }, sailing(30000, -8)).arrival, null);
});

test("Lo que va tarde, sin señal o con la salida pasada sube a Atención", () => {
  const old = row({ eta: now + 7200 }, sailing(9000, 5, { t: now - 1800 }));
  assert.equal(old.state, "Sin señal");
  assert.match(old.warn[0], /hace 30 min/);
  assert.deepEqual(row({}, sailing(3000, 6, { t: now - 600 })).warn, [], "diez minutos no es nada");
  assert.deepEqual(row({ doubt: "Hay 2 barcos." }, sailing(3000, 6)).warn, ["Hay 2 barcos."]);
  const rows = sort([
    row({ name: "Fuera", etd: now - 9000 }, null),
    row({ name: "Bien", eta: now + 7200 }, null),
    row({ name: "Sale", etd: now - 1800 }, sailing(15, 0)),
    row({ name: "Falta", eta: now + 600 }, null),
    row({ name: "Muelle" }, sailing(15, 0)),
  ]);
  assert.deepEqual(
    rows.map((r) => [r.name, r.state, r.group]),
    [
      ["Sale", "Atracado", 0],
      ["Falta", "Sin señal", 0],
      ["Bien", "Fuera de alcance", 1],
      ["Muelle", "Atracado", 2],
      ["Fuera", "Sin posición", 3],
    ],
  );
  assert.equal(row({}, null, { ais: false }).state, "Prevista");
  const bare = row({ eta: null, etd: null }, null);
  assert.equal(bare.state, "Prevista", "sin horas no se sabe si ya debería verse");
  const only = row({ eta: null, etd: now + 90000 }, null);
  assert.deepEqual([only.state, only.warn], ["Fuera de alcance", []], "solo se sabe cuándo sale");
});

test("Recuerda cuándo llegó y cuándo se fue cada barco", () => {
  const stays = new Map(),
    step = (h, started = true) => remember(stays, { ...h }, 300, started);
  step(sailing(15, 0), false);
  assert.deepEqual(stays.get(7), { in: null, left: null });
  step(sailing(400, -6, { t: now + 60 }));
  assert.equal(stays.get(7).left, now + 60);
  step(sailing(15, 0, { t: now + 90000 }));
  assert.deepEqual(stays.get(7), { in: now + 90000, left: null });
});

test("Textos de distancia y de diferencia", () => {
  assert.equal(distance(1852 * 12.4), "12 millas");
  assert.equal(distance(1852 * 3.25), "3,3 millas");
  assert.equal(distance(344), "340 m");
  assert.deepEqual(
    [drift(38 * 60), drift(-75 * 60), drift(20)],
    ["38 min tarde", "1 h 15 min antes", "a su hora"],
  );
});
