import * as T from "three";
import { coast, ease } from "../model/coast.js";
import { noise as chance } from "../model/noise.js";
import { box } from "./kit.js";
import { lit } from "./light.js";
import { mason, oval, rect } from "./mason.js";
import { rock } from "./rocks.js";
import { scatter } from "./scatter.js";
import { scene, skyLight } from "./stage.js";

// The mainland around the terminal: a mountain on the left that joins the port with the
// city, chains of hills behind the city and a low cape with its lighthouse on the right.

// Noise from -0.7 to 0.7, with a cell for each unit, without the squares of a plainer one. With
// `wrap` it repeats every that many cells.
const ways = Array.from({ length: 16 }, (_, i) => [
  Math.cos((i * Math.PI) / 8 + 0.2),
  Math.sin((i * Math.PI) / 8 + 0.2),
]);
export function noise(x, z, wrap = 0) {
  const i = Math.floor(x),
    k = Math.floor(z),
    u = x - i,
    v = z - k,
    s = u * u * u * (u * (u * 6 - 15) + 10),
    t = v * v * v * (v * (v * 6 - 15) + 10),
    a = slope(i, k, u, v, wrap),
    b = slope(i + 1, k, u - 1, v, wrap),
    c = slope(i, k + 1, u, v - 1, wrap),
    d = slope(i + 1, k + 1, u - 1, v - 1, wrap);
  return a + (b - a) * s + (c - a) * t + (a - b - c + d) * s * t;
}
// Rise, u and v away from it, of the slope that corner p, q of the cells has. It runs hundreds of
// thousands of times on load, so neither of them makes arrays.
function slope(p, q, u, v, wrap) {
  if (wrap) {
    p = ((p % wrap) + wrap) % wrap;
    q = ((q % wrap) + wrap) % wrap;
  }
  let h = Math.imul(p, 374761393) ^ Math.imul(q, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const way = ways[(h >>> 16) & 15];
  return way[0] * u + way[1] * v;
}
// Crests and ravines, from 0 to about 1: each finer layer only shows on the crests of the one
// before, as water leaves them. The widest valleys are some 500 m apart.
function crests(x, z) {
  let [p, q] = [
      (x + 110 * noise(x / 300, z / 300 + 5)) / 470,
      (z + 110 * noise(x / 300 + 8, z / 300)) / 470,
    ],
    sum = 0,
    size = 0.56,
    left = 1;
  for (let k = 0; k < 5; k++) {
    const n = (1 - Math.min(1, 1.7 * Math.abs(noise(p, q)))) ** 1.5 * left;
    sum += n * size;
    left = Math.min(1, n * 2.1);
    size *= 0.44;
    [p, q] = [1.68 * p - 1.2 * q + 3.1, 1.2 * p + 1.68 * q + 7.7];
  }
  return sum;
}

// Detail of the ground, repeated: wide patches, tree tops and the slope of these along both axes
const soilSize = 256,
  soil = (() => {
    const field = (cells, layers) => {
        const out = new Float32Array(soilSize * soilSize);
        for (let z = 0; z < soilSize; z++)
          for (let x = 0; x < soilSize; x++) {
            let sum = 0;
            for (let k = 0, f = cells, a = 0.62; k < layers; k++, f *= 2, a *= 0.55)
              sum += a * noise((x * f) / soilSize + k * 0.37, (z * f) / soilSize, f);
            out[z * soilSize + x] = 0.5 + sum;
          }
        return out;
      },
      wide = field(3, 4),
      fine = field(13, 3),
      data = new Uint8Array(4 * soilSize * soilSize),
      at = (x, z) => fine[((z + soilSize) % soilSize) * soilSize + ((x + soilSize) % soilSize)],
      byte = (v) => Math.round(255 * Math.min(1, Math.max(0, v)));
    for (let z = 0; z < soilSize; z++)
      for (let x = 0; x < soilSize; x++)
        data.set(
          [
            byte(wide[z * soilSize + x]),
            byte(at(x, z)),
            byte(0.5 + 3 * (at(x + 1, z) - at(x - 1, z))),
            byte(0.5 + 3 * (at(x, z + 1) - at(x, z - 1))),
          ],
          4 * (z * soilSize + x),
        );
    return data;
  })();
// One of its four numbers, from 0 to 1, at u, v in repeats
const soilAt = (u, v, k) => {
  const at = (w) => Math.floor((w - Math.floor(w)) * soilSize) % soilSize;
  return soil[4 * (at(v) * soilSize + at(u)) + k] / 255;
};
// How thick the woods are, from 0 to 1, as the shader below has it. `up` is the height of the normal.
function woods(x, y, z, up) {
  const moist = 0.55 * soilAt(x / 620, z / 620, 0) + 0.45 * soilAt(x / 117 + 0.3, z / 117 + 0.3, 0),
    steep = 1 - up;
  return (
    ease(0.44, 0.54, moist) *
    ease(2, 9, y) *
    (1 - ease(170, 235, y)) *
    (1 - ease(0.32, 0.44, steep))
  );
}
export const glsl = (hex) => `vec3(${new T.Color(hex).toArray().map((v) => v.toFixed(4))})`;
// Colour of the air at the horizon, the same as that of the sky and the end of the sea
const air = "mix(mix(vec3(.10,.185,.315),vec3(.88,.94,.98),day),vec3(1.,.51,.24),warmth*.63)";
// Material of the ground: sand, meadow, woods and rock by height and slope. It vanishes in the haze
// towards the edges of `box`, [x0, z0, x1, z1]. The red of a vertex says how much beach there is.
function groundMaterial(box) {
  const map = new T.DataTexture(soil, soilSize, soilSize);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  const m = lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 })),
    lamps = m.onBeforeCompile;
  m.onBeforeCompile = (shader) => {
    lamps(shader);
    Object.assign(shader.uniforms, {
      soil: { value: map },
      reach: { value: new T.Vector4(...box) },
      day: skyLight.day,
      warmth: skyLight.warmth,
    });
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform sampler2D soil;uniform vec4 reach;uniform float day,warmth;",
      )
      .replace(
        "#include <color_fragment>",
        `vec2 at=vLampPos.xz;float high=vLampPos.y;
vec4 wide=texture2D(soil,at/620.),patchy=texture2D(soil,at/117.+.3),fine=texture2D(soil,at/31.);
float steep=1.-vLampUp,moist=.55*wide.r+.45*patchy.r;
vec3 land=mix(${glsl(0x9aa866)},${glsl(0x7f9f5a)},smoothstep(.38,.6,moist));
land=mix(land,${glsl(0xb9ae7c)},.4*smoothstep(.6,.75,patchy.g))*(.84+.32*fine.g);
float wooded=smoothstep(.44,.54,moist+.14*(fine.g-.5))*smoothstep(2.,9.,high)*(1.-smoothstep(170.,235.,high+50.*(patchy.g-.5)))*(1.-smoothstep(.32,.44,steep));
vec3 canopy=mix(${glsl(0x2c4f36)},${glsl(0x5f8450)},smoothstep(.3,.75,fine.g))*(.86+.3*patchy.g);
land=mix(land,canopy,wooded);
float strata=texture2D(soil,vec2((at.x+at.y)/330.+.05*wide.g,high/120.+.07*patchy.r)).g;
vec3 rock=mix(${glsl(0x7d7a71)},${glsl(0xb5ae9f)},smoothstep(.2,.85,strata))*(.82+.36*patchy.g);
float bare=max(smoothstep(.3,.43,steep+.2*(patchy.g-.5)+.14*(fine.g-.5)),smoothstep(215.,300.,high+90.*(patchy.g-.5)));
land=mix(land,rock,bare);
land=mix(land,mix(${glsl(0xa8946b)},${glsl(0xdfd0a4)},smoothstep(-2.7,-1.4,high))*(.93+.14*fine.g),vColor.r);
diffuseColor.rgb=land;`,
      )
      .replace(
        "#include <normal_fragment_maps>",
        `vec2 slope=(fine.ba-.5)*(.25+1.1*wooded*(1.-bare))+(patchy.ba-.5)*(.5+.9*bare);
normal=normalize(normal-mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*(1.-vColor.r));`,
      )
      .replace(
        "#include <fog_fragment>",
        `#include <fog_fragment>
vec2 rim=min(at-reach.xy,reach.zw-at);
gl_FragColor.rgb=mix(${air},gl_FragColor.rgb,smoothstep(10.,330.,rim.x)*smoothstep(10.,330.,rim.y));`,
      );
  };
  m.customProgramCacheKey = () => "ground";
  return m;
}

