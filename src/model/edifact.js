import { t } from "../i18n/index.js";

// Reader for the EDIFACT messages that terminals exchange with shipping lines, as described
// in the public SMDG manuals. Each container becomes a row with the fields of the adapter.
export const isEdifact = (text) => /^(UNA|UNB\+|UNH\+)/.test(text);
const and = ` ${t("y")} `;
// Releases checked against their manual. Any other one is refused.
const releases = {
  COPRAR: ["95B", "00B"],
  COARRI: ["95B", "00B"],
  CODECO: ["95B", "00B"],
  BAPLIE: ["95B", "13B"],
};
const moves = {
  COPRAR: { 43: "Descarga", 45: "Carga", 118: "Descarga", 121: "Carga" },
  COARRI: { 98: "Descarga", 270: "Carga", 119: "Descarga", 122: "Carga" },
  CODECO: { 34: "Entrada", 36: "Salida", 109: "Entrada", 111: "Salida" },
};

// Segments as [tag, ...elements], and every element as a list of components.
function split(text) {
  let [component, element, release, end] = ":+?'";
  if (text.startsWith("UNA")) {
    [component, element, , release, , end] = text.slice(3, 9);
    text = text.slice(9);
  }
  const segments = [];
  let segment = [[""]];
  const add = (c) => {
    const parts = segment.at(-1);
    parts[parts.length - 1] += c;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n" || c === "\r") continue;
    if (c === release && release !== " ") add(text[++i] ?? "");
    else if (c === component) segment.at(-1).push("");
    else if (c === element) segment.push([""]);
    else if (c === end) {
      segment[0] = segment[0][0].trim();
      segments.push(segment);
      segment = [[""]];
    } else add(c);
  }
  if (segment.length > 1 || segment[0].join("").trim())
    throw Error(t("Archivo EDIFACT incompleto: falta el final del último segmento."));
  return segments;
}
function messages(segments) {
  const out = [];
  let open = null;
  for (const s of segments) {
    if (s[0] === "UNH") {
      if (open) break;
      open = [];
    }
    open?.push(s);
    if (s[0] !== "UNT" || !open) continue;
    if (Number(s[1]?.[0]) !== open.length)
      throw Error(
        t("El mensaje dice tener {n} segmentos y tiene {found}.", {
          n: s[1]?.[0],
          found: open.length,
        }),
      );
    out.push(open);
    open = null;
  }
  if (open || !out.length)
    throw Error(t("Archivo EDIFACT incompleto: falta un mensaje o su final."));
  return out;
}
const find = (list, tag, ...codes) =>
  list.find((s) => s[0] === tag && (!codes.length || codes.includes(s[1]?.[0])));
// Local time at the port of the message, with day and hour.
const when = (list, ...codes) => {
  const [, time = "", format] = find(list, "DTM", ...codes)?.[1] ?? [];
  return format === "203" && /^\d{12}$/.test(time) ? time : "";
};
const code = (segment, element) => segment?.[element]?.[0]?.trim() || "";
// Port and, when it is given, its berth or terminal.
const place = (loc) => [code(loc, 2), code(loc, 3)].filter(Boolean).join(" ");

