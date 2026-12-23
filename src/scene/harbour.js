import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { t } from "../i18n/index.js";
import { addLight } from "./light.js";
import { depot, gardens, groves, plot, shoreside, verge } from "./precinct.js";
import { relief } from "./relief.js";
import { label } from "./signage.js";
// Everything outside the terminal. Positions follow the plot, so the avenue, the
// bridge and the city line up with the gate for any terminal size.
export function harbour({
  G,
  scene,
  box,
  beam,
  flush,
  cylinder,
  lamps,
  skyLight,
  sign,
  arrow,
  surface,
  strip,
  windows,
  software,
  real,
}) {
  let seed = 762;
  const rand = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ivory = 0xe6e6db,
    navy = 0x1d3d51,
    teal = 0x248285,
    grey = 0x697882,
    verm = 0xda502c,
    asphalt = 0x3b4b58,
    grass = 0x78946b;
  // Coastal sky
  const sky = new T.Mesh(
    new T.SphereGeometry(G.span * 0.82, 48, 20),
    new T.ShaderMaterial({
      uniforms: skyLight,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: `uniform float day,warmth;uniform vec3 sunlight;varying vec3 dir;
 float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.545);}
 float n(vec2 p){vec2 b=floor(p),f=smoothstep(0.,1.,fract(p));return mix(mix(hash(b),hash(b+vec2(1,0)),f.x),mix(hash(b+vec2(0,1)),hash(b+1.),f.x),f.y);}
 void main(){vec3 v=normalize(dir);float h=max(0.,v.y);vec3 c=mix(vec3(.88,.94,.98),vec3(.15,.50,.82),pow(smoothstep(0.,.48,h),.33));
 vec2 uv=v.xz/max(h,.025)*1.6;float f=.53*n(uv)+.27*n(uv*2.7)+.13*n(uv*5.)+.07*n(uv*13.);
 c=mix(c,vec3(1.,.975,.91),.8*smoothstep(.47,.78,f)*smoothstep(.035,.2,h));
 c+=vec3(.3,.18,.07)*pow(max(0.,dot(v,sunlight)),15.);
 c=mix(vec3(.09,.16,.25)*exp(-h*3.)+vec3(.01,.025,.065),c,day);
 c=mix(c,vec3(1.,.51,.24),warmth*.63*exp(-h*4.));
 c+=vec3(.9,.65,.33)*pow(max(0.,dot(v,sunlight)),380.)*day;
 gl_FragColor=vec4(c,1.);}`,
    }),
  );
  sky.renderOrder = -2;
  scene.add(sky);
  const gx = G.gate.x,
    F = G.gate.fence,
    S = G.shore,
    C = G.city,
    side = G.side ? 45 : 0,
    left = -G.half - 14,
    right = G.half + 14 + side,
    corridor = G.gate.width / 2 + 12;
  const near = (x, m = 0) => Math.abs(x - gx) < corridor + m;
  const { rail } = G,
    trackX = rail ? [Math.min(...rail.lineX) - 5, Math.max(...rail.lineX) + 5] : null;
  const onTrack = (x, m = 0) => trackX && x > trackX[0] - m && x < trackX[1] + m;
  function tree(x, z, h = 5 + rand() * 3) {
    box(x, h * 0.25, z, 0.35, h * 0.5, 0.35, 0x665145, null, cylinder);
    const c = [0x3c7259, 0x2f6a4f, 0x688249][Math.floor(rand() * 3)];
    box(x, h * 0.72, z, h * 0.62, h * 0.8, h * 0.62, c, null, foliage).rotation.y = rand() * 3;
  }
  // Double street lamp with its light pool.
  function lamp(x, z, d, h = 9) {
    box(x, h / 2, z, 0.2, h, 0.2, grey, null, cylinder);
    box(x - d * 1.4, h, z, 2.8, 0.14, 0.2, grey);
    box(x - d * 2.6, h - 0.14, z, 1.1, 0.2, 0.5, lamps);
    addLight(x - d * 3, z, 27, true, 0.95, [x - d * 2.6, h - 0.14, z]);
  }

  // Green belt between the fence and the shore, with a rubble edge.
  box((left + right) / 2, -2.03, (F + S) / 2, right - left, 4, F - S, grass);
  const stones = [0x69767a, 0x899193, 0x6b7780, 0xa6a6a0];
  const rubble = (x, z) => {
    const u = 3 + rand() * 2.6;
    box(
      x,
      -0.9 + rand() * 0.9,
      z,
      u,
      u * 0.8,
      u,
      stones[Math.floor(rand() * 4)],
      null,
      foliage,
    ).rotation.set(rand(), rand(), rand());
  };
  for (let x = left; x < right; x += 3.4) if (Math.abs(x - gx) > 13 && !onTrack(x)) rubble(x, S);
  // Up to where the quay begins on each side, or its first bollards when it is the main one
  const [west, east] = [G.line[0][1], G.line.at(-1)[1]].map((z) => z || -40);
  for (let z = S; z < -40; z += 3.4) {
    if (z > F + 40 && z < west) rubble(left + 14, z);
    if (z < east) rubble(right - (z > F ? 14 + side : 0), z);
  }

  // Avenue from the bridge to the gate, crossed by the frontage road.
  const top = G.gate.portal - 124,
    front = F - 86;
  box(gx, -0.01, (top + S) / 2, 20, 0.14, top - S, asphalt);
  const lines = (z0, z1) => {
    if (z1 - z0 < 6) return;
    for (const d of [-1, 1]) strip(gx + d * 9.2, (z0 + z1) / 2, 0.2, z1 - z0);
    for (const d of [-0.35, 0.35]) strip(gx + d, (z0 + z1) / 2, 0.18, z1 - z0, 0xf0c245);
  };
  const cross = front;
  lines(S, cross - 8);
  lines(cross + 8, top);
  for (const d of [-1, 1]) {
    // The frontage road stops at the avenue: its lines never enter the crossing.
    const a = d < 0 ? left + 10 : gx + 10,
      b = d < 0 ? gx - 10 : right - 10,
      z = front;
    if (b - a < 30) continue;
    box((a + b) / 2, 0, z, b - a, 0.1, 11, asphalt);
    for (const e of [-1, 1]) strip((a + b) / 2, z + e * 4.9, b - a - 8, 0.18);
    for (let x = a + 12; x < b - 10; x += 9) if (!onTrack(x, 4)) strip(x, z, 4, 0.18);
    // Stop lines at the level crossing
    if (rail && rail.dir === d)
      for (const e of [0, 1]) strip(trackX[e] + (e ? 3 : -3), z + (e ? 2.5 : -2.5), 0.5, 4.6);
    strip(gx + d * 13, z + d * 2.5, 0.5, 4.6);
    for (let x = a + 16; x < b - 8; x += 34) if (!onTrack(x, 3)) lamp(x, z - 8, 0);
    // Logistics plots along the frontage road.
    let i = 0;
    for (let x = d < 0 ? b - 48 : a + 48; x > a + 28 && x < b - 28; x += d * 66, i++) {
      if (near(x, 28) || onTrack(x, 34)) continue;
      const w = 54,
        depth = 38,
        y = z + 39;
      box(x, -0.02, y - 5, w + 8, 0.12, depth + 22, 0xa3adae);
      depot(i, x, y, w, depth, lamps);
      addLight(x, y - depth / 2 - 6, 30, false, 0.7);
    }
  }
  // Plots on the shore side of the same road.
  {
    let i = 0;
    for (const d of [1, -1])
      for (let x = gx + d * 66; x > left + 34 && x < right - 34; x += d * 70, i++)
        if (!onTrack(x, 34)) shoreside(i, x, (S + front) / 2 + 2);
  }
  for (let z = S + 12; z < top - 4; z += 30) {
    if (Math.abs(z - cross) < 12) continue;
    for (const d of [-1, 1]) lamp(gx + d * 11.5, z, d);
  }
  for (let z = S + 16; z < F - 8; z += 10.5)
    for (const d of [-1, 1]) {
      if (Math.abs(z - cross) < 13) continue;
      if (z > top - 10) continue;
      tree(gx + d * 17, z);
      if (z < front - 14 && z < S + 6) tree(gx + d * 25, z + 5);
    }
  for (let x = left + 12; x < right - 8; x += 13)
    if (!near(x) && !onTrack(x, 8)) {
      tree(x + rand() * 4, F - 8 - rand() * 6);
      tree(x + rand() * 5, S + 9 + rand() * 8);
    }
  // Overhead signs on a portal whose legs stand clear of the road, one for each way: the trucks
  // that arrive (1) and the ones that leave (-1).
  function overhead(z, signs) {
    for (const u of [-12.6, 12.6]) box(gx + u, 3.9, z, 0.4, 7.8, 0.4, grey);
    box(gx, 7.7, z, 25.6, 0.4, 0.4, grey);
    for (const [d, text, sub] of signs) {
      const x = gx - d * 5,
        width = 9.4;
      for (const u of [-3.6, 3.6]) box(x + u, 8.2, z - d * 0.14, 0.2, 3.9, 0.24, grey);
      const blue = { back: 0x0b5aa5, accent: 0x0b5aa5, turn: d > 0 ? Math.PI : 0 };
      label(text, d > 0 ? "anchor" : "truck", x, 8.8, z - d * 0.3, width, 1.6, blue);
      label(sub, d > 0 ? "truck" : "anchor", x, 6.95, z - d * 0.3, width, 1.4, {
        ...blue,
        back: 0x123752,
      });
      for (const u of [-3.6, 3.6]) box(x + u, 10.1, z - d * 0.5, 0.12, 0.12, 0.9, grey);
      box(x, 10.15, z - d * 0.9, 8, 0.14, 0.3, lamps);
    }
  }
  overhead(S + 24, [
    [1, t("TERMINAL DE CONTENEDORES"), `${Math.round((G.gate.portal - S - 24) / 10) * 10} m`],
  ]);
  overhead(top - 10, [
    [
      1,
      G.gate.lanes > 1
        ? t("ENTRADA · {n} CARRILES", { n: G.gate.lanes })
        : t("ENTRADA · {n} CARRIL", { n: G.gate.lanes }),
      t("Prepare la documentación"),
    ],
    [-1, t("CIUDAD · AUTOVÍA"), t("Gracias por su visita")],
  ]);
  const disc = (x, z, turn, text) => {
    box(x, 1.4, z, 0.12, 2.8, 0.12, grey, null, cylinder);
    const s = box(x, 3, z, 1.5, 0.1, 1.5, 0xd22f2f, null, cylinder);
    s.rotation.x = Math.PI / 2;
    sign(text, x, 3, z + (turn ? -0.09 : 0.09), 0.95, 0.7, 0xffffff, 0x111111, turn);
  };
  disc(gx - 10.4, S + 48, Math.PI, "50");
  disc(gx - 10.4, top - 40, Math.PI, "20");
  disc(gx + 10.4, top - 56, 0, "50");
  for (const [d, z] of [
    [1, S + 60],
    [1, top - 22],
    [-1, top - 30],
    [-1, S + 40],
  ])
    if (Math.abs(z - cross) > 12) arrow(gx - d * 4.4, z, d > 0 ? 0 : Math.PI);

  groves(gx, G.gate.width / 2, G.gate.portal, F, front);

  // Service belt between the yard and the fence, repeated along the free width.
  const belt = (d) => {
    const edge = G.inland(d) - 3;
    return [(edge + F + 8) / 2, edge - F - 8];
  };
  const office = G.gate.width / 2 + 72;
  let slot = 0;
  for (const d of [-1, 1]) {
    const [mz, depth] = belt(d),
      a = mz - depth / 2,
      b = mz + depth / 2;
    let end = G.gate.width / 2 + 3;
    if (depth < 24) continue;
    if (G.offices.includes(d)) {
      gardens(gx + d * (G.gate.width / 2 + 38), G.gate.portal + 29, b);
      end = office - 3;
    }
    for (let x = gx + d * (office + 38); Math.abs(x) + 36 < G.half; x += d * 76, slot++) {
      if (rail && onTrack(x, rail.radius[0] + 34)) break;
      plot(slot, x, a, b);
      end = Math.abs(x - gx) + 35;
      for (const u of [-24, 24]) {
        box(x + u, 7, mz, 0.3, 14, 0.3, grey, null, cylinder);
        box(x + u, 14, mz, 2.4, 0.3, 0.7, lamps);
        addLight(x + u, mz, 52, false, 0.85, [x + u, 14, mz]);
      }
    }
    // Up to the fence or the railway curve.
    const limit =
      rail?.dir === d ? d * (trackX[d < 0 ? 1 : 0] - gx) - 3 : d * (d * G.half - gx) - 3;
    verge(
      ...[gx + d * (end + 3), gx + d * limit].sort((p, q) => p - q),
      a,
      end + 3 < limit ? b : a,
    );
  }

  // Cable-stayed bridge from the shore to the city.
  const zb = (S + C) / 2,
    L = S - C + 8;
  box(gx, -0.87, zb, 22, 1.74, L, grey);
  box(gx, 0.03, zb, 20, 0.07, L, asphalt);
  for (const d of [-0.35, 0.35]) strip(gx + d, zb, 0.18, L, 0xf0c245);
  for (const d of [-1, 1]) {
    const x = gx + d * 10.4;
    box(x, 0.58, zb, 0.62, 1, L, ivory);
    box(x, 1.36, zb, 0.14, 0.12, L, navy);
    strip(gx + d * 9.2, zb, 0.2, L);
    for (let z = S - 14; z > C + 6; z -= 26) lamp(gx + d * 10.9, z, d, 8.5);
    for (const z of [S - 75, C + 75]) {
      box(x, -2, z, 7, 5, 9, grey);
      beam([x, 0, z], [gx + d * 3, 53, z], 2.65, ivory);
      box(gx + d * 3, 53.3, z, 1.22, 1.4, 1.22, verm);
      for (const end of [-1, 1])
        for (let k = 1; k <= 8; k++) {
          const y = 29 + k * 2.8;
          beam([gx + d * (10.4 - (7.4 * y) / 53), y, z], [x, 1.1, z + end * k * 7.6], 0.25, ivory);
        }
    }
  }
  for (const z of [S - 75, C + 75]) box(gx, 27, z, 15.2, 1.8, 2.8, ivory);

  // City: promenade, street grid and buildings merged by facade.
  const wide = Math.max(1500, G.plan.quay * 1.9),
    deep = 430,
    cx = gx * 0.4,
    x0 = cx - wide / 2;
  box(cx, -2.1, C - deep / 2, wide, 4.2, deep, 0x8b9a90);
  for (let x = x0; x < x0 + wide; x += 9)
    if (Math.abs(x - gx) > 12 && !onTrack(x) && x > left - 70) rubble(x, C);
  const block = 62,
    street = 14,
    rowDepth = 50;
  const cols = [];
  for (const d of [-1, 1])
    for (let k = 0; ; k++) {
      const x = gx + d * (12 + block / 2 + 2 + k * (block + street));
      if (Math.abs(x - cx) > wide / 2 - block / 2 - 4) break;
      cols.push([x, d]);
    }
  box(gx, 0.03, C - deep / 2, 20, 0.08, deep, asphalt);
  for (const [x, d] of cols)
    box(x + d * (block / 2 + street / 2), 0.02, C - 204, street - 4, 0.06, 384, asphalt);
  const rowsZ = Array.from({ length: 6 }, (_, k) => C - 44 - k * (rowDepth + street));
  // Streets end at the outermost ones, and beyond there is grass.
  const outer = cols.map(([x]) => x),
    lo = Math.min(...outer) - block / 2 - street + 2,
    hi = Math.max(...outer) + block / 2 + street - 2;
  for (const [a, b] of [
    [x0, lo],
    [hi, x0 + wide],
  ]) {
    box((a + b) / 2, 0.02, C - 214, b - a, 0.08, 404, grass);
    for (let z = C - 20; z > C - 400; z -= 9 + rand() * 9)
      if (!onTrack((a + b) / 2, 20)) tree(a + 4 + rand() * (b - a - 8), z, 5 + rand() * 5);
  }
  // The last street has only the hills behind.
  for (const [k, z] of [...rowsZ, rowsZ.at(-1) - rowDepth - street].entries()) {
    // The seafront street stops on both sides of the railway tunnel.
    const cut = k === 0 && rail ? trackX : [cx, cx];
    for (const [a, b] of [
      [lo, cut[0]],
      [cut[1], hi],
    ])
      box((a + b) / 2, 0.015, z + rowDepth / 2 + street / 2, b - a, 0.06, street - 4, asphalt);
    for (let x = lo + 20; x < hi - 10; x += software ? 76 : 38) {
      if (Math.abs(x - gx) < 12 || (k === 0 && onTrack(x, 3))) continue;
      box(x, 3.6, z + rowDepth / 2 + 3, 0.16, 7.2, 0.16, grey);
      box(x, 7.2, z + rowDepth / 2 + 3.6, 0.8, 0.3, 1.6, lamps);
      addLight(x, z + rowDepth / 2 + 7, 30, true, 0.8, [x, 7.2, z + rowDepth / 2 + 3.6]);
    }
  }
  for (let x = x0 + 14; x < x0 + wide - 10; x += 12)
    if (Math.abs(x - gx) > 16 && !onTrack(x, 3)) tree(x, C - 8, 6 + rand() * 3);
  box(cx, 0.02, C - 416, wide - 20, 0.08, 26, grass);
  for (let x = x0 + 16; x < x0 + wide - 16; x += 8 + rand() * 9)
    if (Math.abs(x - gx) > 14 && !onTrack(x, 14)) tree(x, C - 408 - rand() * 16, 6 + rand() * 4);
  const parts = [[], []];
  // The towers stand on the side of the railway and the landmarks on the other one.
  const open = trackX && trackX[0] > gx ? -1 : 1,
    centre = gx - open * 210;
  // Facade coordinates are in metres, so windows keep their size on any building.
  function building(x, z, w, h, d, style, tone) {
    const geo = new T.BoxGeometry(w, h, d),
      uv = geo.attributes.uv,
      n = geo.attributes.normal,
      c = new T.Color(tone),
      col = new Float32Array(uv.count * 3),
      ox = Math.floor(rand() * 16) / 16,
      oy = Math.floor(rand() * 16) / 16;
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, 0.002, 0.002);
      else {
        const across = Math.abs(n.getX(i)) > 0.5 ? d : w;
        uv.setXY(
          i,
          ox + (uv.getX(i) * Math.round(across / 3.2)) / 16,
          oy + (uv.getY(i) * Math.round(h / 3.4)) / 16,
        );
      }
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new T.BufferAttribute(col, 3));
    geo.translate(x, h / 2, z);
    parts[style].push(geo);
  }
  const tones = [0xe8e2d4, 0xd9cdb8, 0xc9d3d6, 0xe3d2c0, 0xb9c6cc, 0xdcdcd4];
  const pick = (list) => list[Math.floor(rand() * list.length)],
    bricks = [0xb4603f, 0xa9573a, 0xbf7350],
    paving = 0xcdc6b6;
  const tower = (x, z, core) => {
    const h = 40 + rand() * 60 + core * 62,
      w = 20 + rand() * 9,
      at = x + rand() * 16 - 8,
      tone = pick(tones);
    building(x, z, block - 10, 9, rowDepth - 10, 0, 0xd4d8d6);
    if (rand() < 0.45) {
      // Two slabs of different height
      building(at - w * 0.27, z, w * 0.52, h, w * 0.9, 1, tone);
      building(at + w * 0.27, z + 1.5, w * 0.5, h * 0.82, w * 0.75, 1, 0xc8d2d8);
    } else {
      building(at, z, w, h, w * 0.9, 1, tone);
      building(at, z, w * 0.72, h + 8 + rand() * 10, w * 0.65, 1, 0xc8d2d8);
      box(at, h + 16, z, 0.5, 16, 0.5, grey);
    }
  };
  // Closed block of flats around a planted courtyard, each building with its own height.
  const quarter = (x, z, core) => {
    const deep = 13,
      w = block - 4,
      d = rowDepth - 4;
    for (const e of [-1, 1]) {
      for (let u = -w / 2; u < w / 2 - 1; ) {
        const left = w / 2 - u,
          wide = left < 24 ? left : 12 + rand() * 9,
          h = 13 + Math.floor(rand() * 4) * 3.4 + core * 24 * rand();
        building(
          x + u + wide / 2,
          z + e * (d / 2 - deep / 2),
          wide - 0.2,
          h,
          deep,
          rand() < 0.16 ? 1 : 0,
          pick(tones),
        );
        box(x + u + wide / 2, h + 1.1, z + e * (d / 2 - deep / 2), wide * 0.3, 2.2, 4, 0x9aa4a5);
        u += wide;
      }
      building(
        x + e * (w / 2 - deep / 2),
        z,
        deep,
        13 + Math.floor(rand() * 3) * 3.4,
        d - 2 * deep,
        0,
        pick(tones),
      );
    }
    box(x, 0.16, z, w - 2 * deep, 0.1, d - 2 * deep, grass);
    for (let k = 0; k < 3; k++) tree(x - 11 + k * 11, z + rand() * 8 - 4, 6 + rand() * 3);
  };
  // Low houses with their gardens
  const houses = (x, z) => {
    box(x, 0.12, z, block - 2, 0.12, rowDepth - 2, grass);
    for (const e of [-1, 1])
      for (let k = 0; k < 4; k++) {
        const lx = x - 22.5 + k * 15,
          lz = z + e * 14,
          h = rand() < 0.4 ? 6.8 : 3.8,
          d = 9 + rand() * 2;
        building(lx, lz, 10.5, h, d, 0, pick(tones));
        box(lx, h + 1.3, lz, 11.6, 2.6, d + 1.2, pick(bricks), null, tiled);
        tree(lx + 7, z + e * (4 + rand() * 3), 4 + rand() * 2);
      }
  };
  const square = (x, z) => {
    box(x, 0.06, z, block, 0.18, rowDepth, paving);
    for (const [u, v] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      box(x + u * 17, 0.12, z + v * 14, 22, 0.16, 16, grass);
      for (let k = 0; k < 3; k++) tree(x + u * (10 + k * 7), z + v * (10 + rand() * 8));
    }
    box(x, 0.35, z, 9, 0.6, 9, ivory, null, cylinder);
    box(x, 0.6, z, 7.8, 0.3, 7.8, 0x4f9fb5, null, cylinder);
    box(x, 1.4, z, 0.8, 2.4, 0.8, ivory, null, cylinder);
  };
  // Buildings that a city has only one of. `d` is the way to go from the avenue.
  function landmarks({ col, r, x, z, d }) {
    const pitch = block + street,
      step = rowDepth + street;
    if (col === 0 && r === 0) {
      hospital(x, z, d);
      return true;
    }
    // Park of two by two blocks, over the streets between them
    if ([1, 2].includes(col) && [1, 2].includes(r)) {
      if (col === 1 && r === 1) park(x + (d * pitch) / 2, z - step / 2, 2 * block + street, 114);
      return true;
    }
    if (col === 3 && r === 0) {
      school(x, z);
      return true;
    }
    if (col === 0 && r === 2) {
      church(x, z);
      return true;
    }
    if ([4, 5].includes(col) && [2, 3].includes(r)) {
      if (col === 4 && r === 2) stadium(x + (d * pitch) / 2, z - step / 2);
      return true;
    }
    return false;
  }
  function hospital(x, z, d) {
    const clean = 0xf4f6f5;
    box(x, 0.06, z, block, 0.18, rowDepth, 0xb9bfbd);
    building(x, z - 13, 54, 34, 14, 0, clean);
    building(x - d * 17, z + 2, 14, 27, 32, 0, clean);
    building(x + d * 12, z + 1, 26, 11, 16, 1, clean);
    // Helipad on the tallest wing
    box(x + d * 14, 34.9, z - 13, 13.4, 1.4, 13.4, 0x5b6b73, null, cylinder);
    for (const [dx, w, l] of [
      [-2, 0.9, 7],
      [2, 0.9, 7],
      [0, 4, 0.9],
    ])
      box(x + d * 14 + dx, 35.65, z - 13, w, 0.06, l, 0xffffff);
    sign("HOSPITAL", x + d * 12, 12.6, z + 9.1, 17, 2.6, 0x1767a8);
    sign("H", x - d * 17, 23, z + 18.1, 6, 6, 0x1767a8);
    // Entrance of the ambulances
    box(x + d * 12, 4.2, z + 12.5, 13, 0.5, 7, 0x1767a8);
    for (const e of [-1, 1]) box(x + d * 12 + e * 5.6, 2, z + 15.4, 0.4, 4.2, 0.4, grey);
    for (const e of [-1, 1]) {
      const ax = x + d * 12 + e * 3;
      box(ax, 1.5, z + 13, 2.1, 2, 5.4, 0xffffff);
      box(ax, 1.35, z + 13, 2.16, 0.5, 5.44, 0xf0a020);
      box(ax, 2.65, z + 14.6, 1.6, 0.3, 0.4, 0x2a6df0);
    }
    for (let k = 0; k < 6; k++) tree(x - 28 + k * 5, z + 21.5, 5);
  }
  function park(x, z, w, d) {
    box(x, 0.12, z, w, 0.24, d, grass);
    for (const e of [-1, 1]) {
      box(x, 0.26, z + e * (d / 2 - 5), w - 8, 0.06, 3.4, paving);
      box(x + e * (w / 2 - 5), 0.26, z, 3.4, 0.06, d - 8, paving);
    }
    for (const a of [0.7, -0.7]) box(x, 0.27, z, w * 1.02, 0.06, 3, paving).rotation.y = a;
    // Pond, with its fountain and a bandstand
    box(x, 0.3, z, 50, 0.1, 34, paving, null, round);
    box(x, 0.36, z, 45, 0.1, 29, 0x3f8ea6, null, round);
    box(x, 1.8, z, 0.7, 3.4, 0.7, 0xe8f4f7, null, cylinder);
    box(x + w * 0.33, 0.7, z, 9, 1, 9, ivory, null, cylinder);
    box(x + w * 0.33, 6, z, 11, 2.6, 11, 0x3f7d78, null, tiled);
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      box(x + w * 0.33 + 3.8 * Math.cos(a), 2.9, z + 3.8 * Math.sin(a), 0.25, 3.8, 0.25, ivory);
    }
    for (let k = 0; k < (software ? 90 : 150); k++) {
      const u = (rand() - 0.5) * (w - 6),
        v = (rand() - 0.5) * (d - 6),
        path = Math.abs(Math.abs(v) - Math.abs(u) * Math.tan(0.7)) < 5;
      if (path || (u / 28) ** 2 + (v / 20) ** 2 < 1 || Math.hypot(u - w * 0.33, v) < 9) continue;
      if (Math.abs(Math.abs(v) - d / 2 + 5) < 3 || Math.abs(Math.abs(u) - w / 2 + 5) < 3) continue;
      tree(x + u, z + v, 6 + rand() * 6);
    }
  }
  function school(x, z) {
    box(x, 0.06, z, block, 0.18, rowDepth, 0xc4b9a5);
    building(x - 20, z, 14, 11, 42, 0, 0xe0b878);
    building(x + 4, z - 15, 34, 11, 12, 0, 0xe0b878);
    box(x - 20, 11.4, z, 15, 0.8, 43, 0x8f5a3c);
    box(x + 4, 11.4, z - 15, 35, 0.8, 13, 0x8f5a3c);
    // Playing court
    box(x + 9, 0.18, z + 8, 30, 0.1, 17, 0x3f7f9c);
    for (const [u, v, w, d] of [
      [0, 8, 28, 0.25],
      [0, -8, 28, 0.25],
      [-14, 0, 0.25, 16],
      [14, 0, 0.25, 16],
      [0, 0, 0.25, 16],
    ])
      box(x + 9 + u, 0.26, z + 8 + v, w, 0.05, d, 0xffffff);
    for (let k = 0; k < 6; k++) tree(x - 6 + k * 6, z + 21, 5);
  }
  function church(x, z) {
    const stone = 0xd8c39a;
    box(x, 0.06, z, block, 0.18, rowDepth, paving);
    box(x, 8, z, 34, 16, 15, stone);
    box(x, 18.6, z, 35, 5.4, 16, bricks[0], null, gable);
    box(x - 6, 7, z, 11, 14, 27, stone);
    box(x - 6, 20, z, 12, 9, 12, stone, null, cylinder);
    box(x - 6, 24.4, z, 13, 13, 13, 0x4c8c86, null, dome);
    for (const e of [-1, 1]) {
      box(x + 19, 15, z + e * 6, 6.5, 30, 6.5, stone);
      box(x + 19, 24, z + e * 6, 6.7, 4, 2.2, navy);
      box(x + 19, 33.5, z + e * 6, 7, 7, 7, bricks[0], null, tiled);
    }
    for (let k = 0; k < 5; k++) for (const e of [-1, 1]) tree(x - 24 + k * 12, z + e * 21, 6);
  }
  function stadium(x, z) {
    box(x, 0.12, z, 2 * block + street, 0.24, 114, paving);
    const rings = [
      [1, 5, 0xc9d0d2],
      [1.1, 9, 0x2f6fb0],
      [1.2, 13, 0xc9d0d2],
      [1.3, 17, 0xeef1f1],
    ];
    const n = 36;
    for (const [k, h, tone] of rings)
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) * 2 * Math.PI) / n,
          [u, v] = [47 * k * Math.cos(a), 34 * k * Math.sin(a)],
          b = ((i + 1.5) * 2 * Math.PI) / n,
          [p, q] = [47 * k * Math.cos(b), 34 * k * Math.sin(b)];
        box(
          (x + u + x + p) / 2,
          h / 2,
          z + (v + q) / 2,
          Math.hypot(p - u, q - v) + 0.6,
          h,
          5,
          tone,
        ).rotation.y = -Math.atan2(q - v, p - u);
      }
    // Pitch in mown strips, with its lines
    for (let i = 0; i < 10; i++)
      box(x - 31.5 + i * 7, 0.3, z, 7, 0.1, 44, i % 2 ? 0x4f9a4a : 0x5cab55);
    for (const [u, v, w, d] of [
      [0, 21, 66, 0.4],
      [0, -21, 66, 0.4],
      [-33, 0, 0.4, 42],
      [33, 0, 0.4, 42],
      [0, 0, 0.4, 42],
      [-26, 0, 0.4, 22],
      [26, 0, 0.4, 22],
    ])
      box(x + u, 0.38, z + v, w, 0.05, d, 0xffffff);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        box(x + u * 58, 17, z + v * 45, 1, 34, 1, grey);
        box(x + u * 57, 34, z + v * 44, 6, 4, 1, lamps).rotation.y = u * v * 0.8;
      }
  }
  // The railway tunnel runs under a planted ridge, so nothing is built on top.
  for (const [bx] of cols) {
    if (onTrack(bx, block / 2 + 13)) {
      for (const z of rowsZ)
        for (let k = 0; k < 8; k++) {
          const x = bx - 28 + rand() * 56;
          if (!onTrack(x, 17)) tree(x, z - 20 + rand() * 40);
        }
      box(bx, 0.03, C - deep / 2 - 10, block + 2, 0.1, deep - 30, grass);
      continue;
    }
    const col = Math.round((Math.abs(bx - gx) - 12 - block / 2 - 2) / (block + street));
    for (const [r, z] of rowsZ.entries()) {
      if ((bx - gx) * open > 0 && landmarks({ col, r, x: bx, z, d: open })) continue;
      if (rand() < 0.07) {
        square(bx, z);
        continue;
      }
      box(bx, 0.06, z, block, 0.18, rowDepth, 0xa9b0ae);
      const core = Math.exp(-((bx - centre) ** 2) / 52000) * (0.55 + 0.45 * Math.min(1, r / 2));
      if (core > 0.5 && r < 5 && rand() < 0.55) tower(bx, z, core);
      else if (r === 5 || (core < 0.12 && rand() < 0.45)) houses(bx, z);
      else quarter(bx, z, core);
    }
  }
  parts.forEach((list, k) => {
    if (!list.length) return;
    const m = new T.Mesh(mergeGeometries(list), windows[k]);
    m.castShadow = true;
    m.receiveShadow = false;
    scene.add(m);
  });
  relief({
    F,
    S,
    C,
    left,
    west: G.west,
    x0,
    x1: x0 + wide,
    back: C - deep,
    front,
    corridor: trackX && [trackX[0] + 1.6, trackX[1] - 1.6],
  });
  flush();
  // Real ships need the water free: this breakwater is not on their map.
  if (real) return (_, camera) => sky.position.copy(camera.position);
  // Straight offshore breakwater, with open water at both ends.
  const entrance = Math.max(416, G.half + 106) + 66,
    tip = G.sea?.tip ?? 276,
    extent = Math.max(416, G.half + 106);
  const lanterns = [];
  box(0, -1, tip, extent * 2, 5, 15, grey);
  box(0, 1.65, tip, extent * 2, 0.45, 10, 0xbcbeb6);
  box(0, 2.5, tip + 4, extent * 2, 2.1, 1.8, ivory);
  box(0, 1.9, tip - 1, extent * 2, 0.05, 0.19, ivory);
  for (let x = -extent; x < extent; x += 2.9)
    for (const d of [-1, 1])
      for (let row = 0; row < 2; row++) {
        const size = 3.1 + rand() * 2.9;
        box(
          x + rand() * 2,
          0.15 - row * 1.65 + rand() * 0.65,
          tip + d * (6.9 + row * 3 + rand() * 1.8),
          size,
          size * 0.94,
          size,
          stones[Math.floor(rand() * 4)],
          null,
          foliage,
        ).rotation.set(rand(), rand(), rand());
      }
  for (let x = 26 - extent; x <= extent - 26; x += 26) {
    box(x, 3.8, tip - 4, 0.18, 4, 0.18, navy);
    box(x, 5.9, tip - 4, 0.72, 0.26, 0.72, lamps);
  }
  for (const side of [-1, 1]) {
    const x = extent * side,
      color = side < 0 ? 0xc92820 : 0x008a69;
    box(x, -0.5, tip, 21, 5, 21, grey, null, cylinder);
    box(x, 2, tip, 19, 0.65, 19, ivory, null, cylinder);
    for (let k = 0; k < 5; k++)
      box(
        x,
        4 + k * 3.4,
        tip,
        7 - k * 0.52,
        3.4,
        7 - k * 0.52,
        k % 2 ? ivory : color,
        null,
        cylinder,
      );
    box(x, 19.5, tip, 7, 0.8, 7, navy, null, cylinder);
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      box(x + 3.1 * Math.cos(a), 20.55, tip + 3.1 * Math.sin(a), 0.12, 1.4, 0.12, ivory);
    }
    const lamp = new T.MeshBasicMaterial({ color });
    lanterns.push(lamp);
    box(x, 21.5, tip, 3.8, 3.2, 3.8, lamp, scene, cylinder);
    box(x, 23.3, tip, 5.2, 0.7, 5.2, color, null, cylinder);
    box(x, 24.5, tip, 0.22, 2.5, 0.22, navy);
  }
  // Navigation buoys of the approach.
  const further = tip - 276;
  for (const x of [entrance - 38, entrance + 38])
    for (const z of [164, 222, 357].map((v) => v + further)) {
      box(x, -2.1, z, 2.9, 1.8, 2.9, x > entrance ? teal : verm, null, cylinder);
      box(x, 0.35, z, 0.51, 3.1, 0.51, ivory, null, cylinder);
      box(x, 2, z, 0.86, 0.95, 0.86, x > entrance ? teal : verm, null, cylinder);
    }
  flush();
  return (t, camera) => {
    sky.position.copy(camera.position);
    for (const [i, lamp] of lanterns.entries())
      lamp.color.setHex((t + i) % 4 < 0.42 ? 0xfffbc3 : i ? 0x00ee92 : 0xff3120);
  };
}
const foliage = new T.IcosahedronGeometry(0.5, 0),
  tiled = new T.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 40),
  dome = new T.SphereGeometry(0.5, 20, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
  // A roof with two slopes along X
  gable = new T.CylinderGeometry(0.5, 0.5, 1, 3)
    .rotateZ(Math.PI / 2)
    .rotateX(-Math.PI / 2)
    .scale(1, 1 / 0.75, 1 / 0.866)
    .translate(0, -1 / 6, 0);
