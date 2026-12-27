// Lists of orders that are right for a plan, written in the ways of many TOS, for the tests of the
// warnings: none of them may give any.
import { preset, terminal } from "../src/model/layout.js";
import { known } from "../src/model/names.js";

const ship = known(terminal(preset())).ships[0];
// Numbers at random, always the same ones for a seed
export function dice(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let v = Math.imul(a ^ (a >>> 15), 1 | a);
    v = (v + Math.imul(v ^ (v >>> 7), 61 | v)) ^ v;
    return ((v ^ (v >>> 14)) >>> 0) / 2 ** 32;
  };
}
let last = 0;
// An order as normalise() leaves it
export function job(more) {
  last++;
  return {
    id: `WI-${last}`,
    type: "Descarga",
    container: `TSTU${1000000 + last}`,
    origin: ship,
    destination: "A02",
    equipment: "",
    status: "Pendiente",
    iso: "42G1",
    vessel: ship,
    quay: "",
    bollardFrom: "",
    bollardTo: "",
    ...more,
  };
}
// Blocks of a plan with their bays and what goes before them in their line, of bays and of rows
export function blocksOf(plan) {
  const list = plan.plan.blocks.map((b) => ({
    name: b.name,
    // The ones that are drawn
    rows: Math.max(...plan.blocks.filter((o) => o.name === b.name).map((o) => o.rows + o.extra)),
    tiers: b.tiers,
    turn: b.turn,
    along: b.turn ? -b.z : b.x,
    across: b.turn ? b.x : b.z,
    bays: plan.blocks.filter((o) => o.name === b.name).reduce((n, o) => n + o.bays.length, 0),
  }));
  // The sum of something of the ones before a block in its line
  const before = (b, along, across, what) =>
    list
      .filter(
        (o) => o.turn === b.turn && Math.abs(o[across] - b[across]) < 6 && o[along] < b[along],
      )
      .reduce((n, o) => n + o[what], 0);
  return list.map((b, i) => ({
    ...b,
    i,
    bayFrom: before(b, "along", "across", "bays"),
    rowFrom: before(b, "across", "along", "rows"),
  }));
}
// A number with zeros on the left. A letter stays as it is.
export const pad = (v, n = 2) => (typeof v === "number" ? String(v).padStart(n, "0") : v);
// Ways of writing a position. `k`, `r` and `h` are its bay of 40 ft, its row and its tier, from 0, and
// `half` is the one of 20 ft in that bay.
export const usual = {
  bay: ({ k, feet, half }) => 4 * k + (feet === 20 ? 1 + 2 * half : 2),
  row: ({ r }) => r + 1,
  tier: ({ h }) => h + 1,
  write: (b, bay, row, tier) => `${b.name}-${pad(bay)}-${pad(row)}-${pad(tier)}`,
};
const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
export const ways = {
  "impares para 20 pies y pares para 40": {},
  "solo impares, con la primera mitad para 40 pies": {
    bay: ({ k, feet, half }) => 4 * k + 1 + (feet === 20 ? 2 * half : 0),
  },
  "correlativas de 20 pies": { bay: ({ k, feet, half }) => 2 * k + 1 + (feet === 20 ? half : 0) },
  "correlativas de 40 pies": { bay: ({ k }) => k + 1 },
  "correlativas desde 0": { bay: ({ k }) => k },
  "bahías de diez en diez": { bay: ({ k }) => 10 * (k + 1) },
  "bahías desde la centena de cada bloque": {
    bay: (o, b) => 100 * (1 + (b.i % 9)) + usual.bay(o),
  },
  "bahías seguidas de un bloque al siguiente": { bay: (o, b) => 4 * b.bayFrom + usual.bay(o) },
  "bahías seguidas y correlativas": { bay: ({ k }, b) => b.bayFrom + k + 1 },
  "bahías de atrás adelante": { bay: (o, b) => usual.bay({ ...o, k: b.bays - 1 - o.k }) },
  "filas con letras": { row: ({ r }) => letters[r] },
  "filas con todas las letras": { row: ({ r }) => String.fromCharCode(65 + r) },
  "filas con minúsculas": { row: ({ r }) => letters[r].toLowerCase() },
  "filas desde 0": { row: ({ r }) => r },
  "filas de diez en diez": { row: ({ r }) => 10 * (r + 1) },
  "filas seguidas de un bloque al siguiente": { row: ({ r }, b) => b.rowFrom + r + 1 },
  "la calle de camiones es la última fila": { lane: (b) => b.rows + 1 },
  "la calle de camiones es la fila 0": { lane: () => 0 },
  "la calle de camiones es la fila 1": { row: ({ r }) => r + 2, lane: () => 1 },
  "la calle de camiones es la fila T": { row: ({ r }) => letters[r], lane: () => "T" },
  "la calle de camiones es la fila 99": { lane: () => 99 },
  "la calle de camiones es la letra siguiente": {
    row: ({ r }) => letters[r],
    lane: (b) => letters[b.rows],
  },
  "alturas desde 0": { tier: ({ h }) => h },
  "alturas de diez en diez": { tier: ({ h }) => 10 * (h + 1) },
  "alturas de dos en dos": { tier: ({ h }) => 2 * h + 2 },
  "alturas de dos en dos desde 0": { tier: ({ h }) => 2 * h },
  "alturas como en cubierta": { tier: ({ h }) => 82 + 2 * h },
  "la fila antes que la bahía": {
    write: (b, bay, row, tier) => `${b.name}-${pad(row)}-${pad(bay)}-${tier}`,
  },
  "la altura antes que la fila": {
    write: (b, bay, row, tier) => `${b.name}-${pad(bay)}-${tier}-${pad(row)}`,
  },
  "la altura antes que la bahía, y la fila al final": {
    write: (b, bay, row, tier) => `${b.name}-${tier}-${pad(bay)}-${pad(row)}`,
  },
  "la altura y la fila antes que la bahía": {
    write: (b, bay, row, tier) => `${b.name}-${tier}-${pad(row)}-${pad(bay)}`,
  },
  "la fila y la altura antes que la bahía": {
    write: (b, bay, row, tier) => `${b.name}-${pad(row)}-${tier}-${pad(bay)}`,
  },
  "posiciones sin altura": { write: (b, bay, row) => `${b.name}-${pad(bay)}-${pad(row)}` },
  "posiciones solo con la bahía": { write: (b, bay) => `${b.name}-${pad(bay)}` },
  "solo el bloque": { write: (b) => b.name },
  "bahías de tres cifras": {
    write: (b, bay, row, tier) => `${b.name}-${pad(bay, 3)}-${pad(row)}-${pad(tier)}`,
  },
  "puntos por separador": { write: (b, ...rest) => [b.name, ...rest].join(".") },
  "espacios por separador": { write: (b, ...rest) => [b.name, ...rest].join(" ") },
  "barras por separador": { write: (b, ...rest) => [b.name, ...rest].join("/") },
  "el bloque partido y en minúsculas": {
    write: (b, bay, row, tier) =>
      `${b.name[0].toLowerCase()}-${b.name.slice(1)} ${pad(bay)}.${row}.${tier}`,
  },
  "el bloque sin el cero": {
    write: (b, bay, row, tier) => `${b.name.replace(/0(?=\d)/, "")}-${pad(bay)}-${row}-${tier}`,
  },
  "todo seguido": { write: (b, bay, row, tier) => `${b.name}${pad(bay)}${pad(row)}${tier}` },
  "todo seguido, con la altura tras un punto": {
    row: ({ r }) => letters[r],
    write: (b, bay, row, tier) => `${b.name}${pad(bay)}${row}.${tier}`,
  },
  "bahía y fila juntas": { write: (b, bay, row, tier) => `${b.name}-${pad(bay)}${row}-${tier}` },
  "otro número entre el bloque y la bahía": {
    write: (b, bay, row, tier) => `${b.name}-1-${pad(bay)}-${row}-${tier}`,
  },
  "bloques partidos en norte y sur": {
    write: (b, bay, row, tier) => `${b.name}${bay % 2 ? "N" : "S"}-${pad(bay)}-${row}-${tier}`,
  },
};
// `n` orders that a terminal could have, each container in its own place, written in a `way`
export function right(plan, way, n, seed) {
  const roll = dice(seed),
    pick = (list) => list[Math.floor(roll() * list.length)],
    { bay, row, tier, write, lane } = { ...usual, ...way },
    blocks = blocksOf(plan),
    ships = known(plan).ships,
    taken = new Set(),
    list = [];
  // A free place for a container of some feet, or for two of 20 ft
  function place(feet) {
    for (;;) {
      const b = pick(blocks),
        at = {
          k: Math.floor(roll() * b.bays),
          r: Math.floor(roll() * b.rows),
          h: Math.floor(roll() * b.tiers),
          feet,
        },
        key = [b.name, at.k, at.r, at.h].join();
      if (taken.has(key)) continue;
      taken.add(key);
      return {
        b,
        at(half) {
          const o = { ...at, half };
          return write(b, bay(o, b), row(o, b), tier(o, b));
        },
      };
    }
  }
  // Where the truck stands in a block, if the TOS has a row for it
  const side = (b) =>
    lane ? `${b.name}-02-${lane(b)}-1` : pick(["Puerta", "GATE 1", "TT-104", "Sin indicar"]);
  while (list.length < n) {
    const [feet, iso] = pick([
        [20, "22G1"],
        [20, "2210"],
        [40, "42G1"],
        [40, "45G1"],
        [40, "45R1"],
        [45, "L5G1"],
      ]),
      type = pick(["Descarga", "Carga", "Entrada", "Salida", "Patio"]),
      status = pick(["Pendiente", "Asignada", "En curso", "Completada", "Anulada"]),
      vessel = pick(ships),
      { b, at } = place(feet),
      next = type === "Patio" && place(feet);
    for (const half of feet === 20 ? [0, 1] : [0]) {
      const [origin, destination] = {
          Descarga: () => [vessel, at(half)],
          Carga: () => [at(half), vessel],
          Entrada: () => [side(b), at(half)],
          Salida: () => [at(half), side(b)],
          Patio: () => [at(half), next.at(half)],
        }[type](),
        sea = type === "Descarga" || type === "Carga";
      list.push(
        job({
          type,
          status,
          iso,
          origin,
          destination,
          vessel: sea ? vessel : "",
          equipment: pick(sea ? ["STS-01", "QC 2", "TT-12"] : ["", "RTG-77", "YC-A03", "AGV 9"]),
        }),
      );
    }
  }
  return list;
}
