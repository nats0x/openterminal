// The country that a train goes through on its way: a line of two tracks with its wires, fields, a road
// with its cars, a village and a bridge over the line. The train stays still at Z 0, going to +X, and all
// this goes by. It repeats every three kilometres.
import * as T from "three";
import { ease } from "../model/coast.js";
import { noise as chance } from "../model/noise.js";
import { bake, beam, box, cylinder, group, tinted } from "./kit.js";
import { iron, pipe, prismZ, zinc } from "./makers/parts.js";
import { ballast, bar, gauge, sleeper } from "./railtrack.js";
import { glsl, noise } from "./relief.js";
import { greens, paints, scatter } from "./scatter.js";

const period = 3000,
  parts = 4, // pieces of land of a period, each one drawn where it is seen
  long = period / parts,
  copies = 3,
  reach = (copies * period) / 2, // metres of land to each side of the train
  bay = 50, // between two masts of the wires
  other = -4.3, // Z of the track of the trains that go the other way
  road = -46, // and of the middle of the road
  crossing = 1130, // X of the bridge
  village = 2100;
const mod = (n, k) => ((n % k) + k) % k;

// Height of the land: flat by the line, fields that go up little by little and hills behind them
const wave = (x, z, size) => noise(x / size, z / size, period / size);
function heightAt(x, z) {
  const d = Math.abs(z),
    hills = ease(600, 2300, d),
    ridge = Math.max(0, 1 - 1.9 * Math.abs(wave(x, z + 400, 1500)));
  return (
    ease(64, 330, d) * (0.028 * (Math.min(d, 900) - 64) + 11 * wave(x, z, 500)) +
    hills * (190 * ridge ** 1.6 + 60 * wave(x, z, 500) + 26 * wave(x, z, 250) + 26)
  );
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
// Share of a row of marks, one for each unit and \`full\` of it, that is seen in w units from x
float row(float x,float w,float full){vec2 e=vec2(x,x+w),n=floor(e)*full+min(fract(e),full);return (n.y-n.x)/w;}`;
// A plain material that paints itself with \`body\`, which has the place of each point in vLand and leaves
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
const crops = [0xc9b06a, 0x6f8f45, 0x8ba05e, 0xb79f68, 0x86694c, 0x557a3c, 0xa8a55c, 0x7b9850];
const landLook = `
float d=abs(vLand.z),fade=1.-smoothstep(120.,900.,length(vViewPosition));
vec2 p=vLand.xz;
// Fields, in strips along the line
float strip=floor(p.y/137.),many=11.+floor(8.*dice(vec2(strip,3.))),
 u=p.x*many/${period}.+.3*fract(p.y/137.)*(dice(vec2(strip,7.))-.5)+dice(vec2(strip,1.)),
 which=dice(vec2(mod(floor(u),many),strip));
vec3 field=crop[int(which*8.)];
float along=dice(vec2(which*91.,2.)),furrow=(along>.5?p.y:p.x+.4*p.y)/2.4;
field*=1.-.2*(1.-smoothstep(.25,.7,fwidth(furrow)))*smoothstep(.35,.65,abs(fract(furrow)-.5)*2.);
float edge=min(min(fract(u),1.-fract(u))*${period}./many,min(fract(p.y/137.),1.-fract(p.y/137.))*137.);
field=mix(${glsl(0x6d7d45)},field,smoothstep(1.,3.2,edge));
// Meadow by the line, and on the hills with woods on them
vec3 meadow=mix(${glsl(0x8c9a55)},${glsl(0xb0a566)},smoothstep(.35,.7,grain(p/23.,${period}./23.)));
float up=smoothstep(34.,62.,vLand.y+14.*(grain(p/60.,50.)-.5));
vec3 wild=mix(${glsl(0x8a9a5c)},${glsl(0x44683f)},smoothstep(.36,.6,.6*grain(p/150.,20.)+.4*grain(p/40.,75.)));
c=mix(mix(meadow,field,smoothstep(58.,62.,d)),wild,up);
c*=.72+.56*mix(.5,.5*specks(p,1.3)+.5*specks(p,4.5),fade);
c*=.93+.14*grain(p/75.,40.);
// The road, with its lines
float off=abs(p.y-(${road}.));
if(off<5.4){float w=fwidth(p.y)+.02,line=max(smoothstep(.09+w,.09,abs(off-3.5)),smoothstep(.08+w,.08,off)*row(p.x/12.,(blur+fwidth(p.x))/12.,.4));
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

// Ground of a piece of land, from X 0 to \`long\`
function ground(part, material) {
  const side = [4, 14, 28, 45, 64, 82, 105, 135, 170, 210, 260, 320, 390, 480, 590, 720, 880],
    rows = [...side, 1080, 1300, 1560, 1860, 2200, 2600, 3200, 4200],
    zs = [...rows.map((z) => -z).reverse(), ...rows],
    n = 50,
    at = [],
    normal = [],
    index = [],
    v = new T.Vector3();
  for (let i = 0; i <= n; i++)
    for (const [k, z] of zs.entries()) {
      const x = (i * long) / n,
        X = part * long + x,
        e = Math.max(2, Math.abs(z) / 60);
      at.push(x, heightAt(X, z), z);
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
  g.translate(part * long, 0, 0); // the marks go by the place in the whole period
  const m = new T.Mesh(g, material);
  m.receiveShadow = true;
  return m;
}
// Trees of a piece of land: rows of poplars by the road, olive groves, hedges and woods
function plants(parent, part) {
  const from = part * long,
    s = scatter(parent, false),
    dry = [0x7d8a4e, 0x9a9a58, 0x6f7f45, 0xb3a565],
    luck = (i, k) => chance("land", part, i, k),
    free = (x, z) =>
      Math.abs(x - crossing) > 26 && !(Math.abs(x - village) < 150 && z < -190 && z > -400);
  const put = (kind, x, z, h, c, more) => {
    if (free(x, z)) s.put(kind, x, heightAt(x, z) - 0.15, z, h, c, more);
  };
  // Tufts of grass and low bushes by the line, which is what tells the speed
  for (let i = 0; i < 620; i++) {
    const z = (luck(i, 1) < 0.4 ? -1 : 1) * (9.5 + 26 * luck(i, 2) ** 1.5),
      big = i % 12 === 0,
      h = big ? 0.45 + 0.5 * luck(i, 3) : 0.22 + 0.3 * luck(i, 3);
    if (z < -36) continue;
    const x = from + long * luck(i, 0);
    // Only the crown is out of the ground.
    s.put("round", x, heightAt(x, z) - 1.15 * h, z, 2.2 * h, dry[i % 4], { wide: 0.8 });
  }
  // Poplars on the far side of the road, in rows with gaps
  for (let i = 0; i < long / 7; i++) {
    const x = from + 7 * i + 3 * luck(i, 4);
    if (wave(x, 90, 250) > -0.1)
      put("cypress", x, -57 - 2 * luck(i, 5), 12 + 7 * luck(i, 6), greens[i % 6], { wide: 0.72 });
  }
  // Trees on their own and hedges between the fields
  for (let i = 0; i < 230; i++) {
    const side = luck(i, 10) < 0.62 ? -1 : 1,
      z = side * (side < 0 ? 72 + 560 * luck(i, 11) ** 1.6 : 95 + 500 * luck(i, 11) ** 1.4),
      kind = luck(i, 12) < 0.72 ? "round" : "pine";
    put(kind, from + long * luck(i, 13), z, 5 + 5 * luck(i, 14), greens[i % 6]);
  }
  // Olive groves, in squares of trees at the same distance
  for (let k = 0; k < 3; k++) {
    const x0 = from + 60 + 230 * k + 40 * luck(k, 20),
      z0 = k % 2 ? 110 + 60 * luck(k, 21) : -95 - 150 * luck(k, 21);
    for (let i = 0; i < 13; i++)
      for (let j = 0; j < 8; j++)
        put("round", x0 + 8.5 * i, z0 + (z0 < 0 ? -8.5 : 8.5) * j, 3.6 + luck(i, j), 0x75875c, {
          wide: 1.25,
        });
  }
  // Woods on the hills
  for (let i = 0; i < 520; i++) {
    const z = (luck(i, 30) < 0.6 ? -1 : 1) * (620 + 1300 * luck(i, 31)),
      x = from + long * luck(i, 32);
    if (heightAt(x, z) > 34) put("fir", x, z, 13 + 9 * luck(i, 33), greens[i % 3], { wide: 1.3 });
  }
  s.close();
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
// Houses around their church
function houses() {
  const walls = [0xece6d8, 0xe2d5bd, 0xf1eee6, 0xd9c8ab],
    roofs = [0xa9573b, 0xb56a48, 0x9b4f38],
    house = (x, z, w, d, h, wall, roof) => {
      const y = heightAt(village + x, z) - 1;
      box(x, y + h / 2, z, w, h, d, wall);
      prismZ(roof, z - d / 2 - 0.3, z + d / 2 + 0.3, [
        [x - w / 2 - 0.4, y + h],
        [x + w / 2 + 0.4, y + h],
        [x, y + h + 0.3 * w],
      ]);
      for (const s of [-0.25, 0.25]) box(x + s * w, y + h - 1.7, z + d / 2, 1, 1.3, 0.1, 0x3c4a52);
    };
  for (let i = 0; i < 46; i++) {
    const a = 2.4 * i,
      far = 24 + 16 * Math.sqrt(i);
    house(
      ...[1.1 * far * Math.cos(a), -290 + 0.62 * far * Math.sin(a)],
      ...[8 + (i % 3) * 1.5, 9 + (i % 4), 5 + (i % 3) * 1.6, walls[i % 4], roofs[i % 3]],
    );
  }
  const y = heightAt(village, -290) - 1;
  house(0, -290, 12, 26, 11, walls[2], roofs[0]);
  box(0, y + 12, -274, 6, 24, 6, walls[1]);
  prismZ(roofs[1], -277.4, -270.6, [
    [-3.4, y + 24],
    [3.4, y + 24],
    [0, y + 29],
  ]);
  return bake();
}
// The wires over both tracks between two masts, from X 0 to \`bay\`. The masts hold them from outside.
// Without \`close\` they have less detail, to be seen from far away.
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

// Returns the land in a group, with run(), which moves it on every frame.
export function countryside() {
  const land = new T.Group(),
    uniforms = {
      blur: { value: 0 },
      run: { value: 0 },
      crop: { value: crops.map((c) => new T.Color(c)) },
    },
    earth = painted(uniforms, "land", "uniform vec3 crop[8];", landLook),
    pieces = []; // [group, X of its place in the first period]
  // A mesh with the same copies as another one, which share what they take in the graphics card
  const twin = (m) => {
    if (!m.isInstancedMesh) return m.clone();
    const own = new T.InstancedMesh(m.geometry, m.material, 0);
    return Object.assign(own, {
      ...{ instanceMatrix: m.instanceMatrix, instanceColor: m.instanceColor, count: m.count },
      ...{ castShadow: m.castShadow, receiveShadow: m.receiveShadow },
    });
  };
  for (let part = 0; part < parts; part++) {
    const first = group(land);
    first.add(ground(part, earth));
    plants(first, part);
    for (const [at, make] of [
      [crossing, bridge],
      [village, houses],
    ]) {
      if (Math.floor(at / long) !== part) continue;
      const m = new T.Mesh(make(), tinted);
      m.position.x = at;
      m.receiveShadow = true;
      first.add(m);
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
  // that are nearer than \`skip\`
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
  row(fence(), 9);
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
  return Object.assign(land, {
    // Metres that the train goes in dt seconds, at \`speed\` metres a second
    run(speed, dt) {
      gone = mod(gone + speed * dt, period);
      uniforms.run.value = gone;
      uniforms.blur.value = speed / 48; // what a film leaves open
      for (const [g, x, c] of pieces)
        g.position.x = mod(x + c - gone + reach, 2 * reach) - reach - x;
      bays.position.x = -(gone % bay);
      for (const car of cars) {
        car.x = mod(car.x + (car.speed - speed) * dt, lap);
        car.g.position.x = car.x;
      }
    },
  });
}
