// Ship positions near the terminal. The connector asks for them, the browser never does.
import { readFileSync } from "node:fs";
import { readShips } from "../src/model/ais.js";

const miles = 50,
  day = 86400,
  most = 100000, // ships, far more than any source has around a port
  { version, homepage } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));

// What to ask a source. `turn` is the seconds between two rounds, and `every` those that an address
// rests after a good answer, but not after a fault. The area reaches 50 nautical miles from the
// centre of the quay. If the settings are not valid it throws, and the connector does not start.
function origin(kind, key, [lat, lon]) {
  // A receiver of the terminal. AIS-catcher serves its ships in this file.
  if (/^https?:\/\//i.test(kind)) {
    const url = new URL(kind);
    if (url.username) throw Error("QUAY_AIS no admite usuario ni contraseña en la dirección.");
    if (url.pathname === "/") url.pathname = "/ships.json";
    return {
      name: "AIS-catcher",
      turn: 10,
      requests: [
        {
          // Everything that the receiver hears, without an area.
          url: () => url,
          every: 10,
        },
      ],
    };
  }
  if (kind === "digitraffic") {
    const base = "https://meri.digitraffic.fi/api/ais/v1";
    return {
      name: "Digitraffic",
      credit: "Fintraffic / digitraffic.fi, CC BY 4.0",
      turn: 61,
      requests: [
        // Names and sizes change little.
        {
          // Only what is new since `last`, which is in seconds. The address takes milliseconds.
          url: (last) => `${base}/vessels${last ? `?from=${Math.floor(last * 1000)}` : ""}`,
          every: 600,
        },
        {
          // The radius goes in kilometres.
          url: () =>
            `${base}/locations?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&radius=${Math.round(miles * 1.852)}`,
          every: 60,
        },
      ],
    };
  }
  const north = miles / 60,
    east = north / Math.cos((lat * Math.PI) / 180);
  if (kind === "openwaters") {
    const box = [lat - north, lon - east, lat + north, lon + east].map((v) => v.toFixed(3));
    return {
      name: "Open Waters AIS",
      turn: 61,
      // It asks every program for its name, version and address.
      headers: {
        "User-Agent": `OpenTerminal/${version} (${homepage})`,
        ...(key && { Authorization: `Bearer ${key}` }),
      },
      requests: [
        {
          // The box goes south, west, north and east. Class A leaves out small boats.
          url: () => `https://ais.openwaters.io/v1/vessels?bbox=${box}&class=A`,
          every: 60,
        },
      ],
    };
  }
  if (kind !== "aishub")
    throw Error(
      "QUAY_AIS puede ser la dirección de AIS-catcher, openwaters, aishub o digitraffic.",
    );
  if (!key) throw Error("QUAY_AIS=aishub necesita su clave en QUAY_AIS_KEY.");
  const query = new URLSearchParams({
    username: key,
    format: 1,
    output: "json",
    latmin: (lat - north).toFixed(3),
    latmax: (lat + north).toFixed(3),
    lonmin: (lon - east).toFixed(3),
    lonmax: (lon + east).toFixed(3),
  });
  return {
    name: "AISHub",
    credit: "Data: AISHub contributors",
    turn: 61,
    requests: [
      {
        // It carries the key, so this address must not reach a log or a screen.
        url: () => `https://data.aishub.net/ws.php?${query}`,
        every: 60,
      },
    ],
  };
}

// The text of an answer, up to 20 MB: far more than the ships of a port take.
async function read(res) {
  const parts = [];
  let size = 0;
  for await (const part of res.body) {
    size += part.length;
    if (size > 2e7) throw Error("Too long");
    parts.push(part);
  }
  return new TextDecoder().decode(Buffer.concat(parts));
}
// The answer of an address, read by `parse`. The reasons are written here: those of the system may carry
// the address with the key.
export async function ask(get, url, headers, parse) {
  const res = await get(url, { headers, signal: AbortSignal.timeout(20000) }).catch((e) => {
    throw Error(e.name === "TimeoutError" ? "Tarda demasiado en responder." : "No responde.");
  });
  if (!res.ok) throw Error(`Responde con el error ${res.status}.`);
  return read(res)
    .then(parse)
    .catch(() => {
      throw Error("No se entiende su respuesta.");
    });
}
// The ships of a source, by MMSI. It does not run on its own: who calls `update` waits `turn`
// seconds between rounds. `state` goes to the screens. The tests bring their own `get` and `log`.
export function follow({ kind, key, center, get = fetch, log = console.log }) {
  const { name, credit = "", turn, headers, requests } = origin(kind, key, center),
    ships = new Map(),
    state = { name, credit, updated: null, error: "" };
  // One round, with `now` in seconds. It never throws: the reason stays in `state.error`, without
  // the key. A ship is forgotten a day after its last position, or its last news if it has none.
  async function update(now = Date.now() / 1000) {
    let error = "";
    for (const r of requests) {
      // The clock of the server may be put back.
      if (r.last && Math.abs(now - r.last) < r.every) continue;
      try {
        const answer = await ask(get, r.url(r.last), headers, JSON.parse);
        // Open Waters names in each answer those who gave the data.
        if (answer?.attribution)
          state.credit = [
            ...new Set(Object.values(answer.attribution).flatMap((c) => String(c).split(". "))),
          ]
            .join(". ")
            .slice(0, 300);
        for (const ship of readShips(answer, now)) {
          const known = ships.get(ship.mmsi);
          ships.delete(ship.mmsi); // the last ones heard go at the end
          ships.set(ship.mmsi, { ...known, ...ship, seen: now });
        }
        r.last = now;
      } catch (e) {
        error = (key ? e.message.replaceAll(key, "***") : e.message).slice(0, 200);
      }
    }
    // Without news, the last positions stay with their age. A source gone wrong does not fill the
    // memory with ships that do not exist, nor the log: what goes is told once.
    if (ships.size > most && !crowded) {
      crowded = true;
      log(`AIS, ${name}. Manda más de ${most} barcos y solo se guardan los últimos.`);
    }
    for (const [mmsi, ship] of ships)
      if (now - (ship.t ?? ship.seen) > day || ships.size > most) ships.delete(mmsi);
    if (!error) state.updated = now;
    if (error !== state.error || !turns) log(`AIS, ${name}. ${error || `Barcos: ${ships.size}`}`);
    turns++;
    state.error = error;
  }
  let turns = 0,
    crowded = false;
  return { ships, state, turn, update };
}
