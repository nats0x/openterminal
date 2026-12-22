import { lang, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import {
  baseTiers,
  deckY,
  groundY,
  type RailSite,
  tierHeight,
  travelY,
  type Unit,
  wagonX,
} from "./rail.ts";

// Hand-driven rail crane: speeds, stacking rules and collisions.
const half = tierHeight / 2;
const speed = { x: 2.2, z: 1.8, y: 1.1 };
const ramp = { x: 0.9, z: 1.2, y: 1.4 };
const reach = { x: 0.7, z: 0.5, y: 0.35 };

export interface Input {
  x: number;
  z: number;
  y: number;
}
interface Pile {
  x: number;
  z: number;
  base: number; // centre of its first container
  max: number;
  items: number[];
  place: string;
}
export interface DriveState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  load: number | null;
  moves: number;
  piles: Pile[];
}

export function startDrive(r: RailSite): DriveState {
  const piles: Pile[] = [];
  let n = 700000;
  for (let i = 0; i < r.wagons; i++) {
    r.trackZ.forEach((z, k) => {
      const items = (i + k) % 2 ? [] : [n++];
      piles.push({ x: wagonX(r, i), z, base: deckY, max: 1, items, place: `Vía ${k + 1}` });
    });
    r.rows.forEach((z, row) => {
      const items = Array.from({ length: baseTiers(i, row) }, () => n++);
      piles.push({ x: wagonX(r, i), z, base: groundY, max: 3, items, place: "Pila del tren" });
    });
  }
  const mid = wagonX(r, Math.floor(r.wagons / 2));
  return { x: mid, y: travelY, z: r.trackZ[0], vx: 0, vy: 0, vz: 0, load: null, moves: 0, piles };
}
const top = (p: Pile) => p.base - half + p.items.length * tierHeight;
// Height below which the spreader, or its load, would touch something here.
function floor(s: DriveState, x: number, z: number) {
  let y = 0;
  for (const p of s.piles)
    if (Math.abs(p.x - x) < 12.1 && Math.abs(p.z - z) < 2.4) y = Math.max(y, top(p));
  return s.load === null ? Math.max(y - half, groundY) : y + half;
}
function approachSpeed(v: number, target: number, step: number) {
  return v + Math.max(-step, Math.min(step, target - v));
}
export function drive(s: DriveState, r: RailSite, input: Input, dt: number) {
  const xs = [wagonX(r, 0), wagonX(r, r.wagons - 1)].sort((a, b) => a - b),
    zs = [r.legs[1] + 3.5, r.legs[0] - 3.5];
  s.vx = approachSpeed(s.vx, input.x * speed.x, ramp.x * dt);
  s.vz = approachSpeed(s.vz, input.z * speed.z, ramp.z * dt);
  s.vy = approachSpeed(s.vy, input.y * speed.y, ramp.y * dt);
  const clear = (x: number, z: number) => s.y >= floor(s, x, z) - 0.02;
  const x = Math.min(xs[1], Math.max(xs[0], s.x + s.vx * dt));
  if (clear(x, s.z)) s.x = x;
  else s.vx = 0;
  const z = Math.min(zs[1], Math.max(zs[0], s.z + s.vz * dt));
  if (clear(s.x, z)) s.z = z;
  else s.vz = 0;
  const low = floor(s, s.x, s.z),
    y = Math.min(travelY, Math.max(low, s.y + s.vy * dt));
  if (y === low || y === travelY) s.vy = 0;
  s.y = y;
}
const below = (s: DriveState) =>
  s.piles.find((p) => Math.abs(p.x - s.x) < reach.x && Math.abs(p.z - s.z) < reach.z);
// Twistlocks. Returns a message for the operator.
export function toggleLock(s: DriveState): { ok: boolean; text: string } {
  const p = below(s);
  if (!p) return { ok: false, text: t("El spreader no está alineado.") };
  if (s.load === null) {
    if (!p.items.length) return { ok: false, text: t("Aquí no hay contenedor.") };
    if (Math.abs(s.y + half - top(p)) > reach.y)
      return { ok: false, text: t("Baja hasta apoyar el spreader.") };
    s.load = p.items.pop() as number;
    s.y = top(p) + half;
  } else {
    if (p.items.length >= p.max) return { ok: false, text: t("Aquí no cabe otro contenedor.") };
    if (Math.abs(s.y - half - top(p)) > reach.y)
      return { ok: false, text: t("Baja hasta apoyar la carga.") };
    p.items.push(s.load);
    s.load = null;
    s.y = top(p) - half;
    s.moves++;
  }
  Object.assign(s, { x: p.x, z: p.z, vx: 0, vy: 0, vz: 0 });
  const place = phrase(p.place);
  return {
    ok: true,
    text: s.load === null ? t("Suelto en {place}", { place }) : t("Cogido de {place}", { place }),
  };
}
export function driveStatus(s: DriveState) {
  const p = below(s),
    gap = s.y + (s.load === null ? half : -half) - (p ? top(p) : 0);
  if (!p) return t("Alinea el spreader con un contenedor o un hueco");
  const place = phrase(p.place);
  if (s.load === null && !p.items.length) return t("{place}: vacío", { place });
  if (gap > reach.y)
    return t("Alineado con {place} · faltan {gap} m", {
      place,
      gap: gap.toFixed(1).replace(".", lang === "es" ? "," : "."),
    });
  return s.load === null ? t("Listo para bloquear") : t("Listo para soltar");
}
export function driveCargo(s: DriveState): Unit[] {
  const list = s.piles.flatMap((p) =>
    p.items.map((n, l) => ({
      x: p.x,
      y: p.base + l * tierHeight,
      z: p.z,
      angle: 0,
      n,
      place: p.place,
    })),
  );
  if (s.load !== null)
    list.push({ x: s.x, y: s.y, z: s.z, angle: 0, n: s.load, place: "Grúa del tren" });
  return list;
}
