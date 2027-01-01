import { t } from "../i18n/index.js";
import { circuits } from "./circuit.js";
import {
  blockDepth,
  checkShape,
  clear,
  network,
  pieces,
  pointOn,
  problems,
  reaches,
  wayOf,
} from "./drawing.js";
import { pick } from "./fleet.js";
import {
  apronZ,
  beyond,
  bollardId,
  landOf,
  offing,
  outline,
  partsOf,
  quayRoads,
  stretches,
  wayOut,
} from "./front.js";
import {
  across,
  early,
  exchangeBlocks,
  exchangeSite,
  gateWidth,
  soundGate,
  spots,
} from "./gates.js";
import { soundBlock, soundFleet } from "./makers.js";
import { place, within } from "./motion.js";
import { common, cornersOf, sizeOf } from "./polygon.js";
import { railSite } from "./rail.ts";
import { yardFrom, yardInset } from "./railyard.ts";
import { coldBays, coldEnds, isCold } from "./reefer.js";
import { models } from "./shipmodels.js";
import { keeps } from "./sim.js";
import { bayNumber, bayRange, fittings } from "./stowage.js";

// Two kinds of plan. The measured one, version 3, holds rows, columns and widths, and
// draw(plan) turns it into a drawing, version 4, where every piece has its own place.
// terminal(plan) derives every coordinate from any of them.
export const key = "ot3d.layout.v3";
export const oldKey = "ot3d.layout.v2";
export const limits = {
  quay: [200, 2400],
  bands: [2, 12],
  cols: [1, 7],
  road: [12, 17],
  lanes: [1, 6],
  tiers: [1, 6],
  shipLength: [120, 400],
  ships: [1, 8],
  queue: [0, 3],
  rail: [0, 3],
};
export const uses = ["stack", "apron", "reefer", "imo"]; // of a block. All but the first are zones
const blockWidth = [70, 420];
export const setback = 9; // room at both ends of a block for the trucks to turn
const pitch = 13; // one 40 ft bay with its walkway
export const laneInset = 8.8; // from the edge of a block to the middle of its truck lane
export const rowsPerBlock = 5;
// Keeps v between two limits, both included
const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
// A crane at work. All of them load and discharge: `loading` only stays because plans have it.
const crane = (i) => ({ loading: i % 2 === 1, on: true });
// Two rows share a letter and their numbers run on: with three columns, A01 to A03 and A04 to A06
const blockName = (b, c, cols) =>
  String.fromCharCode(65 + (b >> 1)) + String((b % 2) * cols + c + 1).padStart(2, "0");

// The example terminal, as a measured plan. It opens when there is no other. New at every call
export function preset() {
  const plan = {
    version: 3,
    quay: 620,
    bands: 6,
    cols: [1, 1, 1],
    road: 16,
    gate: { x: 0, lanes: 3, type: "canopy" },
    side: true,
    rail: 2,
    queue: 2,
    ships: [
      {
        name: "Barcelona Express",
        length: 228,
        x: -149,
        line: 2,
        cranes: [0, 1, 2].map(crane),
      },
      {
        name: "Maersk Namsos",
        length: 172,
        x: 106,
        line: 0,
        cranes: [3, 4].map(crane),
      },
    ],
    blocks: [],
  };
  repair(plan);
  plan.blocks[0].cargo = "reefer";
  plan.blocks[6].cargo = "imo";
  plan.blocks[16].use = "reefer";
  return plan;
}
// Metres along the quay for the columns of blocks, without the streets and 4 m at each end
const available = (p) => p.quay - 8 - (p.cols.length + 1) * p.road;
// Fewest and most columns that the quay takes, with each one between 70 and 420 m long
export function columnRange(p) {
  // Whether n equal columns would measure w metres or more
  const fits = (n, w) => (p.quay - 8 - (n + 1) * p.road) / n >= w;
  let max = limits.cols[1],
    min = 1;
  while (max > 1 && !fits(max, blockWidth[0])) max--;
  while (min < max && fits(min, blockWidth[1] + 0.001)) min++;
  return [min, max];
}
// Columns with a street every 205 m or so. It is what the editor proposes to fill the yard.
export const bestColumns = (p) => clamp(Math.round((p.quay - p.road) / 205), columnRange(p));
// Most cranes for a ship of that length in metres: one every four bays, which is 51 m. With a model,
// the ones that leave its deckhouse and its own cranes in their places.
export function maxCranes(length, model) {
  let n = 1 + Math.floor(lastColumn(length) / 2);
  while (model && n > 1 && !clearColumns(length, n, model)) n--;
  return n;
}
// Bays on each side of the middle one where a crane may work. Bow and stern take 56 m together.
const lastColumn = (length) => Math.floor((Math.floor((length - 56) / 12.8) - 1) / 2);
// Bays are spread over the deck and at least 51 m apart, so two cranes never touch. The ones of a
// model go round its deckhouse.
export function craneColumns(length, n, model) {
  const last = lastColumn(length);
  return (
    (model && clearColumns(length, n, model)) ??
    Array.from({ length: n }, (_, k) =>
      n === 1 ? 0 : Math.round(-last + (2 * last * k) / (n - 1)) + 0,
    )
  );
}
// The bays of clearBays(), kept because the editor asks for them again at every place that it tries
const cleared = new Map();
function clearColumns(length, n, model) {
  const key = `${length} ${n} ${model}`;
  if (!cleared.has(key)) cleared.set(key, clearBays(length, n, model));
  return cleared.get(key);
}
// Bays for n cranes, as even as they can be, with the bridge, the funnel and the cranes of a model in
// the ones where they should be or, if there is no room like that, one bay from there. Without room,
// undefined.
function clearBays(length, n, model) {
  const { house, at, funnels, gear = [] } = models[model],
    ends = mooring(0, { x: 0, length }),
    last = lastColumn(length),
    [first, end] = bayRange({ ...ends, x: 0, model }),
    [least, most] = [Math.max(-last, first), Math.min(last, end)],
    // The ones that stand between bays with load: the bridge, the funnel or both
    places = (at ?? []).slice(house === "bow" ? 1 : 0, house === "single" ? 1 : 2),
    own = (funnels === "corner" ? [] : places).map((v) => (ends.stern + v * length) / 12.8),
    away = (way) => way.reduce((sum, c, i) => sum + Math.abs(c - own[i]), 0),
    ways = own
      .reduce(
        (list, c) => list.flatMap((w) => [0, -1, 1].map((d) => [...w, Math.round(c) + d])),
        [[]],
      )
      .filter((way) => way.every((c) => c > first && c < end));
  for (const closed of ways.sort((a, b) => away(a) - away(b))) {
    const free = Array.from({ length: most - least + 1 }, (_, i) => least + i).filter((c) =>
      closed.every((h) => Math.abs(h - c) > 1),
    );
    // The bay nearest to the bow that each crane can take if the ones after it have to fit
    let to = most;
    const far = Array.from({ length: n }, () => {
      const c = free.findLast((f) => f <= to);
      to = c - 4;
      return c;
    }).reverse();
    if (far[0] === undefined) continue;
    const columns = [];
    for (const [k, limit] of far.entries()) {
      const from = k ? columns[k - 1] + 4 : least,
        want = n === 1 ? 0 : least + ((most - least) * k) / (n - 1),
        miss = (c) => Math.abs(c - want);
      columns.push(
        free.filter((c) => c >= from && c <= limit).reduce((a, b) => (miss(b) < miss(a) ? b : a)),
      );
    }
    // The cranes of the ship also have to stay as near to theirs.
    const { feet } = fittings({ ...ends, x: 0, columns, model }),
      off = (share, i) => Math.abs((feet[i] + 0.5) * 12.8 - ends.stern - share * length);
    if (gear.every((share, i) => off(share, i) < 20.5)) return columns;
  }
}
// `first` is the place of B01, from which the bollards follow every 20 m.
function mooring(first, s) {
  const last = lastColumn(s.length),
    stern = Math.max(s.x - s.length / 2 + 1, s.x + last * 12.8 + 38 - s.length),
    bow = stern + s.length;
  return {
    stern,
    bow,
    from: Math.floor((stern - 10 - first) / 20),
    to: Math.ceil((bow + 10 - first) / 20),
  };
}
// Bollards of Muelle 1 when there is no `front`: one every 20 m from its left end
const bollardCount = (p) => Math.floor(p.quay / 20) + 1;
const craneMargin = 72; // the trucks join and leave the quay lane beyond the last crane
// Metres from the middle bay of a ship to its furthest crane
const spread = (s) => {
    const columns = craneColumns(s.length, s.cranes.length, s.model);
    return Math.max(-columns[0], columns.at(-1)) * 12.8;
  },
  // and to where its trucks join or leave the lane, which has to be on the quay too
  reach = (s) => spread(s) + craneMargin;

