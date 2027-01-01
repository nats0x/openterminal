import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { callOf, callsBetween, type portCalls, shipOf } from "./calls.js";
import { type exchange, period as exchangePeriod } from "./exchange.js";
import type { terminal } from "./layout.js";
import { isLoading, moveSeconds, type RailSite, railUnit, trainPeriod } from "./rail.ts";
import { yardMoves } from "./railyard.ts";
import {
  brought,
  cycleSeconds,
  firsts,
  jobAt,
  jobs,
  laneFeet,
  lateAt,
  lines,
  machineOf,
  round,
  splitAt,
  takes,
  turnsOf,
  unitText,
  yardCrane,
} from "./sim.js";
import { bayText, exchangeFeet, sizeOf } from "./sizes.js";
import { type dispatch, maxStations } from "./traffic.js";

// Movement log. The operation is a function of time, so the log of any window is
// worked out on demand instead of being recorded.
export const kinds = ["Descarga", "Carga", "Patio", "Puerta", "Tren", "Buque"] as const;
export type Kind = (typeof kinds)[number];
export interface Movement {
  t: number;
  kind: Kind;
  text: string;
  unit: string; // both numbers of two of 20 ft that a crane takes together
  size: string; // in feet, or nothing for a ship
  operator: string;
  equipment: string;
  from: string;
  to: string;
}
export const maxWindow = 24 * 3600;
const margin = 1800;

// Remainder from 0 to k - 1, also when n is negative
const mod = (n: number, k: number) => ((n % k) + k) % k;
// Number for code() of the container of a crane cycle. `index` is the one of the crane in G.cranes,
// where there is room for 56, eight ships with seven each. Half a cycle more is the other one of
// two of 20 ft, which has the number of three days and a half later. The scene and the log both
// take it from here, so that they agree.
export const laneUnit = (key: number, index: number) => {
  const cycle = Math.floor(key) + (key % 1 ? 2100 : 0);
  return mod(cycle, 4200) * 448 + index * 8 + mod(3 * jobs[mod(cycle + 6, round)].mix + index, 8);
};
// And of the other container of 20 ft that goes with the one of a cycle
export const laneMate = (cycle: number, index: number) => laneUnit(cycle + 0.5, index);
// The same for the container that a road truck brings to a station on a turn, or takes away
export const gateUnit = (turn: number, station: number) => {
  const first = brought(turn);
  return firsts.gate + (mod(first, 6500) * maxStations + station) * 8 + mod(first * 5 + station, 8);
};
// And the other one of two of 20 ft that a road truck takes together, five days and a half later
export const gateMate = (turn: number, station: number) => gateUnit(turn + 3240, station);
// The same for the container that comes to a block of an exchange in a lap of its crane
export const exchangeUnit = (lap: number, crane: number) =>
  firsts.exchange + (mod(lap, 2000) * 2 + crane) * 8 + mod(lap * 5 + 3 * crane, 8);

// The same for the other one of 20 ft, half a turn of the numbers later
export const exchangeMate = (lap: number, crane: number) => exchangeUnit(lap + 1000, crane);

type Terminal = ReturnType<typeof terminal>;
type Traffic = ReturnType<typeof dispatch>;
type Port = ReturnType<typeof portCalls>;

// Name of a lane of a gate, which says the gate when there are several
const laneName = ({ gates }: Terminal, gate: number, lane: number) =>
  gates.length > 1
    ? t("Puerta {n}, carril {k}", { n: gate + 1, k: lane + 1 })
    : t("Carril {n}", { n: lane + 1 });

