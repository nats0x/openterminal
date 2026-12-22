import { t } from "../i18n/index.js";
import { blockDepth, checkShape, clear, network, pieces, problems, reaches } from "./drawing.js";
import { pick } from "./fleet.js";
import {
  abeamOf,
  apronZ,
  bollardId,
  landOf,
  offing,
  outline,
  quayRoads,
  stretches,
} from "./front.js";
import { place, within } from "./motion.js";
import { railSite } from "./rail.ts";

// Two kinds of plan. The measured one, version 3, holds rows, columns and widths, and
// draw(plan) turns it into a drawing, version 4, where every piece has its own place.
// terminal(plan) derives every coordinate from any of them.
export const key = "ot3d.layout.v3";
export const oldKey = "ot3d.layout.v2";
export const limits = {
  quay: [200, 1600],
  bands: [2, 12],
  cols: [1, 7],
  road: [12, 17],
  lanes: [1, 4],
  tiers: [1, 6],
  shipLength: [120, 400],
  ships: [1, 8],
  queue: [0, 3],
  rail: [0, 3],
};
export const uses = { stack: "Contenedores", apron: "Explanada" };
const blockWidth = [70, 420];
export const setback = 9; // room at both ends of a block for the trucks to turn
const pitch = 13, // one 40 ft bay with its walkway
  laneInset = 8.8;
export const rowsPerBlock = 5;
const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v));
const crane = (i) => ({ loading: i % 2 === 1, on: true });
const blockName = (b, c, cols) =>
  String.fromCharCode(65 + (b >> 1)) + String((b % 2) * cols + c + 1).padStart(2, "0");

