// What the buildings share: their frame, their glass, their numbers and what stands on the ground and
// on the roofs. Everything goes by u along the front, y up and v towards the front, in metres from the
// middle of the plot.
import { place } from "../../model/motion.js";
import { noise } from "../../model/noise.js";
import { crate, palettes } from "../containers.js";
import { car, graphite, ivory, planter, sheet, tree } from "../gates/parts.js";
import { box, cylinder, paint, placed, strip } from "../kit.js";
import { addLight } from "../light.js";
import { lamps } from "../stage.js";
import { windows } from "../surroundings.js";

export const wood = 0xb88a5c,
  concrete = 0xb9bfbc,
  paving = 0xc3c9c6,
  asphalt = 0x3b4d5a,
  metal = 0x8496a1,
  lawn = 0x7f9c5b;
let frame = { x: 0, z: 0, angle: 0 };
// Draws something in a frame of its own inside the present one
export function within(x, z, angle, draw) {
  const outer = frame;
  placed(x, z, angle, () => {
    frame = { ...place(outer, x, z), angle: outer.angle + angle };
    draw();
  });
  frame = outer;
}
// Point of the present frame in the scene
export const world = (u, v) => place(frame, u, v); // with the way of the frame as `angle`
// Paint and pieces of the ground lie over the paving of the plot, which is 0.2 m thick.
export const line = (u, v, w, d, c = 0xe7eeed) => {
  const m = strip(u, v, w, d, c);
  m.position.y = 0.235;
  return m;
};
// Paved ground over the plot, asphalt unless it has another colour
export const ground = (u, v, w, d, c = asphalt) => box(u, 0.21, v, w, 0.02, d, c);
// What has wheels and stands at a building: road trucks and AGV, as the poses of their fleets
export const docked = [],
  charging = [];
// Road truck with the middle of its load at u, v. Its cab looks to the front, or where `angle` says.
export const dock = (u, v, angle = Math.PI / 2) =>
  docked.push({ ...world(u, v), angle: world(u, v).angle + angle });
// Lamp over a place of the present frame, on the map of the night
export function light(u, v, radius, warm = false, power = 0.8) {
  const p = world(u, v);
  addLight(p.x, p.z, 1.3 * radius, warm, 1.5 * power);
}

// Glass and numbers go to one mesh each: [four corners in the scene, cell of the picture]
const glass = [],
  digits = [];
// `a` and `b` are the [u, v] of its lower corners, seen from outside from left to right. `out` leans
// its upper edge forward, by those metres, and `wide` opens it to both sides.
function quad(list, cell, a, b, y0, y1, out = 0, wide = 0) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    // Outwards is to the left of who goes from a to b, seen from above with v down.
    at = ([u, v], y, side, o) => {
      const p = world(u + du * side - dv * o, v + dv * side + du * o);
      return [p.x, y, p.z];
    };
  list.push([
    [at(a, y0, 0, 0), at(b, y0, 0, 0), at(b, y1, wide, out), at(a, y1, -wide, out)],
    cell,
  ]);
}
// What is behind a window. The first ones are offices, half of them dark at night.
export const rooms = {
  office: [0, 1, 2, 3, 4],
  lobby: [5],
  hall: [6],
  control: [7],
};
export const pane = (a, b, y0, y1, cell, out, wide) => quad(glass, cell, a, b, y0, y1, out, wide);
// Number `n`, from 1 to 64, painted over a wall that looks to +v, `size` metres high
export const number = (n, u, y, v, size) =>
  quad(digits, (n - 1) % 64, [u - size, v], [u + size, v], y - size / 2, y + size / 2);