// Movements from `from` up to `to`, in UTC seconds, by time. A day has tens of thousands. With
// `port`, `traffic` has to be its own. Without it the cranes never stop and no ship comes or goes.
export function movements(
  G: Terminal,
  traffic: Traffic,
  from: number,
  to: number,
  port?: Port,
): Movement[] {
  const log: Movement[] = [];
  // Adds a movement if it falls within the window. n is for code(), `rest` is the equipment, the
  // origin and the destination, and `mate` the number of the other one of a pair of 20 ft.
  const add = (
    t: number,
    kind: Kind,
    text: string,
    n: number,
    rest: [string, string, string],
    feet: number,
    mate?: number,
  ) => {
    if (t < from || t >= to) return;
    const [equipment, origin, target] = rest;
    log.push({
      t,
      kind,
      text,
      unit: unitText(n, mate),
      size: sizeOf(feet, mate !== undefined),
      operator: lines[n % 8],
      equipment,
      from: origin,
      to: target,
    });
  };
  // Calls fn with the number and the start of every turn that may have movements in the window
  const each = (period: number, shift: number, fn: (k: number, start: number) => void) => {
    // Trucks reach the gate well before and after the start of their turn.
    const last = Math.ceil((to - shift + margin) / period);
    for (let k = Math.floor((from - shift - margin) / period); k <= last; k++)
      fn(k, k * period + shift);
  };
  // Two movements for each container of a crane: at the ship and at the block
  G.cranes.forEach((c, i) => {
    const lane = traffic.cranes[i];
    if (!lane) return;
    const id = String(i + 1).padStart(2, "0"),
      block = c.block.name.trim(),
      // Lanes with port calls only work while there is a ship.
      { calls, berth, carrier } = lane as typeof lane & {
        calls?: { weekly: number; list: [number, number][] };
        berth: number;
        carrier?: string;
      },
      truck = machineOf(carrier, id),
      landed =
        carrier === "agv"
          ? t("Descargado al AGV")
          : carrier === "shuttle"
            ? t("Descargado al muelle")
            : t("Descargado al camión");
    // A discharge is ashore at second 73 and stacked at 147. A load runs backwards, as cargoAt()
    // says: out of the block at 209 - 103 = 106 and aboard at 134 - 13 = 121. The other one of two
    // of 20 ft that the quay crane takes one by one is ashore at 133, or aboard at 134 - 100 = 34.
    each(cycleSeconds, -lane.phase, (cycle, start) => {
      // Hour of a second of the cycle by the clock of the quay crane, which may be late
      const hour = (at: number) => start + at + lateAt(lane, cycle * cycleSeconds + at);
      const job = jobAt(cycle, calls);
      if (!job) return;
      const { vessel } = port && calls ? shipOf(port.berths[berth], callOf(cycle, calls)) : c.ship;
      const n = laneUnit(cycle, i),
        feet = laneFeet(lane, cycle),
        mate = feet === 20 ? laneMate(cycle, i) : undefined,
        size: [number, number?] = [feet, mate],
        lifts: [number, number, number?][] =
          mate === undefined || !splitAt(lane, cycle)
            ? [[job.load ? 121 : 73, n]]
            : [
                [job.load ? 121 : 73, n, 0],
                [job.load ? 34 : 133, mate, 1],
              ];
      for (const [at, unit, end] of lifts) {
        const bay = `${vessel}, ${t("bahía {bay}, nivel {tier}", { bay: bayText(c.bay, feet, end), tier: 80 + job.tier * 2 })}`,
          one: [number, number?] = end === undefined ? size : [feet];
        if (job.load)
          add(hour(at), "Carga", t("Estibado a bordo"), unit, [`STS-${id}`, truck, bay], ...one);
        else add(hour(at), "Descarga", landed, unit, [`STS-${id}`, bay, truck], ...one);
      }
      if (job.load) {
        const picked = start + lane.delay - turnsOf(lane) * cycleSeconds + 106;
        add(picked, "Patio", t("Sale del bloque"), n, [yardCrane(c.block), block, truck], ...size);
      } else
        add(
          start + lane.delay + 147,
          "Patio",
          t("Apilado en bloque"),
          n,
          [yardCrane(c.block), truck, block],
          ...size,
        );
    });
  });
  // Road trucks: at the gate, in and out, and under the RTG
  traffic.stations.forEach((s, i) => {
    const block = s.block.name.trim();
    // One container each turn. The RTG lets go of the ones that come at second 61, and takes hold of
    // the ones that leave at -22.
    each(s.period, -s.phase, (turn, start) => {
      const n = gateUnit(turn, i),
        { feet, twin } = s.places[mod(brought(turn), 10)],
        size: [number, number?] = twin ? [feet, gateMate(turn, i)] : [feet],
        [lane, out] = [laneName(G, s.gate, s.lane), laneName(G, s.exit, s.out)],
        city = t("Ciudad"),
        take = takes(turn),
        // Both containers of a double go through the gate at once, and so do two of 20 ft.
        second = mod(turn, s.boxes),
        // Whether all the turns of the truck are like this one, so that one way it goes empty
        alike = take === takes(turn - second) && take === takes(turn - second + s.boxes - 1),
        name = s.boxes > 1 && !s.loose ? t("dúo tráiler") : t("camión");
      for (const [dir, at] of s.passes) {
        const pass = start - second * s.period + at;
        const comes = dir > 0,
          way: [string, string, string] = comes ? [lane, city, block] : [out, block, city];
        if (comes !== take)
          add(
            pass,
            "Puerta",
            comes ? t("Entra {name}", { name }) : t("Sale {name}", { name }),
            n,
            way,
            ...size,
          );
        else if (alike && !second)
          add(
            pass,
            "Puerta",
            comes ? t("Entra {name} vacío", { name }) : t("Sale {name} vacío", { name }),
            n,
            way,
            ...size,
          );
      }
      const crane = yardCrane(s.block);
      if (take)
        add(start - 22, "Patio", t("Sale del bloque"), n, [crane, block, t("Camión")], ...size);
      else
        add(start + 61, "Patio", t("Apilado en bloque"), n, [crane, t("Camión"), block], ...size);
    });
  });
  // The containers of an exchange, from the truck that brings one to the truck that takes it away
  const yard = (traffic as Traffic & { exchange?: ReturnType<typeof exchange> }).exchange;
  for (const load of yard?.loads ?? []) {
    const own = yard?.cranes[load.crane].block,
      block = own?.name.trim() as string,
      crane = yardCrane(own),
      city = t("Ciudad"),
      place = t("Intercambio"),
      [comes, goes] = [load.from, load.to].map((v) => laneName(G, 0, v.lane)),
      name = t("camión");
    each(exchangePeriod, load.start, (turn, start) => {
      const lap = turn * (exchangePeriod / (yard?.lap as number)) + load.n,
        n = exchangeUnit(lap, load.crane),
        feet = exchangeFeet(yard?.cranes[load.crane].block, lap),
        size: [number, number?] = feet === 20 ? [feet, exchangeMate(lap, load.crane)] : [feet],
        own = start - load.start,
        away = own + load.given - load.to.hand + load.to.leaves;
      add(
        start + load.from.passIn,
        "Puerta",
        t("Entra {name}", { name }),
        n,
        [comes, city, place],
        ...size,
      );
      add(
        own + load.stacked,
        "Patio",
        t("Apilado en bloque"),
        n,
        [crane, "Shuttle", block],
        ...size,
      );
      add(own + load.fetched, "Patio", t("Sale del bloque"), n, [crane, block, "Shuttle"], ...size);
      add(
        away + load.to.passOut,
        "Puerta",
        t("Sale {name}", { name }),
        n,
        [goes, place, city],
        ...size,
      );
    });
  }
  const many = G.berths.some((s) => s.quay !== G.berths[0].quay);
  for (const { ship, visit, etb, etd } of port ? callsBetween(port, from - 1, to) : []) {
    const place = `${many ? `${phrase(ship.quay)}, ` : ""}${t("Bolardos {from} – {to}", { from: ship.bollardFrom, to: ship.bollardTo })}`;
    for (const [at, text, origin, target] of [
      [etb, t("Atraca"), t("Mar"), place],
      [etd, t("Zarpa"), place, t("Mar")],
    ] as const)
      if (at >= from && at < to)
        log.push({
          t: at,
          kind: "Buque",
          text,
          unit: `${visit}, ${ship.vessel}`,
          size: "",
          operator: lines[ship.line],
          equipment: t("Remolcadores"),
          from: origin,
          to: target,
        });
  }
  if (G.rail) rail(G.rail, each, add);
  return log.sort((a, b) => a.t - b.t);
}
// One movement for each wagon of a train, with the `each` and the `add` of movements()
function rail(
  r: RailSite,
  each: (p: number, s: number, fn: (k: number, start: number) => void) => void,
  add: (
    t: number,
    k: Kind,
    text: string,
    n: number,
    rest: [string, string, string],
    feet: number,
  ) => void,
) {
  const stack = t("Pila del tren");
  if (r.yard)
    return each(r.yard.period, 0, (p) => {
      for (const { at, crane, n, feet, loading, road, track, wagon } of yardMoves(r, p)) {
        const other = road ? t("Camión") : stack,
          place = `${t("Vía {n}", { n: track + 1 })}, ${t("vagón {n}", { n: wagon })}`;
        add(
          at,
          "Tren",
          loading ? t("Cargado en vagón") : t("Descargado del tren"),
          n,
          [
            `RMG-${String(crane + 1).padStart(2, "0")}`,
            loading ? other : place,
            loading ? place : other,
          ],
          feet,
        );
      }
    });
  // The crane lets go of each container 73.5 s into its move, as in railCrane()
  each(trainPeriod(r), 0, (turn, start) => {
    if (turn < 0) return;
    const track = t("Vía {n}", { n: mod(turn, r.tracks) + 1 }),
      loading = isLoading(turn);
    for (let m = 0; m < r.wagons; m++) {
      const i = loading ? r.wagons - 1 - m : m,
        wagon = `${track}, ${t("vagón {n}", { n: i + 1 })}`;
      add(
        start + m * moveSeconds + 73.5,
        "Tren",
        loading ? t("Cargado en vagón") : t("Descargado del tren"),
        railUnit(turn, i),
        ["RMG-01", loading ? stack : wagon, loading ? wagon : stack],
        40,
      );
    }
  });
}

