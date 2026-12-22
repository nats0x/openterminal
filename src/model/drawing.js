// A drawn terminal: streets, blocks, zones, tracks and gate, each one where the user puts it.
// Everything is square to the quay. Metres, with the quay at Z = 0 and the land on -Z.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { conflicts, frontLimits, stretches, strip, widthOf } from "./front.js";
import { misfits } from "./layout.js";
import { boxIn } from "./motion.js";

export const modes = ["manual", "remote", "auto"];
export const zoneUses = ["apron", "empties", "building", "parking"];
export const drawLimits = {
  quay: [200, 1600],
  depth: [150, 1200],
  side: [100, 800],
  width: [12, 20],
  long: [70, 420], // of a block
  rows: [5, 10],
  tiers: [1, 6],
  zone: [6, 800],
  height: [3, 40],
  items: 150,
};
// Truck lane, legs and the strip of the light masts, plus three metres per row
export const blockDepth = (rows) => 18.3 + 3 * rows;
export const rowsIn = (depth) => Math.round((depth - 18.3) / 3);
const craneRoom = 58; // from a crane to the street where its trucks come in or go out
export const slack = 0.5; // streets that end this close to another one meet it
const overlap = ([a, b, c, d], [e, f, g, h], by = 0.3) =>
  Math.min(c, g) - Math.max(a, e) > by && Math.min(d, h) - Math.max(b, f) > by;
export const reaches = (r, u) => u > r.from - slack && u < r.to + slack;

// Streets with their crossings. h runs along the quay and v towards the gate; `lo` and `hi`
// are the ends of the paving, which covers the whole crossing. The roads of the quays, which
// nobody draws, have the indexes -1, -2…
export function network(plan, quayRoads) {
  const line = (r, index) =>
    r.z === undefined
      ? { axis: "v", at: r.x, from: r.from, to: r.to, width: r.width, inland: r.inland, index }
      : { axis: "h", at: r.z, from: r.from, to: r.to, width: r.width, index };
  const all = [...quayRoads.map((r, k) => line(r, -1 - k)), ...plan.roads.map(line)],
    h = all.filter((r) => r.axis === "h"),
    v = all.filter((r) => r.axis === "v");
  for (const r of all) {
    r.cross = (r.axis === "h" ? v : h)
      .filter((c) => reaches(r, c.at) && reaches(c, r.at))
      .sort((a, b) => a.at - b.at);
    const half = (u) => (r.cross.find((c) => Math.abs(c.at - u) < slack)?.width ?? 0) / 2;
    r.lo = r.from - half(r.from);
    r.hi = r.to + half(r.to);
  }
  return { h, v };
}
export const roadBox = ({ axis, at, lo, hi, width: w }) =>
  axis === "h" ? [lo, at - w / 2, hi, at + w / 2] : [at - w / 2, lo, at + w / 2, hi];
export const boxOf = ({ x, z, w, d }) => [x - w / 2, z - d / 2, x + w / 2, z + d / 2];
export const blockBox = ({ x, z, w, rows, turn }) =>
  boxOf(turn ? { x, z, w: blockDepth(rows), d: w } : { x, z, w, d: blockDepth(rows) });

