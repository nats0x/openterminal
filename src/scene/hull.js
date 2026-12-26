import * as T from "three";
import {
  boot,
  bottomAt,
  breadthAt,
  coverAt,
  coverFrom,
  deckY,
  hullForm,
  keel,
  railAt,
  stemAt,
} from "../model/hull.js";
import { breadthIn, draught, floorAt } from "../model/stow.js";
import { water } from "../model/stowage.js";
import { tinted, white } from "./kit.js";

const red = 0xa13a2c,
  floor = 0x7d4338;
// Collects quads between consecutive rows of points, with smooth shading inside each patch.
export function shell() {
  const out = { position: [], normal: [], color: [] };
  return {
    // `rows` are lists of as many [x, y, z] each. `color` is a number, or a function of the height
    // of each triangle and the x of each corner. `flip` turns the faces round: without it, rows
    // towards +X with points going up look to -Z.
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
        const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
        for (let k = i; k < i + 3; k++) {
          const c = new T.Color(typeof color === "function" ? color(y, p.getX(k)) : color);
          out.color.push(c.r, c.g, c.b, 0);
        }
      }
      out.position.push(...p.array);
      out.normal.push(...flat.attributes.normal.array);
    },
    // All the patches in one geometry without index or uv, for `tinted`. The alpha of its colours
    // is 0, so the colour of an instance does not reach it.
    geometry() {
      const g = new T.BufferGeometry();
      for (const [name, list] of Object.entries(out))
        g.setAttribute(name, new T.Float32BufferAttribute(list, name === "color" ? 4 : 3));
      return g;
    },
  };
}
// Paintwork `fleet` is one of ships.js. `whole` goes down to the keel and leaves the main deck out,
// for the view of the load.
export function hull(d, fleet, parent, whole = false) {
  const f = hullForm(d),
    color = fleet.hull,
    z = d.centre,
    breadth = whole ? breadthIn : breadthAt,
    { patch, geometry } = shell(),
    // n + 1 values from a to b, closer together near a the greater e is
    up = (n, a, b, e = 1) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * (i / n) ** e);
  // Stations from the transom to the stem. In the bow they lean with it.
  const aft = [...up(6, 0, 1, 1.5).map((u) => u * f.run), 10].sort((a, b) => a - b);
  // Where the second colour of the bow starts and where it is whole, if this ship has it
  const fade = d.prow && fleet.prow ? [0.38, 0.24].map((u) => d.bow - u * f.length) : [];
  const stations = [
    ...aft.map((u) => () => d.stern + u),
    ...fade.map((x) => () => x),
    ...up(24, 1, 0).map((u) => (y) => {
      const s = stemAt(d, y);
      return s.x - u ** 1.5 * s.entrance;
    }),
  ];
  // Heights of the plating at x, from the lowest point drawn to the deck. There are as many at
  // every x, as patch() needs.
  const levels = (x) => [
    ...(whole ? up(12, floorAt(d, x), boot, 1.7) : up(3, Math.max(bottomAt(d, x), keel), boot)),
    ...up(10, boot, deckY, 1.2).slice(1),
  ];
  // Point of the plating at a station and a height. side is -1 towards the quay and 1 to the sea
  const point = (at, y, side) => {
    const x = at(y);
    return [x, y, z + side * breadth(d, y, x)];
  };
  // Red up to the top of the antifouling, and above it the colour of the ship
  const tone = (y, x) => (y < boot ? red : paintAt(x)),
    paintAt = (x) =>
      fade.length
        ? new T.Color(color).lerp(
            new T.Color(fleet.prow),
            T.MathUtils.smoothstep(x, fade[0], fade[1]),
          )
        : color;
  for (const s of [-1, 1]) {
    const side = stations.map((at) => levels(at(water)).map((y) => point(at, y, s)));
    patch(side, tone, s > 0);
    // Bulwark, seen from both sides
    const rail = stations
      .map((at) => at(deckY))
      .filter((x) => x > f.wall - f.ramp - 14)
      .map((x) => [deckY, railAt(d, x)].map((y) => [x, y, z + s * breadthAt(d, y, x)]));
    patch(rail, (_, x) => paintAt(x), s > 0);
    patch(rail, floor, s < 0);
  }
  // Over the bow, a wind deflector or the walls, the back and the roof of the deckhouse inside it
  const from = coverFrom(d);
  if (from !== null) {
    const walls = up(14, 1, 0, 0.7).map((u) => d.bow - u * (d.bow - from)),
      shade = d.cowl ? color : (fleet.visor ?? white);
    for (const s of [-1, 1]) {
      // Point of the wall, some metres inside the plating
      const at = (x, y, deep) => [x, y, z + s * Math.max(breadthAt(d, y, x) - deep, 0)],
        ends = (x) => [railAt(d, x), coverAt(d, x)],
        face = (deep) => walls.map((x) => ends(x).map((y) => at(x, y, deep)));
      patch(face(0), shade, s > 0);
      if (d.cowl) continue;
      // The inner face of a deflector, with its edges. In the same place as the outer one, it would
      // cast its shadow on it.
      const edge = (x, y) => [0, 0.8].map((deep) => at(x, y, deep));
      patch(face(0.8), shade, s < 0);
      patch(
        walls.map((x) => edge(x, coverAt(d, x))),
        shade,
        s > 0,
      );
      patch(
        ends(from).map((y) => edge(from, y)),
        shade,
        s > 0,
      );
    }
    if (d.cowl) {
      patch(
        [deckY, coverAt(d, from)].map((y) =>
          [-1, 1].map((s) => [from, y, z + s * breadthAt(d, y, from)]),
        ),
        white,
      );
      patch(
        walls.map((x) => [-1, 1].map((s) => [x, coverAt(d, x), z + s * breadthAt(d, deckY, x)])),
        floor,
      );
    }
  }
  const transom = levels(d.stern).map((y) => [-1, 1].map((s) => point(() => d.stern, y, s)));
  patch(transom, tone);
  // Both edges of a deck at x, for a height
  const across = (x, y) => [-1, 1].map((s) => [x, y, z + s * breadthAt(d, y, x)]),
    top = stations.map((at) => at(deckY));
  if (!whole)
    patch(
      top.map((x) => across(x, deckY)),
      floor,
    );
  // Forecastle deck, from the breakwater to the stem
  patch(
    [f.wall, ...top.filter((x) => x > f.wall)].map((x) => across(x, deckY + f.rise)),
    floor,
  );
  if (f.bulb) {
    const nose = stemAt(d, water).x,
      deep = whole ? draught(d) - 3 : 1,
      ring = up(10, 0, Math.PI * 2);
    patch(
      up(6, 0, Math.PI / 2).map((a) =>
        ring.map((b) => [
          nose - 2 + (f.rake + 1) * Math.sin(a) ** 0.8,
          water - deep + 2.4 * Math.cos(a) * Math.cos(b),
          z + 2.3 * Math.cos(a) * Math.sin(b),
        ]),
      ),
      red,
    );
  }
  const mesh = new T.Mesh(geometry(), tinted);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// Everything painted on a ship shares one texture and one mesh. Areas are [x, y, w, h] in
// pixels of the sheet, and the lettering follows the curve of the plating.
export const sheet = [1024, 512];
// Collects the lettering of a ship: side(), stern() and board() add pieces, and build() makes a
// single mesh of them all.
export function decals(d) {
  const position = [],
    uv = [],
    index = [];
  // Sheet of n by m quads that shows an area of the texture. at(u, v) places its corners, with u to
  // the right of the lettering and v upwards, from 0 to 1.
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
    // On the transom, to read from astern, centred z metres from the middle line and at height y
    stern: (z, y, w, h, area) =>
      grid(1, 1, area, (u, v) => [d.stern - 0.08, y + h * (v - 0.5), d.centre + z + w * (u - 0.5)]),
    // Upright board that looks to one side of the ship.
    board: (s, x, y, z, w, h, area) =>
      grid(1, 1, area, (u, v) => [x + s * w * (u - 0.5), y + h * (v - 0.5), z]),
    // Adds the mesh to `parent`. It receives shadows and casts none.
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
