// The country that a train goes through on its way: a line of two tracks with its wires, a river, fields with
// what grows on them, a road with its cars, a station with its village and a bridge over the line. The train stays
// still at Z 0, going to +X, and all this goes by. It repeats every six kilometres.
import * as T from "three";
import { ease } from "../model/coast.js";
import { noise as chance } from "../model/noise.js";
import { garden, leafy } from "./foliage.js";
import { bake, beam, box, cylinder, group, tinted } from "./kit.js";
import { iron, pipe, prismZ, zinc } from "./makers/parts.js";
import { ballast, bar, gauge, sleeper } from "./railtrack.js";
import { glsl, noise } from "./relief.js";
import { paints, scatter } from "./scatter.js";

const period = 6000,
  parts = 8, // pieces of land of a period, each one drawn where it is seen
  long = period / parts,
  copies = 2,
  reach = (copies * period) / 2, // metres of land to each side of the train
  bay = 50, // between two masts of the wires
  other = -4.3, // Z of the track of the trains that go the other way
  road = -46, // and of the middle of the road
  crossing = 1130, // X of the bridge
  village = 2100, // of the station
  river = 3900, // where the line goes over it
  bank = 46, // from its middle to the fields
  level = -5.4; // Y of its water
const mod = (n, k) => ((n % k) + k) % k;

// Metres from the middle of the river, which winds
const stream = (x, z) => Math.abs(mod(x, period) - river - 60 * Math.sin(z / 210));
// Height of the land: flat by the line, fields that go up little by little and hills behind them, with the valley
// of the river
const wave = (x, z, size) => noise(x / size, z / size, period / size);
function heightAt(x, z) {
  const d = Math.abs(z),
    away = stream(x, z),
    hills = ease(560, 1900, d),
    ridge = Math.max(0, 1 - 1.9 * Math.abs(wave(x, z + 400, 1500)));
  return (
    ease(34, 520, away) *
      (ease(64, 330, d) * (0.028 * (Math.min(d, 900) - 64) + 11 * wave(x, z, 500)) +
        hills * (270 * ridge ** 1.6 + 80 * wave(x, z, 500) + 34 * wave(x, z, 250) + 30)) -
    8 * (1 - ease(20, bank, away))
  );
}
// Where nothing grows by the line: the bridge over the river and the station
const bare = (x) => Math.abs(x - river) < bank + 8 || Math.abs(x - village) < 95;

// Fields in strips along the line, `strip` metres deep. Each one has its colour and what grows on it, in lines
// [metres along the line, metres to the next one, kind of plant, height, colour, how wide].
const strip = 137,
  strips = 16,
  crops = [
    { name: "stubble", soil: 0xcdb068 },
    { name: "vines", soil: 0xa08a5c, rows: [2.6, 3.1, "row", 1.55, 0x6f9440] },
    { name: "wheat", soil: 0xc3ad58 },
    { name: "sunflowers", soil: 0x66753a, rows: [2.6, 1.5, "sunflower", 1.75, 0xffffff] },
    { name: "ploughed", soil: 0x8d6b4b },
    { name: "alfalfa", soil: 0x62883f },
    { name: "olives", soil: 0xb39a69, rows: [9, 9, "olive", 4.4, 0x93a27c, 1.25] },
    { name: "meadow", soil: 0x8fa256 },
  ],
  // Of each strip: how many fields there are in a period, how much their edges lean and where they start
  cuts = Array.from({ length: strips }, (_, s) => [
    20 + Math.floor(14 * chance("fields", s)),
    0.3 * (chance("lean", s) - 0.5),
    chance("first", s),
  ]),
  crop = (s, n) => Math.floor(crops.length * chance("crop", s, n));
// The crop of a point and the metres along the line to the edge of its field
function fieldAt(x, z) {
  const s = mod(Math.floor(z / strip), strips),
    [many, lean, first] = cuts[s],
    u = (mod(x, period) * many) / period + lean * mod(z / strip, 1) + first,
    f = mod(u, 1);
  return {
    crop: crops[crop(s, mod(Math.floor(u), many))],
    edge: (Math.min(f, 1 - f) * period) / many,
  };
}
// The colours of the fields, one to a pixel, for the ground. The alpha says which way their furrows go.
function plan() {
  const wide = 64,
    data = new Uint8Array(4 * wide * strips),
    c = new T.Color();
  for (let s = 0; s < strips; s++)
    for (let n = 0; n < wide; n++) {
      c.set(crops[crop(s, n)].soil).multiplyScalar(0.88 + 0.24 * chance("tone", s, n));
      data.set(
        [
          ...c
            .convertLinearToSRGB()
            .toArray()
            .map((v) => 255 * v),
          chance("way", s, n) > 0.5 ? 255 : 0,
        ],
        4 * (s * wide + n),
      );
    }
  const map = new T.DataTexture(data, wide, strips);
  map.colorSpace = T.SRGBColorSpace;
  map.needsUpdate = true;
  return map;
}

