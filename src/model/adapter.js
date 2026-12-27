import Papa from "papaparse";
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { isEdifact, readEdifact } from "./edifact.js";
// Orders at once, and size of a file: its characters here, its bytes where it is opened.
export const maxOrders = 20000,
  maxSize = 10_000_000;
export const berthFields = {
  vessel: "Buque",
  vesselLengthM: "Eslora (m)",
  quay: "Muelle",
  quayLengthM: "Longitud del muelle (m)",
  bollardFrom: "Bolardo inicial",
  bollardTo: "Bolardo final",
};
// Ship, length, quay and bollards of an order, as far as it has them, in the language of the
// interface. The viewer asks for it on every frame, for the selected quay crane.
export function berthText(j) {
  return [
    j.vessel,
    j.vesselLengthM && t("Eslora {m} m", { m: j.vesselLengthM }),
    j.quayLengthM ? `${phrase(j.quay || "Muelle")} (${j.quayLengthM} m)` : phrase(j.quay),
    j.bollardFrom && t("Bolardos {from} – {to}", { from: j.bollardFrom, to: j.bollardTo }),
  ]
    .filter(Boolean)
    .join(", ");
}
const aliases = {
  id: [
    "orden",
    "jobid",
    "joborder",
    "joborderid",
    "orderid",
    "workinstruction",
    "wiid",
    "numeroorden",
  ],
  type: ["tipo", "jobtype", "tipooperacion", "movetype", "operation", "operacion"],
  container: [
    "contenedor",
    "matricula",
    "containerid",
    "containerno",
    "containernumber",
    "cntr",
    "unitid",
    "equipmentnumber",
  ],
  operator: ["naviera", "line", "lineoperator", "shippingline", "carrier"],
  origin: ["origen", "from", "fromloc", "fromposition", "source", "sourceposition", "posorigen"],
  destination: ["destino", "to", "toloc", "toposition", "target", "targetposition", "posdestino"],
  equipment: ["equipo", "maquina", "che", "cheid", "equipmentid", "crane", "grua"],
  status: ["estado", "state", "jobstatus", "movestatus"],
  stage: ["fase", "step", "currentstage", "paso"],
  iso: ["isocode", "isotype", "tipoiso", "codigoiso", "sizetype", "typeiso", "iso6346"],
  temperature: [
    "temp",
    "temperatura",
    "temperaturec",
    "temperaturac",
    "setpoint",
    "consigna",
    "reefertemp",
    "reefertemperature",
    "temprequired",
    "requiredtemp",
  ],
  hazard: [
    "imdg",
    "imdgclass",
    "claseimdg",
    "imoclass",
    "claseimo",
    "hazardclass",
    "hazardous",
    "dangerous",
    "dangerousgoods",
    "dg",
    "dgclass",
    "peligrosa",
    "mercanciapeligrosa",
  ],
  vessel: ["buque", "barco", "vesselname", "shipname", "nombrebuque"],
  vesselLengthM: ["loa", "loam", "eslora", "esloram", "vessellength"],
  quay: ["muelle", "quayname", "quayid", "berth", "pier"],
  quayLengthM: [
    "quaylength",
    "muellem",
    "metrosmuelle",
    "longitudmuelle",
    "longitudmuellem",
    "longituddelmuellem",
    "berthlengthm",
  ],
  bollardFrom: [
    "bolardoinicio",
    "bolardoinicial",
    "bolardodesde",
    "firstbollard",
    "frombollard",
    "startbollard",
  ],
  bollardTo: [
    "bolardofin",
    "bolardofinal",
    "bolardohasta",
    "lastbollard",
    "tobollard",
    "endbollard",
  ],
};
export const fields = Object.keys(aliases);
export const required = ["id", "container", "origin", "destination"];
// How headers are compared: «Eslora (m)» is esloram. The aliases are already written like that.
const key = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
// The header of each field, or "" when there is none. A header with the name of the field goes
// before one of its aliases. `known` has the fields to look for, by default the ones of an order.
export function guess(headers, known = aliases) {
  return Object.fromEntries(
    Object.keys(known).map((f) => [
      f,
      headers.find((h) => key(h) === key(f)) ||
        headers.find((h) => known[f].includes(key(h))) ||
        "",
    ]),
  );
}
// The `map` of the template that uses the most columns, among those with all of them in the file.
export function choose(headers, templates, names = fields) {
  // The headers of a template in the order of the fields, so that two of them can be compared
  const columns = (map) => names.map((f) => map[f] || ""),
    // How many fields a template fills
    count = ({ map }) => columns(map).filter(Boolean).length,
    fits = templates.filter(({ map }) => columns(map).every((h) => !h || headers.includes(h))),
    most = Math.max(...fits.map(count)),
    best = fits.filter((t) => count(t) === most);
  if (new Set(best.map((t) => JSON.stringify(columns(t.map)))).size > 1)
    throw Error(`Encajan varias plantillas: ${best.map((t) => t.name).join(", ")}. Deja solo una.`);
  return best[0]?.map;
}
// Windows programs often save CSV files in their own encoding and not in UTF-8.
export function decode(bytes) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    text = new TextDecoder("windows-1252").decode(bytes);
  }
  if (text.includes("\0"))
    throw Error(t("No es un archivo de texto. Si es de Excel, guárdalo como CSV."));
  return text;
}
// Rows of a file as they come, be it EDIFACT, JSON or delimited text: normalise() or readCalls()
// check what is in them. Only EDIFACT fills `format`, `skipped` (units without a container number)
// and `calls` (its ships). Throws a text that is ready to show.
export function parseInput(input) {
  const str = input.trim();
  if (str.length > maxSize) throw Error(t("Máximo {n} MB.", { n: maxSize / 1e6 }));
  let rows,
    format = "",
    skipped = 0,
    calls;
  if (isEdifact(str)) ({ rows, format, skipped, calls } = readEdifact(str));
  else if (/^[[{]/.test(str)) {
    let data;
    try {
      data = JSON.parse(str);
    } catch {
      throw Error(t("JSON incorrecto. Revisa las comillas y las comas."));
    }
    rows = Array.isArray(data)
      ? data
      : (data.jobs ?? data.orders ?? data.calls ?? data.data ?? [data]);
  } else {
    const { errors, data } = Papa.parse(str, {
      skipEmptyLines: "greedy",
      delimitersToGuess: [",", ";", "\t", "|"],
      preview: maxOrders + 2,
    });
    if (errors.length || !data.length)
      throw Error(t("Revisa el delimitador y las comillas del CSV."));
    const headers = data.shift().map((x) => x.trim());
    if (headers.includes("") || new Set(headers).size !== headers.length)
      throw Error(t("Hay cabeceras vacías o repetidas."));
    // Before the rows are made: thousands of them with hundreds of columns take the memory.
    if (headers.length > 100) throw Error(t("Se esperan entre 1 y 100 columnas."));
    rows = data.map((a, i) => {
      if (a.length !== headers.length)
        throw Error(t("Registro {n} con columnas de más o de menos.", { n: i + 1 }));
      return Object.fromEntries(headers.map((h, k) => [h, a[k]]));
    });
  }
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > maxOrders ||
    rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))
  )
    throw Error(t("Se esperan entre 1 y {n} órdenes en formato tabular.", { n: maxOrders }));
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (!headers.length || headers.length > 100) throw Error(t("Se esperan entre 1 y 100 columnas."));
  return { rows, headers, format, skipped, calls };
}
// The rows with «Sin indicar» where they only say one end of an order. A column that is empty in all
// of them is another one, so then they stay as they are.
export function filled(rows, map) {
  const empty = (r, f) => !String(r[map[f]] ?? "").trim(),
    ends = [
      ["origin", "destination"],
      ["destination", "origin"],
    ].filter(([f]) => rows.some((r) => !empty(r, f)));
  return rows.map((r) => {
    const [f] = ends.find(([f, other]) => empty(r, f) && !empty(r, other)) ?? [];
    return f ? { ...r, [map[f]]: "Sin indicar" } : r;
  });
}
// Fields that only serve to warn, so nothing in them refuses a list
const noted = ["temperature", "hazard"];
// One of them as text. A TOS may say it with yes or no, as a list or in a long text.
function brief(v) {
  if (Array.isArray(v)) return brief(v.filter((o) => typeof o !== "object").join(", "));
  return typeof v === "object" ? "" : String(v).slice(0, 120);
}
// The rows as orders: every field as text, "" when it is missing, the container without spaces or
// dashes and the lengths in metres with a decimal point. `map` tells the header of each field.
export function normalise({ rows, headers }, map = guess(headers)) {
  const used = fields.map((f) => map[f]).filter(Boolean);
  if (required.some((f) => !map[f]) || used.some((h) => !headers.includes(h)))
    throw Error(t("Asigna orden, contenedor, origen y destino, y revisa las columnas."));
  if (new Set(used).size !== used.length) throw Error(t("Cada columna solo puede usarse una vez."));
  const ids = new Set();
  // One wrong row refuses the whole list, so server/tos.js passes them one by one.
  return filled(rows, map).map((r, i) => {
    const job = {};
    for (const f of fields) {
      let v = map[f] && Object.hasOwn(r, map[f]) ? (r[map[f]] ?? "") : "";
      if (noted.includes(f)) v = brief(v);
      if (!["number", "string"].includes(typeof v) || String(v).length > 120)
        throw Error(t("Dato no válido en el registro {n}.", { n: i + 1 }));
      // PostgreSQL refuses a null character, and with it the other orders that go along.
      job[f] = String(v).replaceAll("\0", "").trim();
    }
    if (required.some((f) => !job[f])) throw Error(t("Registro {n} incompleto.", { n: i + 1 }));
    if (ids.has(job.id)) throw Error(t("Orden duplicada en el registro {n}.", { n: i + 1 }));
    ids.add(job.id);
    job.container = job.container.toUpperCase().replace(/[ -]/g, "");
    job.iso = job.iso.toUpperCase();
    if (!/^[A-Z]{4}\d{7}$/.test(job.container))
      throw Error(t("Registro {n}: se esperan cuatro letras y siete cifras.", { n: i + 1 }));
    for (const field of ["quayLengthM", "vesselLengthM"]) {
      if (!job[field]) continue;
      const metres = job[field].replace(",", ".");
      if (!/^\d+(?:\.\d+)?$/.test(metres) || !(Number(metres) > 0))
        throw Error(t("Registro {n}: indica una longitud positiva en metros.", { n: i + 1 }));
      job[field] = String(Number(metres));
    }
    if (Boolean(job.bollardFrom) !== Boolean(job.bollardTo))
      throw Error(t("Registro {n}: indica los dos bolardos.", { n: i + 1 }));
    return job;
  });
}
export const example = `id;type;container;origin;destination;equipment;status;operator;vessel;vesselLengthM;quay;quayLengthM;bollardFrom;bollardTo;iso;temperature;hazard
DEMO-01;Descarga;MSCU1234566;Barcelona Express;A03-008-03-04;STS-03;Asignada;MSC;Barcelona Express;228;Muelle 1;620;B02;B16;22G1;;
DEMO-02;Carga;MSKU0004640;A04;Maersk Namsos;RTG-A04;Pendiente;MAERSK;Maersk Namsos;172;Muelle 1;620;B17;B27;45R1;;`;
