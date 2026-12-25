// List of port calls from a TOS or a port authority. Every list replaces the previous one.
import { choose, guess } from "./adapter.js";

export const callAliases = {
  vessel: ["vesselname", "ship", "shipname", "buque", "barco", "nombrebuque", "vaixellnom"],
  imo: ["imonumber", "imono", "numeroimo", "imolloyds", "lloyds"],
  mmsi: ["mmsinumber"],
  callsign: ["indicativo", "distintivo", "radiocallsign", "senaldellamada"],
  eta: [
    "llegada",
    "llegadaprevista",
    "horallegada",
    "fechallegada",
    "estimatedarrival",
    "estimatedtimeofarrival",
    "etautc",
  ],
  etd: [
    "salida",
    "salidaprevista",
    "horasalida",
    "fechasalida",
    "estimateddeparture",
    "estimatedtimeofdeparture",
    "etdutc",
  ],
  quay: [
    "muelle",
    "berth",
    "berthcode",
    "berthname",
    "quayname",
    "pier",
    "mollcodi",
    "dockpositioncode",
  ],
  bollardFrom: ["bolardoinicio", "bolardoinicial", "bolardodesde", "frombollard", "startbollard"],
  bollardTo: ["bolardofin", "bolardofinal", "bolardohasta", "tobollard", "endbollard"],
  length: [
    "eslora",
    "esloram",
    "esloremetres",
    "eslorametres",
    "loa",
    "loam",
    "vessellengthm",
    "vessellength",
    "shiplength",
  ],
  etb: [
    "atraque",
    "atraqueprevisto",
    "horaatraque",
    "estimatedberthing",
    "estimatedtimeofberthing",
  ],
  ata: ["llegadareal", "atraquereal", "actualarrival", "actualtimeofarrival", "atb", "arrivedat"],
  atd: ["salidareal", "actualdeparture", "actualtimeofdeparture", "departedat"],
  voyageIn: [
    "viajeentrada",
    "inboundvoyage",
    "invoyage",
    "ibvoyage",
    "ibvyg",
    "voyagein",
    "voyage",
    "viaje",
  ],
  voyageOut: ["viajesalida", "outboundvoyage", "outvoyage", "obvoyage", "obvyg", "voyageout"],
  service: ["servicio", "lineservice", "serviceid", "servicecode", "servicename"],
  status: ["estado", "state", "callstatus", "visitstatus", "vesselstatus", "phase"],
  cranes: ["gruas", "gruasasignadas", "assignedcranes", "cranelist", "quaycranes"],
  discharge: ["descarga", "descargas", "movimientosdescarga", "dischargemoves", "dischargecount"],
  load: ["carga", "cargas", "movimientoscarga", "loadmoves", "loadcount"],
};
export const callFields = Object.keys(callAliases);
const names = ["imo", "mmsi", "callsign", "vessel"],
  hours = ["eta", "etd", "etb", "ata", "atd"];

// Whether some columns are those of a list of calls: with the arrival and the ship, and without a
// container. Orders may bring the arrival of their ship as well.
export const isCalls = (map) => Boolean(map?.eta && !map.container && names.some((f) => map[f]));
// Columns of a list of calls, or nothing when the file is a list of orders. A template that fits
// decides before the usual names of the columns do.
export function callMap(headers, templates = []) {
  const own = choose(
    headers,
    templates.filter((t) => isCalls(t.map)),
    callFields,
  );
  if (own) return own;
  const orders = templates.filter((t) => !isCalls(t.map));
  if (guess(headers).container || choose(headers, orders)) return;
  const map = guess(headers, callAliases);
  if (isCalls(map)) return map;
}

