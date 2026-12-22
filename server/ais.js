// Ship positions near the terminal. The connector asks for them, the browser never does.
import { readFileSync } from "node:fs";
import { readShips } from "../src/model/ais.js";

const miles = 50,
  day = 86400,
  { version, homepage } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url)));

function origin(kind, key, [lat, lon]) {
  // A receiver of the terminal. AIS-catcher serves its ships in this file.
  if (/^https?:\/\//i.test(kind)) {
    const url = new URL(kind);
    if (url.username) throw Error("QUAY_AIS no admite usuario ni contraseña en la dirección.");
    if (url.pathname === "/") url.pathname = "/ships.json";
    return { name: "AIS-catcher", turn: 10, requests: [{ url: () => url, every: 10 }] };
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
          url: (last) => `${base}/vessels${last ? `?from=${Math.floor(last * 1000)}` : ""}`,
          every: 600,
        },
        {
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
        { url: () => `https://ais.openwaters.io/v1/vessels?bbox=${box}&class=A`, every: 60 },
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
    requests: [{ url: () => `https://data.aishub.net/ws.php?${query}`, every: 60 }],
  };
}

export function follow({ kind, key, center, get = fetch, log = console.log }) {
  const { name, credit = "", turn, headers, requests } = origin(kind, key, center),
    ships = new Map(),
    state = { name, credit, updated: null, error: "" };
  // The reasons are written here: those of the system may carry the address with the key.
  async function ask(url) {
    const res = await get(url, { headers, signal: AbortSignal.timeout(20000) }).catch((e) => {
      throw Error(e.name === "TimeoutError" ? "Tarda demasiado en responder." : "No responde.");
    });
    if (!res.ok) throw Error(`Responde con el error ${res.status}.`);
    return res.json().catch(() => {
      throw Error("No se entiende su respuesta.");
    });
  }
  async function update(now = Date.now() / 1000) {
    let error = "";
    for (const r of requests) {
      if (r.last && now - r.last < r.every) continue;
      try {
        const answer = await ask(r.url(r.last));
        // Open Waters names in each answer those who gave the data.
        if (answer.attribution)
          state.credit = [
            ...new Set(Object.values(answer.attribution).flatMap((c) => c.split(". "))),
          ].join(". ");
        for (const ship of readShips(answer, now))
          ships.set(ship.mmsi, { ...ships.get(ship.mmsi), ...ship, seen: now });
        r.last = now;
      } catch (e) {
        error = key ? e.message.replaceAll(key, "···") : e.message;
      }
    }
    // Without news, the last positions stay with their age.
    for (const [mmsi, ship] of ships) if (now - (ship.t ?? ship.seen) > day) ships.delete(mmsi);
    if (!error) state.updated = now;
    if (error !== state.error || !turns) log(`AIS · ${name}. ${error || `Barcos: ${ships.size}`}`);
    turns++;
    state.error = error;
  }
  let turns = 0;
  return { ships, state, turn, update };
}