function railBoxes({ dir, end, curve, trackZ, lineX, bottom }, fence) {
  const far = [curve.x - dir * 2, Math.max(...lineX.map((x) => dir * x)) * dir + dir * 3];
  return [
    [Math.min(end, curve.x), bottom, Math.max(end, curve.x), trackZ[0] + 17],
    [Math.min(...far), fence, Math.max(...far), trackZ[0] + 3],
  ];
}
// Strip of quay and road along every stretch, and the square of land behind the corners that
// go into the terminal, where any street may come in.
function quayBoxes({ stretches: list, R }) {
  const deep = strip(R),
    quay = { kind: "quay", name: t("el vial del muelle") };
  return list.flatMap(({ dir, length, frame }, i) => {
    const flat = (u0, v0, u1, v1) => {
        const [x0, , z0, x1, , z1] = boxIn(frame, [u0, 0, v0, u1, 0, v1]);
        return [x0, z0, x1, z1];
      },
      next = list[i + 1]?.dir ?? 0,
      out = [{ ...quay, axis: dir ? "v" : "h", box: flat(0, -deep, length, 0) }];
    if (dir > next) out.push({ ...quay, box: flat(length, -deep, length + deep, 0) });
    if (dir < 0 && !i) out.push({ ...quay, box: flat(-deep, -deep, 0, 0) });
    return out;
  });
}
// Ground that each piece takes, to keep them apart and to leave the surroundings clear.
export function pieces(G) {
  const { plan, gate, half, R, rail } = G,
    out = [
      ...(G.stretches
        ? quayBoxes(G)
        : [
            {
              kind: "quay",
              axis: "h",
              name: t("el vial del muelle"),
              box: [-half, G.apronZ - R / 2, half + 90, 0],
            },
          ]),
      {
        kind: "gate",
        name: t("la puerta"),
        box: [gate.x - gate.width / 2, gate.fence, gate.x + gate.width / 2, gate.portal + 24],
      },
      {
        kind: "gate",
        name: t("la puerta"),
        box: [gate.x - R, gate.portal + 24, gate.x + R, G.rear - G.rearWidth / 2],
      },
    ];
  for (const r of [...G.roads.h, ...G.roads.v])
    if (r.index >= 0)
      out.push({
        kind: "roads",
        index: r.index,
        axis: r.axis,
        name: t("la calle"),
        box: roadBox(r),
      });
  for (const [index, b] of plan.blocks.entries())
    out.push({ kind: "blocks", index, name: b.name, box: blockBox(b) });
  for (const [index, z] of plan.zones.entries())
    out.push({ kind: "zones", index, name: z.name, box: boxOf(z) });
  if (rail)
    for (const box of railBoxes(rail, gate.fence))
      out.push({ kind: "rail", name: t("las vías"), box });
  return out;
}
export const clear = (G, box, except = []) =>
  !pieces(G).some((p) => !except.includes(p.kind) && overlap(p.box, box));

// Whether trucks can come to some cranes from a street before them and leave by the next one
export const reached = (joints, xs) =>
  joints.some(({ u }) => u <= Math.min(...xs) - craneRoom) &&
  joints.some(({ u }) => u >= Math.max(...xs) + craneRoom);