// The hill over the mouth of a tunnel, from tunnel.js, in the same meadow as the rest
function mound({ x, z, angle, wide, back, front, at }, material) {
  const across = 2 * Math.ceil(wide / 1.7),
    along = 30,
    pos = [],
    tone = [],
    index = [];
  for (let i = 0; i <= across; i++) {
    const u = wide * ((2 * i) / across - 1);
    for (let k = 0; k <= along; k++) {
      const v = front(u) - ((front(u) + back) * k) / along,
        y = at(u, v),
        // It is a bit uneven, but for its edges and next to the walls of the portal
        rough = 1.5 * ease(0.2, 2, y) * ease(1, 6, front(u) - v);
      pos.push(u, y + rough * noise((x + u) / 9, (z + v) / 9), v);
      tone.push(1 - ease(-0.6, 1.4, y + 1), 0, 0);
      if (!i || !k) continue;
      const n = i * (along + 1) + k,
        o = n - along - 1;
      index.push(o - 1, n - 1, o, o, n - 1, n);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, material);
  mesh.position.set(x, 0, z);
  mesh.rotation.y = angle;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// Once, from harbour(). F, S and C are the Z of the fence, the shore and the city, which goes from
// x0 to x1 and inland to `back`. `front` is the Z of the frontage road. Its road and lighthouse
// wait for flush(). `service` is serviceOf(), or null, `lawn` the green belt, [x0, z0, x1, z1], and
// `mounds` the hills of tunnel.js.
export function relief({ F, S, C, left, west: apart, x0, x1, back, front, service, lawn, mounds }) {
  const edge = coast({ F, S, C, left, west: apart });
  // There the ground is flat, just under the one that city.js draws
  const inCity = (x, z) => x > x0 && x < x1 && z < C && z > back;
  // From 0 to 1 while v goes from one number to the other
  const rise = (v, from, to) => ease(from, to, v);
  const lowest = [Math.min(x0, left) - 1050, back - 760],
    furthest = [x1 + 950, 130];
  // Around the harbour services and their road the ground is flat, and it rises softly from there. The
  // cells of the grid are up to 18 m from corner to corner, so the flat part goes that much further.
  const near = service && {
    x0: Math.min(...service.way.map((p) => p[0])) - 60,
    x1: Math.max(service.box[2], ...service.way.map((p) => p[0])) + 60,
    z1: service.box[3] + 60,
  };
  function cut(x, z) {
    if (!near || x < near.x0 || x > near.x1 || z > near.z1 || z < front) return 1e3;
    const [a, b, c, d] = service.box;
    // The first stretch of the road goes along the yard.
    let far = Math.hypot(
      Math.max(Math.min(a, service.round[0]) - x, 0, x - c),
      Math.max(b - z, 0, z - d),
    );
    for (const [u, v] of service.way) far = Math.min(far, Math.hypot(u - x, v - z));
    return far;
  }
  function height(x, z) {
    const wild = natural(x, z),
      far = cut(x, z),
      y = far > 54 ? wild : -0.3 + (wild + 0.3) * ease(24, 54, far);
    if (!service || x > left - 40) return y;
    // The water in front of their wharf is deep enough for the tugs.
    const [, north, edge] = service.box;
    return y + (Math.min(y, -7) - y) * ease(edge - 14, edge - 3, x) * ease(north - 30, north, z);
  }
  // What bends the shores, in metres, and metres inland of the one to the west
  const wave = (x, z) => 34 * noise(x / 110, z / 110) + 12 * noise(x / 37, z / 37),
    ashore = (x, z, by = wave(x, z)) =>
      edge(z) - x + by * Math.max(ease(F + 50, F + 190, z), ease(S - 50, S - 190, z));
  // Height of the ground in metres. The sea bed is at -7, the water at -2.6 and the quay at 0.
  function natural(x, z) {
    if (inCity(x, z)) return -0.6;
    const by = wave(x, z);
    // Metres inland of each shore.
    const west = ashore(x, z, by),
      east = z > C + 300 ? -99 : x - x1 - Math.max(0, z - C) * 1.15 + 30 + (z > C ? by : 0),
      rear = back - z,
      end = x1 + 780 + 3 * by,
      land = Math.min(
        end - x,
        Math.max(west, east, rear, z < C && (x < x0 || x > x1) ? Math.min(west + 1e3, 40) : -99),
      );
    if (land < -14) return -7;
    const town = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(back - z, 0, z - C)),
      mountain = z < C ? Math.max(0, x0 - x) + Math.max(0, C - 60 - z) * 0.2 : west,
      eastness = ease(x1 - 250, x1 + 250, x),
      // Every chain goes down before the ground ends.
      last = rise(x - lowest[0], 60, 420) * rise(z - lowest[1], 40, 260) * ease(0, 420, end - x);
    let y = 0;
    if (land > 0) {
      const crest = crests(x, z),
        soft = 0.5 + noise(x / 150 + 4, z / 150) + 0.4 * noise(x / 60, z / 60 + 9),
        // Some parts of a chain are higher than others.
        swell = 0.62 + 1.1 * Math.max(0, 0.35 + noise(x / 640 + 1.4, z / 900)),
        peak = 255 * rise(mountain, 30, 640) * (0.42 * soft + 0.66 * crest) * rise(town, 15, 260),
        foothills = 64 * rise(rear, 0, 210) * soft * (1 - 0.4 * eastness),
        chain = (0.9 - 0.5 * eastness) * rise(rear, 110, 520) * (36 * soft + 205 * crest * swell),
        cape =
          80 *
          rise(z < C ? x - x1 : east, 25, 260) *
          (0.3 * soft + 0.75 * crest) *
          rise(town, 10, 150);
      y =
        Math.max(peak, Math.max(foothills, chain) + 0.25 * Math.min(foothills, chain), cape) * last;
    }
    y = -7 + 7 * ease(-14, 10, land) + y * ease(0, 34, land);
    // Under the port platform and along the frontage road the ground stays flat.
    if (x > left - 6 && z > S - 6) y = Math.min(y, -0.5);
    if (x > left - 76 && Math.abs(z - front) < 24) y = Math.min(y, -0.25);
    return y;
  }
  // Cuts of the grid from a to b, every `fine` metres between f0 and f1 and every `coarse` outside
  const lines = (a, b, coarse, fine, f0, f1) => {
    const out = [];
    for (let v = a; v < b; v += v >= f0 && v < f1 ? fine : coarse) out.push(v);
    out.push(b);
    return out;
  };
  // The ground of a longer terminal has wider cells, so that it costs about the same.
  const cells = Math.max(22, (furthest[0] - lowest[0]) / 190),
    xs = lines(lowest[0], furthest[0], cells, 12, near ? near.x0 : left - 170, left + 45),
    zs = lines(lowest[1], furthest[1], 21, 14, S - 40, near ? near.z1 : F + 60);
  const geo = new T.BufferGeometry(),
    pos = [],
    normals = [],
    tone = [],
    index = [];
  const grid = zs.map((z) => xs.map((x) => height(x, z)));
  // Behind the city there is no beach.
  const inland = (x, z) => z < C - 60 && x < x1 + 300;
  // Adds a point, with its slope along both axes and how much beach there is
  function vertex(x, y, z, dx, dz) {
    const l = Math.hypot(dx, 1, dz),
      n = noise(x / 45 + 9, z / 45);
    pos.push(x, y, z);
    normals.push(-dx / l, 1 / l, -dz / l);
    // By the port the beach is narrow.
    const near = x < left + 60 ? 1.4 + 3 * ease(14, 34, ashore(x, z)) : 0,
      dry = y + 1.6 * n + near + (inland(x, z) ? 4 : 0);
    tone.push(1 - ease(0.2, 2.6, dry), 0, 0);
  }
  const slopes = zs.map((_, k) =>
    xs.map((_, i) => {
      const [a, b, c, d] = [
        Math.max(i - 1, 0),
        Math.min(i + 1, xs.length - 1),
        Math.max(k - 1, 0),
        Math.min(k + 1, zs.length - 1),
      ];
      return [
        (grid[k][b] - grid[k][a]) / (xs[b] - xs[a]),
        (grid[d][i] - grid[c][i]) / (zs[d] - zs[c]),
      ];
    }),
  );
  zs.forEach((z, k) => {
    xs.forEach((x, i) => {
      vertex(x, grid[k][i], z, ...slopes[k][i]);
    });
  });
  const n = xs.length,
    // Two triangles that face up: a and b are points of one row, d and e those of the next
    quad = (a, b, d, e) => index.push(a, d, b, b, d, e);
  // Cells that the water reaches. They are cut in small ones, so that the shore is a curve and
  // not a saw.
  const cell = (k, i) => [grid[k][i], grid[k][i + 1], grid[k + 1][i], grid[k + 1][i + 1]],
    // Whether the shore crosses a cell: it has a corner under the flat land and another over the
    // sea bed. Outside the grid it is false.
    wet = (k, i) => {
      if (k < 0 || i < 0 || k > zs.length - 2 || i > n - 2) return false;
      const y = cell(k, i);
      return Math.min(...y) < -0.7 && Math.max(...y) > -6.9;
    };
  const parts = 5,
    // Whether the shore of a place has rocks: from the port to a bit past the harbour
    // services. Under the green belt they would come out of the grass, and in the yard of the tugs
    // out of the paving.
    paved = service ? [service.box, service.mole] : [],
    rocky = (x, z) =>
      x < left + 45 &&
      z > S - 12 &&
      z < (service ? service.box[3] : F + 200) + 90 &&
      !(x > lawn[0] + 3 && z > lawn[1] + 3 && z < lawn[3]) &&
      !paved.some((b) => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
  // Adds one of those cells, cut into 5 x 5 with points of its own, and the rocks by the water
  function shore(k, i) {
    const [a, b, d, e] = cell(k, i),
      first = pos.length / 3,
      up = [],
      // From p to q as u goes from 0 to 1
      mix = (p, q, u) => p + (q - p) * u,
      // The same between the heights of the four corners
      flat = (u, v) => mix(mix(a, b, u), mix(d, e, u), v);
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
        up.push(straight ? flat(u / parts, v / parts) : height(x, z));
        vertex(
          x,
          up.at(-1),
          z,
          (height(x + 4, z) - height(x - 4, z)) / 8,
          (height(x, z + 4) - height(x, z - 4)) / 8,
        );
      }
    for (let v = 0; v < parts; v++)
      for (let u = 0; u < parts; u++) {
        const n = v * (parts + 1) + u,
          at = first + n,
          corners = [n, n + 1, n + parts + 1, n + parts + 2].map((c) => up[c]),
          x = mix(xs[i], xs[i + 1], (u + 0.5) / parts),
          z = mix(zs[k], zs[k + 1], (v + 0.5) / parts);
        quad(at, at + 1, at + parts + 1, at + parts + 2);
        if (Math.min(...corners) > -2.6 || Math.max(...corners) < -2.6 || !rocky(x, z)) continue;
        const size = chance("orilla", i, k, u, v);
        if (size > 0.08) rock(x, -2.4 + 0.5 * size, z, 2 + 2.8 * size);
      }
  }
  for (let k = 0; k < zs.length - 1; k++)
    for (let i = 0; i < n - 1; i++) {
      const at = k * n + i;
      if (wet(k, i)) shore(k, i);
      // Neither the sea bed nor what the city covers is ever seen.
      else if (
        cell(k, i).some((y) => y >= -5) &&
        !(inCity(xs[i], zs[k]) && inCity(xs[i + 1], zs[k + 1]))
      )
        quad(at, at + 1, at + n, at + n + 1);
    }
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
  geo.setIndex(index);
  const ground = new T.Mesh(geo, groundMaterial([...lowest, ...furthest]));
  ground.receiveShadow = true;
  scene.add(ground);
  // The green belt of the port wears the same meadow as the hills.
  const [a, b, c, d] = lawn,
    belt = new T.PlaneGeometry(c - a, d - b).rotateX(-Math.PI / 2);
  belt.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(12), 3));
  const meadow = new T.Mesh(belt, ground.material);
  meadow.position.set((a + c) / 2, -0.03, (b + d) / 2);
  meadow.receiveShadow = true;
  scene.add(meadow);
  for (const h of mounds) scene.add(mound(h, ground.material));

  // Woods and houses, scattered where the slope allows it.
  let seed = 4021;
  // As the one of harbour.js, with its own seed: a change in the woods leaves the rest as it was
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const hills = new T.Group(),
    m = mason(hills),
    wild = scatter(hills, false),
    most = 3200;
  scene.add(hills);
  for (let i = 0, trees = 0; i < 16000 && trees < most; i++) {
    const west = rand() < 0.62,
      x = west ? left + 20 - rand() ** 1.3 * 760 : x0 - 60 + rand() * (x1 - x0 + 560),
      z = west ? back + rand() * (F + 120 - back) : back + 30 - rand() * 330,
      place =
        west || rand() < 0.75 ? [x, z] : [x1 - 20 + rand() * 520, back + rand() * (C + 260 - back)],
      y = height(...place);
    if (y < 1.5 || y > 215 || inCity(...place)) continue;
    if (place[0] > left - 90 && Math.abs(place[1] - front) < 30) continue;
    const [u, v] = place,
      slope = Math.hypot(height(u + 8, v) - y, height(u, v + 8) - y) / 8,
      up = 1 / Math.hypot(slope, 1);
    if (y < 34 && slope < 0.3 && rand() < 0.3) house(u, y, v);
    else if (rand() < 0.08 + woods(u, y, v, up)) {
      trees++;
      const fir = rand() < 0.25 + y / 160;
      wild.put(
        fir ? "fir" : "bush",
        u,
        y - 0.8,
        v,
        fir ? 8 + rand() * 7 : 5 + rand() * 6,
        (fir ? [0x3c6343, 0x46704a, 0x35593f] : [0x57804a, 0x4a7547, 0x6d8c4e])[i % 3],
      );
    }
  }
  // House on a slope, on a base that reaches the ground on every side
  function house(x, y, z) {
    const w = 8 + rand() * 7,
      d = 7.5 + rand() * 3,
      h = 3.2 + Math.floor(rand() * 2) * 3.1,
      color = [0xf4efe2, 0xe9d9bd, 0xe3c39d, 0xf0ece4, 0xd9b08e][Math.floor(rand() * 5)],
      tiles = [0xb4603f, 0xa9573a, 0xbf7350][Math.floor(rand() * 3)];
    m.at(x, z, rand() * 1.2 - 0.6, () => {
      m.prism(rect(w, d), y - 4, y + 0.3, { color: 0xb8ad98, cap: null });
      m.prism(rect(w, d), y + 0.3, y + h, {
        style: "flats",
        color,
        bay: 3.4,
        floor: 3.1,
        cap: null,
      });
      if (rand() < 0.5) m.gable(0, y + h, 0, w + 1, 2.4, d + 1.2, tiles, color);
      else
        m.prism(rect(w + 1.2, d + 1.2), y + h, y + h + 2.4, {
          to: rect(w - d + 1, 0.1),
          color: tiles,
          style: "roof",
          bay: 3,
          floor: 3,
          cap: null,
        });
    });
    wild.put("bush", x + w * 0.8, y - 0.6, z + rand() * 6 - 3, 4 + rand() * 3, 0x5f8a4c);
  }
  turbines();
  // Wind turbines along the highest ground of the far chain
  function turbines() {
    const wide = x1 - x0;
    for (let i = 0; i < 7; i++) {
      const x = x0 + wide * (0.34 + 0.09 * i);
      let best = [0, 0];
      for (let z = back - 240; z > back - 470; z -= 15) {
        const y = height(x, z);
        if (y > best[0]) best = [y, z];
      }
      const [y, z] = best,
        hub = y + 50;
      if (y < 60) continue;
      m.prism(oval(3.4, 3.4, 8, x, z), y - 5, hub, {
        to: oval(2, 2, 8, x, z),
        color: 0xf3f5f4,
        smooth: true,
      });
      m.block(x, hub - 1, z + 0.6, 2.6, 2.8, 7, 0xf3f5f4);
      m.block(x, hub + 1.8, z - 1, 0.7, 0.7, 0.7, 0xe0301e, { shine: [1.8, 1.8] });
      for (let k = 0; k < 3; k++) {
        const a = i * 0.7 + (k * 2 * Math.PI) / 3;
        m.rod(
          [x, hub + 0.4, z + 4.6],
          [x + Math.cos(a) * 27, hub + 0.4 + Math.sin(a) * 27, z + 4.6],
          0.95,
          0xf3f5f4,
          { n: 3, thin: 0.15 },
        );
      }
    }
  }

  // The frontage road, up to its tunnel under the mountain
  box(left - 18, -0.02, front, 62, 0.14, 11, 0x3b4b58);
  for (let u = left + 6; u > left - 48; u -= 9) box(u, 0.08, front, 4, 0.035, 0.18, 0xe7eeed);
  // Lighthouse near the end of the cape, on ground over 6 m. Far out counts more than high.
  {
    let best = [x1 + 60, C, 0];
    for (let z = C + 20; z < C + 250; z += 12)
      for (let x = x1 - 10; x < x1 + 420; x += 12) {
        const y = height(x, z);
        if (y > 6 && z * 1.2 + y > best[1] * 1.2 + best[2]) best = [x, z, y];
      }
    const [x, z, y] = best;
    for (let k = 0; k < 5; k++)
      m.prism(oval(7 - k * 0.6, 7 - k * 0.6, 12, x, z), y - 1 + k * 5, y + 4 + k * 5, {
        to: oval(6.4 - k * 0.6, 6.4 - k * 0.6, 12, x, z),
        color: k % 2 ? 0xc92820 : 0xf0efe8,
        smooth: true,
        cap: null,
        shine: [0.2, 0.2],
      });
    m.prism(oval(6.6, 6.6, 12, x, z), y + 24, y + 24.8, { color: 0x1d3d51 });
    m.prism(oval(3, 3, 10, x, z), y + 24.8, y + 28, { color: 0xffe9ad, cap: null, shine: [2, 2] });
    m.prism(oval(4.6, 4.6, 10, x, z), y + 28, y + 30, {
      to: oval(0.2, 0.2, 10, x, z),
      color: 0xc92820,
    });
    m.block(x + 9, y - 2, z, 10, 6, 7, 0xf0ece0, { style: "flats" });
    m.gable(x + 9, y + 4, z, 11, 2.2, 8, 0xb4603f);
  }
  m.close();
  wild.close();
}