// Bring dependent values back in range after an edit. It never throws.
export function repair(p) {
  p.quay = clamp(Math.round(p.quay / 10) * 10, limits.quay);
  p.bands = clamp(p.bands, limits.bands);
  const [min, max] = columnRange(p);
  while (p.cols.length > max) p.cols.pop();
  while (p.cols.length < min) p.cols.push(p.cols.at(-1));
  // Widths are shares of the available length. The ones out of range go to their limit first.
  let total = p.cols.reduce((a, b) => a + b, 0),
    room = available(p),
    w = p.cols.map((c) => (c / total) * room);
  if (w.some((v) => v < blockWidth[0] || v > blockWidth[1])) {
    w = w.map((v) => clamp(v, blockWidth));
    for (let pass = 0; pass < 20; pass++) {
      const left = room - w.reduce((a, b) => a + b, 0);
      if (Math.abs(left) < 1e-6) break;
      const free = w.filter((v) => (left > 0 ? v < blockWidth[1] : v > blockWidth[0])).length;
      w = w.map((v) =>
        (left > 0 ? v < blockWidth[1] : v > blockWidth[0]) ? clamp(v + left / free, blockWidth) : v,
      );
    }
  }
  p.cols = w.map((v) => Math.round((v / room) * 1e4) / 1e4);
  // Keep the blocks that still exist, by position.
  const cols = p.cols.length,
    old = new Map(p.blocks.map((b) => [`${b.band}:${b.col}`, b])),
    taken = new Set(p.ships.map((s) => s.name.toUpperCase()));
  p.blocks = [];
  for (let band = 0; band < p.bands; band++)
    for (let col = 0; col < cols; col++)
      p.blocks.push(
        old.get(`${band}:${col}`) || {
          band,
          col,
          name: "",
          use: "stack",
          tiers: 4,
        },
      );
  for (const b of p.blocks) if (b.name) taken.add(b.name.toUpperCase());
  for (const b of p.blocks) {
    if (b.name) continue;
    let name = blockName(b.band, b.col, cols);
    for (let n = 1; taken.has(name); n++) name = `BL${n}`;
    b.name = name;
    taken.add(name);
  }
  arrange(p);
  // One RTG block per crane and at least one for the gate.
  let stacks = p.blocks.filter((b) => b.use === "stack").length;
  const cranes = p.ships.flatMap((s) => s.cranes).length;
  for (const b of p.blocks)
    if (stacks < cranes + 1 && b.use !== "stack") {
      b.use = "stack";
      stacks++;
    }
  for (const s of [...p.ships].reverse())
    while (p.ships.flatMap((v) => v.cranes).length > stacks - 1 && s.cranes.length > 1)
      s.cranes.pop();
  while (p.ships.flatMap((v) => v.cranes).length > stacks - 1) p.ships.pop();
  if (!p.ships.some((s) => s.cranes.some((c) => c.on))) p.ships[0].cranes[0].on = true;
  p.gate.lanes = clamp(p.gate.lanes, limits.lanes);
  while (p.gate.lanes > 1 && gateLimit(p) < 0) p.gate.lanes--;
  p.gate.x = Math.round(clamp(p.gate.x, [-gateLimit(p), gateLimit(p)]));
  while (p.rail && !terminal(p).rail) p.rail--;
  if (p.gate.type === "exchange" && !terminal(p).exchange) delete p.gate.type;
  return p;
}
// How far from X = 0 the middle of the gate can be, with its edge 28 m inside the terminal
const gateLimit = (p) => p.quay / 2 - 38 - 10 * p.gate.lanes;
// Cuts ships and cranes to the quay. If they still do not fit where they are, it moors them again
// from left to right, and the last ones leave when the quay is too short.
function arrange(p) {
  const longest = Math.min(limits.shipLength[1], p.quay - 60);
  for (const s of p.ships) {
    s.length = clamp(Math.min(s.length, longest), limits.shipLength);
    if (s.model && s.length < models[s.model].length[0]) delete s.model;
    while (
      s.cranes.length > 1 &&
      (s.cranes.length > maxCranes(s.length, s.model) || 2 * reach(s) > p.quay)
    )
      s.cranes.pop();
  }
  if (fits(p)) return;
  // Metres of quay for a ship: its length and lines, or its cranes with their trucks
  const need = (s) => Math.max(s.length + 62, 2 * reach(s) + 2);
  while (p.ships.length > 1 && p.ships.reduce((a, s) => a + need(s), 0) > p.quay) p.ships.pop();
  const gap = (p.quay - p.ships.reduce((a, s) => a + need(s), 0)) / p.ships.length;
  let x = -p.quay / 2;
  for (const s of p.ships) {
    const w = need(s) + gap;
    s.x = Math.round(x + w / 2);
    x += w;
  }
  if (!fits(p) && p.ships.length === 1) p.ships[0].x = 0;
}
// Ships that do not fit along their quay
export function misfits(p) {
  const half = p.quay / 2,
    lines = p.front && stretches(p.front, p.road),
    edge = {};
  // `edge` has the last bollard taken on each quay. The next ship starts there or further on.
  return [...p.ships]
    .sort((a, b) => a.x - b.x)
    .filter((s) => {
      const { bollards, lo, hi } = lines?.[s.quay] ?? {},
        m = mooring(lines ? bollards[0].x : -half, s),
        ok = lines
          ? m.to < bollards.length && s.x - spread(s) >= lo && s.x + spread(s) <= hi
          : m.to < bollardCount(p) && Math.abs(s.x) + reach(s) <= half,
        free = m.from >= (edge[s.quay] ?? 0);
      edge[s.quay] = m.to;
      return !ok || !free;
    });
}
// Whether all the ships have quay for their lines and cranes. A drag tries it metre by metre.
export const fits = (p) => !misfits(p).length;
// Whether x is an integer between two limits, both included
const range = (x, [a, b]) => Number.isInteger(x) && x >= a && x <= b;
// Truthy for an object, and not for a list or null
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
// Ships of a measured or drawn plan. `fail` has to throw: each check relies on the ones before.
// With `tight` they also have to fit on the quay.
function checkShips(p, fail, tight = true) {
  if (!range(p.ships.length, limits.ships)) fail(t("El muelle necesita entre uno y ocho buques."));
  for (const s of p.ships) {
    if (p.front && !p.front[s.quay]?.berth) fail(t("Hay un buque sin muelle."));
    if (!range(s.length, limits.shipLength) || !Number.isInteger(s.x) || !range(s.line, [0, 7]))
      fail(t("Revisa la eslora y la posición de los buques."));
    if (s.model !== undefined) {
      if (!Object.hasOwn(models, s.model))
        fail(t("Uno de los buques es de un modelo desconocido."));
      const [min, , max] = models[s.model].length;
      if (!range(s.length, [min, max])) fail(t("Revisa la eslora y la posición de los buques."));
    }
    if (!Array.isArray(s.cranes) || !range(s.cranes.length, [1, maxCranes(s.length, s.model)]))
      fail(t("Demasiadas STS para la eslora del buque."));
    if (
      !s.cranes.every(
        (c) => object(c) && typeof c.on === "boolean" && typeof c.loading === "boolean",
      )
    )
      fail(t("Estado de equipo no válido."));
  }
  if (tight && !fits(p))
    fail(t("Los buques o sus STS no caben en el muelle con la separación mínima."));
}
// validate() for a drawn plan. The shape and the ships go first, because terminal() takes them as
// good, and only with a terminal can the pieces that overlap or stay outside be found.
// Without `finished` those are let through, and so are ships that do not fit.
function validateDrawing(p, finished = true) {
  // The text reaches the screen as it is, so it comes translated.
  const fail = (msg) => {
    throw Error(msg);
  };
  checkShape(p);
  // Along a chain of quays, `problems` says which ship does not fit and where.
  checkShips(p, fail, finished && !p.front);
  const wrong = finished && problems(terminal(p)).find((o) => o.stop);
  if (wrong) fail(`${wrong.text}.`);
  return p;
}
// For the editor, where a drawing that is not finished opens with its warnings.
export const openDrawing = (p) => (p?.version === 4 ? validateDrawing(p, false) : validate(p));
// The plan to use, which is a new one for version 2. Throws an Error with the text for the user
// if it cannot be opened. Nothing else checks a plan before it is drawn.
export function validate(p) {
  // As in validateDrawing, with the text already translated
  const fail = (msg) => {
    throw Error(msg);
  };
  if (p?.version === 2) p = migrate(p);
  if (p?.version === 4) return validateDrawing(p);
  if (
    p?.version !== 3 ||
    ![p.cols, p.ships, p.blocks].every(Array.isArray) ||
    !object(p.gate) ||
    ![...p.ships, ...p.blocks].every(object)
  )
    fail(t("Formato de plano incorrecto."));
  if (!range(p.quay, limits.quay))
    fail(t("El muelle debe medir entre {a} y {b} m.", { a: limits.quay[0], b: limits.quay[1] }));
  if (!range(p.bands, limits.bands))
    fail(t("Elige entre {a} y {b} filas de bloques.", { a: limits.bands[0], b: limits.bands[1] }));
  if (!range(p.road, limits.road)) fail(t("Ancho de calle no válido."));
  if (
    typeof p.side !== "boolean" ||
    !range(p.queue, limits.queue) ||
    ![p.double, p.duo].every((v) => v === undefined || typeof v === "boolean") ||
    !soundFleet(p) ||
    !soundGate(p)
  )
    fail(t("Formato de plano incorrecto."));
  if (!range(p.cols.length, columnRange(p)) || !p.cols.every((c) => Number.isFinite(c) && c > 0))
    fail(t("Número de columnas no válido para este muelle."));
  const total = p.cols.reduce((a, b) => a + b, 0);
  if (
    p.cols.some((c) => {
      const w = (c / total) * available(p);
      return w < blockWidth[0] - 0.5 || w > blockWidth[1] + 0.5;
    })
  )
    fail(
      t("Cada bloque debe medir entre {a} y {b} m de largo.", {
        a: blockWidth[0],
        b: blockWidth[1],
      }),
    );
  if (
    !range(p.gate.lanes, limits.lanes) ||
    !Number.isInteger(p.gate.x) ||
    Math.abs(p.gate.x) > gateLimit(p)
  )
    fail(t("La puerta no cabe en esa posición."));
  checkShips(p, fail);
  if (!p.ships.some((s) => s.cranes.some((c) => c.on)))
    fail(t("Mantén al menos una STS en servicio."));
  if (p.blocks.length !== p.bands * p.cols.length)
    fail(t("El número de bloques no coincide con las filas y columnas."));
  const cells = new Set(),
    names = new Set();
  for (const b of p.blocks) {
    if (
      !range(b.band, [0, p.bands - 1]) ||
      !range(b.col, [0, p.cols.length - 1]) ||
      !uses.includes(b.use) ||
      !range(b.tiers, limits.tiers) ||
      !soundBlock(b, "manual")
    )
      fail(t("Hay un bloque no válido."));
    cells.add(`${b.band}:${b.col}`);
  }
  if (cells.size !== p.blocks.length) fail(t("Los bloques no se pueden solapar."));
  for (const v of [...p.ships, ...p.blocks]) {
    const name = typeof v.name === "string" ? v.name.trim().toUpperCase() : "";
    if (!name || name.length > 20 || names.has(name))
      fail(t("Hay un nombre vacío, duplicado o de más de 20 letras."));
    names.add(name);
  }
  if (
    p.blocks.filter((b) => b.use === "stack").length <
    p.ships.flatMap((s) => s.cranes).length + 1
  )
    fail(t("Hace falta un bloque de contenedores por STS y otro para la puerta."));
  if (!range(p.rail, limits.rail)) fail(t("Elige entre 0 y 3 vías de tren."));
  if (p.rail && !terminal(p).rail) fail(t("No queda sitio para el tren junto a la puerta."));
  if (p.gate.type === "exchange" && !terminal(p).exchange)
    fail(t("La zona de intercambio no cabe junto a la puerta."));
  return p;
}
// Plans saved by the previous version keep their names, road width and crane settings.
function migrate(old) {
  const p = preset();
  if (Number.isInteger(old.road)) p.road = clamp(old.road, limits.road);
  const cranes = p.ships.flatMap((s) => s.cranes);
  for (const [i, q] of (old.quays || []).slice(0, cranes.length).entries()) {
    if (typeof q?.loading === "boolean") cranes[i].loading = q.loading;
    if (typeof q?.on === "boolean") cranes[i].on = q.on;
  }
  const used = new Set([
      ...p.ships.map((s) => s.name.toUpperCase()),
      ...[...(old.quays || []), ...(old.yards || [])].map((v) =>
        String(v?.name).trim().toUpperCase(),
      ),
    ]),
    stacks = p.blocks.filter((b) => b.use === "stack");
  const custom = [...(old.quays || []), ...(old.yards || [])].slice(0, stacks.length);
  custom.forEach((v, i) => {
    if (typeof v?.name === "string") stacks[i].name = v.name.trim();
  });
  for (const b of p.blocks.filter((b) => !stacks.slice(0, custom.length).includes(b))) {
    let n = 1;
    if (!used.has(b.name.toUpperCase())) continue;
    while (used.has(`BL${n}`)) n++;
    b.name = `BL${n}`;
    used.add(b.name);
  }
  return repair(p);
}
// A plan can travel in the address, after this mark. It goes before the one saved in the browser,
// which stays as it was.
const mark = "#plano=";
// The address of a plan, from the # on. Only the tests make one.
export const planLink = (p) => mark + encodeURIComponent(JSON.stringify(p));
// The plan in the # of an address, or null when it has none or it is not valid
export function sharedPlan(hash = "") {
  if (!hash.startsWith(mark)) return null;
  try {
    const p = JSON.parse(decodeURIComponent(hash.slice(mark.length)));
    return validate(p);
  } catch {
    return null;
  }
}
// Why a plan that somebody drew could not be opened, to say it on the screen.
export let refused = "";
// `common` is the plan of the connector, for the computers without one of their own.
export function readLayout(common) {
  // A page that embeds the terminal brings its own plan.
  if (globalThis.openterminalPlan) return validate(globalThis.openterminalPlan);
  const shared = sharedPlan(globalThis.location?.hash);
  if (shared) return shared;
  const kept = [];
  for (const k of [key, oldKey])
    try {
      kept.push(JSON.parse(localStorage.getItem(k)));
    } catch {
      // The browser keeps nothing for this page, or what it kept is damaged.
    }
  for (const p of [...kept, common])
    try {
      if (p) return validate(p);
    } catch (e) {
      refused ||= e.message; // made by a version with other rules
    }
  return preset();
}