// What is wrong with a drawing. The ones with `stop` have to be solved before the 3D view.
export function problems(G) {
  const { plan, gate, half } = G,
    list = [],
    all = pieces(G);
  const say = (piece, text, stop) =>
    list.some((p) => p.kind === piece.kind && p.index === piece.index && p.stop && stop) ||
    list.push({ kind: piece.kind, index: piece.index, text, stop });
  const site = [-half, gate.fence, half, 0],
    wet = ([x0, , x1, z1]) =>
      G.land?.some(([a, , b, z]) => x0 < b - slack && x1 > a + slack && z1 > z + slack);
  for (const a of all)
    if (a.kind !== "quay" && wet(a.box)) say(a, t("Encima del agua: {a}", { a: a.name }), true);
  for (const [i, a] of all.entries()) {
    if (!["quay", "gate"].includes(a.kind)) {
      const [x0, z0, x1, z1] = a.box;
      if (x0 < site[0] - slack || z0 < site[1] - slack || x1 > site[2] + slack || z1 > slack)
        say(a, t("Fuera de la terminal: {a}", { a: a.name }), true);
    }
    for (const b of all.slice(i + 1)) {
      if (a.kind === b.kind && a.index === b.index) continue;
      if (a.kind === "roads" && b.kind === "roads" && a.axis !== b.axis) continue;
      if (a.kind === "quay" && b.kind === "quay") continue;
      // A street may reach the one of the quay, and stop there.
      if (a.kind === "quay" && b.kind === "roads" && b.axis !== a.axis) continue;
      if (overlap(a.box, b.box)) say(b, t("Se pisan: {a} y {b}", { a: b.name, b: a.name }), true);
    }
  }
  for (const [index, b] of G.blocks.entries()) {
    const own = { kind: "blocks", index };
    if (!b.open) say(own, t("{a} no tiene calle en los dos extremos", { a: b.name }), false);
    for (const end of [b.lo, b.hi])
      if (end && end.gap < 8)
        say(own, t("{a} necesita 9 m hasta la calle de su extremo", { a: b.name }), true);
  }
  if (!G.roads.h.some((r) => r.at === G.rear && reaches(r, gate.x)))
    say({ kind: "gate" }, t("La puerta no llega a ninguna calle"), false);
  else if (gate.portal > G.rear - G.rearWidth / 2 - 84)
    say({ kind: "gate" }, t("La puerta necesita 85 m hasta la calle"), true);
  if (plan.rail.tracks && !G.rail)
    say({ kind: "rail" }, t("Las vías no caben en ese lado de la puerta"), true);
  const idle = G.cranes.filter((c) => c.wanted && !c.block).length;
  if (idle)
    say({ kind: "ships" }, t("{n} STS sin bloque: faltan bloques con calle", { n: idle }), false);
  if (G.stretches) afloat(G, say);
  // Trucks come to the cranes of a ship from the street before them and leave by the next one.
  for (const [index, ship] of plan.ships.entries()) {
    const { joints } = G.quays[0].index === undefined ? G.quays[0] : quayOf(G, ship),
      own = G.cranes.filter((c) => c.on && c.ship.name === ship.name).map((c) => c.x);
    if (own.length && !reached(joints, own))
      say(
        { kind: "ships", index },
        t("{a} necesita una calle a cada lado de sus grúas", { a: ship.name }),
        false,
      );
  }
  const names = new Set();
  for (const [kind, items] of Object.entries({
    ships: plan.ships,
    blocks: plan.blocks,
    zones: plan.zones,
  }))
    for (const [index, { name }] of items.entries()) {
      const code = name.trim().toUpperCase();
      if (names.has(code))
        say({ kind, index }, t("El nombre {a} está repetido", { a: name }), true);
      names.add(code);
    }
  return list.sort((a, b) => b.stop - a.stop);
}
const quayOf = (G, ship) => G.quays.find((q) => q.index === ship.quay);
// Ships and cranes that do not fit along a chain of quays, or in the water between them
function afloat(G, say) {
  const { plan } = G,
    ship = (s) => ({ kind: "ships", index: plan.ships.findIndex((o) => o.name === s.name) }),
    { narrow, corner } = conflicts(G.berths, G.land);
  if (Math.min(...G.line.map((p) => p[1])) - strip(G.R) < G.gate.fence)
    say({ kind: "gate" }, t("El muelle llega hasta la valla"), true);
  for (const s of misfits(plan))
    say(ship(s), t("{a} no cabe en {b}", { a: s.name, b: phrase(quayOf(G, s).name) }), true);
  for (const [s, n] of narrow)
    say(
      ship(s),
      t("Dársena estrecha: a {a} le faltan {n} m para maniobrar", { a: s.name, n }),
      true,
    );
  for (const [a, b] of corner)
    say(ship(b), t("{a} y {b} se tocan en la esquina", { a: a.name, b: b.name }), true);
  for (const [index, { dir, length }] of G.stretches.entries()) {
    const [before, after] = [G.stretches[index - 1]?.dir, G.stretches[index + 1]?.dir];
    if (!dir && before < 0 && after > 0 && length < frontLimits.pier)
      say(
        { kind: "front", index },
        t("Un muelle saliente necesita {n} m de ancho", { n: frontLimits.pier }),
        true,
      );
  }
}
// Square metres of each thing, and what it holds
export function surfaces(G) {
  const { plan } = G,
    size = ([a, b, c, d]) => (c - a) * (d - b),
    crossings = G.roads.h.reduce(
      (sum, r) => sum + r.cross.reduce((s, c) => s + c.width * r.width, 0),
      0,
    );
  const out = {
    total: G.land ? 1e4 * G.area : plan.quay * -G.gate.fence + (G.side ? 45 * G.side.length : 0),
    roads: [...G.roads.h, ...G.roads.v].reduce((s, r) => s + size(roadBox(r)), 0) - crossings,
    blocks: Object.fromEntries(modes.map((m) => [m, { count: 0, area: 0, teu: 0 }])),
    zones: Object.fromEntries(zoneUses.map((u) => [u, { count: 0, area: 0 }])),
    track: G.rail ? G.rail.trackZ.length * Math.abs(G.rail.curve.x - G.rail.end) : 0,
  };
  for (const b of G.blocks) {
    const sum = out.blocks[b.mode];
    sum.count++;
    sum.area += size(blockBox(b));
    sum.teu += capacity(b);
  }
  for (const z of plan.zones) {
    out.zones[z.use].count++;
    out.zones[z.use].area += z.w * z.d;
  }
  return out;
}
export const capacity = (b) => 2 * Math.floor(b.w / 13) * b.rows * b.tiers;

