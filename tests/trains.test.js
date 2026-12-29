import assert from "node:assert/strict";
import test from "node:test";
import { sort, tardy } from "../src/model/arrivals.js";
import { readTrains } from "../src/model/trains.js";
import {
  apart,
  estimate,
  follow,
  pairTrains,
  railWay,
  readLines,
  trainStatus,
} from "../src/model/trainway.js";

const now = Date.parse("2026-12-29T12:00:00Z") / 1000,
  minute = 60,
  hour = 3600,
  // A line that goes to the south, bends and ends at 40, 0. A degree of latitude is 111 km.
  line = "42, 0.5; 41, 0.5; 40.5, 0; 40, 0",
  way = railWay(readLines(line)),
  at = (t, lat, lon = 0, more) => ({ number: "81234", t, lat, lon, ...more });
// What is known of a train after some positions, and its row when it is expected at `eta`
function row(places, eta, when = places.at(-1).t, own = way) {
  const tracks = new Map();
  for (const p of places) follow(tracks, p, own);
  const [train] = pairTrains([{ id: "a", number: "81234", name: "81234", eta }], tracks);
  return trainStatus(train, { now: when, live: true });
}

test("El listado y las posiciones se leen con los nombres de cada operador", () => {
  const list = readTrains(
    JSON.stringify([
      {
        "Nº tren": "0081234",
        Operador: "Medway",
        Origen: "Valdeoca",
        Vía: 2,
        "Hora prevista": "2026-12-29T14:30:00Z",
        Vagones: "26",
      },
    ]),
    now,
  );
  assert.deepEqual(list.places, []);
  assert.deepEqual(list.trains, [
    {
      id: `81234@${now + 2.5 * hour}`,
      number: "81234",
      name: "0081234",
      operator: "Medway",
      origin: "Valdeoca",
      track: "2",
      eta: now + 2.5 * hour,
      wagons: 26,
    },
  ]);
  const csv = readTrains(
    "tren;latitud;longitud;velocidad;hora\n81-234;40,5;0,1;62;2026-12-29T11:59:30Z",
    now,
  );
  assert.equal(csv.trains, null);
  assert.deepEqual(csv.places, [{ number: "81234", lat: 40.5, lon: 0.1, t: now - 30, speed: 62 }]);
  const geo = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        geometry: { type: "Point", coordinates: [0.1, 40.5] },
        properties: { train: "81234", timestamp: now - 30 },
      },
    ],
  };
  assert.deepEqual(readTrains(JSON.stringify(geo), now).places, [
    { number: "81234", lat: 40.5, lon: 0.1, t: now - 30 },
  ]);
});
test("El listado y las posiciones pueden ir juntos, y un listado vacío no cambia nada", () => {
  const { trains, places } = readTrains(
    JSON.stringify({
      trains: [{ train: "1", eta: "2026-12-29T14:30:00Z" }],
      positions: [{ train: "1", lat: 40.5, lon: 0, time: now * 1000 }],
    }),
    now,
  );
  assert.deepEqual([trains.length, places.length, places[0].t], [1, 1, now]);
  for (const empty of ["[]", '{"trains":[]}', '{"trains":[],"positions":[]}'])
    assert.deepEqual(readTrains(empty, now), { trains: null, places: [], skipped: 0 });
});
test("Una posición imposible, sin hora o de ayer se descarta sin parar el resto", () => {
  const good = { train: "1", lat: 40, lon: 0, time: "2026-12-29T11:59:00Z" },
    { places, skipped } = readTrains(
      JSON.stringify([
        good,
        { ...good, lat: 95 },
        { ...good, lat: 0, lon: 0 },
        { ...good, lat: "norte" },
        { ...good, time: "" },
        { ...good, time: "2026-12-28T11:59:00Z" },
        { ...good, train: "" },
      ]),
      now,
    );
  assert.deepEqual([places.length, skipped], [1, 6]);
});
test("Una hora o un número que faltan en el listado se dicen, sin repetir lo que ha llegado", () => {
  const wrong = (train) => () => readTrains(JSON.stringify([{ eta: "", ...train }]), now);
  assert.throws(wrong({ train: "" }), { message: "El registro 1 no tiene número de tren." });
  assert.throws(wrong({ train: "1", eta: "<b>pronto</b>" }), {
    message: "No se entiende la hora del registro 1.",
  });
  assert.throws(wrong({ train: null, geometry: { coordinates: 5 } }), /no tiene número/);
  const many = Array.from({ length: 5001 }, (_, i) => ({ train: `${i}`, eta: "" }));
  assert.throws(() => readTrains(JSON.stringify(many), now), /Máximo 5000 trenes/);
});
test("Los textos se recortan y pierden lo que no se ve", () => {
  const [train] = readTrains(
    JSON.stringify([{ train: "1", eta: "", operator: `\u202e${"A".repeat(90)}`, wagons: 9999 }]),
    now,
  ).trains;
  assert.deepEqual([train.operator, train.wagons, train.eta], ["A".repeat(40), null, null]);
});

