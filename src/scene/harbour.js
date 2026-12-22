import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { addLight, lit } from "./light.js";
// Everything outside the terminal. Positions follow the plot, so the avenue, the
// bridge and the city line up with the gate for any terminal size.
export function harbour({
  G,
  scene,
  box,
  beam,
  flush,
  group,
  cylinder,
  lamps,
  skyLight,
  sign,
  arrow,
  surface,
  strip,
  windows,
  software,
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
    addLight(x - d * 3, z, 27, true, 0.95, h);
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
  for (let z = S; z < -40; z += 3.4) {
    rubble(left + (z > F ? 14 : 0), z);
    if (!G.side || z < -G.side.length) rubble(right - (z > F ? 14 + side : 0), z);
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
      if (i % 3 === 2) {
        for (const [dx, dz] of [
          [-15, -8],
          [8, -8],
          [-15, 12],
          [8, 12],
        ]) {
          box(x + dx, 6, y + dz, 17, 12, 17, ivory, null, cylinder);
          box(x + dx, 12.3, y + dz, 17.4, 0.7, 17.4, grey, null, cylinder);
          box(x + dx, 9.5, y + dz, 17.2, 1.1, 17.2, verm, null, cylinder);
        }
        continue;
      }
      const wall = [0xc9d1d2, 0xb7c4c9, 0xd6d3c8][i % 3];
      box(x, 5.5, y, w, 11, depth, wall);
      box(x, 11.3, y, w + 1, 0.8, depth + 1, i % 2 ? teal : 0x6f8290);
      box(x, 9.4, y - depth / 2 - 0.1, w, 1.2, 0.3, i % 2 ? teal : navy);
      for (let k = -w / 2 + 6; k < w / 2 - 3; k += 7.5) {
        box(x + k, 2.6, y - depth / 2 - 0.2, 4.4, 5, 0.3, grey);
        box(x + k, 6.2, y - depth / 2 - 1, 5, 0.25, 2.2, navy);
        box(x + k, 5.97, y - depth / 2 - 0.5, 1.2, 0.25, 0.3, lamps);
        for (let q = -14; q <= 14; q += 7) box(x + k, 11.78, y + q, 5.2, 0.16, 3.6, 0x35526b);
      }
      addLight(x, y - depth / 2 - 6, 30, false, 0.7);
    }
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
      if (z < front - 14) tree(gx + d * 25, z + 5);
    }
  for (let x = left + 12; x < right - 8; x += 13)
    if (!near(x) && !onTrack(x, 8)) {
      tree(x + rand() * 4, F - 8 - rand() * 6);
      tree(x + rand() * 5, S + 9 + rand() * 8);
    }
  // Overhead signs read by the trucks that arrive (+Z) and leave (-Z).
  function overhead(z, d, text, sub) {
    const x = gx - d * 5;
    for (const u of [-6.6, 6.6]) box(x + u, 3.9, z, 0.36, 7.8, 0.36, grey);
    box(x, 7.7, z, 13.6, 0.36, 0.36, grey);
    const turn = d > 0 ? Math.PI : 0;
    for (const u of [-5, 0, 5]) box(x + u, 8.2, z - d * 0.14, 0.2, 3.9, 0.24, grey);
    sign(text, x, 8.9, z - d * 0.3, 12.4, 2.1, 0x0b5aa5, 0xffffff, turn);
    sign(sub, x, 6.9, z - d * 0.3, 12.4, 1.3, 0xffffff, 0x123752, turn);
    for (const u of [-5, 0, 5]) box(x + u, 10.1, z - d * 0.5, 0.12, 0.12, 0.9, grey);
    box(x, 10.15, z - d * 0.9, 11, 0.14, 0.3, lamps);
  }
  overhead(
    S + 24,
    1,
    "TERMINAL DE CONTENEDORES",
    `${Math.round((G.gate.portal - S - 24) / 10) * 10} m`,
  );
  overhead(
    top - 10,
    1,
    `ENTRADA · ${G.gate.lanes}${G.gate.lanes > 1 ? " CARRILES" : " CARRIL"}`,
    "Prepare la documentación",
  );
  overhead(top - 26, -1, "CIUDAD · AUTOVÍA", "Gracias por su visita");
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

  // Service belt between the yard and the fence, repeated along the free width.
  const belt = (d) => {
    const edge = rail?.dir === d ? rail.bottom - 3 : G.rear - G.R / 2 - 6;
    return [(edge + F + 8) / 2, edge - F - 8];
  };
  const office = G.gate.width / 2 + 72;
  let slot = 0;
  for (const d of [-1, 1])
    for (let x = gx + d * (office + 38); Math.abs(x) + 36 < G.half; x += d * 76, slot++) {
      if (onTrack(x, rail.radius[0] + 34)) break;
      const kind = slot % 4,
        [mz, depth] = belt(d);
      box(x, 0.03, mz, 70, 0.08, depth, kind === 3 ? 0x7f9a72 : 0x808d92);
      if (kind === 0) {
        // Maintenance workshop
        box(x, 6.5, mz - 26, 56, 13, 34, 0xc3ccce);
        box(x, 13.4, mz - 26, 57, 0.8, 35, verm);
        for (let k = -20; k <= 20; k += 10) {
          box(x + k, 4.4, mz - 8.8, 7.6, 8.6, 0.3, grey);
          box(x + k, 9.6, mz - 8.85, 1.4, 0.3, 0.4, lamps);
          strip(x + k + 5, mz + 6, 0.2, 18, 0xffbd29);
        }
        sign("TALLER", x, 11.5, mz - 8.96, 14, 1.9, navy, 0xffffff);
      } else if (kind === 1) {
        // Truck park
        for (const e of [-1, 1])
          for (let k = -30; k <= 30; k += 5) strip(x + k, mz + e * 32, 0.2, 20);
        for (const u of [-0.6, 0.6]) strip(x, mz + u, 60, 0.18, 0xffbd29);
      } else if (kind === 2) {
        // Substation and washing bay
        for (let k = -2; k <= 2; k++) {
          box(x + k * 9, 2, mz - 30, 5, 4, 6, 0x9fb0b3);
          box(x + k * 9, 5.2, mz - 30, 0.4, 2.5, 0.4, grey);
        }
        box(x, 6.4, mz - 30, 42, 0.12, 0.12, grey);
        box(x, 3.4, mz + 16, 40, 6.8, 16, 0xdde3e2);
        box(x, 7, mz + 16, 41, 0.6, 17, teal);
        for (let k = -15; k <= 15; k += 10) box(x + k, 2.8, mz + 24.1, 6.6, 5.4, 0.2, navy);
        sign("LAVADO", x, 5.9, mz + 24.2, 9, 1.1, teal, 0xffffff);
      } else
        for (let k = 0; k < 16; k++)
          tree(x - 28 + (k % 8) * 8 + rand() * 3, mz - 30 + Math.floor(k / 8) * 52 + rand() * 10);
      for (const u of [-24, 24]) {
        box(x + u, 7, mz, 0.3, 14, 0.3, grey, null, cylinder);
        box(x + u, 14, mz, 2.4, 0.3, 0.7, lamps);
        addLight(x + u, mz, 52, false, 0.85, 14);
      }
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
  for (let x = x0; x < x0 + wide; x += 9) if (Math.abs(x - gx) > 12 && !onTrack(x)) rubble(x, C);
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
    box(
      x + d * (block / 2 + street / 2),
      0.02,
      C - deep / 2 - 12,
      street - 4,
      0.06,
      deep - 30,
      asphalt,
    );
  const rowsZ = Array.from({ length: 5 }, (_, k) => C - 44 - k * (rowDepth + street));
  for (const [k, z] of rowsZ.entries()) {
    // The seafront street stops on both sides of the railway tunnel.
    const cut = k === 0 && rail ? trackX : [cx, cx];
    for (const [a, b] of [
      [x0 + 10, cut[0]],
      [cut[1], x0 + wide - 10],
    ])
      box((a + b) / 2, 0.015, z + rowDepth / 2 + street / 2, b - a, 0.06, street - 4, asphalt);
    for (let x = x0 + 30; x < x0 + wide - 20; x += software ? 76 : 38) {
      if (k === 0 && onTrack(x, 3)) continue;
      box(x, 3.6, z + rowDepth / 2 + 3, 0.16, 7.2, 0.16, grey);
      box(x, 7.2, z + rowDepth / 2 + 3.6, 0.8, 0.3, 1.6, lamps);
      addLight(x, z + rowDepth / 2 + 7, 30, true, 0.8, 7.2);
    }
  }
  for (let x = x0 + 14; x < x0 + wide - 10; x += 12)
    if (Math.abs(x - gx) > 16 && !onTrack(x, 3)) tree(x, C - 8, 6 + rand() * 3);
  const parts = [[], []];
  const centre = gx - 210;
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
  for (const [bx] of cols)
    for (const [r, z] of rowsZ.entries()) {
      if (rand() < 0.1) {
        box(bx, 0.05, z, block - 2, 0.12, rowDepth, grass);
        for (let k = 0; k < 9; k++) tree(bx - 24 + rand() * 48, z - 18 + rand() * 36);
        continue;
      }
      box(bx, 0.06, z, block, 0.18, rowDepth, 0xa9b0ae);
      const core = Math.exp(-((bx - centre) ** 2) / 52000) * (0.55 + 0.45 * Math.min(1, r / 2));
      if (core > 0.5 && rand() < 0.62) {
        // Tower on a podium
        const h = 44 + rand() * 60 + core * 62,
          w = 22 + rand() * 9,
          dx = rand() * 16 - 8;
        building(bx, z, block - 10, 9, rowDepth - 10, 0, 0xd4d8d6);
        building(bx + dx, z, w, h, w * 0.9, 1, tones[Math.floor(rand() * 6)]);
        building(bx + dx, z, w * 0.72, h + 8 + rand() * 10, w * 0.65, 1, 0xc8d2d8);
        box(bx + dx, h + 16, z, 0.5, 16, 0.5, grey);
        continue;
      }
      const lots = 2 + Math.floor(rand() * 2),
        lw = block / lots;
      for (let k = 0; k < lots; k++)
        for (const e of [-1, 1]) {
          const h = 10 + rand() * 12 + core * 26 * rand(),
            w = lw - 3 - rand() * 4,
            d = 17 + rand() * 4,
            lx = bx - block / 2 + lw * (k + 0.5),
            lz = z + e * 13;
          building(lx, lz, w, h, d, rand() < 0.25 ? 1 : 0, tones[Math.floor(rand() * 6)]);
          box(lx + rand() * 4 - 2, h + 1.1, lz, w * 0.35, 2.2, 5, 0x9aa4a5);
        }
    }
  parts.forEach((list, k) => {
    if (!list.length) return;
    const m = new T.Mesh(mergeGeometries(list), windows[k]);
    m.receiveShadow = false;
    scene.add(m);
  });
  // Hills close the horizon behind the city.
  const hills = new T.PlaneGeometry(wide * 1.25, 420, 90, 12);
  hills.rotateX(-Math.PI / 2);
  const hp = hills.attributes.position,
    hc = new Float32Array(hp.count * 3),
    low = new T.Color(0x7d9672),
    high = new T.Color(0x8a968f),
    c = new T.Color();
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i),
      z = hp.getZ(i),
      u = (210 - z) / 420;
    const ridge =
      0.55 +
      0.25 * Math.sin(x * 0.0061 + 1) +
      0.14 * Math.sin(x * 0.0173) +
      0.09 * Math.sin(x * 0.041 + z * 0.02);
    const edge = Math.min(1, (wide * 0.625 - Math.abs(x)) / 160);
    const y =
      128 * ridge * Math.sin(Math.min(1, u * 1.35) * Math.PI * 0.5) ** 1.6 * edge +
      (u > 0.02 ? 5 * Math.sin(x * 0.09 + z * 0.07) * u : 0);
    hp.setY(i, y - 1);
    c.copy(low).lerp(high, Math.min(1, y / 120));
    hc.set([c.r, c.g, c.b], i * 3);
  }
  hills.setAttribute("color", new T.BufferAttribute(hc, 3));
  hills.computeVertexNormals();
  const range = new T.Mesh(
    hills,
    lit(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })),
  );
  range.position.set(cx, 0, C - deep - 200);
  scene.add(range);
  flush();
  // Straight offshore breakwater, with open water at both ends.
  const entrance = Math.max(416, G.half + 106) + 66,
    tip = 276,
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
  // Open approaches with two distant vessels and navigation buoys.
  for (const [x, z] of [
    [-355, 485],
    [228, 659],
  ]) {
    box(x, 1, z, 125, 9, 20, navy);
    box(x, -1.7, z, 125, 2.2, 20, verm);
    box(x - 48, 11, z, 12, 16, 15, ivory);
    box(x - 48, 18, z, 15, 2, 19, navy);
    for (let k = 0; k < 7; k++)
      box(x - 30 + k * 12.7, 8, z, 12, 5 + (k % 2) * 2, 16, [teal, verm, grey][k % 3]);
  }
  for (const x of [entrance - 38, entrance + 38])
    for (const z of [164, 222, 357]) {
      box(x, -2.1, z, 2.9, 1.8, 2.9, x > entrance ? teal : verm, null, cylinder);
      box(x, 0.35, z, 0.51, 3.1, 0.51, ivory, null, cylinder);
      box(x, 2, z, 0.86, 0.95, 0.86, x > entrance ? teal : verm, null, cylinder);
    }
  flush();
  const tug = group();
  box(0, 0, 0, 15, 2.7, 6, navy, tug);
  box(0, 1.4, 0, 15, 0.45, 6, verm, tug);
  box(1, 2.5, 0, 7, 2.5, 5, ivory, tug);
  box(1, 4, 0, 5, 1.3, 4.4, navy, tug);
  box(1, 4.85, 0, 5.8, 0.4, 5, ivory, tug);
  box(1, 6.5, 0, 0.2, 3, 0.2, ivory, tug);
  for (const x of [-6, -4, -2, 0, 2, 4, 6])
    for (const z of [-3, 3])
      box(x, 0.55, z, 1.5, 0.5, 1.5, 0x18272d, tug, cylinder).rotation.x = Math.PI / 2;
  for (const z of [-1.6, 1.6]) {
    box(-3, 3, z, 1.25, 3, 1.2, verm, tug);
    box(-3, 4.6, z, 1.25, 0.4, 1.2, navy, tug);
  }
  return (t, camera) => {
    sky.position.copy(camera.position);
    for (const [i, lamp] of lanterns.entries())
      lamp.color.setHex((t + i) % 4 < 0.42 ? 0xfffbc3 : i ? 0x00ee92 : 0xff3120);
    const u = (t * 2 * Math.PI) / 320;
    tug.position.set(132 * Math.sin(u), -2.37 + 0.1 * Math.sin(t * 1.8), 80 + 26 * Math.cos(u));
    tug.rotation.y = Math.atan2(26 * Math.sin(u), 132 * Math.cos(u));
    tug.rotation.z = 0.02 * Math.cos(t * 1.4);
  };
}
const foliage = new T.IcosahedronGeometry(0.5, 0);