export { apronZ };
export const quayLane = -10;
const mainQuay = { x: 0, z: 0, angle: 0 };
// Bollards of the side quay, every 20 m, the first one 5 m from its left end.
const sideBollard = (i) => ({ id: bollardId(i), x: 5 + 20 * i });
// Ship and cranes of Muelle 2. They follow from the length of the quay, the links of its road
// with the yard, where the trucks turn, and the blocks left over, `spare`. A short quay has none,
// and neither has a yard with less than two of those blocks: it returns null.
function sideBerth(plan, side, spare) {
  const { links } = side,
    from = links[0] + 58, // room for its trucks to turn, and 55 m after the last crane
    to = Math.min(links.at(-1) - 55, from + 141), // up to 221 m, to turn off the fairway
    last = Math.floor((to - from) / 25.6),
    length = Math.floor(56 + 12.8 * (2 * last + 3)) - 1,
    count = Math.min(maxCranes(length), Math.max(1, Math.floor(spare / 4)));
  if (last < 2 || spare < 2) return null;
  const x = (from + to) / 2,
    stern = Math.max(x - length / 2 + 1, x + last * 12.8 + 38 - length),
    bow = stern + length,
    at = [
      sideBollard(Math.max(0, Math.floor((stern - 15) / 20))),
      sideBollard(Math.min(Math.floor((side.length - 5.6) / 20), Math.ceil((bow + 5) / 20))),
    ],
    taken = [...plan.ships, ...plan.blocks, ...plan.zones].map((s) => s.name.trim().toUpperCase()),
    line = 1,
    name = pick(line, length, new Set(taken)) ?? t("Buque del Muelle 2");
  return {
    name,
    vessel: name,
    length,
    vesselLengthM: length,
    x,
    line,
    frame: { x: side.x, z: 0, angle: Math.PI / 2 },
    cranes: Array.from({ length: count }, (_, i) => crane(i)),
    stern,
    bow,
    quay: "Muelle 2",
    quayLengthM: side.length,
    from: at[0],
    to: at[1],
    bollardFrom: at[0].id,
    bollardTo: at[1].id,
    columns: craneColumns(length, count),
    beamM: 32,
  };
}
// Places of the streets, blocks, gate and tracks of a measured plan
export function draw(p) {
  if (p.version === 4) return p;
  const { quay, road: R } = p,
    half = quay / 2;
  // Pairs of blocks stand back to back. Each road serves the truck lanes on both sides.
  const roadsZ = [apronZ],
    rows = [];
  let z = apronZ - R / 2 - 1;
  for (let b = 0; b < p.bands; b++) {
    const back = b % 2 === 1;
    rows.push({ dir: back ? 1 : -1, z: z - blockDepth(rowsPerBlock) / 2 });
    z -= blockDepth(rowsPerBlock);
    if (back || b === p.bands - 1) {
      roadsZ.push(z - 1 - R / 2);
      z -= R + 2;
    }
  }
  const rear = roadsZ.at(-1),
    total = p.cols.reduce((a, b) => a + b, 0),
    aisles = [-half + 4 + R / 2];
  for (const c of p.cols) aisles.push(aisles.at(-1) + (c / total) * available(p) + R);
  // The gate road joins the rear road at an aisle when both are close.
  let gx = p.gate.x;
  for (const a of aisles) if (Math.abs(a - gx) < 34 && Math.abs(a) <= gateLimit(p)) gx = a;
  for (const a of aisles)
    if (a !== gx && Math.abs(a - gx) < 34) gx = a + Math.sign(gx - a || -a) * 34;
  const { lanes } = p.gate,
    portal = rear - R / 2 - 85,
    fence = portal - 62,
    rail = railSite(p.rail, {
      half,
      edge: rear - R / 2,
      gate: { x: gx, width: gateWidth(lanes) },
      side: p.side,
      shore: fence - 150,
    });
  const blocks = [],
    zones = [];
  for (const { name, use, tiers, band, col, cargo, maker, cold } of p.blocks) {
    const x0 = aisles[col] + R / 2 + setback,
      x1 = aisles[col + 1] - R / 2 - setback,
      { dir, z } = rows[band],
      at = { name, x: (x0 + x1) / 2, z, w: x1 - x0 };
    if (use !== "stack")
      zones.push({
        ...at,
        use,
        x: at.x,
        w: at.w + 10,
        d: blockDepth(rowsPerBlock) - 1.3,
        h: use === "reefer" ? Math.ceil(tiers * 2.64) : 3, // reefers are stacked by their racks
      });
    else
      blocks.push({
        ...at,
        rows: rowsPerBlock,
        tiers,
        dir,
        turn: 0,
        mode: "manual",
        ...(cargo && { cargo }),
        ...(maker && { maker }),
        ...(cold && { cold }),
      });
  }
  return {
    version: 4,
    quay,
    road: R,
    side: p.side ? Math.min(390, Math.floor(-fence / 10) * 10 - 20) : 0,
    gate: {
      x: gx,
      z: portal,
      lanes,
      ...(p.gate.type && { type: p.gate.type }),
      ...(p.gate.pregate && { pregate: true }),
    },
    ...(p.offices && { offices: p.offices }),
    rail: { tracks: rail ? p.rail : 0, z: rear - R / 2 - insetOf(p.rail), dir: rail?.dir ?? -1 },
    queue: p.queue,
    ...(p.double !== undefined && { double: p.double }),
    ...(p.duo !== undefined && { duo: p.duo }),
    ...(p.sts && { sts: p.sts }),
    ...(p.colours && { colours: p.colours }),
    ...(p.carrier && { carrier: p.carrier }),
    ships: p.ships,
    roads: [
      ...roadsZ.slice(1).map((z) => ({ z, from: aisles[0], to: aisles.at(-1), width: R })),
      ...aisles.map((x) => ({ x, from: rear, to: apronZ, width: R })),
    ],
    blocks,
    zones,
  };
}
const railInset = 22.5; // from the edge of its ground to the first track
// The same for so many tracks: the cranes of a yard have their stack and their lanes in between.
export const insetOf = (tracks) => (tracks >= yardFrom ? yardInset : railInset);
export const farthest = 90; // from the end of a block to the street that serves it
// Transfer area at an end of an automatic block. Nobody goes along the block, and its truck lane has
// `inner` rows more.
// From the end of the block to the middle of the places where they give and take. A shuttle backs away
// from its container without getting to the street.
const slotOf = (transfer) => (transfer === "shuttle" ? 16.5 : 9.5),
  toBay = 16.5, // and from there to the middle of the first bay
  inner = 3;