// Movements per slice of the window, one row per kind.
export function density(log: Movement[], from: number, to: number, slices: number) {
  const rows = new Map<Kind, number[]>(kinds.map((k) => [k, Array(slices).fill(0)]));
  for (const e of log) {
    const i = Math.min(slices - 1, Math.floor(((e.t - from) / (to - from)) * slices));
    (rows.get(e.kind) as number[])[i]++;
  }
  return rows;
}
// Movements of a kind, or all when it is empty, that have every word of the query in some field.
// It goes through the whole log on every key.
export function search(log: Movement[], query: string, kind: string) {
  const words = query.toLocaleLowerCase("es").split(/\s+/).filter(Boolean);
  return log.filter((e) => {
    if (kind && e.kind !== kind) return false;
    if (!words.length) return true;
    const all =
      `${e.unit} ${e.operator} ${e.equipment} ${e.from} ${e.to} ${e.text}`.toLocaleLowerCase("es");
    return words.every((w) => all.includes(w));
  });
}
// Text of the CSV file: semicolons, dates in UTC and, at the start, the mark by which spreadsheets
// know that it is UTF-8
export function toCsv(log: Movement[]) {
  // A leading apostrophe stops spreadsheets from running names as formulas.
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const head = t("Fecha;Tipo;Movimiento;Contenedor;Pies;Naviera;Equipo;Origen;Destino");
  // In the order of the titles above
  const rows = log.map((e) =>
    [
      new Date(e.t * 1000).toISOString(),
      t(e.kind),
      e.text,
      e.unit,
      e.size,
      e.operator,
      e.equipment,
      e.from,
      e.to,
    ]
      .map(cell)
      .join(";"),
  );
  return `\ufeff${[head, ...rows].join("\r\n")}\r\n`;
}
