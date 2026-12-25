// The quay cranes of each maker, measured from their own geometry: nothing that moves goes through
// anything else.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Color, Vector3 } from "three";
import { hinge, onBoom, stayAt, top } from "../src/model/boom.js";
import { makers } from "../src/model/makers.js";

const stands = {
  "ui/live.js": "export const real = false, plan = undefined, fleet = null;",
  "scene/stage.js": `import * as T from "three"; export const scene = new T.Scene(), software = false,
    V = (...v) => new T.Vector3(...v);`,
};
registerHooks({
  load(url, context, next) {
    const source = stands[url.split("/src/")[1]];
    return source ? { format: "module", source, shortCircuit: true } : next(url, context);
  },
});
globalThis.__DEMO__ = false;
const { quayCrane, remoteKit, signals } = await import("../src/scene/makers/quay.js"),
  { back, reach } = await import("../src/scene/makers/sts-parts.js"),
  reels = await import("../src/scene/makers/reels.js");

const paint = { body: 0xf05222, second: 0x4a5358 };
// The triangles of a geometry, nine numbers each
function triangles(geometry, dy = 0) {
  const { position } = geometry.attributes,
    order = geometry.index.array,
    out = [];
  for (let i = 0; i < order.length; i += 3) {
    const t = [];
    for (let k = 0; k < 3; k++) {
      const v = order[i + k];
      t.push(position.getX(v), position.getY(v) + dy, position.getZ(v));
    }
    out.push(t);
  }
  return out;
}
// The drum of the cable of a crane, in its place
const drumOf = ({ reel }) =>
  triangles(reels.wheel(reel, paint)).map((t) =>
    t.map((v, i) => v + [reel.x, reel.y, reel.z][i % 3]),
  );
const span = (t, axis) => {
  const v = [t[axis], t[3 + axis], t[6 + axis]];
  return [Math.min(...v), Math.max(...v)];
};
const meets = (t, axis, a, b) => {
  const [p, q] = span(t, axis);
  return q > a && p < b;
};
// What a list of triangles covers seen along the girder, in squares of 4 cm or of `step` metres
const small = 0.04,
  wide = 400;
function shadow(list, step = small) {
  const seen = new Set();
  for (const [ax, ay, , bx, by, , cx, cy] of list) {
    const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay),
      cell = (v) => Math.round(v / step);
    if (Math.abs(area) < 1e-6) continue;
    for (let i = cell(Math.min(ax, bx, cx)); i <= cell(Math.max(ax, bx, cx)); i++)
      for (let j = cell(Math.min(ay, by, cy)); j <= cell(Math.max(ay, by, cy)); j++) {
        const [x, y] = [i * step, j * step],
          u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area,
          v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
        if (u >= 0 && v >= 0 && u + v <= 1) seen.add((i + wide) * 4096 + j);
      }
  }
  return seen;
}
const where = (key) =>
  `x ${((Math.floor(key / 4096) - wide) * small).toFixed(2)}, y ${((key % 4096) * small).toFixed(2)}`;
// Square metres in which two faces of different colours lie on the same plane, 1 cm apart at most:
// from afar the screen cannot tell which one is in front, and they flicker. It counts the points
// of a 10 cm grid that fall on both, seen along the axis that they face the most.
function flicker(geometry) {
  const { color } = geometry.attributes,
    order = geometry.index.array,
    faces = new Map();
  for (const [i, t] of triangles(geometry).entries()) {
    const [a, b, c] = [0, 3, 6].map((k) => new Vector3(...t.slice(k, k + 3))),
      n = b.clone().sub(a).cross(c.clone().sub(a));
    if (n.length() < 0.02) continue;
    n.normalize();
    const sizes = n.toArray().map(Math.abs),
      axis = sizes.indexOf(Math.max(...sizes)),
      paint = new Color().fromBufferAttribute(color, order[3 * i]).getHex(),
      key = n.toArray().map((v) => Math.round(v * 50));
    // The outline on that plane, for shadow(), a bit aside for the points not to fall on an edge
    // that two faces share
    const flat = [0, 3, 6].flatMap((k) => [1, 2, 3].map((j) => t[k + ((axis + j) % 3)] + 0.037));
    if (!faces.has(`${key}`)) faces.set(`${key}`, []);
    faces.get(`${key}`).push({ flat, paint, at: n.dot(a) });
  }
  const box = ({ flat }, k) => [flat[k], flat[3 + k], flat[6 + k]];
  let cells = 0;
  for (const list of faces.values())
    for (const [i, p] of list.entries())
      for (const q of list.slice(i + 1)) {
        if (p.paint === q.paint || Math.abs(p.at - q.at) > 0.012) continue;
        const apart = [0, 1].some((k) => {
          const [a, b] = [box(p, k), box(q, k)];
          return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
        });
        if (apart) continue;
        const other = shadow([q.flat], 0.1);
        for (const key of shadow([p.flat], 0.1)) if (other.has(key)) cells++;
      }
  return cells / 100;
}
// Whether the bar from a to b, points { x, y, z }, goes through a triangle
function crossed(a, b, t) {
  const sub = (p, q) => [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
    dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2],
    cross = (p, q) => [
      p[1] * q[2] - p[2] * q[1],
      p[2] * q[0] - p[0] * q[2],
      p[0] * q[1] - p[1] * q[0],
    ],
    o = [a.x, a.y, a.z],
    d = sub([b.x, b.y, b.z], o),
    p = t.slice(0, 3),
    e = sub(t.slice(3, 6), p),
    f = sub(t.slice(6, 9), p),
    h = cross(d, f),
    det = dot(e, h);
  if (Math.abs(det) < 1e-9) return false;
  const s = sub(o, p),
    u = dot(s, h) / det,
    q = cross(s, e),
    v = dot(d, q) / det,
    k = dot(f, q) / det;
  return u >= 0 && v >= 0 && u + v <= 1 && k >= 0 && k <= 1;
}