// Units of a message, each with its own segments. A bay plan opens with the cell and may
// hold several units in it. The other messages open with the container.
function units(body, plan) {
  const out = [];
  let cell = [],
    unit = null;
  for (const s of body) {
    if (plan && s[0] === "LOC" && s[1]?.[0] === "147") {
      cell = [s];
      unit = null;
    } else if (s[0] === "EQD") {
      if (cell.length > 200 || out.length >= 20000)
        throw Error(t("Celda o plano demasiado grande."));
      unit = [...cell, s];
      out.push(unit);
    } else if (unit) unit.push(s);
    else cell.push(s);
  }
  return out;
}
function readMessage(message) {
  const [type, version, release] = message[0][2] ?? [],
    format = `${type} ${version}.${release}`;
  if (!Object.hasOwn(releases, type))
    throw Error(t("No se lee el mensaje EDIFACT {type}.", { type }));
  if (version !== "D" || !releases[type].includes(release))
    throw Error(
      t("No se lee {format}. Versiones admitidas: {list}.", {
        format,
        list: releases[type].map((r) => `D.${r}`).join(and),
      }),
    );
  const plan = type === "BAPLIE",
    bgm = find(message, "BGM"),
    move = plan ? "A bordo" : moves[type][code(bgm, 1)];
  if (!move) throw Error(t("No se lee {type} con el código {code}.", { type, code: code(bgm, 1) }));
  const start = message.findIndex((s) =>
      plan ? s[0] === "LOC" && s[1]?.[0] === "147" : s[0] === "EQD",
    ),
    head = start < 0 ? message : message.slice(0, start),
    body = start < 0 ? [] : message.slice(start);
  const main = find(head, "TDT", "20"),
    voyage = code(main, 2),
    vessel = main?.[8]?.[3]?.trim() || code(main, 8),
    carrier = code(find(head, "NAD", "CF") ?? find(head, "NAD", "CA"), 2),
    cancelled = ["1", "3"].includes(code(bgm, 3));
  // The hours of a bay plan are those of another port.
  const [id = "", list, agency] = main?.[8] ?? [],
    call = {
      vessel,
      imo: ["146", "IMO"].includes(list) || agency === "11" ? id.trim() : "",
      callsign: ["103", "CALLSIGN"].includes(list) ? id.trim() : "",
      eta: plan ? "" : when(head, "132"),
      etd: plan ? "" : when(head, "133"),
    };
  const quay = place(find(head, "LOC", move === "Carga" ? "9" : "11")) || "Terminal";
  const rows = [];
  let skipped = 0;
  for (const own of units(body, plan)) {
    const [kind, number] = [code(find(own, "EQD"), 1), code(find(own, "EQD"), 2)];
    const attached = plan ? own.filter((s) => s[0] === "EQA" && code(s, 1) === "CN") : [];
    const cell = code(find(own, "LOC", "147"), 2),
      ship = [vessel || "Buque", cell].filter(Boolean).join(" ");
    let origin, destination;
    if (plan) {
      origin = code(find(own, "LOC", "9"), 2) || "Sin indicar";
      destination = code(find(own, "LOC", "11"), 2) || "Sin indicar";
    } else if (type === "CODECO") {
      const inland = find(own, "TDT", "1", "10", "30"),
        name = { 2: "Tren", 3: "Camión", 8: "Barcaza" }[code(inland, 3)] || "Transporte",
        road = [name, code(inland, 8)].filter(Boolean).join(" "),
        gate = place(find(own, "LOC", "165", "175")) || "Terminal";
      [origin, destination] = move === "Entrada" ? [road, gate] : [gate, road];
    } else [origin, destination] = move === "Carga" ? [quay, ship] : [ship, quay];
    const operator = code(find(own, "NAD", "CF") ?? find(own, "NAD", "CA"), 2) || carrier;
    for (const id of [kind === "CN" ? number : "", ...attached.map((s) => code(s, 2))]) {
      const container = id.toUpperCase().replace(/[ -]/g, "");
      if (!/^[A-Z]{4}\d{7}$/.test(container)) {
        skipped++;
        continue;
      }
      rows.push({
        // The order and its report share the reference, so the report updates the order.
        id: [move, container, voyage].filter(Boolean).join("-"),
        type: move,
        container,
        operator,
        origin,
        destination,
        status: cancelled ? "Anulada" : type === "COPRAR" ? "Pendiente" : plan ? "" : "Completada",
        stage: plan && cell ? `Celda ${cell}` : "",
        vessel,
      });
    }
  }
  return { format, rows, skipped, call: type === "CODECO" || cancelled ? null : call };
}
export function readEdifact(text) {
  const read = messages(split(text)).map(readMessage),
    rows = new Map();
  for (const m of read)
    for (const row of m.rows) {
      rows.delete(row.id);
      rows.set(row.id, row);
    }
  if (!rows.size) throw Error(t("El archivo EDIFACT no trae ningún contenedor con su matrícula."));
  return {
    rows: [...rows.values()],
    format: [...new Set(read.map((m) => m.format))].join(and),
    skipped: read.reduce((n, m) => n + m.skipped, 0),
    calls: read.map((m) => m.call).filter((c) => c?.imo || c?.callsign),
  };
}
