import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { boxOf, roadBox } from "../model/drawing.js";
import { codeOf } from "../model/fleet.js";
import { crossovers, roundPoint } from "../model/rail.ts";
import { colors } from "../model/sim.js";

// The 2D plan, drawn like a nautical chart: blue water, buff land and magenta
// dimensions. The editor and the website share it.
export const ink = {
  water: "#b5d9e8",
  land: "#efdca4",
  yard: "#fbfaf5",
  road: "#c3ccd0",
  lane: "#dfe5e6",
  block: "#1f5b73",
  bay: "#ffffff40",
  crane: "#e2531d",
  gate: "#0b7d6f",
  rail: "#4d5a63",
  mark: "#a01c68", // dimensions and selection
  text: "#142d40",
};
// Blocks by the way they work, and zones by their use
export const modeInk = { manual: "#1f5b73", remote: "#8a5a00", auto: "#5a3d91" };
export const zoneInk = {
  apron: "#d9ddd6",
  empties: "#a9b7a0",
  building: "#8d9ba3",
  parking: "#b9c0c9",
};
const font = (size, weight = 600) => `${weight} ${size}px Archivo, Arial, sans-serif`;

// The context is already scaled to metres. px is the size of one screen pixel in metres.
export function drawPlan(
  g,
  G,
  { px = 1, selected = {}, faults = [], land = 60, dimensions = true } = {},
) {
  const { plan } = G,
    { x: gx, portal, fence, width } = G.gate,
    top = fence - land;
  const rect = (x, z, w, h, color) => {
    g.fillStyle = color;
    g.fillRect(x, z, w, h);
  };
  // Text keeps a readable size on screen and disappears when it does not fit.
  function label(s, x, z, space, high, color, size) {
    const h = size * px;
    if (h > high) return false;
    g.font = font(h);
    if (g.measureText(s).width > space) return false;
    g.textAlign = "center";
    g.fillStyle = color;
    g.fillText(s, x, z);
    return true;
  }
  g.textBaseline = "middle";
  g.lineCap = "butt";
  rect(-G.half, top, plan.quay, -top, ink.land);
  if (G.land) {
    const inner = Math.min(...G.line.map((p) => p[1]));
    rect(-G.half, inner, plan.quay, -inner, ink.water);
    rect(-G.half, fence, plan.quay, inner - fence, ink.yard);
    for (const [a, b, c, d] of G.land) rect(a, b, c - a, d - b, ink.yard);
  } else rect(-G.half, fence, plan.quay, -fence, ink.yard);
  if (G.side) {
    rect(G.half, -G.side.length, 45, G.side.length, ink.yard);
    // Its road, from the apron to the last link with the yard
    const near = G.apronZ + G.R / 2;
    rect(G.half + 10.5, -G.side.length + 24, 13, G.side.length - 24 + near, ink.road);
    for (const x of G.side.links) rect(G.half - 5, -x - G.R / 2, 16, G.R, ink.road);
  }
  const wrong = (kind, index) => faults.some((f) => f.stop && f.kind === kind && f.index === index);
  const chosen = (kind, index) => selected.kind === kind && selected.index === index;
  // Roads
  for (const r of [...G.roads.h, ...G.roads.v]) {
    const [a, b, c, d] = roadBox(r);
    rect(a, b, c - a, d - b, ink.road);
  }
  for (const r of [...G.roads.h, ...G.roads.v]) {
    const [a, b, c, d] = roadBox(r),
      on = chosen("roads", r.index);
    if (r.index < 0 || !(on || wrong("roads", r.index))) continue;
    rect(a, b, c - a, d - b, on ? `${ink.mark}66` : "#d9472b88");
  }
  for (const [i, z] of plan.zones.entries()) {
    const [a, b, c, d] = boxOf(z),
      on = chosen("zones", i),
      name = z.name.trim();
    rect(a, b, z.w, z.d, on ? ink.mark : zoneInk[z.use]);
    frameOf(a, b, c, d, wrong("zones", i));
    label(name, z.x, z.z, z.w - 4, z.d, on ? "#fff" : ink.text, 12);
    const size = `${Math.round(z.w * z.d).toLocaleString(locale, { useGrouping: "always" })} m²`;
    if (z.d > 36 * px) label(size, z.x, z.z + 14 * px, z.w - 4, z.d, on ? "#fff" : ink.text, 11);
  }
  // Red outline of what has to be put right
  function frameOf(a, b, c, d, bad) {
    if (!bad) return;
    g.strokeStyle = "#d9472b";
    g.lineWidth = 3 * px;
    g.strokeRect(a, b, c - a, d - b);
  }
  rect(gx - G.R / 2, portal, G.R, G.rear - portal, ink.road);
  rect(gx - width / 2, portal - 60, width, 84, ink.road);
  rect(gx - 10, top, 20, portal - top, ink.road);
  const gateOn = selected.kind === "gate";
  rect(gx - width / 2, portal - 11, width, 22, gateOn ? ink.mark : ink.gate);
  frameOf(gx - width / 2, portal - 60, gx + width / 2, portal + 24, wrong("gate"));
  label(t("Puerta"), gx, portal, width - 4, 20, "#fff", 12);
  if (G.rail) {
    const { end, curve, trackZ, radius, lineX, legs, dir } = G.rail;
    g.strokeStyle = ink.rail;
    for (const [w, dash] of [
      [Math.max(1.4, px), []],
      [4.4, [1, 5]],
    ]) {
      g.lineWidth = w;
      g.setLineDash(dash);
      for (const [k, z] of trackZ.entries()) {
        g.beginPath();
        g.moveTo(end, z);
        g.lineTo(curve.x, z);
        g.arc(curve.x, curve.z, radius[k], Math.PI / 2, dir < 0 ? Math.PI : 0, dir > 0);
        g.lineTo(lineX[k], top);
        g.stroke();
        // Run-around route: only its crossovers, unless it has a track of its own
        const [near, far] = crossovers(G.rail, k);
        for (const [from, to] of G.rail.spur ? [[near[0], far[1]]] : [near, far]) {
          g.beginPath();
          for (let q = from; q <= to; q += 2) {
            const { x, z: at } = roundPoint(G.rail, k, q);
            if (at >= top) g.lineTo(x, at);
          }
          g.stroke();
        }
      }
    }
    g.setLineDash([]);
    portalCrane((end + curve.x) / 2, legs[1], legs[0] - legs[1]);
    if (selected.kind === "rail")
      rect(
        Math.min(end, curve.x),
        trackZ.at(-1) - 3,
        Math.abs(end - curve.x),
        trackZ[0] - trackZ.at(-1) + 6,
        `${ink.mark}55`,
      );
  }
  // Two girders and their legs, seen from above
  function portalCrane(x, z, h) {
    for (const d of [-7.4, 7.4]) rect(x + d - 0.9, z, 1.8, h, ink.crane);
    for (const e of [z, z + h - 1.6]) rect(x - 8.3, e, 16.6, 1.6, ink.crane);
  }
  for (const [i, b] of G.blocks.entries()) {
    const on = chosen("blocks", i),
      w = b.x1 - b.x0,
      rows = 3 * b.rows,
      z = Math.min(b.lane + b.dir * 5, b.lane + b.dir * (5 + rows)),
      name = b.name.trim();
    // A turned block is drawn in its own frame, with its name upright.
    g.save();
    g.rotate(-b.frame.angle);
    const a0 = b.open ? b.lo.u + b.lo.road.width / 2 : b.x0,
      a1 = b.open ? b.hi.u - b.hi.road.width / 2 : b.x1;
    rect(b.x0, b.top, w, b.bottom - b.top, "#e9e6da");
    rect(a0, b.lane - 2.7, a1 - a0, 5.4, ink.lane);
    rect(b.x0, z, w, rows, on ? ink.mark : modeInk[b.mode]);
    for (const x of b.bays) rect(x + 6.2, z, 0.6, rows, ink.bay);
    if (b.mode === "auto")
      for (const v of [6, -6.6 - rows]) rect(b.x0, b.lane - b.dir * v - 0.5, w, 1, ink.rail);
    portalCrane(b.x, b.top + 1, b.bottom - b.top - 2);
    // Way of the trucks
    if (6 / px > 9)
      for (const x of [b.x0 + 10, b.x1 - 10]) {
        g.fillStyle = ink.rail;
        g.beginPath();
        g.moveTo(x + b.heading * 3, b.lane);
        g.lineTo(x - b.heading * 2, b.lane - 1.8);
        g.lineTo(x - b.heading * 2, b.lane + 1.8);
        g.fill();
      }
    frameOf(b.x0, b.top, b.x1, b.bottom, wrong("blocks", i));
    // The name keeps clear of the crane.
    const left = b.x - 9 - b.x0,
      right = b.x1 - b.x - 9,
      room = Math.max(left, right);
    label(
      name,
      left > right ? b.x0 + left / 2 : b.x1 - right / 2,
      z + rows / 2,
      room,
      rows,
      "#fff",
      12,
    );
    g.restore();
  }
  // Ships and cranes are drawn in the frame of their quay.
  const turn = ({ x, z, angle }) => {
    g.save();
    g.translate(x, z);
    g.rotate(-angle);
  };
  const codes = new Set();
  for (const s of G.berths) {
    const on = selected.kind === "ships" && plan.ships[selected.index]?.name === s.name,
      { stern, bow } = s,
      half = Math.min(17, s.beamM * 0.42),
      z = 9 + half;
    turn(s.frame);
    g.fillStyle = on ? ink.mark : `#${colors[s.line].toString(16).padStart(6, "0")}`;
    g.beginPath();
    g.moveTo(stern + 4, z - half);
    g.lineTo(bow - 42, z - half);
    g.quadraticCurveTo(bow - 14, z - half, bow, z);
    g.quadraticCurveTo(bow - 14, z + half, bow - 42, z + half);
    g.lineTo(stern + 4, z + half);
    g.quadraticCurveTo(stern, z + half, stern, z + half - 4);
    g.lineTo(stern, z - half + 4);
    g.quadraticCurveTo(stern, z - half, stern + 4, z - half);
    g.fill();
    for (const pin of [s.from, s.to]) rect(pin.x - 1.5, -4, 3, 3, ink.text);
    g.restore();
  }
  // The stretch of quay that is being changed
  const shown = selected.kind === "front" && selected.stretch;
  if (shown) {
    turn(shown.frame);
    rect(0, -Math.max(3, 3 * px), shown.length, Math.max(3, 3 * px), ink.mark);
    g.restore();
  }
  // Ship-to-shore cranes: legs on the quay and the boom over the ship
  const sts = (x, z0, z1, on) => {
    for (const d of [-7, 7]) rect(x + d - 0.8, z0, 1.6, z1 - z0, on ? ink.crane : "#8b979c");
    rect(x - 9.5, z0 + 2, 19, 13, on ? ink.crane : "#8b979c");
  };
  for (const [i, c] of G.cranes.entries()) {
    turn(c.ship.frame);
    sts(c.x, -20, 19, c.on);
    label(String(i + 1), c.x, -11.2, 17, 13, "#fff", 11);
    g.restore();
  }
  if (G.side)
    for (const x of G.side.cranes) {
      rect(G.half + 26, -x - 8, 50, 2, "#8b979c");
      rect(G.half + 26, -x + 6, 50, 2, "#8b979c");
      rect(G.half + 28, -x - 9.5, 13, 19, "#8b979c");
    }
  // Ship names go last, over the crane booms.
  for (const s of G.berths) {
    const on = selected.kind === "ships" && plan.ships[selected.index]?.name === s.name,
      color = !on && [0, 1, 7].includes(s.line) ? ink.text : "#fff",
      half = Math.min(17, s.beamM * 0.42);
    const say = (text) =>
      label(text, s.stern + s.length / 2 - 8, 9 + half * 1.5, s.length - 40, half * 1.1, color, 12);
    turn(s.frame);
    const code = codeOf(s.vessel, codes);
    codes.add(code);
    say(`${code} · ${s.vessel}, ${s.length} m`) || say(`${code}, ${s.length} m`) || say(code);
    g.restore();
  }
  if (!dimensions) return;
  // Dimensions of the site: quay below, depth on the left
  const gap = 58,
    side = -G.half - 16 * px,
    tick = 5 * px;
  g.strokeStyle = ink.mark;
  g.lineWidth = 1.25 * px;
  g.beginPath();
  for (const [ax, az, bx, bz] of [
    ...(G.stretches
      ? []
      : [
          [-G.half, gap, G.half, gap],
          [-G.half, gap - tick, -G.half, gap + tick],
          [G.half, gap - tick, G.half, gap + tick],
        ]),
    [side, 0, side, fence],
    [side - tick, 0, side + tick, 0],
    [side - tick, fence, side + tick, fence],
  ]) {
    g.moveTo(ax, az);
    g.lineTo(bx, bz);
  }
  g.stroke();
  g.font = font(14 * px);
  const metres = (v) => `${v.toLocaleString(locale, { useGrouping: "always" })} m`;
  g.textAlign = "center";
  g.fillStyle = ink.mark;
  if (!G.stretches) g.fillText(metres(plan.quay), 0, gap + 15 * px);
  // Every stretch says its name and its length in the water, beyond the ships.
  for (const { frame, length, berth, name } of G.stretches ?? []) {
    turn(frame);
    const v = berth ? gap : 12 * px,
      long = metres(length);
    (berth && label(`${phrase(name)}, ${long}`, length / 2, v, length, 99, ink.mark, 13)) ||
      label(long, length / 2, v, length, 99, ink.mark, 13);
    g.restore();
  }
  g.font = font(14 * px);
  // Muelle 2 is named beyond its ship.
  const guest = G.berths.find((s) => s.frame.angle);
  if (guest) {
    turn(guest.frame);
    label(
      t("Muelle 2, {n} m", { n: G.side.length }),
      G.side.length / 2,
      49,
      G.side.length,
      20,
      ink.mark,
      12,
    );
    g.restore();
  }
  g.save();
  g.translate(side - 13 * px, fence / 2);
  g.rotate(-Math.PI / 2);
  g.fillText(`${Math.round(-fence)} m`, 0, 0);
  g.restore();
}