// Glazed wall from a to b, [u, v] with the outside in front, for one floor. Its bays are 3 m or so,
// each with its room, a frame and a sheet of metal along the floor.
export function glazing(
  a,
  b,
  y,
  high,
  key,
  { cells = rooms.office, bay = 3, fin = 0, c = graphite } = {},
) {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
    n = Math.max(1, Math.round(long / bay)),
    [du, dv] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long],
    angle = Math.atan2(-dv, du),
    at = (k, o = 0) => [
      a[0] + ((b[0] - a[0]) * k) / n - dv * o,
      a[1] + ((b[1] - a[1]) * k) / n + du * o,
    ];
  for (let k = 0; k < n; k++)
    pane(
      at(k),
      at(k + 1),
      y,
      y + high,
      cells[Math.floor(cells.length * noise("sala", key, y.toFixed(1), k))],
    );
  for (let k = 0; k <= n; k++) {
    const [u, v] = at(k, fin / 2 + 0.03);
    box(u, y + high / 2, v, 0.09, high, 0.1 + fin, c).rotation.y = angle;
  }
  for (const h of [0.06, high * 0.72]) {
    const [u, v] = at(n / 2, 0.04);
    box(u, y + h, v, long, 0.08, 0.1, c).rotation.y = angle;
  }
}
// The four walls of a volume, the front one first: draw(a, b, long, i)
export function around(u, v, w, d, draw) {
  const p = [
    [u - w / 2, v + d / 2],
    [u + w / 2, v + d / 2],
    [u + w / 2, v - d / 2],
    [u - w / 2, v - d / 2],
  ];
  for (let i = 0; i < 4; i++) draw(p[i], p[(i + 1) % 4], i % 2 ? d : w, i);
}
// Volume of glazed floors over y, between pale slabs that stand out
export function floors(u, v, w, d, y, n, high, key, o = {}) {
  const { slab = ivory, out = 0.35, body = 0x24323b } = o;
  box(u, y + (n * high) / 2, v, w - 0.1, n * high, d - 0.1, body);
  for (let k = 0; k < n; k++) {
    around(u, v, w, d, (a, b, _, i) =>
      glazing(a, b, y + k * high + 0.32, high - 0.32, `${key} ${i}`, o),
    );
    box(u, y + k * high + 0.13, v, w + 2 * out, 0.34, d + 2 * out, slab);
  }
  box(u, y + n * high + 0.1, v, w + 2 * out, 0.4, d + 2 * out, slab);
}
// Fan unit of a roof
function chiller(u, y, v, angle = 0) {
  within(u, v, angle, () => {
    box(0, y + 0.85, 0, 3.4, 1.3, 1.8, 0xc7cfd1);
    for (const e of [-1, 1]) {
      box(e * 0.8, y + 1.55, 0, 1.35, 0.14, 1.35, graphite, null, cylinder);
      box(e * 0.8, y + 1.64, 0, 0.5, 0.06, 0.5, 0x9fabb0, null, cylinder);
      box(e * 1.3, y + 0.12, 0, 0.2, 0.24, 1.7, graphite);
    }
    for (const f of [-0.3, 0, 0.3]) box(0, y + 0.85 + f, 0.91, 3, 0.1, 0.03, 0x8b989e);
  });
}
// Solar panels in rows that lean towards the front, over a roof of w by d
export function solar(u, y, v, w, d) {
  const n = Math.floor(d / 2.6),
    m = Math.floor(w / 2.1);
  if (n < 1 || m < 2) return;
  for (let j = 0; j < n; j++) {
    const at = v + (j - (n - 1) / 2) * 2.6;
    for (let i = 0; i < m; i++)
      box(u + (i - (m - 1) / 2) * 2.1, y + 0.62, at, 2, 0.05, 1.7, 0x1c3f5c).rotation.x = 0.3;
    for (const [e, h] of [
      [-0.7, 0.84],
      [0.7, 0.4],
    ])
      box(u, y + h / 2 + 0.05, at + e, m * 2.1, 0.07, 0.07, 0xa9b4b8);
    for (let i = 0; i <= m; i += 3)
      box(u + (i - m / 2) * 2.1, y + 0.4, at - 0.7, 0.07, 0.8, 0.07, 0xa9b4b8);
  }
}
// What a flat roof has: a kerb around it, machines behind a screen, solar panels, the housing of the
// stairs and an antenna, as many as fit
export function rooftop(u, y, v, w, d, key, { edge = ivory, panels = true } = {}) {
  for (const e of [-1, 1]) {
    box(u, y + 0.35, v + e * (d / 2 - 0.12), w, 0.7, 0.24, edge);
    box(u + e * (w / 2 - 0.12), y + 0.35, v, 0.24, 0.7, d - 0.48, edge);
  }
  box(u, y + 0.03, v, w - 0.4, 0.06, d - 0.4, 0xa7afad);
  if (w < 9 || d < 7) return;
  const n = Math.max(1, Math.min(4, Math.floor(w / 11))),
    wide = n * 4.2 + 1,
    left = noise("cubierta", key) < 0.5 ? -1 : 1,
    at = u + left * (w / 2 - wide / 2 - 1.4);
  for (let k = 0; k < n; k++) {
    chiller(at + (k - (n - 1) / 2) * 4.2, y, v - d / 2 + 2.6);
    if (d > 12) chiller(at + (k - (n - 1) / 2) * 4.2, y, v - d / 2 + 5.6);
  }
  // Screen of slats on the side of the front
  const back = v - d / 2 + (d > 12 ? 7.2 : 4);
  for (let k = 0; k < 5; k++) box(at, y + 0.35 + k * 0.42, back, wide, 0.26, 0.08, 0x93a1a7);
  for (const e of [-1, 0, 1])
    box(at + (e * wide) / 2, y + 1.1, back - 0.08, 0.1, 2.2, 0.1, graphite);
  if (w < 20 || d < 10) return;
  const stairs = u - left * (w / 2 - 3.4);
  box(stairs, y + 1.3, v - d / 2 + 3, 3.4, 2.6, 3.6, edge);
  box(stairs, y + 2.68, v - d / 2 + 3, 3.8, 0.16, 4, graphite);
  box(stairs, y + 1.1, v - d / 2 + 4.82, 1, 2, 0.06, graphite);
  box(stairs + 1, y + 3.6, v - d / 2 + 2, 0.09, 2, 0.09, 0xb9c3c6);
  for (const h of [3.4, 3.9, 4.4])
    box(stairs + 1, y + h, v - d / 2 + 2, 1.3 - h * 0.2, 0.05, 0.05, 0xb9c3c6);
  if (panels) {
    const long = d - (d > 12 ? 9.6 : 6.4);
    solar(u, y, v + d / 2 - long / 2 - 1.2, w - 3, long);
  }
}
// Door of glass under a flat roof on two posts, on a wall that looks to the front at v
export function entry(u, v, wide = 6, high = 3.2) {
  box(u, high + 0.12, v + 1.7, wide + 1.6, 0.26, 3.8, graphite);
  box(u, high - 0.04, v + 1.7, wide + 1.2, 0.06, 3.4, wood);
  box(u, high - 0.09, v + 1.7, wide - 1, 0.05, 0.16, lamps);
  for (const e of [-1, 1])
    box(u + e * (wide / 2 + 0.4), high / 2, v + 3.2, 0.16, high, 0.16, graphite);
  pane([u - wide / 2, v + 0.12], [u + wide / 2, v + 0.12], 0.15, high - 0.1, 5);
  for (const e of [-1, -0.33, 0, 0.33, 1])
    box(u + (e * wide) / 2, high / 2, v + 0.16, 0.08, high, 0.1, 0xd9dfdf);
  box(u, 0.13, v + 2, wide + 1.6, 0.1, 4, 0x8f9a99);
  light(u, v + 3, 12, true, 0.7);
}
let walkers = false;
// Whether people only come on foot to the buildings drawn from now on, which then have no cars in
// front
export const onFoot = (v) => {
  walkers = v;
};
// Garden, square or car park of w by d in front of a building, whatever fits
export function forecourt(u, v, w, d, key) {
  if (d < 3) return;
  const side = w / 2 - 3.6;
  // Planted beds with a way through the middle
  if (side > 3)
    for (const e of [-1, 1]) {
      const n = Math.max(1, Math.round(side / 13)),
        long = side / n;
      for (let k = 0; k < n; k++) {
        const at = u + e * (3.6 + (k + 0.5) * long);
        planter(at, v - d / 2 + 1.4, long - 1.6, 1.9, 0.45);
        if (d > 5) tree(at, v - d / 2 + 1.4, 4.4 + 2 * noise("alto", key, e, k));
      }
      if (d > 5)
        for (const f of [6, 12])
          if (f < side) {
            box(u + e * f, 0.52, v - d / 2 + 3.3, 2, 0.08, 0.5, wood);
            for (const g of [-0.75, 0.75])
              box(u + e * f + g, 0.3, v - d / 2 + 3.3, 0.08, 0.44, 0.42, graphite);
          }
    }
  if (d < 13) return;
  if (walkers) return forecourt(u, v + d / 4 + 1, w, d / 2 - 2, `${key} 2`);
  row(u, v + d / 2, w, key);
}
// Row of cars whose far side is at v, open in the middle for the way that comes from the street
export function row(u, v, w, key) {
  const z = v - 3.2;
  box(u, 0.265, z - 2.6, w - 2, 0.03, 11.4, asphalt);
  const n = Math.floor((w - 5) / 2.8);
  for (let k = 0; k <= n; k++) {
    const off = (k - (n - 1) / 2) * 2.8,
      at = u + off;
    if (Math.abs(off - 1.4) > 4.4) strip(at - 1.4, z, 0.12, 5, 0xe7eeed).position.y = 0.29;
    if (k < n && Math.abs(off) > 5 && noise("plaza", key, k) < 0.62) {
      lift(0.2, () => car(at, z));
    }
  }
  for (const e of [-1, 1]) lamppost(u + e * Math.min(w / 2 - 2, 14), v - 9);
}
// Lawns with their trees on both sides of a path, with the row of cars beyond them where it fits.
// Where they do not fit there is a forecourt.
export function garden(u, v, w, d, key) {
  const cars = d > 21 && !walkers ? 12.4 : 0,
    deep = d - cars - 1.2,
    side = w / 2 - 4.2;
  if (deep < 6 || side < 5) return forecourt(u, v, w, d, key);
  const z = v - d / 2 + deep / 2 + 0.3;
  for (const e of [-1, 1]) {
    const at = u + e * (3.2 + side / 2);
    box(at, 0.27, z, side, 0.14, deep, lawn);
    box(at, 0.62, z + deep / 2 - 0.5, side - 0.4, 0.7, 0.7, 0x4c7a55);
    const [n, m] = [Math.max(1, Math.round(side / 6)), Math.max(1, Math.round((deep - 2) / 6.5))];
    for (let i = 0; i < n; i++)
      for (let j = 0; j < m; j++) {
        const s = noise("césped", key, e, i, j);
        if (s < 0.25) continue;
        tree(
          at + ((i + 0.3 + 0.4 * s) / n - 0.5) * side,
          z - 0.6 + ((j + 0.5) / m - 0.5) * (deep - 2.4),
          4.2 + 2.4 * s,
        );
      }
  }
  if (cars) row(u, v + d / 2, w, key);
}
// Raises by y what draw() leaves in the batch
export const lift = (y, draw) => placed(0, 0, 0, draw, y);
export function lamppost(u, v, high = 6) {
  box(u, high / 2, v, 0.14, high, 0.14, graphite, null, cylinder);
  box(u, high, v, 1.8, 0.08, 0.24, graphite);
  for (const e of [-0.64, 0.64]) box(u + e, high - 0.06, v, 0.5, 0.05, 0.2, lamps);
  light(u, v, 15, true, 0.7);
}
// Low stone with the name of the building, beside its entrance
export function totem(sign, name, u, v) {
  if (!name) return;
  box(u, 0.9, v, 5, 1.4, 0.42, graphite);
  box(u, 0.28, v, 5.3, 0.2, 0.74, concrete);
  sign(name, u, 0.95, v + 0.23, 4.5, 0.9, graphite, 0xffffff, 0);
}
// Pictures of the rooms: what a window shows by day, and what shines of it by night
function picture(night) {
  return paint(1024, 512, (g) => {
    const S = 256;
    // Rectangle inside cell k, in hundredths of its side
    const cell = (k) => (x, y, w, h, c) => {
      g.fillStyle = c;
      g.fillRect((k % 4) * S + x * 2.56, Math.floor(k / 4) * S + y * 2.56, w * 2.56, h * 2.56);
    };
    const lit = [
      ["#ffe7b8", "#f3d7a0", "#7d6a4c"],
      ["#fdf3dc", "#efe3c8", "#6d6a5e"],
      ["#ffdca0", "#e8bf82", "#6a5236"],
      null,
      null,
      ["#ffe3ae", "#f0cb8e", "#80613c"],
      ["#e8f0ee", "#c8d4d4", "#58666c"],
      ["#1d3f5a", "#1a344b", "#0e2130"],
    ];
    for (let k = 0; k < 8; k++) {
      const r = cell(k),
        on = lit[k];
      if (night && !on) {
        r(0, 0, 100, 100, "#000");
        continue;
      }
      // Back wall, ceiling and floor
      const [wall, side, low] = night
        ? on
        : k === 7
          ? ["#355a70", "#30536a", "#22404f"]
          : k === 5
            ? ["#86a6b1", "#7899a5", "#557480"]
            : ["#7b9fb1", "#6e92a5", "#527384"];
      r(0, 0, 100, 100, side);
      r(8, 10, 84, 62, wall);
      r(0, 78, 100, 22, low);
      const dark = night ? "#4a3d2c" : "#3d5968",
        pale = night ? "#fffdf2" : "#d3e6ec";
      if (k < 5) {
        for (const x of [14, 56]) r(x, 5, 28, 3, pale); // lights of the ceiling
        if (k !== 2) {
          for (const x of [10, 54]) {
            r(x, 66, 34, 3, dark); // desks with their screens
            r(x + 3, 69, 2, 18, dark);
            r(x + 29, 69, 2, 18, dark);
            r(x + 8, 52, 15, 11, night ? "#38506a" : "#2f4a58");
            r(x + 14, 63, 3, 3, dark);
          }
          if (k === 0) {
            // Somebody at the desk
            r(78, 48, 8, 10, dark);
            r(75, 58, 14, 14, night ? "#6b7f8c" : "#3d6478");
          }
          r(38, 34, 10, 32, night ? "#c9a672" : "#3f5d6c"); // shelves
        } else {
          r(14, 64, 72, 4, dark); // long table and a board
          for (const x of [18, 34, 50, 66, 80]) r(x, 56, 5, 14, dark);
          r(28, 22, 44, 24, night ? "#f8fbff" : "#8fb2be");
        }
        // Blinds
        if (k === 1 || k === 4)
          for (let y = 0; y < (k === 1 ? 34 : 62); y += 4)
            r(0, y, 100, 2.6, night ? "#fff2d2" : "#9db4bb");
      } else if (k === 5) {
        for (let i = 0; i < 6; i++) r(12 + i * 13, 6, 3, 9 + (i % 3) * 5, pale); // hanging lamps
        for (let i = 0; i < 8; i++) r(40 + i * 7, 76 - i * 8, 8, 3, dark); // stairs
        r(8, 62, 26, 16, night ? "#a9773f" : "#7a6248"); // desk
        r(17, 50, 6, 12, dark);
      } else if (k === 6) {
        for (const y of [14, 34, 54, 74]) r(0, y, 100, 2.5, "#d9742c"); // racks with their loads
        for (const x of [0, 32, 65, 97]) r(x, 6, 3, 94, "#2c5f94");
        for (let i = 0; i < 12; i++)
          r(
            5 + (i % 4) * 25 - (i % 3),
            22 + Math.floor(i / 4) * 20,
            17,
            12,
            ["#a8824f", "#8e9aa0", "#b99a6a", "#6f8794"][(i * 5) % 4],
          );
      } else {
        // Wall of screens
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 2; j++)
            r(
              8 + i * 22,
              14 + j * 22,
              19,
              18,
              ["#58c8f0", "#6ae0a8", "#4a9ad8", "#f0c060"][(i + 3 * j) % 4],
            );
        r(4, 66, 92, 5, dark);
        for (const x of [16, 44, 72]) {
          r(x, 52, 8, 9, "#0c1a24");
          r(x - 3, 60, 14, 14, "#0c1a24");
        }
      }
      if (night) continue;
      // The sky on the glass
      const [x0, y0] = [(k % 4) * S, Math.floor(k / 4) * S],
        sky = g.createLinearGradient(x0, y0, x0 + S * 0.35, y0 + S);
      sky.addColorStop(0, "rgba(208,234,246,.7)");
      sky.addColorStop(0.45, "rgba(160,206,226,.28)");
      sky.addColorStop(1, "rgba(30,56,72,.25)");
      g.fillStyle = sky;
      g.fillRect(x0, y0, S, S);
      g.save();
      g.beginPath();
      g.rect(x0, y0, S, S);
      g.clip();
      g.fillStyle = "rgba(226,242,248,.13)";
      g.beginPath();
      g.moveTo(x0 + S * 0.15, y0 + S);
      g.lineTo(x0 + S * 0.55, y0);
      g.lineTo(x0 + S * 0.8, y0);
      g.lineTo(x0 + S * 0.4, y0 + S);
      g.fill();
      g.restore();
    }
  });
}
// Puts all the glass and the numbers in the scene, after the last building
export function finish() {
  if (glass.length) {
    const m = picture(false),
      night = picture(true);
    m.roughness = 0.3;
    m.emissiveMap = night.map;
    m.emissive.set(0xffffff);
    m.emissiveIntensity = 0;
    night.dispose();
    windows.push(m); // daylight.js lights them
    sheet(glass, m, 4, 2);
  }
  if (digits.length)
    sheet(
      digits,
      paint(1024, 512, (g) => {
        g.fillStyle = "#1d2a33";
        g.fillRect(0, 0, 1024, 512);
        g.fillStyle = "#fff";
        g.font = "bold 50px Arial";
        g.textAlign = "center";
        g.textBaseline = "middle";
        for (let k = 0; k < 64; k++)
          g.fillText(String(k + 1), ((k % 8) + 0.5) * 128, (Math.floor(k / 8) + 0.54) * 64);
      }),
      8,
      8,
    );
}
// Box of a carrier that belongs to the building and not to the stock of the yard. Its own shape keeps it
// out of the batch of the containers of the yard.
const shell = crate.clone();
export const loadBox = (u, y, v, key, angle = 0) => {
  box(
    u,
    y,
    v,
    12.12,
    2.62,
    2.44,
    palettes[Math.floor(8 * noise("carga", key))],
    null,
    shell,
  ).rotation.y = angle;
};
