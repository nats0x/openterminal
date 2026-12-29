import * as T from "three";
import { t } from "../i18n/index.js";
import { leaves } from "../model/circuit.js";
import { serviceOf } from "../model/coast.js";
import { quayEnds } from "../model/front.js";
import { hillsOf } from "../model/hills.js";
import { cityOf, onWing, roadHalf } from "../model/outskirts.js";
import { tugBase } from "../model/tugs.js";
import { circle, control, viaductHalf } from "../model/viaduct.js";
import { approach } from "./approach.js";
import { around, onStreet } from "./around.js";
import { bridge } from "./bridge.js";
import { checkpoint } from "./checkpoint.js";
import { city } from "./city.js";
import { frontage } from "./frontage.js";
import { addLight } from "./light.js";
import { build, green, roadPlots, shorePlots, works } from "./plots.js";
import { gardens, groves, lot, plot } from "./precinct.js";
import { ranges, relief } from "./relief.js";
import { boulder, rock, stones } from "./rocks.js";
import { greens } from "./scatter.js";
import { service } from "./service.js";
import { label } from "./signage.js";
import { staffStreets } from "./staff.js";
import { portal, shafts } from "./tunnel.js";
import { viaduct } from "./viaduct.js";
// Everything outside the terminal. Positions follow the plot, so the avenue, the
// bridge and the city line up with the gate for any terminal size.
export function harbour({
  G,
  scene,
  box,
  flush,
  cylinder,
  lamps,
  skyLight,
  sign,
  arrow,
  strip,
  real,
}) {
  let seed = 762;
  // As random() of kit.js, with its own seed. One more call changes everything drawn after it.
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
    grass = 0x8ba05e;
  // Coastal sky
  const sky = new T.Mesh(
    new T.SphereGeometry(G.span * 0.82, 48, 20),
    new T.ShaderMaterial({
      uniforms: skyLight,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        "varying vec3 dir;void main(){dir=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}",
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
  // Drawn after the rest and at the far end of the depth, so that the card skips what is covered
  sky.renderOrder = 1;
  sky.name = "sky";
  scene.add(sky);
  ranges(sky);
  const F = G.gate.fence,
    S = G.shore,
    C = G.city,
    side = G.side ? 45 : 0,
    left = -G.half - 14,
    right = G.half + 14 + side;
  // Whether x is on the strip of a gate and its avenue, or less than m metres from it
  const near = (x, m = 0) =>
    G.gates.some((g) => [g.x, g.bridge].some((u) => Math.abs(x - u) < g.width / 2 + 12 + m));
  // Whether x is up to m metres from the middle of an avenue
  const onAvenue = (x, m) => G.bridges.some((u) => Math.abs(x - u) <= m);
  const { rail } = G,
    trackX = rail ? [Math.min(...rail.lineX) - 5, Math.max(...rail.lineX) + 5] : null;
  // The same for the strip of the tracks. Without a railway it is null.
  const onTrack = (x, m = 0) => trackX && x > trackX[0] - m && x < trackX[1] + m;
  const { rail: under, road: through } = hillsOf(G),
    hills = [under, through].filter(Boolean);
  // About h metres tall. On a hill it stands on the slope, and there is none in front of a portal nor on
  // a street of the staff.
  const tree = (x, z, h = 6 + rand() * 3.5) => {
    const kind = rand() < 0.12 ? "pine" : "round",
      color = greens[Math.floor(rand() * greens.length)],
      ups = hills.map((o) => o.over(x, z));
    if (!ups.includes(null) && !onStreet(x, z, 1))
      green.put(kind, x, Math.max(0, ...ups), z, h, color);
  };
  // Street lamp with its pool of light. Its arm goes 2.8 m along X towards -d, and with d = 0 it
  // stays centred on the post.
  function lamp(x, z, d, h = 9) {
    box(x, h / 2, z, 0.2, h, 0.2, grey, null, cylinder);
    box(x - d * 1.4, h, z, 2.8, 0.14, 0.2, grey);
    box(x - d * 2.6, h - 0.14, z, 1.1, 0.2, 0.5, lamps);
    addLight(x - d * 3, z, 27, true, 0.95, [x - d * 2.6, h - 0.14, z]);
  }

  // Green belt between the fence and the shore, with a rubble edge.
  box((left + right) / 2, -2.2, (F + S) / 2, right - left, 4, F - S, grass);
  // One rock of the edge of the water, 3 to 5.6 m wide and turned at random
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
      boulder,
    ).rotation.set(rand(), rand(), rand());
  };
  // Some plots open on the water with a wall.
  const walled = (x) =>
    around.shore.some((p) => Math.abs(x - p.x) < (shorePlots[p.kind].wall ?? 0) / 2 + 1);
  for (let x = left; x < right; x += 3.4) {
    if (onAvenue(x, 16) || walled(x)) continue;
    // The tunnel goes under this edge.
    if (onTrack(x)) rock(x, -0.3, S, 4.6);
    else rubble(x, S);
  }
  // Whether the way to the city leaves the ground there
  const over = (z) => around.viaduct && Math.abs(z - G.front) < viaductHalf + 2.4;
  // Up to where the quay begins on each side, or 40 m short of its edge when that is at Z = 0
  const [west, east] = quayEnds(G.plan.front, G.line, G.R).map((z) => z || -40);
  for (let z = S; z < -40; z += 3.4) {
    if (z > F + 40 && z < west) rubble(left + 14, z);
    if (z < east && !over(z)) rubble(right - (z > F ? 14 + side : 0), z);
  }

  // Another row of rocks at the foot of the first one, so that the edge of the ground is not seen, and
  // those of the corner that the belt leaves past the terminal, on the right
  for (let x = left; x < right; x += 3.7)
    if (!onAvenue(x, 18) && !walled(x)) rock(x, x < left + 45 ? -1.2 : -2, S - 1.7, 4.6);
  for (let z = S; z < F; z += 3.7) if (!over(z)) rock(right + 1.7, -2, z, 4.6);
  for (let x = right - 11 - side; x < right + 2; x += 3)
    for (const v of [0, 1.8]) rock(x, -0.8 - 0.7 * v, F + v, 4.4);
  // and those of the tunnel by the water, up its hill
  if (under)
    for (let u = -20; u <= 20; u += 2.8)
      for (const [k, v] of [44, 41.6, 39.4].entries())
        if (Math.abs(u) < 21 - k)
          rock(under.x + u + k, under.at(u, -v) - 0.2 + 0.4 * k, under.z - v, 4.2 - 0.5 * k);

  // Avenue from each bridge to its gate, crossed by the frontage road, or up to where the way through
  // some pre-gates begins.
  const top = G.gate.portal - 124,
    { front } = G,
    avenues = G.bridges.map((x) => ({
      x,
      top: G.gates.some((g) => g.bridge === x && !g.way) ? top : front + leaves,
    }));
  // Paint of an avenue between two Z: its edges and the double line. Under 6 m there is none.
  const lines = (gx, z0, z1) => {
    if (z1 - z0 < 6) return;
    for (const d of [-1, 1]) strip(gx + d * 9.2, (z0 + z1) / 2, 0.2, z1 - z0);
    for (const d of [-0.35, 0.35]) strip(gx + d, (z0 + z1) / 2, 0.18, z1 - z0, 0xf0c245);
    // Between the two lanes of each way
    for (let z = z0 + 5; z < z1 - 3; z += 9) for (const d of [-4.8, 4.8]) strip(gx + d, z, 0.16, 4);
  };
  const cross = front;
  for (const { x, top } of avenues) {
    box(x, -0.01, (top + S) / 2, 20, 0.14, top - S, asphalt);
    lines(x, S, cross - 8);
    lines(x, cross + 8, top);
  }
  approach({ tree, arrow, asphalt, onTrack });
  frontage({ lamp, strip, box, left, onTrack });
  for (const p of around.road) {
    const [, z0, , z1] = p.box;
    box(p.x, -0.02, (z0 + z1) / 2, 62, 0.12, z1 - z0, 0xa3adae);
    build(roadPlots[p.kind], p, Math.PI);
    addLight(p.x, p.z - 25, 30, false, 0.7);
  }
  for (const p of around.shore) build(() => shorePlots[p.kind].draw(!real), p);
  // The police of the port, at every way into it and out of it
  const post = S + 40;
  for (const { x } of avenues)
    checkpoint({ x, z: post, half: 10, side: onTrack(x + 22, 14) ? -1 : 1 });
  if (around.viaduct) {
    const { turn, edge } = around.viaduct,
      from = turn + circle - 1;
    box((from + edge) / 2, 0, front, edge - from, 0.1, 2 * roadHalf, asphalt);
    // Its lines go on along the viaduct.
    for (const d of [-1, 1]) {
      strip((from + edge) / 2, front + d * 4.95, edge - from - 4, 0.18);
      strip((from + edge) / 2, front + d * 0.32, edge - from - 4, 0.16, 0xf0c245);
    }
    checkpoint({ x: edge - control / 2, z: front, half: roadHalf, angle: -Math.PI / 2 });
    viaduct(around.viaduct);
  }
  // Whether it is by the control at the end of the road of the port
  const checked = (x, z) => around.viaduct && x > around.turn && z > front - 24 && z < front + 40;
  for (const { x: gx, top } of avenues) {
    for (let z = S + 12; z < top - 4; z += 30) {
      if (Math.abs(z - cross) < 12 || Math.abs(z - post) < 14) continue;
      for (const d of [-1, 1]) lamp(gx + d * 11.5, z, d);
    }
    for (let z = S + 16; z < F - 8; z += 10.5)
      for (const d of [-1, 1]) {
        if (Math.abs(z - cross) < 13 || Math.abs(z - post) < 20) continue;
        if (z > top - 10) continue;
        tree(gx + d * 17, z);
      }
  }
  // A row of trees behind the plots and, where there are none, another two by the water and by the road
  for (let x = left + 12; x < right - 8; x += 11)
    if (!onTrack(x, 8)) {
      if (!near(x, 6) && !around.onWay(x, F - 10) && !onWing(G, x, F, 6)) tree(x, F - 10);
      if (!onAvenue(x, 40) && !around.shore.some((p) => Math.abs(x - p.x) < 34)) {
        tree(x, S + 12);
        if (Math.abs(x - around.turn) > 22 && !checked(x, front - 16)) tree(x, front - 16);
      }
      if (
        x > around.turn + 22 ||
        (!near(x, 50) && !around.road.some((p) => Math.abs(x - p.x) < 34))
      )
        for (const v of [16, 34, 52])
          if (!around.onWay(x, front + v) && !checked(x, front + v)) tree(x, front + v);
    }
  // Overhead signs on a portal whose legs stand clear of the road. Each one is for a way: the
  // trucks that arrive (1) or the ones that leave (-1).
  function overhead(gx, z, signs) {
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
  // Speed limit on a post. It faces +Z, or -Z when `turn` is Math.PI.
  const disc = (x, z, turn, text) => {
    box(x, 1.4, z, 0.12, 2.8, 0.12, grey, null, cylinder);
    const s = box(x, 3, z, 1.5, 0.1, 1.5, 0xd22f2f, null, cylinder);
    s.rotation.x = Math.PI / 2;
    sign(text, x, 3, z + (turn ? -0.09 : 0.09), 0.95, 0.7, 0xffffff, 0x111111, turn);
  };
  // Well before the control, which it would hide
  const first = S + 6,
    far = `${Math.round((G.gate.portal - first) / 10) * 10} m`;
  // Names of the gates that a bridge leads to, when there are several
  const served = (x) => {
    const own = G.gates.flatMap((g, i) => (g.bridge === x ? [i + 1] : []));
    if (G.gates.length < 2) return null;
    return own.length > 1
      ? t("PUERTAS {n}", { n: own.join(", ") })
      : t("PUERTA {n}", { n: own[0] });
  };
  for (const { x: gx } of avenues) {
    const own = served(gx),
      checked = G.gates.some((g) => g.bridge === gx && (g.pregate || g.way));
    overhead(gx, first, [
      checked
        ? [1, t("PRE-GATE"), own ?? t("Prepare la documentación")]
        : [1, t("TERMINAL DE CONTENEDORES"), own ? `${own}, ${far}` : far],
    ]);
    // Where the street is short, the one of the gate stands there.
    if (Math.abs(top - 40 - S - 48) > 12 || !G.gates.some((g) => g.x === gx && !g.way))
      disc(gx - 10.4, S + 48, Math.PI, "50");
    for (const [d, z] of [
      [1, S + 60],
      [-1, S + 40],
    ])
      if (Math.abs(z - cross) > 12)
        for (const u of [2.5, 7.1]) arrow(gx - d * u, z, d > 0 ? 0 : Math.PI);
  }
  for (const { x: gx, lanes, way } of G.gates) {
    overhead(gx, top - 10, [
      [
        1,
        lanes > 1 ? t("ENTRADA {n} CARRILES", { n: lanes }) : t("ENTRADA {n} CARRIL", { n: lanes }),
        t("Prepare la documentación"),
      ],
      [-1, t("CIUDAD Y AUTOVÍA"), t("Gracias por su visita")],
    ]);
    if (way) continue;
    disc(gx - 10.4, top - 40, Math.PI, "20");
    disc(gx + 10.4, top - 56, 0, "50");
    for (const [d, z] of [
      [1, top - 22],
      [-1, top - 30],
    ])
      if (Math.abs(z - cross) > 12)
        for (const u of [2.5, 7.1]) arrow(gx - d * u, z, d > 0 ? 0 : Math.PI);
  }

  groves(
    G.gates,
    F,
    front,
    (x, z) =>
      around.onWay(x, z) ||
      onTrack(x, 6) ||
      around.road.some(({ box: [a, b, c, d] }) => x > a - 2 && x < c + 2 && z > b && z < d + 2),
  );

  // Offices, service belt between the yard and the fence, and the ground left over
  for (const { d, x, end, cars } of around.staff.offices)
    gardens(x, G.gate.portal + 29, end - 6, cars, d);
  staffStreets(lamp);
  for (const p of around.belt) {
    plot(p);
    for (const u of [-28, 30]) {
      const mz = (p.a + p.b) / 2;
      box(p.x + u, 7, mz, 0.3, 14, 0.3, grey, null, cylinder);
      box(p.x + u, 14, mz, 2.4, 0.3, 0.7, lamps);
      addLight(p.x + u, mz, 52, false, 0.85, [p.x + u, 14, mz]);
    }
  }
  for (const l of around.lots) lot(l);

  for (const x of G.bridges) bridge({ gx: x, S, C, box, lamp, asphalt });
  flush();
  // The city lines up with the first avenue. Its ground is wider with a longer quay.
  const { cx, wide } = cityOf(G),
    deep = 430,
    x0 = cx - wide / 2,
    { cruise, marina } = real ? {} : around;
  city({
    avenues: [...G.bridges, ...(around.viaduct ? [around.viaduct.x] : [])],
    C,
    cx,
    wide,
    deep,
    cruise,
    marina,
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
    service: real ? null : serviceOf(G, tugBase(G)),
    lawn: [left, S, right, F],
    mounds: hills,
  });
  if (under) {
    portal(under, { deep: 21, name: t("TÚNEL DEL PUERTO"), ground: 0x5d5b57 });
    shafts(under, 14);
  }
  portal(through, { deep: 13, name: t("TÚNEL DEL MONTE"), ground: asphalt });
  // With real ships there are no tugs, nor anything of theirs.
  if (!real) service(lamp);
  works.close();
  green.close();
  flush();
  // Real ships need the water free: this breakwater is not on their map.
  if (real) return (_, camera) => sky.position.copy(camera.position);
  // Straight offshore breakwater, with open water at both ends.
  const tip = G.sea?.tip ?? 276,
    extent = G.sea?.wide ?? Math.max(416, G.half + 106),
    entrance = extent + 66;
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
          boulder,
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
  // Two rows of buoys past the east end of the breakwater. The ships do not go between them.
  const further = tip - 276;
  for (const x of [entrance - 38, entrance + 38])
    for (const z of [164, 222, 357].map((v) => v + further)) {
      box(x, -2.1, z, 2.9, 1.8, 2.9, x > entrance ? teal : verm, null, cylinder);
      box(x, 0.35, z, 0.51, 3.1, 0.51, ivory, null, cylinder);
      box(x, 2, z, 0.86, 0.95, 0.86, x > entrance ? teal : verm, null, cylinder);
    }
  flush();
  // On every frame, with t in seconds. The sky follows the camera, so nobody ever gets near it, and
  // each lantern of the breakwater flashes once every 4 s.
  return (t, camera) => {
    sky.position.copy(camera.position);
    for (const [i, lamp] of lanterns.entries())
      lamp.color.setHex((t + i) % 4 < 0.42 ? 0xfffbc3 : i ? 0x00ee92 : 0xff3120);
  };
}
