// What a rail operator sends: the trains that a terminal expects and where each one is. Each operator
// names the fields its own way.
import { t } from "../i18n/index.js";
import { guess, parseInput } from "./adapter.js";
import { readTime } from "./schedule.js";

const aliases = {
  number: [
    "train",
    "trainnumber",
    "trainno",
    "trainid",
    "tren",
    "numero",
    "numerotren",
    "numerodetren",
    "numtren",
    "ntren",
    "circulacion",
  ],
  operator: ["operador", "empresa", "empresaferroviaria", "railwayundertaking", "company"],
  origin: ["origen", "from", "procedencia"],
  track: ["via", "railtrack", "arrivaltrack"],
  eta: [
    "llegada",
    "llegadaprevista",
    "horallegada",
    "horaprevista",
    "fechallegada",
    "estimatedarrival",
    "estimatedtimeofarrival",
    "etautc",
  ],
  wagons: ["vagones", "numerovagones", "numerodevagones", "wagoncount", "cars"],
  lat: ["latitude", "latitud"],
  lon: ["lng", "long", "longitude", "longitud"],
  speed: ["speedkmh", "kmh", "velocidad", "velocidadkmh"],
  time: [
    "timestamp",
    "hora",
    "fecha",
    "fechahora",
    "datetime",
    "horaposicion",
    "positiontime",
    "gpstime",
    "seen",
  ],
};
const most = 5000, // records at once
  day = 86400;

// The same train, whoever writes its number: without spaces, dashes or zeros in front
const plain = (s) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .replace(/^0+(?=.)/, "");
// An hour in UTC seconds, also from the seconds or the milliseconds since 1970, or NaN. readTime() has no
// seconds, and a position with its zone keeps them.
function hour(text, column) {
  if (/^\d{13}$/.test(text)) return Number(text) / 1000;
  if (/^\d{10}(\.\d+)?$/.test(text)) return Number(text);
  if (/^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:\d\d)$/.test(text)) return Date.parse(text) / 1000;
  return readTime(text, column);
}

// Reads a text in JSON, GeoJSON or CSV. `trains` is a whole list, or null when there is none, and
// `places` the positions, from the oldest one. A record with a place and without an arrival is only a
// position. A wrong train refuses the text, because somebody can mend it, and a wrong position is
// only counted in `skipped`. What it throws is ready to show and never repeats what came.
export function readTrains(text, now) {
  // Nothing on its way is not a fault.
  const { rows } = /^\s*\[\s*\]\s*$/.test(text) ? { rows: [{ trains: [] }] } : parseInput(text),
    parts = ["trains", "positions", "features"].filter((k) => Array.isArray(rows[0][k])),
    records = parts.length ? parts.flatMap((k) => rows[0][k]) : rows,
    maps = new Map(), // the columns of each kind of record, looked for once
    trains = new Map(),
    places = [];
  let skipped = 0;
  if (records.length > most) throw Error(t("Máximo {n} trenes a la vez.", { n: most }));
  for (const [i, record] of records.entries()) {
    const at = record?.geometry?.coordinates,
      [lon, lat] = Array.isArray(at) ? at : [],
      r = { ...(record?.geometry && { lon, lat }), ...record, ...record?.properties },
      headers = Object.keys(r).slice(0, 100),
      kind = headers.join("\n"),
      map = maps.get(kind) ?? guess(headers, aliases);
    maps.set(kind, map);
    // A field as text without what is not seen, or "" without it
    const say = (f, long = 40) => {
        const v = map[f] && Object.hasOwn(r, map[f]) ? r[map[f]] : "";
        return ["number", "string"].includes(typeof v)
          ? String(v).slice(0, 200).replace(/\p{C}/gu, "").trim().slice(0, long)
          : "";
      },
      count = (f) => (say(f) ? Number(say(f).replace(",", ".")) : Number.NaN),
      number = plain(say("number", 20));
    if (map.eta || !map.lat || !map.lon) {
      if (!number) throw Error(t("El registro {n} no tiene número de tren.", { n: i + 1 }));
      const eta = say("eta") ? hour(say("eta"), map.eta) : null,
        wagons = count("wagons");
      if (Number.isNaN(eta))
        throw Error(t("No se entiende la hora del registro {n}.", { n: i + 1 }));
      const train = {
        id: `${number}@${eta ?? ""}`,
        number,
        name: say("number", 20),
        operator: say("operator"),
        origin: say("origin"),
        track: say("track", 12),
        eta,
        wagons: wagons > 0 && wagons < 200 ? Math.round(wagons) : null,
      };
      trains.set(train.id, train);
    }
    if (!say("lat") && !say("lon")) continue;
    const place = {
        number,
        lat: count("lat"),
        lon: count("lon"),
        // One from a clock that runs ahead counts as of now.
        t: Math.min(now, hour(say("time"), map.time)),
      },
      speed = count("speed");
    if (speed >= 0 && speed < 250) place.speed = speed;
    const { lat: a, lon: b } = place;
    // Receivers without a signal send both at zero.
    if (number && Math.abs(a) <= 90 && Math.abs(b) <= 180 && (a || b) && now - place.t < day)
      places.push(place);
    else skipped++;
  }
  return {
    trains: trains.size ? [...trains.values()] : null,
    places: places.sort((a, b) => a.t - b.t),
    skipped,
  };
}