// The rows that a block of the plan has besides its `rows`
export const moreRows = ({ transfer }) => (transfer?.lo || transfer?.hi ? inner : 0);
// Those of them that its reefers have: the stairs of the racks take the outermost one.
export const moreCold = (b) => Math.max(0, moreRows(b) - 1);
// Places of a transfer area, by their second value of `at`, `step` metres from one to the next. The
// machines of the operation go to the first one, on the truck lane.
export function transferPlaces({ transfer, lane, dir, rows }) {
  const step = transfer === "trucks" ? 4.6 : 6.2,
    n = Math.floor((4.3 + 3 * rows) / step) + 1;
  return { step, places: Array.from({ length: n }, (_, k) => lane + dir * step * k) };
}
const leastBays = 3; // for the crane of a transfer area

// The cranes of a block of the plan, each one with its part of it. With a transfer area at both ends
// there are two, and each one has about half of the bays, which go on from one to the other.
function sites(b, index, plan, roads) {
  const { lo, hi } = b.transfer ?? {};
  if (!lo || !hi) return [site(b, index, plan, roads)];
  // The part at one end, w metres long, with a bay every `step` metres and as many as fit in `span`
  const part = (d, w, step = pitch, span = w) => {
    const u = (d * (b.w - w)) / 2,
      side = d < 0 ? "lo" : "hi",
      { x, z } = place({ x: b.x, z: b.z, angle: angleOf(b) }, u, 0),
      at = b.angle ? { x, z } : b.turn ? { z: b.z - u } : { x: b.x + u };
    return site(
      {
        ...b,
        ...at,
        w,
        twin: { step, span },
        cold: b.cold && { [side]: b.cold[side] },
        transfer: { [side]: b.transfer[side] },
      },
      index,
      plan,
      roads,
    );
  };
  // Each half ends where its last whole bay does, so between both there may be room for one more. What is
  // left after it goes a bit to every bay.
  const half = b.w / 2,
    [p, q] = [-1, 1].map((d) => part(d, half)),
    [first, a, z, last] = [p.bays[0], p.bays.at(-1), q.bays[0], q.bays.at(-1)],
    more = Math.floor((z - a) / pitch + 1e-6) - 1;
  if (more < 0) return [p, q];
  if (p.racks || q.racks) {
    // The reefers stay beside their racks, and the bays between those of both ends have what is left.
    const [m, n] = [p, q].map((o) => o.bays.filter((_, i) => !isCold(o, i)).length),
      from = a + pitch / 2 - m * pitch,
      step = m + n ? (z - pitch / 2 + n * pitch - from) / (m + more + n) : pitch,
      edge = m + n ? from + (m + more) * step : (a + more * pitch + z) / 2;
    return [part(-1, edge - p.x0, step, half + more * pitch), part(1, q.x1 - edge, step, half)];
  }
  const n = p.bays.length + more,
    step = (last - first) / (n + q.bays.length - 1),
    edge = first + (n - 0.5) * step;
  return [part(-1, edge - p.x0, step), part(1, q.x1 - edge, step)];
}
// The other crane of the block of a crane, if there is one
export const otherOf = ({ blocks }, b) =>
  b.twin ? blocks.find((o) => o.index === b.index && o !== b) : undefined;
