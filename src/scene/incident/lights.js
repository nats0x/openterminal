// The lights that flash in an incident: a glow for each lamp, in one draw call, and the pool that it
// leaves on the ground, in another one.
import * as T from "three";
import { scene, skyLight } from "../stage.js";

const colors = {
  amber: [1, 0.6, 0.1],
  blue: [0.15, 0.4, 1],
  red: [1, 0.12, 0.06],
  white: [1, 0.95, 0.85],
};
// Brightness of a lamp at t, from 0 to 1: a beacon turns, and the blue ones give two flashes. They never
// flash more than twice a second, so their hours do not go by faster than the real ones.
function flash(color, t, k) {
  if (color === "white") return 1;
  const s = (((t * (color === "blue" ? 1 : 0.9) + k * 0.37) % 1) + 1) % 1;
  if (color === "blue") return s < 0.12 || (s > 0.24 && s < 0.36) ? 1 : 0.12;
  return 0.25 + 0.75 * Math.max(0, Math.cos(2 * Math.PI * s)) ** 4;
}
const glowing = new T.ShaderMaterial({
  uniforms: { dark: skyLight.day },
  vertexShader: `attribute vec4 tone;uniform float dark;varying vec4 vTone;
void main(){vTone=tone;vec4 p=modelViewMatrix*vec4(position,1.);
gl_PointSize=tone.a>0.?clamp(mix(3400.,1500.,dark)/-p.z,6.,120.):0.;gl_Position=projectionMatrix*p;}`,
  // The lamp itself covers what is behind, or by day it would not be seen, and the glow adds to it.
  fragmentShader: `varying vec4 vTone;
void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
float core=smoothstep(.3,.16,d),k=pow(1.-d,3.)*.7;
vec3 c=mix(vTone.rgb*k,mix(vTone.rgb,vec3(1.),smoothstep(.2,.0,d)*.8),core);
gl_FragColor=vec4(c*vTone.a,core*vTone.a);}`,
  transparent: true,
  depthWrite: false,
  blending: T.CustomBlending,
  blendSrc: T.OneFactor,
  blendDst: T.OneMinusSrcAlphaFactor,
});
const pooling = new T.ShaderMaterial({
  uniforms: { dark: skyLight.day },
  vertexShader: `attribute vec4 tone;varying vec4 vTone;varying vec2 vAt;
void main(){vTone=tone;vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float dark;varying vec4 vTone;varying vec2 vAt;
void main(){float d=length(vAt)*2.;if(d>1.)discard;
gl_FragColor=vec4(vTone.rgb*vTone.a*(1.-d)*(1.-d)*mix(.5,.05,dark),1.);}`,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
});
const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  m = new T.Matrix4();
// Lamps of an incident, as { color, size, floor, at(t) }: the metres of its pool, the height at which it
// is and its point [x, y, z] or null
export function glare(lamps) {
  const n = lamps.length,
    points = new T.BufferGeometry(),
    where = new T.BufferAttribute(new Float32Array(3 * Math.max(1, n)), 3),
    tone = new T.BufferAttribute(new Float32Array(4 * Math.max(1, n)), 4),
    ground = flat.clone(),
    shade = new T.InstancedBufferAttribute(new Float32Array(4 * Math.max(1, n)), 4);
  points.setAttribute("position", where);
  points.setAttribute("tone", tone);
  ground.setAttribute("tone", shade);
  const dots = new T.Points(points, glowing),
    pools = new T.InstancedMesh(ground, pooling, Math.max(1, n));
  dots.frustumCulled = pools.frustumCulled = false;
  dots.renderOrder = 6;
  pools.renderOrder = 5;
  scene.add(dots, pools);
  return {
    frame(t, speed) {
      for (const [i, l] of lamps.entries()) {
        const at = l.at(t),
          k = at ? flash(l.color, t / speed, i) : 0,
          c = colors[l.color];
        if (at) {
          where.setXYZ(i, ...at);
          const size = l.size ?? 16;
          m.makeScale(size, 1, size).setPosition(at[0], l.floor ?? 0.16, at[2]);
          pools.setMatrixAt(i, m);
        }
        tone.setXYZW(i, ...c, k);
        shade.setXYZW(i, ...c, k);
      }
      where.needsUpdate = tone.needsUpdate = shade.needsUpdate = true;
      pools.instanceMatrix.needsUpdate = true;
    },
    close() {
      scene.remove(dots, pools);
      points.dispose();
      ground.dispose();
      pools.dispose();
    },
  };
}