export function preset() {
  const plan = {
    version: 3,
    quay: 620,
    bands: 6,
    cols: [1, 1, 1],
    road: 16,
    gate: { x: 0, lanes: 3 },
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
  plan.blocks[16].use = "apron";
  return plan;
}
const available = (p) => p.quay - 8 - (p.cols.length + 1) * p.road;
export function columnRange(p) {
  const fits = (n, w) => (p.quay - 8 - (n + 1) * p.road) / n >= w;
  let max = limits.cols[1],
    min = 1;
  while (max > 1 && !fits(max, blockWidth[0])) max--;
  while (min < max && fits(min, blockWidth[1] + 0.001)) min++;
  return [min, max];
}
export const bestColumns = (p) => clamp(Math.round((p.quay - p.road) / 205), columnRange(p));
export const maxCranes = (length) => 1 + Math.floor(lastColumn(length) / 2);
const lastColumn = (length) => Math.floor((Math.floor((length - 56) / 12.8) - 1) / 2);
// Bays are spread over the deck and at least 51 m apart, so two cranes never touch.
export function craneColumns(length, n) {
  const last = lastColumn(length);
  return Array.from({ length: n }, (_, k) =>
    n === 1 ? 0 : Math.round(-last + (2 * last * k) / (n - 1)) + 0,
  );
}
// `first` is the place of B01, from which the bollards follow every 20 m.
function mooring(first, s) {
  const last = lastColumn(s.length),
    stern = Math.max(s.x - s.length / 2 + 1, s.x + last * 12.8 + 38 - s.length),
    bow = stern + s.length;
  return {
    last,
    stern,
    bow,
    from: Math.floor((stern - 10 - first) / 20),
    to: Math.ceil((bow + 10 - first) / 20),
  };
}
const bollardCount = (p) => Math.floor(p.quay / 20) + 1;
const craneMargin = 72; // the trucks join and leave the quay lane beyond the last crane
const spread = (s) => craneColumns(s.length, s.cranes.length).at(-1) * 12.8,
  reach = (s) => spread(s) + craneMargin;

// Bring dependent values back in range after an edit. It never throws.
export function repair(p) {
  p.quay = clamp(Math.round(p.quay / 10) * 10, limits.quay);
  p.bands = clamp(p.bands, limits.bands);
  const [min, max] = columnRange(p);
  while (p.cols.length > max) p.cols.pop();
  while (p.cols.length < min) p.cols.push(p.cols.at(-1));
  // Widths are shares of the available length. Raise the narrow blocks first.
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
  return p;
}
const gateLimit = (p) => p.quay / 2 - 38 - 10 * p.gate.lanes;
// Moor the ships from left to right. The last ones leave when the quay is too short.
function arrange(p) {
  const longest = Math.min(limits.shipLength[1], p.quay - 60);
  for (const s of p.ships) {
    s.length = clamp(Math.min(s.length, longest), limits.shipLength);
    while (s.cranes.length > 1 && (s.cranes.length > maxCranes(s.length) || 2 * reach(s) > p.quay))
      s.cranes.pop();
  }
  if (fits(p)) return;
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
export const fits = (p) => !misfits(p).length;
const range = (x, [a, b]) => Number.isInteger(x) && x >= a && x <= b;
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
function checkShips(p, fail, tight = true) {
  if (!range(p.ships.length, limits.ships)) fail(t("El muelle necesita entre uno y ocho buques."));
  for (const s of p.ships) {
    if (p.front && !p.front[s.quay]?.berth) fail(t("Hay un buque sin muelle."));
    if (!range(s.length, limits.shipLength) || !Number.isInteger(s.x) || !range(s.line, [0, 7]))
      fail(t("Revisa la eslora y la posición de los buques."));
    if (!Array.isArray(s.cranes) || !range(s.cranes.length, [1, maxCranes(s.length)]))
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
function validateDrawing(p) {
  const fail = (msg) => {
    throw Error(msg);
  };
  checkShape(p);
  // Along a chain of quays, `problems` says which ship does not fit and where.
  checkShips(p, fail, !p.front);
  const wrong = problems(terminal(p)).find((o) => o.stop);
  if (wrong) fail(`${wrong.text}.`);
  return p;
}
export function validate(p) {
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
    ![p.double, p.duo].every((v) => v === undefined || typeof v === "boolean")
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
      !Object.hasOwn(uses, b.use) ||
      !range(b.tiers, limits.tiers)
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
// A plan can travel in the address, so the website opens the viewer with the visitor's
// measures. The plan saved in the browser stays as it was.
const mark = "#plano=";
export const planLink = (p) => mark + encodeURIComponent(JSON.stringify(p));
export function sharedPlan(hash = "") {
  if (!hash.startsWith(mark)) return null;
  try {
    const p = JSON.parse(decodeURIComponent(hash.slice(mark.length)));
    return validate(p);
  } catch {
    return null;
  }
}
// `common` is the plan of the connector, for the computers without one of their own.
export function readLayout(common) {
  // A page that embeds the terminal brings its own plan.
  if (globalThis.openterminalPlan) return validate(globalThis.openterminalPlan);
  const shared = sharedPlan(globalThis.location?.hash);
  if (shared) return shared;
  for (const k of [key, oldKey])
    try {
      const p = JSON.parse(localStorage.getItem(k));
      if (p) return validate(p);
    } catch {
      // A damaged or incompatible plan falls back to the template.
    }
  try {
    if (common) return validate(common);
  } catch {}
  return preset();
}

export { apronZ };
export const quayLane = -10;
const mainQuay = { x: 0, z: 0, angle: 0 };
// Ship and cranes of Muelle 2. They follow from the length of the quay, the links of its road
// with the yard, where the trucks turn, and the blocks left over. A short quay has none.
// Bollards of the side quay, every 20 m from its left end.
const sideBollard = (i) => ({ id: bollardId(i), x: 5 + 20 * i });
function sideBerth(plan, side, spare) {
  const { links } = side,
    from = links[0] + 58, // as craneMargin, on both sides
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
    lastCol: last,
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
      city: fence - 420,
    });
  const blocks = [],
    zones = [];
  for (const { name, use, tiers, band, col } of p.blocks) {
    const x0 = aisles[col] + R / 2 + setback,
      x1 = aisles[col + 1] - R / 2 - setback,
      { dir, z } = rows[band],
      at = { name, x: (x0 + x1) / 2, z, w: x1 - x0 };
    if (use === "apron")
      zones.push({ ...at, use, x: at.x, w: at.w + 10, d: blockDepth(rowsPerBlock) - 1.3, h: 3 });
    else blocks.push({ ...at, rows: rowsPerBlock, tiers, dir, turn: 0, mode: "manual" });
  }
  return {
    version: 4,
    quay,
    road: R,
    side: p.side ? Math.min(390, Math.floor(-fence / 10) * 10 - 20) : 0,
    gate: { x: gx, z: portal, lanes },
    rail: { tracks: rail ? p.rail : 0, z: rear - R / 2 - railInset, dir: rail?.dir ?? -1 },
    queue: p.queue,
    ...(p.double !== undefined && { double: p.double }),
    ...(p.duo !== undefined && { duo: p.duo }),
    ships: p.ships,
    roads: [
      ...roadsZ.slice(1).map((z) => ({ z, from: aisles[0], to: aisles.at(-1), width: R })),
      ...aisles.map((x) => ({ x, from: rear, to: apronZ, width: R })),
    ],
    blocks,
    zones,
  };
}
export const areaOf = (boxes) => boxes.reduce((s, [a, b, c, d]) => s + (c - a) * (d - b), 0);
export const gateWidth = (lanes) => 20 + 20 * lanes;
export const railInset = 22.5; // from the edge of its ground to the first track
const farthest = 90; // from the end of a block to the street that serves it

// A block in its own frame: u along the bays and v across the rows, with the truck lane at
// v = lane. A turned block has u towards the gate.
function site(b, index, plan, { h, v }) {
  const deep = blockDepth(b.rows),
    [cu, cv] = b.turn ? [-b.z, b.x] : [b.x, b.z],
    x0 = cu - b.w / 2,
    x1 = cu + b.w / 2,
    top = cv - deep / 2,
    bottom = cv + deep / 2,
    lane = b.dir < 0 ? bottom - laneInset : top + laneInset,
    n = Math.floor(b.w / pitch + 1e-6),
    first = cu - ((n - 1) * pitch) / 2,
    bays = Array.from({ length: n }, (_, i) => first + i * pitch),
    angle = b.turn ? Math.PI / 2 : 0,
    at = (u, w) => (b.turn ? { x: w, z: -u, angle } : { x: u, z: w, angle });
  // The RTG leaves room downstream for the truck that waits its turn.
  const u = Math.max(1, Math.min(n - 3, Math.ceil(n * 0.6))),
    rtg = b.dir > 0 ? u : n - 1 - u,
    x = bays[rtg];
  // Streets that the truck lane meets at both ends
  const streets = (b.turn ? h : v)
      .filter((r) => reaches(r, lane))
      .map((road) => ({ road, u: b.turn ? -road.at : road.at })),
    lo = streets
      .filter((s) => s.u < x0)
      .map((s) => ({ ...s, gap: x0 - s.u - s.road.width / 2 }))
      .sort((p, q) => p.gap - q.gap)[0],
    hi = streets
      .filter((s) => s.u > x1)
      .map((s) => ({ ...s, gap: s.u - s.road.width / 2 - x1 }))
      .sort((p, q) => p.gap - q.gap)[0],
    open = Boolean(lo && hi && lo.gap <= farthest && hi.gap <= farthest),
    center = at(cu, cv),
    work = at(x, lane);
  return {
    ...b,
    use: "stack",
    index,
    frame: { x: 0, z: 0, angle },
    at,
    x0,
    x1,
    top,
    bottom,
    lane,
    bays,
    heading: b.dir,
    way: b.turn ? [0, -b.dir] : [b.dir, 0], // of its trucks
    lo,
    hi,
    entry: b.dir > 0 ? lo : hi,
    exit: b.dir > 0 ? hi : lo,
    open,
    rtgBay: rtg,
    x,
    wx: work.x,
    wz: work.z,
    // Bays that the RTG visits between trucks, measured from its working bay.
    stops: [1, -1].flatMap((d) => {
      const to = [2, 1].find((k) => (k > 1 ? bays[rtg + d * 3] : bays[rtg + d]) !== undefined);
      return to ? [d * to * pitch] : [];
    }),
    queue: Math.min(plan.queue, Math.floor((u * pitch + 5) / 23)),
    cx: center.x,
    cz: center.z,
    rowZ: (k) => lane + b.dir * (6.5 + 3 * k),
  };
}
// Ships at their berths, from one end of the quay to the other
export function moor(plan, quays) {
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
        lastCol: m.last,
        quay: quay.name,
        quayLengthM: quay.length,
        from,
        to,
        bollardFrom: from.id,
        bollardTo: to.id,
        columns: craneColumns(s.length, s.cranes.length),
        beamM: s.length > 300 ? 42 : s.length > 200 ? 37 : 32,
        frame,
      };
    });
  if (plan.front) for (const b of berths) b.abeam = abeamOf(b, berths);
  return berths;
}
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
    { lanes } = plan.gate,
    gx = plan.gate.x,
    portal = plan.gate.z,
    fence = portal - 62;
  // The gate road joins the last street in front of it.
  const inland = [...roads.h].sort((a, b) => a.at - b.at),
    last = inland.find((r) => r.at > portal && reaches(r, gx)) ?? inland[0],
    rear = last.at;
  const gate = {
    x: gx,
    lanes,
    portal,
    fence,
    width: gateWidth(lanes),
    // Right-hand traffic: trucks enter on the left of the plan and leave on the right.
    lane: (dir, k) => gx - dir * (10 + 10 * k),
  };
  const shore = fence - 150,
    city = shore - 270;
  const blocks = plan.blocks.map((b, index) => site(b, index, plan, roads));
  // Quays where ships berth. `joints` are the places where other streets reach their road, by
  // their distance along it.
  const joints = (k, frame) => {
    const { axis, at, cross } = [...roads.h, ...roads.v].find((r) => r.index === -1 - k);
    return cross
      .map((c) => (axis === "h" ? [c.at, at] : [at, c.at]))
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
  const berths = moor(plan, quays);
  const cranesOf = (ship) =>
    ship.cranes.map((c, k) => ({
      ...c,
      wanted: c.on,
      ship,
      col: ship.columns[k],
      x: ship.x + ship.columns[k] * 12.8,
      bay: 2 + 4 * (ship.lastCol - ship.columns[k]),
    }));
  const cranes = berths.flatMap(cranesOf);
  // Each crane works with its nearest free block.
  const free = blocks.filter((b) => b.open),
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
  const rail = railSite(plan.rail.tracks, {
    half,
    edge: plan.rail.z + railInset,
    gate,
    side: plan.side > 0,
    dir: plan.rail.dir,
    city,
  });
  // Corners of the quay, from one end to the other
  const line = lines
      ? outline(plan.front)
      : [
          [-half, 0],
          ...(side
            ? [
                [side.x, 0],
                [side.x, -length],
              ]
            : []),
          [half, side ? -length : 0],
        ],
    land = lines && landOf(line, fence);
  const G = {
    plan,
    rail,
    line,
    land,
    stretches: lines,
    quays,
    sea: lines && offing(berths),
    west: plan.front?.[0].dir ? 100 : 0, // room for the ships of a quay on the left side
    R,
    off,
    half,
    apronZ,
    roads,
    // Centre lines of the streets, and those of the truck lanes that run along the quay
    roadsZ: roads.h.map((r) => r.at).sort((a, b) => b - a),
    aisles: roads.v.map((r) => r.at).sort((a, b) => a - b),
    rows: blocks.filter((b) => !b.turn).map(({ lane }) => ({ lane })),
    rear,
    rearWidth: last.width,
    gate,
    shore,
    city,
    blocks,
    zones: plan.zones.map((z) => ({ ...z })),
    bollards: quays[0]?.bollards ?? [],
    berths,
    cranes,
    side,
    service: free.sort((a, b) => a.wz - b.wz || a.wx - b.wx),
    // Total area behind the quay, in hectares.
    area: (land ? areaOf(land) : plan.quay * -fence) / 1e4,
  };
  // Offices beside the gate, where the drawing leaves room for them.
  G.offices = [-1, 1].filter((d) => {
    const x = gx + d * (gate.width / 2 + 38);
    return (
      Math.abs(x) + 34 <= half && clear(G, [x - 32, portal - 55, x + 32, portal + 32], ["gate"])
    );
  });
  // Where the yard ends on each side of the gate. The service belt starts there.
  G.inland = (d) =>
    Math.min(
      rear - last.width / 2 - 3,
      ...pieces(G)
        .filter((p) => !["gate", "rail"].includes(p.kind) && d * (p.box[d < 0 ? 0 : 2] - gx) > 0)
        .map((p) => p.box[1] - 3),
      ...(rail?.dir === d ? [rail.bottom] : []),
    );
  return G;
}
