import assert from "node:assert/strict";
import test from "node:test";
import { follow } from "../server/ais.js";

const center = [60.2136, 25.19],
  key = "AH_clave_secreta",
  ok = (json) => ({ ok: true, json: async () => json });
function source(kind, answer) {
  const asked = [],
    heads = [],
    logs = [],
    get = async (url, options) => {
      asked.push(String(url));
      heads.push(options.headers);
      return answer(String(url), asked.length);
    };
  return { asked, heads, logs, ...follow({ kind, key, center, get, log: (s) => logs.push(s) }) };
}
const ship = { MMSI: 7, TIME: "2026-12-22 11:00:00 GMT", LONGITUDE: 25.1, LATITUDE: 60.2, SOG: 9 },
  hub = [{ ERROR: false }, [ship]],
  now = Date.parse("2026-12-22T11:01:00Z") / 1000;

test("A AISHub se le pide solo la zona y como mucho una vez por minuto", async () => {
  const s = source("aishub", () => ok(hub));
  await s.update(now);
  await s.update(now + 30);
  assert.equal(s.asked.length, 1);
  await s.update(now + 61);
  assert.equal(s.asked.length, 2);
  const q = new URL(s.asked[0]).searchParams;
  assert.deepEqual([q.get("latmin"), q.get("latmax")], ["59.380", "61.047"]);
  assert.ok(q.get("lonmin") < 24 && q.get("lonmax") > 26);
  assert.equal(s.ships.get(7).t, now - 60);
  assert.ok(s.turn > 60);
});

test("Si la fuente se cae, quedan las últimas posiciones y se dice una vez", async () => {
  let down = false;
  const s = source("aishub", () => {
    if (down) throw new TypeError(`fetch failed https://data.aishub.net/ws.php?username=${key}`);
    return ok(hub);
  });
  await s.update(now);
  down = true;
  await s.update(now + 61);
  await s.update(now + 122);
  assert.equal(s.ships.get(7).t, now - 60);
  assert.deepEqual([s.state.error, s.state.updated], ["No responde.", now]);
  down = false;
  await s.update(now + 183);
  assert.equal(s.state.error, "");
  assert.equal(s.logs.length, 3);
  // A day later the position is of no use.
  down = true;
  await s.update(now + 90000);
  assert.equal(s.ships.size, 0);
});

test("La clave no sale en los registros ni en lo que recibe el visor", async () => {
  const answers = [
    () => ok([{ ERROR: true, ERROR_MESSAGE: `Invalid username ${key}` }]),
    () => ({ ok: false, status: 403 }),
    () => ({ ok: true, json: async () => JSON.parse(`<${key}`) }),
    () => Promise.reject(Object.assign(Error(key), { name: "TimeoutError" })),
  ];
  const s = source("aishub", (_, n) => answers[n - 1]());
  for (let i = 0; i < 4; i++) {
    await s.update(now + i * 61);
    assert.ok(s.state.error);
  }
  assert.equal(s.logs.length, 4);
  assert.ok(s.asked[0].includes(key));
  assert.ok(!JSON.stringify([s.logs, s.state, [...s.ships.values()]]).includes(key));
  assert.throws(() => follow({ kind: "aishub", center }), /QUAY_AIS_KEY/);
});

test("Digitraffic une posiciones y datos del barco, y estos los pide menos veces", async () => {
  const s = source("digitraffic", (url) =>
    ok(
      url.includes("/vessels")
        ? [{ mmsi: 7, name: "MARBURG", imo: 9387592, referencePointA: 148 }]
        : {
            type: "FeatureCollection",
            features: [
              {
                mmsi: 7,
                geometry: { type: "Point", coordinates: [25.18, 60.21] },
                properties: { sog: 0, heading: 139, timestampExternal: now * 1000 },
              },
            ],
          },
    ),
  );
  await s.update(now);
  await s.update(now + 61);
  assert.equal(s.asked.filter((u) => u.includes("/vessels")).length, 1);
  assert.equal(s.asked.filter((u) => u.includes("/locations")).length, 2);
  const { name, a, lat, t } = s.ships.get(7);
  assert.deepEqual([name, a, lat, t], ["MARBURG", 148, 60.21, now]);
  assert.match(s.state.credit, /CC BY 4.0/);
});

test("De AIS-catcher basta su dirección", async () => {
  const s = source("http://192.168.1.20:8100", () => ok({ ships: [] }));
  await s.update(now);
  assert.deepEqual(s.asked, ["http://192.168.1.20:8100/ships.json"]);
  assert.throws(() => follow({ kind: "otra", center }), /QUAY_AIS puede ser/);
});

test("Open Waters se identifica, funciona sin clave y nombra a quien da los datos", async () => {
  const answer = {
      type: "FeatureCollection",
      attribution: { aishub: "Open Waters. AISHub", udp: "Open Waters" },
      features: [
        {
          geometry: { type: "Point", coordinates: [25.18, 60.21] },
          properties: {
            mmsi: 7,
            name: "MARBURG",
            to_bow: 148,
            nav_status: 5,
            seen: "2026-12-22T11:00:00Z",
          },
        },
      ],
    },
    s = source("openwaters", () => ok(answer)),
    free = follow({
      kind: "openwaters",
      center,
      log() {},
      get: async (_, { headers }) => {
        assert.ok(!("Authorization" in headers));
        return ok(answer);
      },
    });
  await s.update(now);
  await free.update(now);
  assert.equal(free.state.error, "");
  assert.match(s.heads[0]["User-Agent"], /^OpenTerminal\/[\d.]+ \(https:\/\/.+\)$/);
  assert.equal(s.heads[0].Authorization, `Bearer ${key}`);
  assert.ok(!s.asked[0].includes(key));
  const box = new URL(s.asked[0]).searchParams.get("bbox").split(",").map(Number);
  assert.ok(box[0] < 60.21 && box[1] < 25.18 && box[2] > 60.21 && box[3] > 25.18);
  assert.ok((box[2] - box[0]) * (box[3] - box[1]) < 100);
  const { name, a, status, t } = s.ships.get(7);
  assert.deepEqual([name, a, status, t], ["MARBURG", 148, 5, now - 60]);
  assert.equal(s.state.credit, "Open Waters. AISHub");
});