// Noise and marks of the ground. All of them repeat with the land, and what is close to the line blurs
// along it by the metres that it goes while a photograph is taken, as it does to the eye.
const marks = `varying vec3 vLand;uniform float blur;
float dice(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float grain(vec2 p,float wrap){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
float x=mod(i.x,wrap),y=mod(i.x+1.,wrap);
return mix(mix(dice(vec2(x,i.y)),dice(vec2(y,i.y)),f.x),mix(dice(vec2(x,i.y+1.)),dice(vec2(y,i.y+1.)),f.x),f.y);}
// Specks of 1/k metres, that turn into streaks
float specks(vec2 p,float k){float n=${period}.*k;
return mix(grain(p*k,n),grain(vec2(p.x*k/12.,p.y*k),n/12.),clamp(blur*k*.7,0.,1.));}
// Share of a row of marks, one for each unit and as much of it as full, that is seen in w units from x
float row(float x,float w,float full){vec2 e=vec2(x,x+w),n=floor(e)*full+min(fract(e),full);return (n.y-n.x)/w;}`;
// A plain material that paints itself with `body`, which has the place of each point in vLand and leaves
// its colour in c
function painted(uniforms, name, more, body) {
  const m = new T.MeshLambertMaterial();
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vLand;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLand=position;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${marks}\n${more}`)
      .replace("#include <color_fragment>", `{vec3 c;${body}diffuseColor.rgb=c;}`);
  };
  m.customProgramCacheKey = () => name;
  return m;
}
const landLook = `
float d=abs(vLand.z),far=length(vViewPosition),fade=1.-smoothstep(120.,900.,far);
vec2 p=vLand.xz;
float away=abs(p.x-${river}.-60.*sin(p.y/210.));
// Fields
float s=floor(p.y/${strip}.),deep=fract(p.y/${strip}.);vec3 cut=cuts[int(mod(s,${strips}.))];
float u=p.x*cut.x/${period}.+cut.y*deep+cut.z;
vec4 own=texelFetch(plan,ivec2(int(mod(floor(u),cut.x)),int(mod(s,${strips}.))),0);
vec3 field=own.rgb;
float furrow=(own.a>.5?p.y:p.x+.4*p.y)/2.4,lines=1.-smoothstep(.25,.7,fwidth(furrow));
field*=1.-.2*lines*smoothstep(.35,.65,abs(fract(furrow)-.5)*2.);
// The wheels of the tractor, and what grew more and less
float track=abs(fract(furrow/9.)-.5)*21.6;
field*=1.-.16*lines*smoothstep(.45,.2,abs(track-.9));
field*=.86+.28*grain(p/19.,${period}./19.);
float edge=min(min(fract(u),1.-fract(u))*${period}./cut.x,min(deep,1.-deep)*${strip}.);
field=mix(${glsl(0x74853f)},field,smoothstep(1.,3.2,edge));
// Meadow by the line, and on the hills with woods on them
vec3 meadow=mix(${glsl(0x76893f)},${glsl(0x9c9a54)},smoothstep(.3,.75,.6*grain(p/23.,${period}./23.)+.4*grain(p/6.,1000.)))*(.78+.22*smoothstep(34.,60.,d));
float up=smoothstep(34.,62.,vLand.y+14.*(grain(p/60.,100.)-.5));
vec3 wild=mix(${glsl(0x87965a)},${glsl(0x3f6238)},smoothstep(.3,.56,.6*grain(p/150.,40.)+.4*grain(p/40.,150.)));
wild=mix(wild,${glsl(0x8b8872)},smoothstep(190.,330.,vLand.y+70.*grain(p/60.,100.)));
c=mix(mix(meadow,field,smoothstep(58.,62.,d)*smoothstep(58.,66.,away)),wild,up);
c=mix(c,mix(${glsl(0x6f8a45)},${glsl(0xb3a98c)},smoothstep(-3.6,-5.,vLand.y)),smoothstep(60.,40.,away));
c*=.72+.56*mix(.5,.5*specks(p,1.3)+.5*specks(p,4.5),fade);
c*=.93+.14*grain(p/75.,80.);
// Clouds that go over
c*=1.-.3*smoothstep(.5,.72,grain(p/375.+vec2(0.,3.),16.))*smoothstep(90.,260.,d);
// The road, with its lines
float off=abs(p.y-(${road}.));
if(off<5.4&&vLand.y>-.4){float w=fwidth(p.y)+.02,line=max(smoothstep(.09+w,.09,abs(off-3.5)),smoothstep(.08+w,.08,off)*row(p.x/12.,(blur+fwidth(p.x))/12.,.4));
c=mix(mix(${glsl(0x55595b)},${glsl(0xe4e6e2)},line),c,smoothstep(4.3,5.2,off));}
`;
const bedLook = `
vec2 p=vec2(mod(vLand.x+run,${period}.),vLand.z);
float off=min(abs(p.y),abs(p.y-(${other}))),w=max(.02,blur+fwidth(p.x)),near=1.-smoothstep(18.,110.,length(vViewPosition));
c=${glsl(ballast)}*(.62+.76*mix(.5,.5*specks(p,9.)+.5*specks(p,21.),near));
// Rust that the wheels leave
c=mix(c,${glsl(0x6d4f3c)},.42*smoothstep(1.25,.75,off));
float tie=row(p.x/.6,w/.6,.42)*step(off,1.3);
c=mix(c,${glsl(sleeper)}*(.8+.3*specks(p,6.)),tie);
c=mix(c,${glsl(0x7d8a4e)},smoothstep(.17,.02,vLand.y));
`;
// Water, which takes the sky as it is looked at from lower
const waterLook = `
vec2 p=vLand.xz;
float ripple=grain(p*vec2(.5,.35)+vec2(0.,flow*.7),3000.)+.6*grain(p*vec2(1.7,1.2)+vec2(0.,flow*1.6),10200.)-.8;
vec3 up=(viewMatrix*vec4(.1*ripple,1.,.1*ripple,0.)).xyz;
float low=pow(1.-clamp(dot(normalize(vViewPosition),normalize(up)),0.,1.),3.);
c=mix(${glsl(0x2f5a56)},${glsl(0xa9cbe0)},clamp(low+.16*ripple,0.,1.));
`;

// Metres from the line of the rows of points of the ground, and its height between them, which is what is seen
const sides = [
  ...[
    4, 14, 28, 45, 64, 82, 105, 135, 170, 210, 260, 320, 390, 480, 590, 720, 880, 1040, 1200, 1360,
  ],
  ...[1520, 1680, 1860, 2060, 2300, 2650, 3200, 4200],
];
function seenAt(x, z) {
  const d = Math.abs(z),
    k = Math.max(
      1,
      sides.findIndex((v) => v >= d),
    ),
    [a, b] = [sides[k - 1], sides[k]],
    side = z < 0 ? -1 : 1,
    y = heightAt(x, side * a);
  return y + ((heightAt(x, side * b) - y) * (d - a)) / (b - a);
}
// Ground of a piece of land, from X 0 to `long`
function ground(part, material) {
  const zs = [...sides.map((z) => -z).reverse(), ...sides],
    // Columns every fifteen metres, and closer where the river winds
    xs = [part * long],
    at = [],
    normal = [],
    index = [],
    v = new T.Vector3();
  while (xs.at(-1) < (part + 1) * long - 0.1)
    xs.push(xs.at(-1) + (Math.abs(xs.at(-1) - river) < 120 ? 5 : 15));
  for (const [i, X] of xs.entries())
    for (const [k, z] of zs.entries()) {
      const e = Math.max(2, Math.abs(z) / 60);
      at.push(X, heightAt(X, z), z);
      v.set(
        heightAt(X - e, z) - heightAt(X + e, z),
        2 * e,
        heightAt(X, z - e) - heightAt(X, z + e),
      );
      normal.push(...v.normalize());
      if (!i || !k) continue;
      const b = i * zs.length + k,
        a = b - zs.length;
      index.push(a - 1, a, b, a - 1, b, b - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  const m = new T.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
const greens = [0x5f8a45, 0x527c40, 0x769a4e, 0x86a05a, 0x4d7348, 0x91a356];
// What grows on a piece of land, with the shadow of what is taller
function plants(parent, part, leaves, shade) {
  const from = part * long,
    s = garden(parent, leaves),
    shadows = [],
    luck = (i, k) => chance("land", part, i, k),
    free = (x, z) =>
      stream(x, z) > bank + 4 &&
      Math.abs(x - crossing) > 26 &&
      !(Math.abs(x - village) < 160 && z < -190 && z > -400);
  // `apart` is for those that stand far from the train.
  const put = (kind, x, z, h, c, more) => {
    if (!free(x, z)) return;
    const y = seenAt(x, z);
    s.put(kind, x, y - 0.03 * h, z, h, c, more);
    if (h > 2 && Math.abs(z) < 420 && kind !== "row")
      shadows.push([x, y, z, h, kind === "poplar" ? 0.4 : (more?.wide ?? 1)]);
  };
  // Bushes on both sides of the line, which tell the speed, and some trees up to the road
  for (let i = 0; i < 150; i++) {
    const x = from + long * luck(i, 0),
      z = luck(i, 1) < 0.72 ? -12.5 - 24 * luck(i, 2) : 9.6 + 5 * luck(i, 2) ** 2;
    if (bare(x)) continue;
    put("shrub", x, z, 0.5 + 1.3 * luck(i, 3) ** 2, greens[i % 6], { wide: 1.3 });
    if (i % 9 === 0 && z < -20) put("oak", x + 4, z, 4 + 3 * luck(i, 4), greens[(i + 1) % 6]);
  }
  // Poplars on the far side of the road, in rows with gaps, and by the river
  for (let i = 0; i < long / 8; i++) {
    const x = from + 8 * i + 2 * luck(i, 4);
    if (wave(x, 90, 250) > 0)
      put("poplar", x, -57 - 2 * luck(i, 5), 13 + 6 * luck(i, 6), greens[i % 3]);
  }
  for (let i = 0; i < 260; i++) {
    const z = -14 - 900 * luck(i, 7) ** 1.4,
      x = river + 60 * Math.sin(z / 210) + (i % 2 ? 1 : -1) * (bank + 5 + 16 * luck(i, 8));
    if (Math.floor(x / long) !== part || Math.abs(z - road) < 9) continue;
    if (z > -330)
      put(i % 3 ? "poplar" : "oak", x, z, i % 3 ? 14 + 8 * luck(i, 9) : 8, greens[i % 5]);
    else put("tree", x, z, 10 + 7 * luck(i, 9), greens[i % 5], { wide: 0.8 });
  }
  // What grows on the fields
  for (const line of [-3, -2, -1, 0]) {
    for (const { name, rows } of crops) {
      if (!rows) continue;
      const [dx, dz, kind, h, c, wide] = rows;
      // Further away only what is seen from there
      if (line === -3 && name !== "olives") continue;
      const [z0, z1] = [
        Math.max(line * strip, line ? -1e4 : 66),
        line ? Math.min((line + 1) * strip, -63) : strip,
      ];
      for (let z = z0 + 4; z < z1 - 3; z += dz)
        for (let x = from + 1.3; x < from + long; x += dx) {
          const f = fieldAt(x, z);
          if (f.crop.name !== name || f.edge < 5) continue;
          const own = 0.9 + 0.2 * chance(x, z);
          put(kind, x, z, h * own, c, { wide, turn: kind === "olive" ? undefined : 0 });
        }
    }
  }
  // Trees on their own and hedges between the fields
  for (let i = 0; i < 300; i++) {
    const side = luck(i, 10) < 0.66 ? -1 : 1,
      z = side * (side < 0 ? 66 + 560 * luck(i, 11) ** 1.6 : 95 + 500 * luck(i, 11) ** 1.4),
      x = from + long * luck(i, 13),
      { edge, crop } = fieldAt(x, z);
    if (edge > 6 && crop.name !== "meadow" && i % 6) continue;
    const near = Math.abs(z) < 210;
    put(
      near ? (luck(i, 12) < 0.7 ? "oak" : "pine") : "tree",
      x,
      z,
      6 + 5 * luck(i, 14),
      greens[i % 6],
    );
  }
  for (const z of [-strip, -2 * strip, -3 * strip])
    for (let i = 0; i < long / 5; i++) {
      const x = from + 5 * i;
      if (wave(x, 3 * z, 300) < 0.02) continue;
      const tall = luck(i, z) > 0.6;
      put(
        tall ? "tree" : "shrub",
        x,
        z + 1.5 * luck(i, 15),
        tall ? 5 + 5 * luck(i, 16) : 2,
        greens[i % 6],
        { wide: tall ? 1 : 1.7 },
      );
    }
  // Woods on the hills
  for (let i = 0; i < 3200; i++) {
    const z = (luck(i, 30) < 0.72 ? -1 : 1) * (520 + 1500 * luck(i, 31)),
      x = from + long * luck(i, 32);
    if (heightAt(x, z) < 34 || wave(x, z, 300) < -0.2) continue;
    const fir = luck(i, 34) < 0.6;
    put(
      fir ? "fir" : "tree",
      x,
      z,
      (fir ? 15 : 11) + 8 * luck(i, 33),
      greens[(i % 2) + (fir ? 0 : 1)],
      { wide: fir ? 1 : 1.2 },
    );
  }
  s.close();
  // The sun comes from the front, the right and above.
  const m = new T.InstancedMesh(shade.geometry, shade.material, shadows.length),
    o = new T.Object3D();
  for (const [i, [x, y, z, h, wide]] of shadows.entries()) {
    o.position.set(x - 0.33 * h, y + 0.1, z - 0.5 * h);
    o.rotation.y = Math.atan2(150, 230);
    o.scale.set(0.72 * h * wide, 1, 1.25 * h);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.renderOrder = 1;
  parent.add(m);
}
// A soft spot of shadow of 1 m, on the ground
function spot() {
  const n = 32,
    data = new Uint8Array(4 * n * n);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++)
      data[4 * (j * n + i) + 3] = 255 * (1 - ease(0.45, 1, Math.hypot(i - 15.5, j - 15.5) / 15.5));
  const map = new T.DataTexture(data, n, n);
  map.magFilter = map.minFilter = T.LinearFilter;
  map.needsUpdate = true;
  return {
    geometry: new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    material: new T.MeshBasicMaterial({
      ...{ map, color: 0x14220f, transparent: true, opacity: 0.5, depthWrite: false },
      ...{ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -40 },
    }),
  };
}
// Tall grass and flowers by the line, in a piece that goes on and on
const lawn = 120;
function grass(material) {
  const g = new T.Group(),
    s = garden(g, material),
    dry = [0x8ba24d, 0x9fae58, 0x7c9845, 0xb7b36a, 0x93a650],
    flowers = [0xd8412c, 0xe9d24a, 0xf2efe4, 0xd8412c, 0x8f6bb8];
  for (let i = 0; i < 8200; i++) {
    const luck = (k) => chance("lawn", i, k),
      near = luck(0) < 0.62,
      z = near ? 4.7 + 27 * luck(1) ** 1.3 : other - 4.6 - 30 * luck(1) ** 1.2,
      x = lawn * luck(2);
    if (Math.abs(z - road) < 6.5) continue;
    // Flowers grow together.
    const patch = Math.floor(luck(5) * 26),
      flower = i % 5 === 0;
    if (flower)
      s.put(
        "shrub",
        lawn * chance("patch", patch) + 7 * luck(6),
        0.18 + 0.3 * luck(7),
        z,
        0.13,
        flowers[patch % 5],
        { wide: 0.8 },
      );
    else s.put("grass", x, -0.05, z, 0.26 + 0.4 * luck(3) ** 2, dry[i % 5], { wide: 1.9 });
  }
  s.close();
  return g;
}
// Bridge of a road over the line, with its slopes of earth at both ends
function bridge() {
  const top = 8.4,
    pale = 0xb9bab4;
  for (const [z0, z1] of [
    [-240, -72],
    [78, 250],
  ])
    prismZ(0x8a9558, z0, z1, [
      [-21, -1],
      [21, -1],
      [6, top - 0.75],
      [-6, top - 0.75],
    ]);
  box(0, top - 0.5, 3, 11, 1, 151, pale);
  box(0, top + 0.02, 3, 8, 0.1, 480, 0x55595b);
  for (const s of [-1, 1]) {
    box(s * 5.3, top + 0.45, 3, 0.3, 0.9, 151, pale);
    for (const z of [-64, -24, 14, 50]) {
      box(s * 3.4, top / 2 - 0.6, z, 1.1, top - 0.6, 1.1, 0xa9aaa4, null, cylinder);
      box(0, top - 1.3, z, 9.4, 0.7, 1.3, pale);
    }
  }
  return bake();
}
const walls = [0xece6d8, 0xe2d5bd, 0xf1eee6, 0xd9c8ab],
  roofs = [0xa9573b, 0xb56a48, 0x9b4f38];
// A house of w by d with its middle at x, z, and with its ground at y
function house(x, y, z, w, d, h, wall, roof) {
  box(x, y + h / 2, z, w, h, d, wall);
  prismZ(roof, z - d / 2 - 0.3, z + d / 2 + 0.3, [
    [x - w / 2 - 0.4, y + h],
    [x + w / 2 + 0.4, y + h],
    [x, y + h + Math.min(3.2, 0.3 * w)],
  ]);
  box(x + 0.22 * w, y + h + Math.min(2.4, 0.24 * w), z - 0.2 * d, 0.7, 1.5, 0.7, wall);
  for (let up = h - 1.7; up > 1; up -= 2.9)
    for (const s of [-0.28, 0, 0.28]) box(x + s * w, y + up, z + d / 2, 1, 1.3, 0.12, 0x3c4a52);
}
// The station, with a platform by the track of the others, and the village around its church
function houses() {
  const pale = 0xcfcabd,
    back = other - 1.75;
  box(0, 0.26, back - 2.3, 170, 0.6, 4.6, pale);
  box(0, 0.57, back - 0.5, 170, 0.03, 0.4, 0xe9c13a);
  box(0, 0.1, back - 11.5, 60, 0.3, 14, 0xb8b3a6);
  for (const [x, w, h] of [
    [0, 15, 7.6],
    [-12, 11, 4.4],
    [12, 11, 4.4],
  ])
    house(x, 0.2, back - 11.5, w, 8, h, 0xf0e3c4, roofs[0]);
  for (const x of [-15, -9, -3, 3, 9, 15]) box(x, 1.3, back - 7.45, 1.2, 2.3, 0.12, 0x4b5f3f);
  box(0, 4.1, back - 5, 38, 0.22, 4.6, 0x7a3b2c);
  for (let x = -18; x <= 18; x += 6) box(x, 2.2, back - 3.3, 0.18, 3.7, 0.18, 0x38464d);
  for (const x of [-70, -45, 45, 70]) {
    box(x, 2.6, back - 3.6, 0.12, 4.6, 0.12, 0x38464d);
    box(x, 4.9, back - 3.1, 0.2, 0.12, 1.3, 0xdfe5e7);
    box(x + 6, 0.95, back - 3.8, 2.2, 0.12, 0.6, 0x7a5a3c);
  }
  for (let i = 0; i < 46; i++) {
    const a = 2.4 * i,
      far = 24 + 16 * Math.sqrt(i);
    const [x, z] = [1.1 * far * Math.cos(a), -290 + 0.62 * far * Math.sin(a)];
    house(
      ...[x, heightAt(village + x, z) - 1, z],
      ...[8 + (i % 3) * 1.5, 9 + (i % 4), 5 + (i % 3) * 1.6, walls[i % 4], roofs[i % 3]],
    );
  }
  const y = heightAt(village, -290) - 1;
  house(0, y, -290, 12, 26, 11, walls[2], roofs[0]);
  box(0, y + 12, -274, 6, 24, 6, walls[1]);
  prismZ(roofs[1], -277.4, -270.6, [
    [-3.4, y + 24],
    [3.4, y + 24],
    [0, y + 29],
  ]);
  return bake();
}
// The line and the road over the river
function crossingOver() {
  const pale = 0xc2beb2,
    dark = 0xa7a498,
    span = 2 * bank + 14;
  for (const [z, wide] of [
    [other / 2, 14.4],
    [road, 12],
  ]) {
    box(0, -0.55, z, span, 1.1, wide, pale);
    for (const s of [-1, 1]) {
      box(0, 0.12, z + s * (wide / 2 - 0.2), span, 0.5, 0.4, pale);
      box(0, 1.1, z + s * (wide / 2 - 0.2), span, 0.07, 0.07, 0x6c787d);
      box(0, 0.75, z + s * (wide / 2 - 0.2), span, 0.05, 0.05, 0x6c787d);
      for (let x = -span / 2 + 0.5; x < span / 2; x += 2.5)
        box(x, 0.7, z + s * (wide / 2 - 0.2), 0.07, 0.8, 0.07, 0x6c787d);
    }
    for (const x of [-0.3 * span, 0, 0.3 * span]) {
      box(x, -1.6, z, 2.6, 1.1, wide - 1.5, dark);
      for (const s of [-1, 1]) box(x, -5, z + 0.28 * s * wide, 1.7, 7, 1.7, dark, null, cylinder);
    }
  }
  box(0, 0.03, road, span, 0.06, 10.6, 0x55595b);
  return bake();
}
// The river, from X `river`
function water(material) {
  const zs = Array.from({ length: 90 }, (_, i) => 1100 - 32 * i),
    at = zs.flatMap((z) =>
      [-1, 1].flatMap((s) => [river + 60 * Math.sin(z / 210) + 42 * s, level, z]),
    ),
    g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setIndex(
    zs.slice(1).flatMap((_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i, 2 * i + 3, 2 * i + 2]),
  );
  g.computeVertexNormals();
  return new T.Mesh(g, material);
}
// Farms, each one with its sheds, its silo and its bales
function farm(x, z) {
  const y = heightAt(x, z) - 0.6;
  house(0, y, z, 16, 9, 6.4, walls[2], roofs[0]);
  house(15, y, z - 3, 12, 8, 4, walls[0], roofs[1]);
  house(-20, y, z - 6, 14, 22, 5.5, walls[3], 0x8a9196);
  for (const [i, h] of [9, 11].entries()) {
    box(-33 - 5 * i, y + h / 2, z, 4.4, h, 4.4, 0xc6ccce, null, cylinder);
    box(-33 - 5 * i, y + h + 0.4, z, 3.2, 0.9, 3.2, 0xb1b9bc, null, cylinder);
  }
  return bake();
}
// Round bales of straw on the fields that have been cut, from X 0 of the period
function bales(part) {
  for (let i = 0; i < 90; i++) {
    const x = part * long + long * chance("bale", part, i),
      z = -66 - 200 * chance("bale", i, part),
      f = fieldAt(x, z);
    if (f.crop.name !== "stubble" || f.edge < 8 || stream(x, z) < 70) continue;
    const b = box(x, heightAt(x, z) + 0.7, z, 1.5, 1.35, 1.5, 0xd9bb6c, null, cylinder);
    b.rotation.set(0, 0, Math.PI / 2);
    b.rotateOnAxis(new T.Vector3(1, 0, 0), 3 * chance(i));
  }
  // Pylons of the power line, along the second hedge
  const apart = long / 3,
    line = -232;
  for (let i = 0; i < 3; i++) {
    const [x0, x1] = [i, i + 1].map((k) => part * long + (k + 0.5) * apart),
      [y0, y1] = [x0, x1].map((x) => heightAt(x, line)),
      top = 27;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      beam(
        [x0 + 2.2 * a, y0 - 1, line + 2.2 * b],
        [x0 + 0.4 * a, y0 + top, line + 0.4 * b],
        0.22,
        0x87939a,
      );
      for (let k = 0; k < 5; k++) {
        const w = (f) => 2.2 - 1.8 * f,
          [f, g] = [k / 5, (k + 1) / 5];
        beam(
          [x0 + a * w(f), y0 + top * f, line + b * w(f)],
          a * b > 0
            ? [x0 - a * w(g), y0 + top * g, line + b * w(g)]
            : [x0 + a * w(g), y0 + top * g, line - b * w(g)],
          ...[0.12, 0x87939a],
        );
      }
    }
    for (const [h, out] of [
      [19, 4.6],
      [23, 3.8],
    ]) {
      beam([x0, y0 + h, line - out], [x0, y0 + h, line + out], 0.3, 0x87939a);
      for (const s of [-1, 1])
        for (let k = 0; k < 8; k++) {
          const sag = (f) => y0 + (y1 - y0) * f + h - 1.2 - 28 * f * (1 - f);
          beam(
            [x0 + (apart * k) / 8, sag(k / 8), line + s * out],
            [x0 + (apart * (k + 1)) / 8, sag((k + 1) / 8), line + s * out],
            ...[0.07, iron],
          );
        }
    }
  }
  return bake();
}
// Tower of a wind turbine and, apart, its three blades around its hub at 0, 0, 0
function turbine() {
  box(0, 39, 0, 3, 82, 3, 0xe9edee, null, cylinder);
  box(0, 80, 1.5, 3, 3.2, 8, 0xe9edee);
  const tower = bake();
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3;
    beam([0, 0, 0], [20 * Math.sin(a), 20 * Math.cos(a), 0], 1.5, 0xf2f5f5);
    beam(
      [18 * Math.sin(a), 18 * Math.cos(a), 0],
      [41 * Math.sin(a), 41 * Math.cos(a), 0],
      0.8,
      0xf2f5f5,
    );
  }
  return [tower, bake()];
}
// The wires over both tracks between two masts, from X 0 to `bay`. The masts hold them from outside.
// Without `close` they have less detail, to be seen from far away.
function wires(close) {
  const contact = 6.18,
    carrier = 7.7;
  for (const [z, s] of [
    [0, 1],
    [other, -1],
  ]) {
    const m = z + s * 3.05;
    box(0, 0.25, m, 0.9, 0.6, 0.9, 0xa9aaa4);
    for (const e of [-0.13, 0.13]) box(0, 4.6, m + e, 0.26, 8.6, 0.03, 0x8d989f);
    box(0, 4.6, m, 0.03, 8.6, 0.26, 0x8d989f);
    if (!close) continue;
    pipe(zinc, [0, 7.95, m - 0.5 * s], [0, carrier + 0.05, z], 0.035);
    pipe(zinc, [0, 6.35, m - 0.5 * s], [0, carrier, z], 0.035);
    pipe(zinc, [0, 6.75, m - s], [0, contact + 0.35, z - 0.5 * s], 0.03);
    for (const y of [7.95, 6.35]) pipe(0x7a3b2c, [0, y, m], [0, y, m - 0.5 * s], 0.07);
    beam([0, contact, z], [bay, contact, z], 0.03, iron);
    const up = (f) => carrier - 4 * f * (1 - f);
    for (let i = 0; i < 8; i++) {
      const [f, g] = [i / 8, (i + 1) / 8];
      beam([bay * f, up(f), z], [bay * g, up(g), z], 0.028, iron);
      if (i) beam([bay * f, up(f), z], [bay * f, contact, z], 0.016, iron);
    }
  }
  return bake();
}
// Rails of both tracks, as long as a bay
function rails() {
  const plain = bar();
  for (const z of [0, other])
    for (const s of [-gauge, gauge]) {
      box(bay / 2, 0.33, z + s, bay, 0.14, 0.15, 0x6b5648, null, plain);
      box(bay / 2, 0.41, z + s, bay, 0.04, 0.075, 0xb4bec3, null, plain);
    }
  return bake();
}
// Fence of posts and wires along the line, as long as a bay
function fence() {
  for (const z of [other - 6.6, 8.6]) {
    for (let x = 2.5; x < bay; x += 5) box(x, 0.6, z, 0.09, 1.3, 0.09, 0x9a978c);
    for (const y of [0.55, 1.05]) box(bay / 2, y, z, bay, 0.02, 0.02, 0x7d8387);
  }
  return bake();
}

const farms = [
    [560, -178],
    [3010, -120],
    [4720, -205],
  ],
  mills = [330, 720, 1080, 4650, 5010, 5400].map((x, i) => [x, -1330 - 130 * (i % 2)]);
// Returns the land in a group, with run(), which moves it on every frame.
export function countryside() {
  const land = new T.Group(),
    uniforms = {
      blur: { value: 0 },
      run: { value: 0 },
      flow: { value: 0 },
      plan: { value: plan() },
      cuts: { value: cuts.map((c) => new T.Vector3(...c)) },
    },
    earth = painted(
      uniforms,
      "land",
      `uniform sampler2D plan;uniform vec3 cuts[${strips}];`,
      landLook,
    ),
    leaves = leafy(),
    shade = spot(),
    rotors = [],
    pieces = []; // [group, X of its place in the first period]
  const [tower, blades] = turbine();
  // A mesh with the same copies as another one, which share what they take in the graphics card
  const twin = (m) => {
    if (!m.isInstancedMesh) {
      const copy = m.clone();
      if (rotors.includes(m)) rotors.push(copy);
      return copy;
    }
    const own = new T.InstancedMesh(m.geometry, m.material, 0);
    return Object.assign(own, {
      ...{ instanceMatrix: m.instanceMatrix, instanceColor: m.instanceColor, count: m.count },
      ...{ castShadow: m.castShadow, receiveShadow: m.receiveShadow, renderOrder: m.renderOrder },
      userData: m.userData,
    });
  };
  for (let part = 0; part < parts; part++) {
    const first = group(land);
    first.add(ground(part, earth));
    plants(first, part, leaves, shade);
    for (const [at, make] of [
      [part * long, () => bales(part).translate(-part * long, 0, 0)],
      [crossing, bridge],
      [village, houses],
      [river, crossingOver],
      ...farms.map(([x, z]) => [x, () => farm(x, z)]),
    ]) {
      if (Math.floor(at / long) !== part) continue;
      const m = new T.Mesh(make(), tinted);
      m.position.x = at;
      m.receiveShadow = true;
      first.add(m);
    }
    if (Math.floor(river / long) === part)
      first.add(water(painted(uniforms, "water", "uniform float flow;", waterLook)));
    for (const [x, z] of mills) {
      if (Math.floor(x / long) !== part) continue;
      const y = heightAt(x, z);
      for (const [i, geometry] of [tower, blades].entries()) {
        const m = new T.Mesh(geometry, tinted);
        m.position.set(x, y + (i ? 80 : 0), z + (i ? 6.5 : 0));
        if (i) rotors.push(m);
        first.add(m);
      }
    }
    for (let c = 0; c < copies; c++) {
      const g = c ? group(land) : first;
      if (c) g.add(...first.children.map(twin));
      pieces.push([g, part * long, c * period]);
    }
  }
  // Ballast of both tracks
  const outline = [
      [other - 4.2, 0],
      [other - 2.3, 0.21],
      [2.3, 0.21],
      [4.2, 0],
    ],
    bed = new T.BufferGeometry();
  bed.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [-reach, 0, reach].flatMap((x) => outline.flatMap(([z, y]) => [x, y, z])),
      3,
    ),
  );
  bed.setIndex(
    [0, 1].flatMap((i) =>
      [0, 1, 2].flatMap((k) => {
        const a = 4 * i + k,
          b = a + 4;
        return [a, a + 1, b + 1, a, b + 1, b];
      }),
    ),
  );
  bed.computeVertexNormals();
  const track = new T.Mesh(bed, painted(uniforms, "bed", "uniform float run;", bedLook));
  track.receiveShadow = true;
  land.add(track);
  // What repeats at every bay: a geometry and the bays of it to each side of the train, but for the ones
  // that are nearer than `skip`
  const bays = group(land),
    row = (geometry, many, { skip = 0, parent = bays } = {}) => {
      const list = Array.from({ length: 2 * many + 1 }, (_, i) => i - many).filter(
          (i) => Math.abs(i) >= skip,
        ),
        m = new T.InstancedMesh(geometry, tinted, list.length);
      for (const [i, k] of list.entries())
        m.setMatrixAt(i, new T.Matrix4().makeTranslation(k * bay, 0, 0));
      m.frustumCulled = false;
      parent.add(m);
      return m;
    };
  row(wires(true), 16).castShadow = true;
  row(wires(false), 60, { skip: 17 });
  const posts = row(fence(), 9);
  // Grass, only near and not where the line has none
  const turf = [
      ...grass(
        leafy(
          `vec4 stand=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);float land=mod(stand.x+run,${period}.);
