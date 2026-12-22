import Papa from "papaparse";
import { isEdifact, readEdifact } from "./edifact.js";
// Orders at once and characters per file.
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
export function berthText(j) {
  return [
    j.vessel,
    j.vesselLengthM && `Eslora ${j.vesselLengthM} m`,
    j.quayLengthM ? `${j.quay || "Muelle"} (${j.quayLengthM} m)` : j.quay,
    j.bollardFrom && `Bolardos ${j.bollardFrom} – ${j.bollardTo}`,
  ]
    .filter(Boolean)
    .join(" · ");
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
const key = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^a-z0-9]/g, "");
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
// Among the templates whose columns are all in the file, the one that uses the most.
export function choose(headers, templates, names = fields) {
  const columns = (map) => names.map((f) => map[f] || ""),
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
    throw Error("No es un archivo de texto. Si es de Excel, guárdalo como CSV.");
  return text;
}
export function parseInput(input) {
  const str = input.trim();
  if (str.length > maxSize) throw Error(`Máximo ${maxSize / 1e6} MB.`);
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
      throw Error("JSON incorrecto. Revisa las comillas y las comas.");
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
    if (errors.length || !data.length) throw Error("Revisa el delimitador y las comillas del CSV.");
    const headers = data.shift().map((x) => x.trim());
    if (headers.includes("") || new Set(headers).size !== headers.length)
      throw Error("Hay cabeceras vacías o repetidas.");
    rows = data.map((a, i) => {
      if (a.length !== headers.length)
        throw Error(`Registro ${i + 1} con columnas de más o de menos.`);
      return Object.fromEntries(headers.map((h, k) => [h, a[k]]));
    });
  }
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > maxOrders ||
    rows.some((r) => !r || typeof r !== "object" || Array.isArray(r))
  )
    throw Error(`Se esperan entre 1 y ${maxOrders} órdenes en formato tabular.`);
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  if (!headers.length || headers.length > 100) throw Error("Se esperan entre 1 y 100 columnas.");
  return { rows, headers, format, skipped, calls };
}
export function normalise({ rows, headers }, map = guess(headers)) {
  const used = fields.map((f) => map[f]).filter(Boolean);
  if (required.some((f) => !map[f]) || used.some((h) => !headers.includes(h)))
    throw Error("Asigna orden, contenedor, origen y destino, y revisa las columnas.");
  if (new Set(used).size !== used.length) throw Error("Cada columna solo puede usarse una vez.");
  const ids = new Set();
  return rows.map((r, i) => {
    const job = {};
    for (const f of fields) {
      const v = map[f] && Object.hasOwn(r, map[f]) ? (r[map[f]] ?? "") : "";
      if (!["number", "string"].includes(typeof v) || String(v).length > 120)
        throw Error(`Dato no válido en el registro ${i + 1}.`);
      job[f] = String(v).trim();
    }
    if (required.some((f) => !job[f])) throw Error(`Registro ${i + 1} incompleto.`);
    if (ids.has(job.id)) throw Error(`Orden duplicada en el registro ${i + 1}.`);
    ids.add(job.id);
    job.container = job.container.toUpperCase().replace(/[ -]/g, "");
    if (!/^[A-Z]{4}\d{7}$/.test(job.container))
      throw Error(`Registro ${i + 1}: se esperan cuatro letras y siete cifras.`);
    for (const field of ["quayLengthM", "vesselLengthM"]) {
      if (!job[field]) continue;
      const metres = job[field].replace(",", ".");
      if (!/^\d+(?:\.\d+)?$/.test(metres) || !(Number(metres) > 0))
        throw Error(`Registro ${i + 1} · Indica una longitud positiva en metros.`);
      job[field] = String(Number(metres));
    }
    if (Boolean(job.bollardFrom) !== Boolean(job.bollardTo))
      throw Error(`Registro ${i + 1} · Indica los dos bolardos.`);
    return job;
  });
}
export const example = `id;type;container;origin;destination;equipment;status;operator;vessel;vesselLengthM;quay;quayLengthM;bollardFrom;bollardTo
DEMO-01;Descarga;MSCU1234566;Barcelona Express;A03-008-03-04;STS-03;Asignada;MSC;Barcelona Express;228;Muelle 1;620;B02;B16
DEMO-02;Carga;MSKU0004640;A04;Maersk Namsos;RTG-A04;Pendiente;MAERSK;Maersk Namsos;172;Muelle 1;620;B17;B27`;