for (const maker of [...makers.sts, undefined])
  for (const remote of [false, true]) {
    if (!maker && !remote) continue;
    const name = `${maker ?? "sin fabricante"}${remote ? ", con control remoto" : ""}`,
      crane = quayCrane({ maker, remote }),
      kit = remote ? triangles(remoteKit(crane)) : [];
    const tower = maker ? triangles(crane.tower(paint)) : [],
      fixed = [...tower, ...(maker ? drumOf(crane) : []), ...kit],
      arm = maker ? triangles(crane.boom(paint)) : [],
      head = maker ? triangles(crane.trolley(paint, !remote), crane.rails) : [];

    test(`El camión y el shuttle pasan por debajo del pórtico: ${name}`, () => {
      const low = fixed.find((t) => meets(t, 2, -12.6, -7.4) && span(t, 1)[0] < 10.6);
      assert.equal(low, undefined);
    });
    test(`La carga pasa entre las patas, del carril al barco: ${name}`, () => {
      const hit = [...fixed, ...arm].find(
        (t) => meets(t, 0, -6.35, 6.35) && meets(t, 1, 4.6, 30.2) && meets(t, 2, -12, reach - 3),
      );
      assert.equal(hit, undefined);
    });
    test(`La grúa no ocupa más muelle que la de siempre: ${name}`, () => {
      for (const t of fixed) {
        const [a, b] = span(t, 0);
        assert.ok(a > -14.4 && b < 14.4, `${a} ${b}`);
        assert.ok(span(t, 1)[0] > 0.1);
      }
    });
    if (!maker) continue;
    test(`Ni el semáforo ni la pata tapan el letrero o el número del pórtico: ${name}`, () => {
      for (const [x, y, z, w, h, turn] of [...crane.boards, ...crane.plates]) {
        if (turn === 2) continue; // on the machinery house
        for (const [u, v, at] of signals(crane))
          assert.ok(
            u * x < 0 || Math.abs(at - z) > w / 2 + 0.21 || y - h / 2 > v + 0.38,
            `semáforo: ${[x, y, z]}`,
          );
        const face = [Math.abs(x) + 0.04, Math.abs(x) + 0.4],
          over = fixed.find(
            (t) =>
              meets(t, 0, ...(x > 0 ? face : face.map((v) => -v).reverse())) &&
              meets(t, 1, y - h / 2, y + h / 2) &&
              meets(t, 2, z - w / 2, z + w / 2),
          );
        assert.equal(over, undefined, `${[x, y, z]}`);
      }
    });
    test(`El carrete gira sin tocar la grúa y su cable baja libre hasta el suelo: ${name}`, () => {
      const { x, y, z, R } = crane.reel,
        u = reels.dropOf(crane.reel),
        // Points of the tower on the plane of the drum, 10 cm apart, as [x, y]
        dots = [];
      for (const t of [...tower, ...kit].filter((t) => meets(t, 2, z - 0.17, z + 0.17))) {
        const [p, q, r] = [0, 3, 6].map((k) => new Vector3(...t.slice(k, k + 3))),
          n = Math.ceil(10 * Math.max(p.distanceTo(q), p.distanceTo(r))) || 1;
        for (let i = 0; i <= n; i++)
          for (let j = 0; i + j <= n; j++) {
            const v = p.clone().multiplyScalar(n - i - j);
            v.addScaledVector(q, i).addScaledVector(r, j).divideScalar(n);
            if (Math.abs(v.z - z) < 0.17) dots.push([v.x, v.y]);
          }
      }
      const inside = dots.find(([a, b]) => Math.hypot(a - x, b - y) < R + 0.05);
      assert.equal(inside, undefined);
      // The cable, up to the guide
      const over = dots.find(([a, b]) => Math.abs(a - u) < 0.065 && b > 1.35 && b < y);
      assert.equal(over, undefined);
    });
    // The cargo view stretches the boom for the ships that are wider than its reach.
    test(`El carro llega a la última fila del barco más ancho: ${name}`, () => {
      const row = 62.8,
        long = (row + 4 - hinge.z) / (reach - hinge.z),
        ahead = Math.max(...head.map((t) => span(t, 2)[1])),
        tip = arm
          .map((t) => t.map((v, i) => (i % 3 === 2 ? hinge.z + (v - hinge.z) * long : v)))
          .filter((t) => meets(t, 2, row - 6, row + ahead) && meets(t, 1, 26, 40)),
        end = shadow(tip),
        hit = [...shadow(head)].find((key) => end.has(key));
      assert.equal(hit && where(hit), undefined);
    });
    // Up to the cage under the end of the girder, which only takes it for repairs
    test(`El carro recorre toda la viga y la pluma sin tocar nada: ${name}`, () => {
      const still = shadow(
          [...fixed, ...arm].filter(
            (t) => meets(t, 2, back + 3, reach - 1.2) && meets(t, 1, 26, 40) && meets(t, 0, -6, 6),
          ),
        ),
        hits = [...shadow(head)].filter((key) => still.has(key));
      assert.equal(
        hits.length,
        0,
        `${hits.length} cuadros, ${hits
          .slice(0, 200)
          .filter((_, i) => i % 20 === 0)
          .map(where)}`,
      );
    });
    test(`No hay caras de distinto color en el mismo plano: ${name}`, () => {
      for (const piece of ["tower", "boom", "trolley"]) {
        const area = flicker(crane[piece](paint, !remote));
        assert.ok(area < 1, `${piece}: ${area.toFixed(1)} m2`);
      }
    });
    test(`El spreader cabe bajo el carro en lo más alto: ${name}`, () => {
      const top = 27.6;
      for (const t of head) {
        const low = span(t, 1)[0];
        if (meets(t, 2, -1.25, 1.25)) assert.ok(low > top + 2.1, `carro a ${low}`);
        if (meets(t, 2, -0.6, 0.6) && meets(t, 0, -1.8, 1.8) && low < 32)
          assert.ok(low > top + 2.95 - 0.45, `polea a ${low}`);
      }
    });
    if (remote) continue;
    test(`Los tirantes siguen a la pluma sin atravesar nada: ${name}`, () => {
      const bars = [...crane.stays, { ...crane.rope, straight: true }];
      for (let k = 0; k <= 20; k++) {
        const a = (k / 20) * top;
        for (const s of bars) {
          const { joint, end } = stayAt(s, a),
            { head } = s,
            whole = Math.hypot(head.y - s.y, head.z - s.z),
            middle = s.from + ((s.to - s.from) * s.upper) / whole;
          const path = s.straight
            ? [
                { x: s.from, ...head },
                { x: s.to, ...end },
              ]
            : [
                { x: s.from, ...head },
                { x: middle, ...joint },
                { x: s.to, ...end },
              ];
          for (let i = 1; i < path.length; i++) {
            const [p, q] = [path[i - 1], path[i]],
              long = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z),
              at = (m) => ({
                x: p.x + ((q.x - p.x) * m) / long,
                y: p.y + ((q.y - p.y) * m) / long,
                z: p.z + ((q.z - p.z) * m) / long,
              }),
              // Without the ends, which go into the head of the mast and the lugs of the boom
              from = at(i === 1 ? 2.6 : 0),
              to = at(long - (i === path.length - 1 ? 1.6 : 0)),
              turn = ({ x, y, z }) => ({ x, ...onBoom(y, z, -a) });
            const where = `${((a * 180) / Math.PI).toFixed(0)} grados, tirante a ${s.z}, tramo ${i}`;
            assert.ok(!fixed.some((t) => crossed(from, to, t)), `por la torre: ${where}`);
            const hit = arm.find((t) => crossed(turn(from), turn(to), t));
            assert.ok(!hit, `por la pluma: ${where} ${hit?.map((v) => v.toFixed(1))}`);
          }
        }
      }
    });
    test(`La pluma sube y baja por delante del mástil: ${name}`, () => {
      const cell = ([x, y, z]) =>
          Math.round(x * 5) * 4e6 + Math.round(y * 5) * 2000 + Math.round(z * 5) + 1000,
        // Points on the edges of the triangles, 20 cm apart
        dots = function* (list) {
          for (const t of list)
            for (let i = 0; i < 9; i += 3) {
              const [p, q] = [t.slice(i, i + 3), t.slice((i + 3) % 9, ((i + 3) % 9) + 3)],
                n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * 5) || 1;
              for (let k = 0; k <= n; k++) yield p.map((v, j) => v + ((q[j] - v) * k) / n);
            }
        },
        taken = new Set();
      for (const p of dots(fixed.filter((t) => meets(t, 2, -8, 9) && meets(t, 1, 28, 70))))
        taken.add(cell(p));
      const moving = [...dots(arm.filter((t) => meets(t, 2, 0, 28)))].filter(
        ([, y, z]) => Math.hypot(y - hinge.y, z - hinge.z) > 1.5,
      );
      for (let k = 0; k <= 16; k++) {
        const a = (k / 16) * top;
        for (const [x, y, z] of moving) {
          const p = onBoom(y, z, a);
          assert.ok(
            !taken.has(cell([x, p.y, p.z])),
            `${((a * 180) / Math.PI).toFixed(0)} grados: ${[x, p.y, p.z].map((v) => v.toFixed(1))}`,
          );
        }
      }
    });
  }