transformed.y*=1.-smoothstep(60.,150.,distance(stand.xyz,cameraPosition));
transformed*=step(${bank + 8}.,abs(land-${river}.))*(stand.z<0.?step(95.,abs(land-${village}.)):1.);`,
          { run: uniforms.run },
        ),
      ).children,
    ],
    lawns = [-1, 0, 1].map((k) => {
      const g = group(land);
      g.add(...(k ? turf.map(twin) : turf));
      return g;
    });
  // The rails look the same all along, so they stay with the train.
  row(rails(), 80, { parent: land }).receiveShadow = true;
  // Cars on the road, on both sides: they repeat every kilometre and a half.
  const lap = 1500,
    cars = [
      [31, road + 1.75, Math.PI / 2],
      [-27, road - 1.75, -Math.PI / 2],
    ].map(([speed, z, turn], k) => {
      const g = group(land),
        s = scatter(g, false);
      for (let i = 0; i < 9; i++)
        for (let c = -2; c < 2; c++)
          s.put(
            "car",
            ...[c * lap + (i + 0.7 * chance("car", k, i)) * (lap / 9), 0.02, z],
            ...[1, paints[(i * 3 + k) % paints.length], { turn }],
          );
      s.close();
      return { g, speed, x: 0 };
    });
  let gone = 0;
  const placeOf = new T.Matrix4();
  return Object.assign(land, {
    // Metres that the train goes in dt seconds, at `speed` metres a second. It is looked at around `eye`.
    run(speed, dt, eye = 0) {
      const before = Math.floor(gone / bay);
      gone = mod(gone + speed * dt, period);
      uniforms.flow.value += dt;
      for (const [i, m] of rotors.entries()) m.rotation.z = 1.1 * uniforms.flow.value + i;
      for (const [i, g] of lawns.entries())
        g.position.x = lawn * (Math.floor((eye + gone) / lawn) + i - 1) - gone;
      if (Math.floor(gone / bay) !== before || !dt) {
        for (let i = 0; i < posts.count; i++) {
          const x = (Math.floor(gone / bay) + i - 9) * bay;
          posts.setMatrixAt(
            i,
            placeOf.makeTranslation((i - 9) * bay, bare(mod(x + bay / 2, period)) ? -50 : 0, 0),
          );
        }
        posts.instanceMatrix.needsUpdate = true;
      }
      uniforms.run.value = gone;
      uniforms.blur.value = speed / 48; // what a film leaves open
      for (const [g, x, c] of pieces) {
        g.position.x = mod(x + c - gone + reach, 2 * reach) - reach - x;
        const far = Math.abs(g.position.x + x + long / 2 - eye) > 1700;
        for (const m of g.children) m.visible = !(far && m.userData.small);
      }
      bays.position.x = -(gone % bay);
      for (const car of cars) {
        car.x = mod(car.x + (car.speed - speed) * dt, lap);
        car.g.position.x = car.x;
      }
    },
  });
}