// Radians from X to the bays of a block of the plan, towards the land
const angleOf = ({ turn, angle = 0 }) => (turn ? Math.PI / 2 : 0) + (angle * Math.PI) / 180;
// A block in its own frame: u along the bays and v across the rows, with the truck lane at
// v = lane. A turned block has u towards the gate.
function site(b, index, plan, { h, v, o }) {
  // Side of its transfer area, 0 without one, and who comes to it
  const end = b.transfer?.lo ? -1 : b.transfer?.hi ? 1 : 0,
    transfer = b.transfer?.lo ?? b.transfer?.hi,
    slot = slotOf(transfer),
    // The way in which trucks and shuttles look when they are under the crane. A shuttle goes in
    // forwards and a truck backwards.
    heading = !end ? b.dir : transfer === "shuttle" ? -end : end;
  const deep = blockDepth(b.rows),
    angle = angleOf(b),
    // All the blocks with one angle have the same frame.
    frame = { x: 0, z: 0, angle },
    own = b.angle && within(frame, b),
    [cu, cv] = b.angle ? [own.x, own.z] : b.turn ? [-b.z, b.x] : [b.x, b.z],
    x0 = cu - b.w / 2,
    x1 = cu + b.w / 2,
    top = cv - deep / 2,
    bottom = cv + deep / 2,
    lane = b.dir < 0 ? bottom - laneInset : top + laneInset,
    // Bay of the crane among n. It works past the middle, so the trucks that wait their turn have
    // room before it.
    working = (n) => {
      if (end) return end < 0 ? 1 : n - 2;
      const u = Math.max(1, Math.min(n - 3, Math.ceil(n * 0.6)));
      return b.dir > 0 ? u : n - 1 - u;
    },
    { step, span } = b.twin ?? { step: pitch, span: b.w },
    room = end ? Math.max(leastBays * pitch, span - slot - toBay + pitch / 2) : b.w,
    cold =
      b.cargo === "reefer"
        ? coldBays(room, heading, working)
        : (b.cold?.lo || b.cold?.hi) && coldEnds(room, b.cold, pitch, step),
    n = cold ? cold.bays.length : Math.floor(room / pitch + 1e-6),
    // Middle of the bays. The first one is always at the same distance of a transfer area.
    middle = end
      ? (end < 0 ? x0 : x1) -
        end * (slot + toBay) -
        (cold ? cold.bays.at(end < 0 ? 0 : -1) : (end * (n - 1) * step) / 2)
      : cu,
    first = middle - ((n - 1) * step) / 2,
    bays = cold
      ? cold.bays.map((u) => middle + u)
      : Array.from({ length: n }, (_, i) => first + i * step),
    // Pose in the terminal of a point of that frame, for all that stands or moves in the block
    at = (u, w) =>
      b.angle ? place(frame, u, w) : b.turn ? { x: w, z: -u, angle } : { x: u, z: w, angle },
    // Unit vector along it
    course = b.angle ? [Math.cos(angle), -Math.sin(angle)] : b.turn ? [0, -1] : [1, 0];
  const rtg = working(n),
    // Where the crane gives and takes, and from there to its working bay
    x = end < 0 ? x0 + slot : end ? x1 - slot : bays[rtg],
    reach = bays[rtg] - x,
    // Bays between the crane and the end where its trucks come in
    before = b.dir > 0 ? rtg : n - 1 - rtg;
  // Where the lane of a block at an angle meets a street, or null: how far along it, the `point` and the
  // metres that the street takes of it
  const meets = (road) => {
    const [dx, dz] = wayOf(road),
      sine = dx * course[1] - dz * course[0],
      { x: px, z: pz } = at(0, lane),
      [qx, qz] = pointOn(road, 0);
    if (Math.abs(sine) < 0.3) return [];
    const u = ((qx - px) * dz - (qz - pz) * dx) / -sine,
      far = ((qx - px) * course[1] - (qz - pz) * course[0]) / -sine;
    return reaches(road, far)
      ? [{ road, u, point: pointOn(road, far), wide: road.width / Math.abs(sine) }]
      : [];
  };
  // Streets that the truck lane meets at both ends. The road of a quay at an angle takes more of it.
  const streets = b.angle
      ? [...h, ...v, ...o].flatMap(meets)
      : [
          ...(b.turn ? h : v)
            .filter((r) => reaches(r, lane))
            .map((road) => ({ road, u: b.turn ? -road.at : road.at, wide: road.width })),
          ...o.flatMap((road) => {
            const k = b.turn ? 0 : 1,
              along = (lane - (k ? road.z : road.x)) / road.way[k],
              other = pointOn(road, along)[1 - k];
            return Math.abs(road.way[k]) > 0.3 && reaches(road, along)
              ? [{ road, u: b.turn ? -other : other, wide: road.width / Math.abs(road.way[k]) }]
              : [];
          }),
        ],
    lo = streets
      .filter((s) => end < 1 && s.u < x0)
      .map(({ wide, ...s }) => ({ ...s, gap: x0 - s.u - wide / 2 }))
      .sort((p, q) => p.gap - q.gap)[0],
    hi = streets
      .filter((s) => end > -1 && s.u > x1)
      .map(({ wide, ...s }) => ({ ...s, gap: s.u - wide / 2 - x1 }))
      .sort((p, q) => p.gap - q.gap)[0],
    // At both ends, or at the one of its transfer area
    open = (end ? [lo ?? hi] : [lo, hi]).every((s) => s?.gap <= farthest),
    center = at(cu, cv),
    work = at(x, lane);
  return {
    ...b,
    use: "stack",
    index,
    transfer,
    end,
    twin: Boolean(b.twin), // whether another crane has the rest of the block, that of otherOf()
    extra: moreRows(b),
    fore: cold ? moreCold(b) : 0, // rows of reefers before row 0
    reach,
    frame,
    at,
    x0,
    x1,
    top,
    bottom,
    lane,
    bays,
    // Of the bays of reefers: the way in which the machinery of each one looks, and their racks
    ...(cold && {
      face: cold.face,
      racks: cold.racks.map((r) => {
        // The crane of a transfer area takes its containers over the first ones, which are lower.
        const u = middle + r.u,
          under = end && (u - x) * (u - bays[rtg]) < 0;
        return { ...r, u, tiers: under ? Math.min(b.tiers, 3) : b.tiers };
      }),
    }),
    heading,
    way: course.map((v) => v * heading + 0), // of its trucks
    lo,
    hi,
    entry: end ? (lo ?? hi) : b.dir > 0 ? lo : hi,
    exit: end ? (lo ?? hi) : b.dir > 0 ? hi : lo,
    open,
    rtgBay: rtg,
    x,
    wx: work.x,
    wz: work.z,
    stops: end
      ? farStops(bays, end, b.twin ? (end < 0 ? x1 : x0) : Infinity, cold?.face).map((u) => u - x)
      : stopsOf(bays, rtg),
    queue: end ? 0 : Math.min(plan.queue, Math.floor((before * pitch + 5) / 23)),
    cx: center.x,
    cz: center.z,
    // Second value of `at` for the centre of row k. The rows count from the truck lane.
    rowZ: (k) => lane + b.dir * (6.5 + 3 * k),
  };
}
// Bays that the crane of a transfer area visits: those beside its working one, which is the second, and four
// more up to `edge`, the end of its part, the nearest first. The last ones leave room for the other crane of
// the block, that is 10 m to each side of its middle, and shareBlocks() has more for both. With racks of reefers farther on it stays by its
// vehicles, as somebody goes into them.
function farStops(bays, end, edge, face) {
  const list = end < 0 ? bays : [...bays].reverse(),
    cold = (end < 0 ? face : face?.toReversed())?.[4] !== undefined,
    last = cold ? 2 : list.findLastIndex((u) => Math.abs(u - edge) > 10.5),
    stops = [1, 2, 3, 4].map((k) => 2 + Math.floor((Math.max(0, last - 2) * k) / 4));
  return [...new Set([2, 0, ...stops])].map((k) => list[k]);
}
// Bays that the RTG visits between trucks, in metres from its working bay
const stopsOf = (bays, rtg) =>
  [1, -1].flatMap((d) => {
    const to = [2, 1].find((k) => (k > 1 ? bays[rtg + d * 3] : bays[rtg + d]) !== undefined);
    return to ? [bays[rtg + d * to] - bays[rtg]] : [];
  });
