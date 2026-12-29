// Texts that are written in Spanish somewhere else: words that are also data, such as the
// status of an order, and sentences of the connector. They are translated only to show them.
import { lang, t } from "./index.js";

export const patterns = [
  // Places of the terminal and of the EDIFACT messages
  "Muelle {n}",
  "Bolardos {from} – {to}",
  "Cola de {block}",
  "Camión hacia {block}",
  "Camión desde {block}",
  "Shuttle hacia {block}",
  "Shuttle desde {block}",
  "Vía {n}",
  "Puerta {n}",
  "Celda {cell}",
  "Buque {cell}",
  "Tren {id}",
  "Camión {id}",
  "Barcaza {id}",
  "Transporte {id}",
  // Ship list and AIS of the connector
  "Hay {n} barcos con {what} de esta escala.",
  "Coincide {what} de {ship}, pero no {other}.",
  "El IMO {imo} del listado no es válido.",
  "Responde con el error {status}.",
  "El registro {n} no tiene número de tren.",
  "No se entiende la hora del registro {n}.",
];
const forms = patterns.map((p) => [
  p,
  new RegExp(`^${p.replace(/\./g, "\\.").replace(/\{(\w+)\}/g, "(?<$1>.+)")}$`),
]);
// The text as it came when the interface is in Spanish or there is no translation. What fills the
// holes of a pattern is translated too.
export function phrase(text) {
  if (lang === "es" || !text) return text;
  // A whole sentence goes before the patterns: «Transporte a muelle» is not a transport.
  const whole = t(text);
  if (whole !== text) return whole;
  for (const [pattern, form] of forms) {
    const found = text.match(form)?.groups;
    if (found)
      return t(pattern, Object.fromEntries(Object.entries(found).map(([k, v]) => [k, t(v)])));
  }
  return text;
}
