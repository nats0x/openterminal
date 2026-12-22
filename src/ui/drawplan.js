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
const font = (size, weight = 600) => `${weight} ${size}px Archivo, Arial, sans-serif`;

// The context is already scaled to metres. px is the size of one screen pixel in metres.
export function drawPlan(g, G, { px = 1, selected = {}, land = 60, dimensions = true } = {}) {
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
  rect(-G.half, fence, plan.quay, -fence, ink.yard);
  if (G.side) {
    rect(G.half, -G.side.length, 45, G.side.length, ink.yard);
    // Its road, from the apron to the last link with the yard
    const near = G.roadsZ[0] + G.R / 2;
    rect(G.half + 10.5, -G.side.length + 24, 13, G.side.length - 24 + near, ink.road);
    for (const z of G.roadsZ)
      if (-z < G.side.length - 12) rect(G.half - 5, z - G.R / 2, 16, G.R, ink.road);
  }
  // Roads
  const x0 = G.aisles[0] - G.R / 2,
    x1 = G.aisles.at(-1) + G.R / 2;
  for (const z of G.roadsZ) rect(x0, z - G.R / 2, x1 - x0, G.R, ink.road);
  for (const x of G.aisles) rect(x - G.R / 2, G.rear, G.R, G.roadsZ[0] - G.rear, ink.road);
  rect(gx - G.R / 2, portal, G.R, G.rear - portal, ink.road);
  rect(gx - width / 2, portal - 60, width, 84, ink.road);
  rect(gx - 10, top, 20, portal - top, ink.road);
  const gateOn = selected.kind === "gate";
  rect(gx - width / 2, portal - 11, width, 22, gateOn ? ink.mark : ink.gate);
  label("Puerta", gx, portal, width - 4, 20, "#fff", 12);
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
  }
  // Two girders and their legs, seen from above
  function portalCrane(x, z, h) {
    for (const d of [-7.4, 7.4]) rect(x + d - 0.9, z, 1.8, h, ink.crane);
    for (const e of [z, z + h - 1.6]) rect(x - 8.3, e, 16.6, 1.6, ink.crane);
  }
  for (const [i, b] of G.blocks.entries()) {
    const on = selected.kind === "blocks" && selected.index === i,
      z = Math.min(b.lane + b.dir * 4, b.lane + b.dir * 20.5),
      name = b.name.trim(),
      w = b.x1 - b.x0;
    if (b.use === "apron") {
      g.lineWidth = Math.max(0.8, px);
      g.strokeStyle = on ? ink.mark : ink.block;
      g.setLineDash([5, 4]);
      g.strokeRect(b.x0, b.top + 3, w, b.bottom - b.top - 6);
      g.setLineDash([]);
      label(name, b.cx, b.cz, w, 15, on ? ink.mark : ink.block, 12);
      continue;
    }
    rect(b.x0 - 8, b.lane - 2.7, w + 16, 5.4, ink.lane);
    rect(b.x0, z, w, 16.5, on ? ink.mark : ink.block);
    for (const x of b.bays) rect(x + 6.2, z, 0.6, 16.5, ink.bay);
    portalCrane(b.x, b.top + 1, b.bottom - b.top - 2);
    // The name keeps clear of the crane.
    const left = b.x - 9 - b.x0,
      right = b.x1 - b.x - 9,
      room = Math.max(left, right);
    label(name, left > right ? b.x0 + left / 2 : b.x1 - right / 2, z + 8.6, room, 15, "#fff", 12);
  }
  // Ships and cranes are drawn in the frame of their quay.
  const turn = ({ x, z, angle }) => {
    g.save();
    g.translate(x, z);
    g.rotate(-angle);
  };
  const codes = new Set();
  for (const s of G.berths) {
    const on = selected.kind === "ships" && selected.name === s.name,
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
    const on = selected.kind === "ships" && selected.name === s.name,
      color = !on && [0, 1, 7].includes(s.line) ? ink.text : "#fff",
      half = Math.min(17, s.beamM * 0.42);
    const say = (t) =>
      label(t, s.stern + s.length / 2 - 8, 9 + half * 1.5, s.length - 40, half * 1.1, color, 12);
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
    [-G.half, gap, G.half, gap],
    [-G.half, gap - tick, -G.half, gap + tick],
    [G.half, gap - tick, G.half, gap + tick],
    [side, 0, side, fence],
    [side - tick, 0, side + tick, 0],
    [side - tick, fence, side + tick, fence],
  ]) {
    g.moveTo(ax, az);
    g.lineTo(bx, bz);
  }
  g.stroke();
  g.font = font(14 * px);
  const quay = `${plan.quay.toLocaleString("es-ES", { useGrouping: "always" })} m`;
  g.textAlign = "center";
  g.fillStyle = ink.mark;
  g.fillText(quay, 0, gap + 15 * px);
  // Muelle 2 is named beyond its ship.
  const guest = G.berths.find((s) => s.frame.angle);
  if (guest) {
    turn(guest.frame);
    label(`Muelle 2, ${G.side.length} m`, G.side.length / 2, 49, G.side.length, 20, ink.mark, 12);
    g.restore();
  }
  g.save();
  g.translate(side - 13 * px, fence / 2);
  g.rotate(-Math.PI / 2);
  g.fillText(`${Math.round(-fence)} m`, 0, 0);
  g.restore();
}