// What the crane of a block keeps of an order while it waits for the next one, one of `keeps`. With stacks
// of six an automatic one goes along over the lane, unless a rack of six crosses it on the way to a bay.
function keepOf({ mode, tiers, fore, racks, x, stops }) {
  if (mode !== "auto") return keeps.tyres;
  if (tiers < 6) return keeps.rails;
  const crosses = (r) => r.tiers > 5 && stops.some((dx) => (r.u - x) * (r.u - x - dx) < 0);
  return fore && racks.some(crosses) ? keeps.none : keeps.lane;
}
// Takes the work of the crane of a block to the bay next to the end that its shuttles come in by. From
// there it only visits bays further in, as its hook goes low and the shuttles pass on the other side.
function bringNear(b, way) {
  // The racks of the reefers stand around the bay where it works, and it stays there.
  if (b.end || b.face) return;
  const { bays } = b,
    d = Math.sign(b.turn ? -way[1] : way[0]),
    rtgBay = d > 0 ? 1 : bays.length - 2,
    x = bays[rtgBay],
    { x: wx, z: wz } = b.at(x, b.lane),
    stops = [2, 1].flatMap((k) => bays[rtgBay + d * k] ?? []).map((u) => u - x);
  Object.assign(b, { rtgBay, x, wx, wz, stops });
}
// Ships at their berths, from one end of the quay to the other. `parts` is the land of a chain.
export function moor(plan, quays, parts) {
  // In a berth `quay` is a name, and in the plan it is the index of a stretch.
  const berths = [...plan.ships]
    .sort((a, b) => (plan.front ? a.quay - b.quay : 0) || a.x - b.x)
    .map((s) => {
      const quay = plan.front ? quays.find((q) => q.index === s.quay) : quays[0],
        { bollards, frame } = quay,
        m = mooring(bollards[0].x, s),
        [from, to] = [m.from, m.to].map((i) => bollards[clamp(i, [0, bollards.length - 1])]);
      return {
        ...s,
        vessel: s.name.trim(),
        vesselLengthM: s.length,
        stern: m.stern,
        bow: m.bow,
        quay: quay.name,
        quayLengthM: quay.length,
        from,
        to,
        bollardFrom: from.id,
        bollardTo: to.id,
        columns: craneColumns(s.length, s.cranes.length, s.model),
        beamM: s.length > 300 ? 42 : s.length > 200 ? 37 : 32,
        frame,
      };
    });
  if (plan.front) for (const b of berths) Object.assign(b, wayOut(b, berths, parts));
  return berths;
}
// Everything that follows from a plan, in metres: the G of the model, the scene and the editor,
// which calls it at every step of a drag. It does not check the plan. dispatch() may change later
// the blocks of its cranes, `service` and `spare`.
export function terminal(measured) {
  const plan = draw(measured),
    R = plan.road,
    half = plan.quay / 2,
    off = R / 4,
    limit = half - 4 - R / 2, // of the quay road, where the trucks of the cranes come and go
    lines = plan.front && stretches(plan.front, R),
    roads = network(
      plan,
      lines ? quayRoads(plan.front, R) : [{ z: apronZ, from: -limit, to: limit, width: R }],
    ),
    gx = plan.gate.x,
    portal = plan.gate.z,
    fence = portal - 62,
    { back } = plan,
    // The yard that goes further back than the fence, on the side of `back.x` away from the gate
    wing =
      back?.z < fence
        ? back.x > gx
          ? [back.x, back.z, half, fence]
          : [-half, back.z, back.x, fence]
        : undefined;
  // The road of a gate joins the last street in front of it. Without any along X, as behind quays at
  // an angle, it is as long as the shortest that a gate can have.
  const inland = [...roads.h].sort((a, b) => a.at - b.at),
    none = { at: portal + 85 + R / 2, width: R },
    lastAt = (x) => inland.find((r) => r.at > portal && reaches(r, x)) ?? inland[0] ?? none,
    last = lastAt(gx),
    rear = last.at;
  const entries = [plan.gate, ...(plan.gates ?? [])],
    // The tracks with the water at a Z. They leave the terminal along one of its sides.
    tracks = (shore) =>
      railSite(plan.rail.tracks, {
        half,
        edge: plan.rail.z + railInset,
        gate: across(entries.map(({ x, lanes }) => ({ x, width: gateWidth(lanes) }))),
        side: plan.side > 0,
        dir: plan.rail.dir,
        ends: plan.rail.from === undefined ? undefined : [plan.rail.from, plan.rail.to],
        shore,
        cranes: plan.rail.cranes,
      }),
    leaving = tracks(0),
    // The ground outside the fence that is free for the roads, along X
    outside = {
      from: Math.max(
        leaving?.side === -1 ? Math.max(...leaving.lineX) + 5 : -half,
        wing?.[0] === -half ? wing[2] : -half,
      ),
      to: Math.min(
        leaving?.side === 1 ? Math.min(...leaving.lineX) - 5 : half,
        wing?.[2] === half ? wing[0] : half,
      ),
      fence,
      deep: wing?.[1] ?? fence,
    },
    { front, shore, city, bridges, pregates, ways } = circuits(plan, outside),
    // The bridges with a control of their own
    guarded = new Set(ways.flatMap((w, i) => (entries[i].pregate ? [w.bridge] : [])));
  // All of them on the same fence, with the one of plan.gate first
  const gates = entries.map(({ x, lanes, type }, i) => ({
    x,
    lanes,
    type,
    // The gate where its trucks leave, by its place in this list. The ones of an exchange leave by it.
    exit: type === "exchange" ? i : (entries[i].exit ?? i),
    ...ways[i],
    // The Z of the control by its bridge, or null. The pre-gates of its way are its `stops`.
    pregate: guarded.has(ways[i].bridge) ? shore + early : null,
    portal,
    fence,
    rear: lastAt(x).at,
    rearWidth: lastAt(x).width,
    width: gateWidth(lanes),
    // Right-hand traffic: trucks enter on the left of the plan and leave on the right.
    lane: (dir, k) => x - dir * (10 + 10 * k),
    // Where a truck of that lane leaves the avenue, or joins it, with the radius of the turn. Of its two
    // lanes each way the inner half of the gate has the inner one, so nobody crosses over.
    avenue: (dir, k) =>
      2 * k < lanes ? [x - dir * 2.5, portal - 120, 30] : [x - dir * 7.1, portal - 112, 30],
  }));
  const [gate] = gates;
  const blocks = plan.blocks.flatMap((b, index) => sites(b, index, plan, roads));
  for (const b of blocks) b.keep = keepOf(b);
  // Quays where ships berth. `joints` are the places where other streets reach their road, by
  // their distance along it.
  const joints = (k, frame) => {
    const road = [...roads.h, ...roads.v, ...roads.o].find((r) => r.index === -1 - k);
    return road.cross
      .map((c) => c.point ?? pointOn(road, c.at))
      .map(([x, z]) => ({ u: within(frame, { x, z }).x, at: [x, z] }))
      .sort((a, b) => a.u - b.u);
  };
  const quays = lines
    ? lines.filter((q) => q.berth).map((q) => ({ ...q, joints: joints(q.road, q.frame) }))
    : [
        {
          name: "Muelle 1",
          frame: mainQuay,
          start: -half,
          length: plan.quay,
          bollards: Array.from({ length: bollardCount(plan) }, (_, i) => ({
            id: bollardId(i),
            x: i * 20 - half,
          })),
          joints: joints(0, mainQuay),
        },
      ];
  // Corners of the quay, from one end to the other
  const line = lines
      ? outline(plan.front)
      : [
          [-half, 0],
          ...(plan.side > 0
            ? [
                [half + 45, 0],
                [half + 45, -plan.side],
              ]
            : []),
          [half, plan.side > 0 ? -plan.side : 0],
        ],
    land = landOf(line, fence, lines ? undefined : half, wing),
    parts = partsOf(land),
    berths = moor(plan, quays, parts);
  // Cranes of a berth. `wanted` is what the plan says, and `on` ends up false without a block.
  const cranesOf = (ship) =>
    ship.cranes.map((c, k) => ({
      ...c,
      wanted: c.on,
      ship,
      col: ship.columns[k],
      x: ship.x + ship.columns[k] * 12.8,
      bay: bayNumber(ship, ship.columns[k]),
    }));
  const cranes = berths.flatMap(cranesOf);
  // Each crane works with its nearest free block.
  // The transfer area for shuttles is only for them, or for the AGV, and the one for road trucks for the
  // gate.
  const free = blocks.filter(
      (b) => b.open && (!b.transfer || (b.transfer === "shuttle" && plan.carrier)),
    ),
    // The crane takes the free block with the least cost, or stops when there is none.
    assign = (c, cost) => {
      free.sort((a, b) => cost(a) - cost(b));
      c.block = free.shift();
      c.on &&= Boolean(c.block);
    };
  for (const c of cranes) {
    const { x, z } = place(c.ship.frame, c.x, 0);
    assign(
      c,
      lines
        ? (b) => Math.abs(b.wx - x) + Math.abs(b.wz - z)
        : (b) => Math.abs(b.wx - x) - 1.2 * b.wz,
    );
  }
  const length = plan.side;
  const side = plan.side > 0 && {
    x: half + 45,
    length,
    // Centre of its road and distances from the corner to the yard roads that join it.
    road: half + 17,
    links: roads.h
      .filter((r) => r.to > limit - 1)
      .map((r) => -r.at)
      .filter((x) => x < length - 12)
      .sort((a, b) => a - b),
  };
  const guest = side && sideBerth(plan, side, free.length);
  if (guest) {
    berths.push(guest);
    quays.push({
      name: guest.quay,
      frame: guest.frame,
      start: 0,
      length,
      bollards: Array.from({ length: Math.floor((length - 5.6) / 20) + 1 }, (_, i) =>
        sideBollard(i),
      ),
      joints: side.links.map((u) => ({ u, at: [side.road, -u] })),
    });
    for (const c of cranesOf(guest)) {
      assign(c, (b) => Math.abs(b.wx - side.x) + Math.abs(b.wz + c.x));
      cranes.push(c);
    }
  }
  // Without a ship its cranes stand idle.
  if (side) side.cranes = guest ? [] : [76, 177, 278].filter((x) => x < length - 50);
  const rail = tracks(shore);
  const G = {
    plan,
    rail,
    line,
    land,
    wing,
    parts,
    stretches: lines,
    quays,
    sea: lines && offing(berths, half),
    // Room for the ships of a quay on the left side, which the pontoon of the tugs leaves
    west: Math.max(plan.front?.[0].dir ? 100 : 0, lines ? Math.ceil(beyond(berths, half) - 67) : 0),
    R,
    off,
    half,
    apronZ,
    roads,
    // Centre lines of the streets, and those of the truck lanes that run along the quay
    roadsZ: roads.h.map((r) => r.at).sort((a, b) => b - a),
    aisles: roads.v.map((r) => r.at).sort((a, b) => a - b),
    rows: blocks.filter((b) => !b.turn && !b.angle).map(({ lane }) => ({ lane })),
    rear,
    rearWidth: last.width,
    gate,
    gates,
    outside,
    front,
    shore,
    city,
    bridges,
    pregates,
    blocks,
    zones: plan.zones.map((z) => ({ ...z })),
    bollards: quays[0]?.bollards ?? [],
    berths,
    cranes,
    side,
    service: [...free, ...blocks.filter((b) => b.open && b.transfer === "trucks")]
      .filter((b) => b.transfer !== "shuttle")
      .sort((a, b) => a.wz - b.wz || a.wx - b.wx),
    spare: free.filter((b) => b.transfer === "shuttle"), // transfer areas that no crane has yet
    // Total area behind the quay, in hectares.
    area: (lines || wing ? sizeOf(land) : plan.quay * -fence) / 1e4,
  };
  // The gate may have an exchange on one side: null when it does not fit on any of them.
  G.exchange =
    plan.gate.type === "exchange"
      ? exchangeSite(gate, {
          half,
          R,
          street: reaches(last, gx) && last,
          free: (box) => clear(G, box, ["gate"]),
        })
      : null;
  if (G.exchange) {
    // Its shuttles have two blocks for themselves, where no road truck goes.
    const doors = exchangeBlocks(G.exchange, G.service);
    G.exchange.doors = doors;
    G.service = G.service.filter((b) => !doors.some((o) => o.b === b));
    for (const { b, way } of doors) {
      bringNear(b, way);
      if (b.transfer === "trucks")
        Object.assign(b, { transfer: "shuttle", heading: -b.end, way: b.way.map((v) => -v + 0) });
    }
  }
  // Offices beside the gate, where the drawing leaves room for them.
  G.offices = [-1, 1].filter((d) => {
    if (G.exchange?.d === d) return false;
    const x = gx + d * (gate.width / 2 + 38);
    return (
      Math.abs(x) + 34 <= half && clear(G, [x - 32, portal - 55, x + 32, portal + 32], ["gate"])
    );
  });
  // The quays on a side of X = x that go on past the last street, when they leave no room between them
  // and the fence for the service belt, which then stays beside them
  const all = pieces(G),
    ground = cornersOf([-half, fence, half, rear]),
    shut = (d, x) => {
      const own = all.filter(
        ({ kind, box }) =>
          kind === "quay" && box[1] < rear - last.width / 2 && d * (box[d < 0 ? 0 : 2] - x) > 0,
      );
      return own.some((p) => p.box[1] < fence + 44) ? own : [];
    };
  // Metres on each side of X = x until one of them or the edge of the terminal
  G.reach = (d, x) =>
    Math.min(
      half - d * x,
      ...shut(d, x).flatMap((p) =>
        common(p.shape ?? cornersOf(p.box), ground).map(([u]) => d * (u - x)),
      ),
    );
  // Where the yard ends on each side of a gate. The service belt starts there.
  G.inland = (d, { x: gx, rear, rearWidth } = gate) => {
    const beside = shut(d, gx),
      edge = Math.min(
        rear - rearWidth / 2 - 3,
        ...all
          .filter(
            (p) =>
              !["gate", "gates", "rail"].includes(p.kind) &&
              !beside.includes(p) &&
              d * (p.box[d < 0 ? 0 : 2] - gx) > 0,
          )
          .map((p) => p.box[1] - 3),
        ...(rail?.side === d && gates.every((g) => d * (g.x - gx) <= 0) ? [rail.bottom] : []),
      );
    // The first plot of the belt stands beyond the exchange. Without room for it the belt would begin
    // at the gate, over the bays, so there is none.
    const plot = gate.width / 2 + spots.far + 72;
    if (
      gx === gate.x &&
      G.exchange?.d === d &&
      (edge - 3 - fence - 8 < 62 || Math.abs(gx + d * plot) >= half)
    )
      return fence;
    return edge;
  };
  return G;
}
