import { callOf, callsBetween, type portCalls, shipOf } from "./calls.js";
import type { terminal } from "./layout.js";
import { isLoading, moveSeconds, type RailSite, railUnit, trainPeriod } from "./rail.ts";
import { code, cycleSeconds, jobAt, jobs, lines, round, turnsOf } from "./sim.js";
import type { dispatch } from "./traffic.js";

// Movement log. The operation is a function of time, so the log of any window is
// worked out on demand instead of being recorded.
export const kinds = ["Descarga", "Carga", "Patio", "Puerta", "Tren", "Buque"] as const;
export type Kind = (typeof kinds)[number];
export interface Movement {
  t: number;
  kind: Kind;
  text: string;
  unit: string;
  operator: string;
  equipment: string;
  from: string;
  to: string;
}
export const maxWindow = 24 * 3600;
const margin = 1800;

const mod = (n: number, k: number) => ((n % k) + k) % k;
export const laneUnit = (cycle: number, index: number) =>
  mod(cycle, 12000) * 160 + index * 8 + mod(3 * jobs[mod(cycle + 6, round)].mix + index, 8);
export const gateUnit = (turn: number, station: number) =>
  300000 + mod(turn, 12000) * 104 + station * 8 + mod(turn * 5 + station, 8);

type Terminal = ReturnType<typeof terminal>;
type Traffic = ReturnType<typeof dispatch>;
type Port = ReturnType<typeof portCalls>;

export function movements(
  G: Terminal,
  traffic: Traffic,
  from: number,
  to: number,
  port?: Port,
): Movement[] {
  const log: Movement[] = [];
  const add = (t: number, kind: Kind, text: string, n: number, rest: [string, string, string]) => {
    if (t < from || t >= to) return;
    const [equipment, origin, target] = rest;
    log.push({
      t,
      kind,
      text,
      unit: code(n),
      operator: lines[n % 8],
      equipment,
      from: origin,
      to: target,
    });
  };
  const each = (period: number, shift: number, fn: (k: number, start: number) => void) => {
    // Trucks reach the gate well before and after the start of their turn.
    const last = Math.ceil((to - shift + margin) / period);
    for (let k = Math.floor((from - shift - margin) / period); k <= last; k++)
      fn(k, k * period + shift);
  };
  G.cranes.forEach((c, i) => {
    const lane = traffic.cranes[i];
    if (!lane) return;
    const id = String(i + 1).padStart(2, "0"),
      block = c.block.name.trim(),
      truck = `CAM-${id}`,
      // Lanes with port calls only work while there is a ship.
      { calls, berth } = lane as typeof lane & {
        calls?: { weekly: number; list: [number, number][] };
        berth: number;
      };
    each(cycleSeconds, -lane.phase, (cycle, start) => {
      const job = jobAt(cycle, calls);
      if (!job) return;
      const { vessel } = port && calls ? shipOf(port.berths[berth], callOf(cycle, calls)) : c.ship;
      const n = laneUnit(cycle, i),
        bay = `${vessel} · bahía ${String(c.bay).padStart(2, "0")} · nivel ${80 + job.tier * 2}`;
      if (job.load) {
        const picked = start + lane.delay - turnsOf(lane) * cycleSeconds + 106;
        add(picked, "Patio", "Sale del bloque", n, [`RTG-${block}`, block, truck]);
        add(start + 121, "Carga", "Estibado a bordo", n, [`STS-${id}`, truck, bay]);
      } else {
        add(start + 73, "Descarga", "Descargado al camión", n, [`STS-${id}`, bay, truck]);
        add(start + lane.delay + 147, "Patio", "Apilado en bloque", n, [
          `RTG-${block}`,
          truck,
          block,
        ]);
      }
    });
  });
  traffic.stations.forEach((s, i) => {
    const block = s.block.name.trim();
    each(s.period, -s.phase, (turn, start) => {
      const n = gateUnit(turn, i),
        gate = String(s.lane + 1),
        // Both containers of a double go through the gate at once.
        second = mod(turn, s.boxes),
        name = s.boxes > 1 ? "dúo tráiler" : "camión";
      for (const [dir, at] of s.passes) {
        const pass = start - second * s.period + at;
        if (dir > 0) add(pass, "Puerta", `Entra ${name}`, n, [`Carril ${gate}`, "Ciudad", block]);
        else if (!second)
          add(pass, "Puerta", `Sale ${name} vacío`, n, [`Carril ${gate}`, block, "Ciudad"]);
      }
      add(start + 61, "Patio", "Apilado en bloque", n, [`RTG-${block}`, "Camión", block]);
    });
  });
  const many = G.berths.some((s) => s.quay !== G.berths[0].quay);
  for (const { ship, visit, etb, etd } of port ? callsBetween(port, from, to) : []) {
    const place = `${many ? `${ship.quay} · ` : ""}Bolardos ${ship.bollardFrom} – ${ship.bollardTo}`;
    for (const [at, text, origin, target] of [
      [etb, "Atraca", "Mar", place],
      [etd, "Zarpa", place, "Mar"],
    ] as const)
      if (at >= from && at < to)
        log.push({
          t: at,
          kind: "Buque",
          text,
          unit: `${visit} · ${ship.vessel}`,
          operator: lines[ship.line],
          equipment: "Remolcadores",
          from: origin,
          to: target,
        });
  }
  if (G.rail) rail(G.rail, each, add);
  return log.sort((a, b) => a.t - b.t);
}
function rail(
  r: RailSite,
  each: (p: number, s: number, fn: (k: number, start: number) => void) => void,
  add: (t: number, k: Kind, text: string, n: number, rest: [string, string, string]) => void,
) {
  each(trainPeriod(r), 0, (turn, start) => {
    if (turn < 0) return;
    const track = `Vía ${mod(turn, r.tracks) + 1}`,
      loading = isLoading(turn);
    for (let m = 0; m < r.wagons; m++) {
      const i = loading ? r.wagons - 1 - m : m;
      add(
        start + m * moveSeconds + 73.5,
        "Tren",
        loading ? "Cargado en vagón" : "Descargado del tren",
        railUnit(turn, i),
        [
          "RMG-01",
          loading ? "Pila del tren" : `${track} · vagón ${i + 1}`,
          loading ? `${track} · vagón ${i + 1}` : "Pila del tren",
        ],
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
export function search(log: Movement[], query: string, kind: string) {
  const words = query.toLocaleLowerCase("es").split(/\s+/).filter(Boolean);
  return log.filter((e) => {
    if (kind && e.kind !== kind) return false;
    const all =
      `${e.unit} ${e.operator} ${e.equipment} ${e.from} ${e.to} ${e.text}`.toLocaleLowerCase("es");
    return words.every((w) => all.includes(w));
  });
}
export function toCsv(log: Movement[]) {
  // A leading apostrophe stops spreadsheets from running names as formulas.
  const cell = (v: string) => {
    const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
    return /[";\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  const head = "Fecha;Tipo;Movimiento;Contenedor;Naviera;Equipo;Origen;Destino";
  const rows = log.map((e) =>
    [
      new Date(e.t * 1000).toISOString(),
      e.kind,
      e.text,
      e.unit,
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