const stop = (text) => {
  throw Error(text);
};
// A quay never turns back over itself: after going inland it runs along the front before
// coming out again, and it begins and ends at the sides of the terminal.
export function checkFront({ front, quay, side }, fail = stop) {
  const { stretches: most, length } = frontLimits;
  if (
    side ||
    !Array.isArray(front) ||
    !front.length ||
    front.length > most ||
    !front.every(
      (s) =>
        s &&
        [0, 1, -1].includes(s.dir) &&
        typeof s.berth === "boolean" &&
        (s.name === undefined || (typeof s.name === "string" && s.name.length <= 20)),
    ) ||
    widthOf(front) !== quay
  )
    fail(t("Formato de plano incorrecto."));
  if (
    !front.every(
      (s) => Number.isInteger(s.length) && s.length >= length[0] && s.length <= length[1],
    )
  )
    fail(t("Cada tramo de muelle debe medir entre {a} y {b} m.", { a: length[0], b: length[1] }));
  if (front[0].dir === 1 || front.at(-1).dir === -1)
    fail(t("El muelle no puede salirse por los lados de la terminal."));
  if (front.some((s, i) => i && s.dir * front[i - 1].dir < 0))
    fail(t("El muelle no puede volver sobre sí mismo."));
  if (!front.some((s) => s.berth)) fail(t("Hace falta al menos un tramo donde atracar."));
  const names = stretches(front, 16)
    .filter((q) => q.berth)
    .map((q) => q.name.toUpperCase());
  if (new Set(names).size < names.length) fail(t("Hay dos muelles con el mismo nombre."));
}
// Shape and limits of a plan that comes from a file, a link or the browser
export function checkShape(p, fail = stop) {
  const L = drawLimits,
    object = (v) => v && typeof v === "object" && !Array.isArray(v),
    real = (...v) => v.every(Number.isFinite),
    within = (v, [a, b]) => Number.isFinite(v) && v >= a - 0.01 && v <= b + 0.01,
    whole = (v, range) => Number.isInteger(v) && within(v, range),
    named = (v) => typeof v.name === "string" && v.name.trim() && v.name.length <= 20;
  const wrong = t("Formato de plano incorrecto.");
  if (
    ![p.roads, p.blocks, p.zones, p.ships].every((l) => Array.isArray(l) && l.every(object)) ||
    ![p.gate, p.rail].every(object) ||
    [p.roads, p.blocks, p.zones].some((l) => l.length > L.items) ||
    ![p.double, p.duo].every((v) => v === undefined || typeof v === "boolean")
  )
    fail(wrong);
  if (!whole(p.quay, L.quay))
    fail(t("El muelle debe medir entre {a} y {b} m.", { a: L.quay[0], b: L.quay[1] }));
  if (p.side && !within(p.side, L.side)) fail(wrong);
  if (p.front !== undefined) checkFront(p, fail);
  if (!within(62 - p.gate.z, L.depth))
    fail(t("El fondo debe medir entre {a} y {b} m.", { a: L.depth[0], b: L.depth[1] }));
  if (!within(p.road, L.width) || !real(p.gate.x) || !whole(p.gate.lanes, [1, 4])) fail(wrong);
  if (!whole(p.queue, [0, 3]) || !whole(p.rail.tracks, [0, 3])) fail(wrong);
  if (p.rail.tracks && (!real(p.rail.z) || ![1, -1].includes(p.rail.dir))) fail(wrong);
  for (const r of p.roads)
    if (
      !real(r.from, r.to, r.x ?? r.z) ||
      (r.x === undefined) === (r.z === undefined) ||
      r.to - r.from < 5 ||
      !within(r.width, L.width)
    )
      fail(t("Hay una calle no válida."));
  for (const b of p.blocks)
    if (
      !named(b) ||
      !real(b.x, b.z) ||
      !within(b.w, L.long) ||
      !whole(b.rows, L.rows) ||
      !whole(b.tiers, L.tiers) ||
      ![1, -1].includes(b.dir) ||
      ![0, 1].includes(b.turn) ||
      !modes.includes(b.mode)
    )
      fail(t("Hay un bloque no válido."));
  for (const z of p.zones)
    if (
      !named(z) ||
      !real(z.x, z.z) ||
      !within(z.w, L.zone) ||
      !within(z.d, L.zone) ||
      !within(z.h, L.height) ||
      !zoneUses.includes(z.use)
    )
      fail(t("Hay una zona no válida."));
  if (!p.ships.every(named)) fail(t("Hay un nombre vacío o de más de 20 letras."));
}
