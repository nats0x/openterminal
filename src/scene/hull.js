import * as T from "three";
import { boot, bottomAt, breadthAt, deckY, hullForm, keel, railAt, stemAt } from "../model/hull.js";
import { water } from "../model/stowage.js";
import { tinted } from "./kit.js";

const red = 0xa13a2c,
  floor = 0x7d4338;
// Collects quads between consecutive rows of points, with smooth shading inside each patch.
export function shell() {
  const out = { position: [], normal: [], color: [] };
  return {
    patch(rows, color, flip = false) {
      const n = rows[0].length,
        g = new T.BufferGeometry(),
        index = [];
      g.setAttribute("position", new T.Float32BufferAttribute(rows.flat(2), 3));
      for (let i = 0; i + 1 < rows.length; i++)
        for (let k = 0; k + 1 < n; k++) {
          const [a, b, c, d] = [i * n + k, i * n + k + 1, (i + 1) * n + k + 1, (i + 1) * n + k];
          index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
        }
      g.setIndex(index);
      g.computeVertexNormals();
      const flat = g.toNonIndexed(),
        p = flat.attributes.position;
      for (let i = 0; i < p.count; i += 3) {
        const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3,
          c = new T.Color(typeof color === "function" ? color(y) : color);
        for (let k = 0; k < 3; k++) out.color.push(c.r, c.g, c.b, 0);
      }
      out.position.push(...p.array);
      out.normal.push(...flat.attributes.normal.array);
    },
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, list] of Object.entries(out))
        g.setAttribute(name, new T.Float32BufferAttribute(list, name === "color" ? 4 : 3));
      return g;
    },
  };
}
export function hull(d, color, parent) {
  const f = hullForm(d),
    z = d.centre,
    { patch, geometry } = shell(),
    up = (n, a, b, e = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n) ** e);
  // Stations from the transom to the stem. In the bow they lean with it.
  const aft = [...up(6, 0, 1, 1.5).map((u) => u * f.run), 10].sort((a, b) => a - b);
  const stations = [
    ...aft.map((u) => () => d.stern + u),
    ...up(24, 1, 0).map((u) => (y) => {
      const s = stemAt(d, y);
      return s.x - u ** 1.5 * s.entrance;
    }),
  ];
  const levels = (x) => [
    ...up(3, Math.max(bottomAt(d, x), keel), boot),
    ...up(10, boot, deckY, 1.2).slice(1),
  ];
  const point = (at, y, side) => {
    const x = at(y);
    return [x, y, z + side * breadthAt(d, y, x)];
  };
  const tone = (y) => (y < boot ? red : color);
  for (const s of [-1, 1]) {
    const side = stations.map((at) => levels(at(water)).map((y) => point(at, y, s)));
    patch(side, tone, s > 0);
    // Bulwark, seen from both sides
    const rail = stations
      .map((at) => at(deckY))
      .filter((x) => x > f.wall - f.ramp - 14)
      .map((x) => [deckY, railAt(d, x)].map((y) => [x, y, z + s * breadthAt(d, y, x)]));
    patch(rail, color, s > 0);
    patch(rail, floor, s < 0);
  }
  const transom = levels(d.stern).map((y) => [-1, 1].map((s) => point(() => d.stern, y, s)));
  patch(transom, tone);
  const across = (x, y) => [-1, 1].map((s) => [x, y, z + s * breadthAt(d, y, x)]),
    top = stations.map((at) => at(deckY));
  patch(
    top.map((x) => across(x, deckY)),
    floor,
  );
  // Forecastle deck behind the breakwater
  patch(
    [f.wall, ...top.filter((x) => x > f.wall)].map((x) => across(x, deckY + f.rise)),
    floor,
  );
  if (!f.giant) {
    const nose = stemAt(d, water).x,
      ring = up(10, 0, Math.PI * 2);
    patch(
      up(6, 0, Math.PI / 2).map((a) =>
        ring.map((b) => [
          nose - 2 + (f.rake + 1) * Math.sin(a) ** 0.8,
          water - 1 + 2.4 * Math.cos(a) * Math.cos(b),
          z + 2.3 * Math.cos(a) * Math.sin(b),
        ]),
      ),
      red,
    );
  }
  const mesh = new T.Mesh(geometry(), tinted);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

// Everything painted on a ship shares one texture and one mesh. Areas are [x, y, w, h] in
// pixels of the sheet, and the lettering follows the curve of the plating.
export const sheet = [1024, 512];
export function decals(d) {
  const position = [],
    uv = [],
    index = [];
  function grid(n, m, area, at) {
    const base = position.length / 3,
      [x, y, w, h] = area;
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        position.push(...at(i / n, j / m));
        uv.push((x + (w * i) / n) / sheet[0], 1 - (y + h - (h * j) / m) / sheet[1]);
      }
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i,
          b = a + n + 1;
        index.push(a, a + 1, b + 1, a, b + 1, b);
      }
  }
  return {
    // On the plating of one side, centred at x and y.
    side(s, x, y, w, h, area) {
      grid(Math.ceil(w / 2.5), 4, area, (u, v) => {
        const px = x + s * w * (u - 0.5),
          py = y + h * (v - 0.5);
        return [px, py, d.centre + s * (breadthAt(d, py, px) + 0.28)];
      });
    },
    stern: (z, y, w, h, area) =>
      grid(1, 1, area, (u, v) => [d.stern - 0.08, y + h * (v - 0.5), d.centre + z + w * (u - 0.5)]),
    // Upright board that looks to one side of the ship.
    board: (s, x, y, z, w, h, area) =>
      grid(1, 1, area, (u, v) => [x + s * w * (u - 0.5), y + h * (v - 0.5), z]),
    build(material, parent) {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
      g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, material);
      mesh.receiveShadow = true;
      parent.add(mesh);
    },
  };
}