// The furthest ranges, blue with distance: three chains around the north that go down to the sea on
// both sides. They hang from the sky, which follows the camera, so they never get nearer.
export function ranges(sky, uniforms = skyLight) {
  const pos = [],
    normal = [],
    depth = [],
    index = [],
    turns = 210,
    from = -2.35, // radians from the north, to the west
    to = 1.45;
  for (const [k, { low, high, scale }] of [
    { low: 0.03, high: 0.1, scale: 4.2 },
    { low: 0.018, high: 0.07, scale: 6 },
    { low: 0.008, high: 0.042, scale: 9 },
  ].entries()) {
    // Slope of the skyline seen from the camera, as height by distance
    const skyline = (a) => {
        const sides = ease(from, from + 0.7, a) * ease(to, to - 0.85, a);
        let [sum, size, f] = [0, 0.6, scale];
        for (let i = 0; i < 6; i++, f *= 2.1, size *= 0.5)
          sum += size * (1 - Math.min(1, 2 * Math.abs(noise(a * f + 31 * k, i * 5.3 + k)))) ** 1.4;
        return sides * (low + high * sum);
      },
      // Two rows below the horizon, for a camera that looks from above, and the rest up to the crest
      rows = 7,
      first = pos.length / 3;
    for (let i = 0; i <= turns; i++) {
      const a = from + ((to - from) * i) / turns,
        crest = skyline(a),
        sides = ease(from, from + 0.7, a) * ease(to, to - 0.85, a);
      for (let r = 0; r <= rows; r++) {
        // The spurs that come down from the crest wander to one side.
        const v = Math.max(0, (r - 2) / (rows - 2)),
          wander = v < 1 ? 0.5 * noise(a * scale * 7 + v * 2, v * 3 + k) : 0,
          y = r < 2 ? -0.09 * (2 - r) * sides : crest * v * (0.82 + 0.18 * v) * (1 + wander),
          lean =
            Math.min(1, 2 * v) *
            (noise(a * scale * 5 + (1 - v) * 1.6, v * 1.7 + 9 * k) +
              0.6 * noise(a * scale * 13, v * 4));
        pos.push(Math.sin(a), y - 0.002, -Math.cos(a));
        normal.push(Math.cos(a) * lean * 2.2, 0.55, Math.sin(a) * lean * 2.2);
        // How far it is and how much shows through the haze
        depth.push(k / 2, sides * (v ? 0.4 + 0.6 * v : 0.05 * r));
      }
      if (i)
        for (let r = 0; r < rows; r++) {
          const p = first + (i - 1) * (rows + 1) + r,
            q = p + rows + 1;
          index.push(p, q, q + 1, p, q + 1, p + 1);
        }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setAttribute("depth", new T.Float32BufferAttribute(depth, 2));
  g.setIndex(index);
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      vertexShader: `attribute vec2 depth;varying vec2 vDepth;varying vec3 vWay;
void main(){vDepth=depth;vWay=normal;vec4 p=projectionMatrix*modelViewMatrix*vec4(position*100.,1.);
// Just before the sky, and each range before the one behind it
gl_Position=vec4(p.xy,p.w*(.99999-.000003*depth.x),p.w);}`,
      fragmentShader: `uniform float day,warmth;uniform vec3 sunlight;varying vec2 vDepth;varying vec3 vWay;
void main(){vec3 air=${air};
float lit=.5+.5*dot(normalize(vWay),normalize(sunlight+vec3(0.,.25,0.)));
vec3 c=mix(mix(vec3(.60,.72,.82),vec3(.44,.58,.63),vDepth.x),vec3(.79,.86,.90),lit*.75);
c=mix(vec3(.055,.10,.18)-.015*vDepth.x,c,day);
c=mix(c,vec3(.40,.33,.42),warmth*.7);
gl_FragColor=vec4(mix(air,c,(.36+.42*vDepth.x)*vDepth.y),1.);}`,
    }),
  );
  m.renderOrder = 0.5;
  m.frustumCulled = false;
  m.raycast = () => {};
  sky.add(m);
}
