// The signal of the machines: a ring on the ground that beats with each position that comes in, an
// arrow to where it goes and the trail of the last seconds. A checkbox of the settings shows it.
import * as T from "three";
import { laneSignal, lost, trail } from "../model/signal.js";
import { group } from "./kit.js";
import { scene } from "./stage.js";
import { lanes } from "./sts.js";
import "./vehicles.js"; // gives each lane its `rigs` and its `fleet`

export const signals = group(scene);
signals.visible = false;
// The machines of the lanes, each with its `signal` as laneSignal() gives it, or null out of sight
export const tracked = lanes.map((lane) =>
  lane.rigs.map((rig, k) => ({ lane, rig, k, signal: null })),
);
const external = 100, // most units that come from outside, as in server/live.py
  count = tracked.flat().length + external,
  radius = 8.6; // m, over the length of a truck
// Blue when it is good, orange when it is low and red when it is lost
const shade = `vec3 shade(float level){return level<.5?vec3(.0,.53,.91):level<1.5?vec3(1.,.27,.01):vec3(1.,.03,.02);}
`;
// Material of the marks on the ground, which is drawn over it
const material = (vertexShader, fragmentShader, over) =>
  new T.ShaderMaterial({
    vertexShader,
    fragmentShader: `${shade}${fragmentShader}`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -over,
    polygonOffsetUnits: -over,
  });
// Level, metres of doubt, seconds since the last position, up to 1, and 1 if it has an arrow
const about = new T.InstancedBufferAttribute(new Float32Array(count * 4), 4);
const rings = new T.InstancedMesh(
  new T.PlaneGeometry(36, 36).rotateX(-Math.PI / 2).setAttribute("about", about),
  material(
    `attribute vec4 about;varying vec2 at;varying vec4 vAbout;
void main(){at=position.xz;vAbout=about;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
    `varying vec2 at;varying vec4 vAbout;
float band(float r,float a,float b){float w=fwidth(r);return smoothstep(a-w,a+w,r)*(1.-smoothstep(b-w,b+w,r));}
void main(){
float R=${radius.toFixed(1)},r=length(at),turn=atan(at.y,at.x)*1.2732;
bool gone=vAbout.x>1.5;
// Whole when it is good, in pieces when it is low and in few pieces when it is lost
float a=band(r,R,R+.4)*(gone?step(.42,fract(turn)):vAbout.x>.5?step(.3,fract(turn*2.)):1.);
a=max(a,.18*(1.-smoothstep(0.,R,r)));
a=max(a,.3*band(r,R,R+vAbout.y));
if(!gone){
float beat=R+vAbout.z*6.,left=1.-vAbout.z;
a=max(a,left*left*.75*band(r,beat-.3,beat+.02));
vec2 f=vec2(-at.x-R-1.,abs(at.y));float w=fwidth(at.x)+.01;
a=max(a,vAbout.w*smoothstep(-w,w,f.x)*smoothstep(-w,w,(2.2-f.x)*.62-f.y));
}
if(a<.01)discard;
gl_FragColor=vec4(shade(vAbout.x),a);
#include <colorspace_fragment>
}`,
    4,
  ),
  count,
);
// The trail: a strip from each position to the one before
const strips = new T.InstancedBufferGeometry(),
  ends = new T.InstancedBufferAttribute(new Float32Array(count * trail * 4), 4),
  // Level, and how old it is from 0 to 1
  age = new T.InstancedBufferAttribute(new Float32Array(count * trail * 2), 2);
strips.setAttribute(
  "position",
  new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3),
);
strips.setIndex([0, 1, 2, 0, 2, 3]);
strips.setAttribute("ends", ends);
strips.setAttribute("age", age);
const trails = new T.Mesh(
  strips,
  material(
    `attribute vec4 ends;attribute vec2 age;varying vec2 vAge;varying vec3 at;
void main(){vec2 d=ends.zw-ends.xy;float l=length(d);
vec2 u=l>.01?d/l:vec2(1.,0.),q=ends.xy+d*position.x+vec2(-u.y,u.x)*position.y*.5;
at=vec3(position.x*l,position.y*.5,l);vAge=vec2(age.x,age.y+position.x*${(1 / trail).toFixed(4)});
gl_Position=projectionMatrix*modelViewMatrix*vec4(q.x,0.,q.y,l>.01?1.:0.);}`,
    `varying vec2 vAge;varying vec3 at;
void main(){
// A line, with a dot where each position came
float w=fwidth(at.y)+.02,spot=min(length(at.xy),length(vec2(at.x-at.z,at.y)));
float a=max(.6*(1.-smoothstep(.13-w,.13+w,abs(at.y))),1.-smoothstep(.45-w,.45+w,spot))*(1.-vAge.y);
if(a<.01)discard;
gl_FragColor=vec4(shade(vAge.x),a);
#include <colorspace_fragment>
}`,
    3,
  ),
);
for (const [m, order] of [
  [trails, 5],
  [rings, 6],
]) {
  m.position.y = 0.07;
  m.frustumCulled = false;
  m.renderOrder = order;
  signals.add(m);
}
const beats = lanes.map(() => null),
  turned = new T.Matrix4(),
  bigger = new T.Matrix4();
// Asks the model for the signal of the lanes again, once a second for each one
export function listen(t) {
  for (const [i, lane] of lanes.entries()) {
    // The lanes do not beat at the same time
    const beat = Math.floor(t + i * 0.37);
    if (beats[i] === beat) continue;
    beats[i] = beat;
    const heard = laneSignal(lane, lane.crane, beat - i * 0.37);
    for (const u of tracked[i]) {
      u.signal = heard[u.k];
      u.heard = beat - i * 0.37;
    }
  }
}
// Draws the ring and the trail of all, on every frame while they are seen. `others` are the units
// from outside: `pose`, with x, z and angle, `signal` as that of the lanes, `ago`, the seconds since
// the last position, `size` of the ring and `headed`, whether it is known where it goes. The
// rings only beat with the clock at its own pace: faster, they would flash.
export function drawSignals(t, others, beating) {
  let n = 0,
    m = 0;
  // Adds the marks of one machine. `ago` is the seconds since its last position.
  const show = (at, { level, doubt, trail: heard }, ago, size = 1, headed = true) => {
    turned.makeRotationY(at.angle).setPosition(at.x, 0, at.z);
    if (size !== 1) turned.multiply(bigger.makeScale(size, 1, size));
    rings.setMatrixAt(n, turned);
    about.setXYZW(n++, level, doubt, beating ? Math.min(1, Math.max(0, ago)) : 1, headed ? 1 : 0);
    for (let k = 1; k < heard.length; k++) {
      ends.setXYZW(m, heard[k - 1].x, heard[k - 1].z, heard[k].x, heard[k].z);
      age.setXY(m++, level, (k - 1) / trail);
    }
  };
  for (const list of tracked)
    for (const { lane, rig, signal, heard } of list) {
      const pose = lane.fleet.poseOf(rig);
      // While nothing comes in, the ring stays at the last position.
      if (signal && pose) show(signal.level === lost ? signal : pose, signal, t - heard);
    }
  for (const u of others) show(u.pose, u.signal, u.ago, u.size, u.headed);
  rings.count = n;
  strips.instanceCount = m;
  for (const a of [rings.instanceMatrix, about, ends, age]) a.needsUpdate = true;
}