test("La distancia va por la línea, y en línea recta si el tren no está en ella", () => {
  const onLine = way.at({ lat: 41, lon: 0.5 }),
    end = { lat: 40, lon: 0 };
  assert.equal(onLine.straight, false);
  assert.ok(onLine.left > apart({ lat: 41, lon: 0.5 }, end) + 1000);
  const off = way.at({ lat: 41, lon: 1.5 });
  assert.equal(off.straight, true);
  assert.equal(off.left, apart({ lat: 41, lon: 1.5 }, end));
  const only = railWay(readLines("40, 0"));
  assert.equal(only.at({ lat: 41, lon: 0.5 }).straight, true);
  // The terminal goes on beyond the end of the line.
  assert.equal(way.at({ lat: 39.99, lon: 0 }).inside, true);
  assert.equal(way.at({ lat: 40.05, lon: 0 }).inside, false);
});
test("El trazado se lee como texto, como lista y como GeoJSON con varias líneas", () => {
  const expected = [
    [
      { lat: 41, lon: 0.5 },
      { lat: 40, lon: 0 },
    ],
  ];
  const coordinates = [
    [0.5, 41],
    [0, 40],
  ];
  assert.deepEqual(readLines("41, 0.5\n40, 0\n"), expected);
  assert.deepEqual(readLines("[[41, 0.5], [40, 0]]"), expected);
  assert.deepEqual(readLines(JSON.stringify({ type: "LineString", coordinates })), expected);
  const feature = (line) => ({ geometry: { type: "LineString", coordinates: line } }),
    several = (...lines) =>
      JSON.stringify({ type: "FeatureCollection", features: lines.map(feature) });
  assert.equal(readLines(several(coordinates, [[1, 41], ...coordinates.slice(1)])).length, 2);
  assert.throws(() => readLines(several(coordinates, coordinates.toReversed())), /acabar en la/);
  for (const bad of ["", "41", "95, 0", "41, 0.5; ,", "[]", "{}", "[1, 2]", '{"features":[{}]}'])
    assert.throws(() => readLines(bad), /QUAY_RAIL necesita/, bad);
});