// Rule for the hours: one with its zone keeps it, one in a column of UTC, or UTC+1, has that one,
// and any other is in the zone of the process, which the connector sets to that of the terminal.
// With the year last, the day goes before the month.
export function readTime(text, column = "") {
  const s = text.trim().toUpperCase();
  let m = s.match(
    /^(\d{4})-?(\d\d)-?(\d\d)[T ]?(\d\d):?(\d\d)(?::?\d\d(?:[.,]\d+)?)? ?(Z|UTC|GMT|[+-]\d\d(?::?\d\d)?)?$/,
  );
  if (!m) {
    m = s.match(
      /^(\d\d?)[/.-](\d\d?)[/.-](\d{4}|\d\d) +(\d\d?):(\d\d)(?::\d\d)? ?(Z|UTC|GMT|[+-]\d\d(?::?\d\d)?)?$/,
    );
    if (m) m = [m[0], m[3].padStart(4, "20"), m[2], m[1], ...m.slice(4)];
  }
  if (!m) return Number.NaN;
  const [y, mo, d, h, mi] = m.slice(1, 6).map(Number),
    [named, offset] = /(?:utc|gmt)\s*([+-]\d\d?(?::?\d\d)?(?!\d))?/i.exec(column) ?? [],
    zone = m[6] || offset || (named ? "Z" : ""),
    utc = new Date(Date.UTC(y, mo - 1, d, h, mi));
  if (utc.getUTCMonth() !== mo - 1 || utc.getUTCDate() !== d || h > 23 || mi > 59)
    return Number.NaN;
  if (!zone) return new Date(y, mo - 1, d, h, mi).getTime() / 1000;
  const [, sign, hours, minutes = 0] = zone.match(/([+-])(\d\d?):?(\d\d)?$/) ?? [];
  return utc / 1000 - (sign ? (sign === "-" ? -1 : 1) * (hours * 3600 + minutes * 60) : 0);
}
// The last figure of an IMO number checks the other six.
export const validImo = (n) =>
  /^\d{7}$/.test(n) &&
  [...n].slice(0, 6).reduce((s, c, i) => s + c * (7 - i), 0) % 10 === Number(n[6]);

// The calls of a list, with the column of each field in `map`. Hours in UTC seconds and length in
// metres, or null without them. A wrong row refuses the whole list. Two rows with the same ship and
// arrival are one call, and the last one stays.
export function readCalls({ rows }, map) {
  const calls = new Map();
  for (const [i, r] of rows.entries()) {
    // Throws the reason with the number of the row, counted from 1 without the headers
    const fail = (why) => {
      throw Error(`Escala del registro ${i + 1}: ${why}`);
    };
    let call = {};
    for (const f of callFields) {
      const v = map[f] && Object.hasOwn(r, map[f]) ? (r[map[f]] ?? "") : "";
      if (!["number", "string"].includes(typeof v) || String(v).length > 120)
        fail("hay un dato no válido.");
      call[f] = String(v).trim();
    }
    call.imo = call.imo.replace(/^IMO\s*/i, "");
    // Lists write zero, or a number of their own, when they do not have the IMO.
    if (call.imo && !validImo(call.imo)) {
      if (Number(call.imo) !== 0) call.note = `El IMO ${call.imo} del listado no es válido.`;
      call.imo = "";
    }
    if (!/^\d{9}$/.test(call.mmsi)) call.mmsi = "";
    if (!names.some((f) => call[f])) fail("falta el buque.");
    for (const f of hours) {
      const t = call[f] ? readTime(call[f], map[f]) : null;
      if (Number.isNaN(t)) fail(`no se entiende la hora «${call[f]}».`);
      call[f] = t;
    }
    const metres = Number(call.length.replace(",", "."));
    call.length = metres > 0 && metres < 500 ? metres : null;
    call.cranes = call.cranes ? call.cranes.split(/\s*[,;/+|]\s*/).filter(Boolean) : null;
    for (const f of ["discharge", "load"])
      call[f] = /^\d{1,5}$/.test(call[f]) ? Number(call[f]) : null;
    const { vessel, ...rest } = call,
      number = call.imo || call.mmsi || call.callsign;
    call = { ...rest, name: vessel || number, id: `${number || vessel}@${call.eta ?? ""}` };
    calls.set(call.id, call);
  }
  return [...calls.values()];
}
