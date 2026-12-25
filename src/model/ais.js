// One reader for the ship positions of every source. Each one names the fields its own way.
const aliases = {
  mmsi: ["mmsi"],
  imo: ["imo"],
  callsign: ["callsign"],
  name: ["name", "shipname"],
  lat: ["lat", "latitude"],
  lon: ["lon", "longitude"],
  speed: ["sog", "speed"], // knots
  course: ["cog", "course"],
  heading: ["heading"],
  status: ["navstat", "nav_status", "status"],
  // From the antenna to the bow, the stern, port and starboard
  a: ["a", "to_bow", "referencepointa"],
  b: ["b", "to_stern", "referencepointb"],
  c: ["c", "to_port", "referencepointc"],
  d: ["d", "to_starboard", "referencepointd"],
};
// Values above these ones mean "not available" in the AIS standard, or do not fit in its messages.
const most = {
  mmsi: 999999999,
  lat: 90,
  lon: 180,
  speed: 102.2,
  course: 359.99,
  heading: 359,
  status: 14,
  a: 511,
  b: 511,
  c: 63,
  d: 63,
};
const words = ["name", "callsign"];

// The list inside the answer of a source, whichever it is. What it throws is shown in the panel.
function records(json) {
  // AISHub sends a header and then the list.
  if (Array.isArray(json) && json[0] && "ERROR" in json[0]) {
    if (json[0].ERROR) throw Error(String(json[0].ERROR_MESSAGE));
    return json[1] ?? [];
  }
  const list = Array.isArray(json) ? json : (json?.ships ?? json?.features);
  if (!Array.isArray(list)) throw Error("No se entiende su respuesta.");
  return list;
}
// Time of the position in seconds: an age, milliseconds or a date.
function time(r, now) {
  const age = r.last_position ?? r.last_signal,
    t =
      age !== undefined
        ? now - age
        : r.timestampexternal
          ? r.timestampexternal / 1000
          : Date.parse(r.time ?? r.seen) / 1000;
  return Number.isFinite(t) ? Math.min(t, now) : undefined;
}
// Only the fields that are known, so a report without the name does not erase it.
export function readShips(json, now) {
  // A record without its MMSI, or with a place and no time, is left out.
  return records(json).flatMap((record) => {
    const [lon, lat] = record?.geometry?.coordinates ?? [],
      r = Object.fromEntries(
        Object.entries({ lon, lat, ...record, ...record?.properties })
          .filter(([, v]) => v !== null && v !== undefined)
          .map(([k, v]) => [k.toLowerCase(), v]),
      ),
      ship = {};
    for (const [field, names] of Object.entries(aliases)) {
      const raw = r[names.find((n) => r[n] !== undefined)],
        v = words.includes(field)
          ? String(raw ?? "")
              .trim()
              .slice(0, 40)
          : Number(raw ?? Number.NaN);
      if (words.includes(field) ? v : Number.isFinite(v) && !(Math.abs(v) > most[field]))
        ship[field] = v;
    }
    if (!(ship.mmsi > 0)) return [];
    for (const f of ["imo", "status"]) if (ship[f] < (f === "imo" ? 1 : 0)) delete ship[f];
    // A place without its time could be from any day.
    if (ship.lat === undefined || ship.lon === undefined) {
      delete ship.lat;
      delete ship.lon;
    } else {
      ship.t = time(r, now);
      if (ship.t === undefined) return [];
    }
    return [ship];
  });
}

// Capitals and digits without accents. The spaces stay, to tell the MV that goes before some names.
const plain = (s) =>
  String(s)
    .toUpperCase()
    .normalize("NFD")
    .replace(/[^A-Z0-9 ]/g, "");
const forms = {
  imo: Number,
  mmsi: Number,
  // Neither dashes nor spaces count
  callsign: (v) => plain(v).replaceAll(" ", ""),
  // AIS only has room for 20 letters.
  name: (v) =>
    plain(v)
      .trim()
      .replace(/^(MV|MS|MT) /, "")
      .slice(0, 20)
      .replaceAll(" ", ""),
};
const says = { imo: "el IMO", mmsi: "el MMSI", callsign: "el indicativo", name: "el nombre" };
// The ships of a list by each of their numbers, read once for all the calls.
const indexes = new WeakMap();
// One pass over the ships for each number, kept for that array: later changes in it go unseen.
function index(ships) {
  const by = {};
  for (const k of Object.keys(forms))
    by[k] = Map.groupBy(
      ships.filter((s) => s[k]),
      (s) => forms[k](s[k]),
    );
  indexes.set(ships, by);
  return by;
}
// The ship of a call: by IMO, MMSI, call sign and name, in that order. When two ships fit, or
// a stronger number says that it is another one, there is no match and the reason is given.
export function match(call, ships) {
  const keys = Object.keys(forms),
    by = indexes.get(ships) ?? index(ships),
    own = Object.fromEntries(keys.map((k) => [k, call[k] ? forms[k](call[k]) : ""]));
  for (const [i, k] of keys.entries()) {
    if (!own[k]) continue;
    const found = by[k].get(own[k]);
    if (!found) continue;
    // The stronger number that both have and that is not the same, if any
    const other = (s) => keys.slice(0, i).find((q) => own[q] && s[q] && forms[q](s[q]) !== own[q]),
      fits = found.filter((s) => !other(s));
    if (fits.length > 1)
      return { doubt: `Hay ${fits.length} barcos con ${says[k]} de esta escala.` };
    if (!fits.length)
      return {
        doubt: `Coincide ${says[k]} de ${found[0].name || found[0].mmsi}, pero no ${says[other(found[0])]}.`,
      };
    return { mmsi: fits[0].mmsi, by: k };
  }
  return {};
}
