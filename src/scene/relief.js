import * as T from "three";
import { coast, ease } from "../model/coast.js";
import { box, cylinder } from "./kit.js";
import { lit } from "./light.js";
import { scene } from "./stage.js";

// The mainland around the terminal: a mountain on the left that joins the port with the
// city, hills behind the city and a low cape with its lighthouse on the right.
const hash = (x, z) => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x, z) {
  const i = Math.floor(x),
    k = Math.floor(z),
    u = ease(0, 1, x - i),
    v = ease(0, 1, z - k);
  const a = hash(i, k) + (hash(i + 1, k) - hash(i, k)) * u,
    b = hash(i, k + 1) + (hash(i + 1, k + 1) - hash(i, k + 1)) * u;
  return a + (b - a) * v;
}
const cone = new T.ConeGeometry(0.5, 1, 6),
  roof = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4);

export function relief({ F, S, C, left, west: apart, x0, x1, back, front, corridor }) {
  const edge = coast({ F, S, C, left, west: apart });
  const inCity = (x, z) => x > x0 && x < x1 && z < C && z > back;
  function height(x, z) {
    if (inCity(x, z)) return -0.6;
    const wave = 26 * (noise(x / 90, z / 90) - 0.5);
    // Metres inland of each shore.
    const west = edge(z) - x + wave * Math.max(ease(F + 50, F + 190, z), ease(S - 50, S - 190, z)),
      east = z > C + 300 ? -99 : x - x1 - Math.max(0, z - C) * 1.15 + 30 + (z > C ? wave : 0),
      rear = back - z,
      end = x1 + 780 + 3 * wave,
      land = Math.min(
        end - x,
        Math.max(west, east, rear, z < C && (x < x0 || x > x1) ? Math.min(west + 1e3, 40) : -99),
      );
    if (land < -14) return -7;
    const cut = ease(0, 420, end - x);
    const town = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(back - z, 0, z - C));
    const ridge =
      0.62 * noise(x / 260 + 3, z / 260) +
      0.26 * noise(x / 95, z / 95 + 7) +
      0.12 * noise(x / 38, z / 38);
    const rise = (v, from, to) => ease(from, to, v);
    const eastness = ease(x1 - 250, x1 + 150, x),
      westness = 1 - ease(x0 - 100, x0 + 500, x);
    const mountain = z < C ? Math.max(0, x0 - x) + Math.max(0, C - 60 - z) * 0.2 : west;
    const crest = 1 - Math.abs(2 * noise(x / 210 + 1.7, z / 210 + 4) - 1);
    const peak =
      265 *
      rise(mountain, 50, 620) *
      (0.12 + 0.55 * ridge + 0.55 * crest * crest) *
      rise(town, 15, 230);
    const behind =
      (150 + 90 * westness) * (1 - 0.6 * eastness) * rise(rear, 0, 330) * (0.35 + ridge);
    const cape = 74 * rise(z < C ? x - x1 : east, 25, 260) * (0.25 + ridge) * rise(town, 10, 150);
    const base = -7 + 7 * ease(-14, 10, land);
    let y = base + Math.max(peak, behind * cut, cape * cut) * ease(0, 30, land);
    // Under the port platform and along the frontage road the ground stays flat.
    if (x > left - 6 && z > S - 6) y = Math.min(y, -0.5);
    if (x > left - 62 && Math.abs(z - front) < 24) y = Math.min(y, -0.25);
    return y;
  }
  const lines = (a, b, coarse, fine, f0, f1) => {
    const out = [];
    for (let v = a; v < b; v += v >= f0 && v < f1 ? fine : coarse) out.push(v);
    out.push(b);
    return out;
  };
  const xs = lines(Math.min(x0, left) - 1000, x1 + 900, 27, 12, left - 170, left + 45),
    zs = lines(back - 560, 130, 24, 14, S - 40, F + 60);
  const geo = new T.BufferGeometry(),
    pos = [],
    tone = [],
    index = [];
  const palette = {
    sand: new T.Color(0xd9cba0),
    grass: new T.Color(0x7f9a68),
    wood: new T.Color(0x4f7352),
    rock: new T.Color(0x97948a),
    wet: new T.Color(0xa8946b),
  };
  const grid = zs.map((z) => xs.map((x) => height(x, z)));
  const c = new T.Color();
  // Behind the city there is no beach.
  const inland = (x, z) => z < C - 60 && x < x1 + 300;
  function vertex(x, y, z, steep) {
    const n = noise(x / 60 + 9, z / 60);
    pos.push(x, y, z);
    c.copy(palette.wet)
      .lerp(palette.sand, ease(-2.7, -1.5, y))
      .lerp(
        palette.grass,
        ease(0, 3, y + n - 0.2 + (x < left + 60 ? 1.6 : 0) + (inland(x, z) ? 3 : 0)),
      )
      .lerp(palette.wood, ease(6, 26, y) * (0.45 + 0.55 * n))
      .lerp(palette.rock, Math.max(0.8 * ease(0.75, 1.15, steep), ease(165, 260, y + 50 * n)));
    tone.push(c.r, c.g, c.b);
  }
  const slopes = zs.map((_, k) =>
    xs.map((_, i) => {
      const y = grid[k][i],
        dx = (grid[k][i + 1] ?? y) - (grid[k][i - 1] ?? y),
        dz = (grid[k + 1]?.[i] ?? y) - (grid[k - 1]?.[i] ?? y);
      return Math.hypot(dx, dz) / 52;
    }),
  );
  zs.forEach((z, k) => {
    xs.forEach((x, i) => {
      vertex(x, grid[k][i], z, slopes[k][i]);
    });
  });
  const n = xs.length,
    quad = (a, b, d, e) => index.push(a, d, b, b, d, e);
  // Cells that the water reaches. They are cut in small ones, so that the shore is a curve and
  // not a saw.
  const cell = (k, i) => [grid[k][i], grid[k][i + 1], grid[k + 1][i], grid[k + 1][i + 1]],
    wet = (k, i) => {
      if (k < 0 || i < 0 || k > zs.length - 2 || i > n - 2) return false;
      const y = cell(k, i);
      return Math.min(...y) < -0.7 && Math.max(...y) > -6.9;
    };
  const parts = 6;
  function shore(k, i) {
    const [a, b, d, e] = cell(k, i),
      first = pos.length / 3,
      mix = (p, q, u) => p + (q - p) * u,
      flat = (u, v, [p, q, r, s] = [a, b, d, e]) => mix(mix(p, q, u), mix(r, s, u), v),
      slope = [slopes[k][i], slopes[k][i + 1], slopes[k + 1][i], slopes[k + 1][i + 1]];
    for (let v = 0; v <= parts; v++)
      for (let u = 0; u <= parts; u++) {
        // An edge next to a whole cell stays straight, to leave no crack.
        const straight =
            (!v && !wet(k - 1, i)) ||
            (v === parts && !wet(k + 1, i)) ||
            (!u && !wet(k, i - 1)) ||
            (u === parts && !wet(k, i + 1)),
          x = mix(xs[i], xs[i + 1], u / parts),
          z = mix(zs[k], zs[k + 1], v / parts);
        vertex(
          x,
          straight ? flat(u / parts, v / parts) : height(x, z),
          z,
          flat(u / parts, v / parts, slope),
        );
      }
    for (let v = 0; v < parts; v++)
      for (let u = 0; u < parts; u++) {
        const at = first + v * (parts + 1) + u;
        quad(at, at + 1, at + parts + 1, at + parts + 2);
      }
  }
  for (let k = 0; k < zs.length - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const at = k * n + i;
      if (wet(k, i)) shore(k, i);
      // Skip the sea bed.
      else if (cell(k, i).some((y) => y >= -5)) quad(at, at + 1, at + n, at + n + 1);
    }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const ground = new T.Mesh(
    geo,
    lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // Woods and houses, scattered where the slope allows it.
  let seed = 4021;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const spots = [];
  const o = new T.Object3D();
  for (let i = 0; i < 7000 && spots.length < 1700; i++) {
    const west = rand() < 0.6,
      x = west ? left + 20 - rand() * 760 : x1 - 20 + rand() * 520,
      z = west ? back + rand() * (F + 120 - back) : back + rand() * (C + 260 - back),
      y = height(x, z);
    if (y < 1.5 || y > 175 || inCity(x, z)) continue;
    if (x > left - 90 && Math.abs(z - front) < 30) continue;
    const slope = Math.hypot(height(x + 8, z) - y, height(x, z + 8) - y) / 8;
    if (slope > 1) continue;
    if (y < 16 && slope < 0.2 && rand() < 0.55) {
      const w = 9 + rand() * 7,
        d = 8 + rand() * 4,
        h = 5 + Math.floor(rand() * 3) * 3,
        turn = rand() * 0.5;
      box(x, y + h / 2 - 1, z, w, h + 2, d, [0xf0ece0, 0xe6dcc6, 0xe9e4dc][i % 3]).rotation.y =
        turn;
      box(x, y + h + 1.2, z, w + 1, 2.6, d + 1, 0xb4603f, null, roof).rotation.y = turn;
    } else spots.push([x, y, z, 7 + rand() * 7]);
  }
  const trees = new T.InstancedMesh(
    cone,
    lit(new T.MeshStandardMaterial({ roughness: 1, flatShading: true })),
    Math.max(1, spots.length),
  );
  trees.count = spots.length;
  spots.forEach(([x, y, z, h], i) => {
    o.position.set(x, y + h * 0.42, z);
    o.scale.set(h * 0.55, h, h * 0.55);
    o.rotation.y = i;
    o.updateMatrix();
    trees.setMatrixAt(i, o.matrix);
    trees.setColorAt(i, c.set([0x3f6b4a, 0x4b7a50, 0x55774a][i % 3]));
  });
  scene.add(trees);

  // The frontage road leaves through a tunnel under the mountain.
  {
    const x = left - 48;
    box(left - 18, -0.02, front, 62, 0.14, 11, 0x3b4b58);
    for (let u = left + 6; u > x; u -= 9) box(u, 0.08, front, 4, 0.035, 0.18, 0xe7eeed);
    for (const d of [-1, 1]) box(x - 14, 4, front + d * 7.4, 30, 9, 2.4, 0xa9b2b1);
    box(x - 14, 9.2, front, 30, 1.8, 18, 0xa9b2b1);
    box(x - 0.6, 4, front, 1, 9, 13, 0x0b1216);
  }
  // Lighthouse on the highest point near the end of the cape.
  {
    let best = [x1 + 60, C, 0];
    for (let z = C + 20; z < C + 250; z += 12)
      for (let x = x1 - 10; x < x1 + 420; x += 12) {
        const y = height(x, z);
        if (y > 6 && z * 1.2 + y > best[1] * 1.2 + best[2]) best = [x, z, y];
      }
    const [x, z, y] = best;
    for (let k = 0; k < 5; k++)
      box(
        x,
        y + 2 + k * 5,
        z,
        7 - k * 0.6,
        5,
        7 - k * 0.6,
        k % 2 ? 0xc92820 : 0xf0efe8,
        null,
        cylinder,
      );
    box(x, y + 25, z, 6.4, 0.7, 6.4, 0x1d3d51, null, cylinder);
    box(x, y + 27, z, 3, 3.4, 3, 0xffe9ad, null, cylinder);
    box(x, y + 29.4, z, 4.6, 1.5, 4.6, 0xc92820, null, cone);
    box(x + 9, y + 2, z, 10, 5, 7, 0xf0ece0);
    box(x + 9, y + 5.6, z, 11, 2.2, 8, 0xb4603f, null, roof);
  }
  // Planted ridge over the railway tunnel, from its mouth to the hills.
  if (corridor) {
    const [a, b] = corridor,
      mid = (a + b) / 2,
      half = (b - a) / 2 + 0.6;
    const slab = (points, z, depth) => {
      const m = new T.Mesh(
        new T.ExtrudeGeometry(new T.Shape(points.map((p) => new T.Vector2(...p))), {
          depth,
          bevelEnabled: false,
        }),
        lit(new T.MeshStandardMaterial({ color: 0x6d8a62, roughness: 1 })),
      );
      m.position.set(mid, 0, z);
      m.receiveShadow = true;
      scene.add(m);
    };
    const foot = half + 13;
    for (const d of [-1, 1])
      slab(
        [
          [d * foot, -0.2],
          [d * half, 8.6],
          [d * half, -0.2],
        ],
        C - 18.5,
        13,
      );
    slab(
      [
        [-foot, -0.2],
        [-half, 9.6],
        [half, 9.6],
        [foot, -0.2],
      ],
      back - 90,
      C - 18.3 - back + 90,
    );
  }
}