test("La hora sale de la velocidad media con las paradas, no de la del momento", () => {
  // Every 10 min for 3 h: an hour at 80 km/h, one stopped and another one at 80
  const points = [];
  let left = 300000;
  for (let i = 0; i <= 18; i++) {
    points.push({ t: now + i * 10 * minute, left });
    if (i < 6 || i >= 12) left -= 80000 / 6;
  }
  const { arrival, away } = estimate(points),
    t = points.at(-1).t;
  assert.equal(away, false);
  // 160 km in 3 h, and 50 km more in the hour that it begins with: 52.5 km/h
  assert.ok(Math.abs(arrival - (t + (140 / 52.5) * hour)) < 1);
  // Stopped for a long time it does not lose the hour, which only gets later.
  const halt = [...points, { t: t + hour, left: points.at(-1).left }];
  assert.ok(estimate(halt).arrival > arrival + hour);
  // Without a past it goes at the usual one.
  assert.equal(estimate([{ t: now, left: 50000 }]).arrival, now + hour);
});
test("Un tren que se aleja no tiene hora", () => {
  const back = [0, 10, 20].map((m) => at(now + m * minute, 40.3 + m / 100, 0, { speed: 60 })),
    r = row(back, now + hour);
  assert.deepEqual([r.state, r.arrival, r.seen.away], ["En camino", null, true]);
});
test("Una posición repetida, vieja o a la que no ha podido llegar no cuenta", () => {
  const tracks = new Map(),
    add = (...p) => follow(tracks, at(...p), way);
  assert.equal(add(now, 41, 0.5), true);
  assert.equal(add(now, 41, 0.5), false);
  assert.equal(add(now - minute, 41.1, 0.5), false);
  assert.equal(add(now + minute, 48, 0.5), false);
  assert.equal(tracks.get("81234").lat, 41);
  assert.equal(add(now + 2 * minute, 40.99, 0.49), true);
  // When the next ones agree with the odd one, the wrong one was the first.
  assert.equal(add(now + 3 * minute, 44, 0.5), false);
  assert.equal(add(now + 4 * minute, 43.99, 0.5), true);
  assert.equal(tracks.get("81234").points.length, 1);
});
test("Estados: en camino, parado, entrando, en la terminal y salió", () => {
  const eta = now + hour,
    trip = [at(now, 40.4, 0, { speed: 70 })],
    step = (m, lat, speed) => {
      trip.push(at(now + m * minute, lat, 0, { speed }));
      return row(trip, eta);
    };
  assert.equal(row(trip, eta).state, "En camino");
  assert.equal(step(10, 40.3, 0).state, "Parado");
  assert.equal(step(30, 40.02, 30).state, "Entrando");
  const here = step(75, 39.995, 0);
  assert.deepEqual([here.state, here.came, here.late], ["En la terminal", now + 75 * 60, 15 * 60]);
  assert.equal(tardy(here), false);
  // The engine is switched off for hours.
  assert.equal(row(trip, eta, now + 9 * hour).state, "En la terminal");
  const gone = step(400, 40.1, 60);
  assert.deepEqual([gone.state, gone.over, gone.gone], ["Salió", true, now + 400 * 60]);
});
test("Sin señal durante un cuarto de hora no hay hora por posición, y avisa", () => {
  const trip = [at(now, 40.4, 0, { speed: 70 })],
    fine = row(trip, now + hour, now + 14 * minute),
    lost = row(trip, now + hour, now + 20 * minute);
  assert.ok(fine.arrival);
  assert.deepEqual([lost.state, lost.arrival, lost.far], ["Sin señal", null, fine.far]);
  assert.deepEqual(lost.warn, ["Sin señal desde hace 20 min."]);
  // Once its hour has passed it is late, wherever it is.
  assert.equal(row(trip, now + hour, now + 2 * hour).late, hour);
});
test("El retraso solo se da en las dos últimas horas de camino", () => {
  assert.equal(row([at(now, 41.9, 0.5, { speed: 80 })], now + hour).late, null);
  assert.ok(row([at(now, 40.3, 0, { speed: 80 })], now + 10 * minute).late > 25 * minute);
});
test("El mismo número de tren cada día va con la llegada que le toca", () => {
  const list = [-24, -0.5, 24].map((h) => ({
      id: `${h}`,
      number: "81234",
      name: "81234",
      eta: now + h * hour,
    })),
    tracks = new Map(),
    rows = (when) =>
      pairTrains(list, tracks).map((r) => trainStatus(r, { now: when, live: true }).state);
  follow(tracks, at(now - 20 * minute, 40.1, 0, { speed: 60 }), way);
  follow(tracks, at(now, 40, 0, { speed: 0 }), way);
  assert.deepEqual(rows(now), ["Sin posición", "En la terminal", "Prevista"]);
  // It came at noon and leaves the next morning, nearer to the arrival of that day.
  follow(tracks, at(now + 3 * hour, 40, 0, { speed: 0 }), way);
  follow(tracks, at(now + 20 * hour, 40, 0, { speed: 0 }), way);
  follow(tracks, at(now + 21 * hour, 40.3, 0, { speed: 60 }), way);
  assert.deepEqual(rows(now + 21 * hour), ["Sin posición", "Salió", "Prevista"]);
});
test("Un tren que se ha ido y vuelve al día siguiente empieza otro viaje", () => {
  const tracks = new Map(),
    list = [0, 24].map((h) => ({
      id: `${h}`,
      number: "81234",
      name: "81234",
      eta: now + h * hour,
    })),
    // Hours from now, and place
    trip = [
      ...[
        [-0.5, 40.2],
        [0, 40],
        [3, 40],
        [3.5, 40.2],
        [5, 41],
        [7, 41.9],
      ],
      ...[
        [10, 41.9],
        [13, 41.9],
        [16, 41.9],
        [19, 41.9],
        [22, 41],
      ],
    ];
  for (const [h, lat] of trip) follow(tracks, at(now + h * hour, lat, 0, { speed: 60 }), way);
  assert.deepEqual(
    pairTrains(list, tracks).map((r) => trainStatus(r, { now: now + 22 * hour, live: true }).state),
    ["Sin posición", "En camino"],
  );
});
test("Un listado sin posiciones dice lo previsto, y con ellas avisa del que no la manda", () => {
  const [train] = pairTrains([{ id: "a", number: "1", name: "1", eta: now }], new Map()),
    say = (when, live) => trainStatus(train, { now: when, live });
  assert.deepEqual([say(now, false).state, say(now, false).warn], ["Prevista", []]);
  assert.equal(say(now - 2 * hour, true).state, "Prevista");
  assert.deepEqual(say(now - hour / 2, true).warn, ["No se recibe su posición."]);
  assert.equal(say(now + 13 * hour, true).state, "Sin posición");
});
test("Una posición sin tren en el listado también sale, hasta una hora después de la última", () => {
  const tracks = new Map();
  follow(tracks, at(now, 40.4, 0, { speed: 70 }), way);
  const [train, ...rest] = pairTrains([{ id: "a", number: "2", name: "2", eta: now }], tracks)
      .filter((r) => r.extra)
      .map((r) => r),
    say = (when) => trainStatus(train, { now: when, live: true });
  assert.deepEqual([rest.length, train.name, say(now).state], [0, "81234", "En camino"]);
  assert.equal(say(now).late, null);
  assert.deepEqual([say(now + 2 * hour).state, say(now + 2 * hour).over], ["Sin posición", true]);
});
test("La lista pone delante los avisos y al final los que se han ido", () => {
  const r = (name, state, more) => ({ name, state, warn: [], eta: now, ...more });
  const rows = sort([
    r("1", "Salió", { over: true }),
    r("2", "En la terminal", { late: 9999 }),
    r("3", "En camino", { eta: now + hour }),
    r("4", "Prevista"),
    r("5", "Parado", { late: 3600 }),
  ]);
  assert.deepEqual(
    rows.map((x) => x.name + x.group),
    ["50", "41", "31", "22", "13"],
  );
});

test("La hora por posición y el retraso solo salen a menos de dos horas o con la hora ya pasada", () => {
  const seen = { t: now, left: 150000, speed: 60, away: false, arrival: now + 3 * hour },
    far = trainStatus({ eta: now + hour, seen }, { now, live: true }),
    past = trainStatus({ eta: now - hour, seen }, { now, live: true }),
    near = trainStatus({ eta: now, seen: { ...seen, arrival: now + hour } }, { now, live: true });
  assert.deepEqual([far.arrival, far.late, far.far], [null, null, 150000]);
  assert.deepEqual([past.arrival, past.late], [now + 3 * hour, 4 * hour]);
  assert.deepEqual([near.arrival, near.late], [now + hour, hour]);
});
