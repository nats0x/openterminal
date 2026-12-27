// The dust that something throws up when it hits the ground. It is a function of the hour: each puff
// opens and fades in the vertex shader, from where and when the blow was.
import * as T from "three";
import { noise } from "../../model/noise.js";
import { scene, skyLight } from "../stage.js";

const each = 70; // puffs of a blow
const material = new T.ShaderMaterial({
  uniforms: { t: { value: 0 }, dark: skyLight.day },
  // `speed` is that of a puff and `look` its hour, how big it is and how long it lasts.
  vertexShader: `attribute vec3 speed,look;uniform float t;varying float vFade;
void main(){float s=t-look.x,k=s/look.z;vFade=0.;gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);
if(k>0.&&k<1.){float slow=(1.-exp(-1.9*s))/1.9;
vec4 p=modelViewMatrix*vec4(position+speed*slow,1.);
vFade=smoothstep(0.,.05,k)*(1.-k)*(1.-k);
gl_PointSize=clamp(look.y*(.5+1.5*sqrt(k))*1100./-p.z,2.,260.);gl_Position=projectionMatrix*p;}}`,
  fragmentShader: `uniform float dark;varying float vFade;
void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
gl_FragColor=vec4(mix(vec3(.16,.16,.17),vec3(.72,.69,.63),dark),(1.-d)*(1.-d)*.42*vFade);}`,
  transparent: true,
  depthWrite: false,
});
// Opens the dust of some blows, { t, x, z, speed }. Gives { frame(t), close() }.
export function dust(blows) {
  const zero = Math.min(...blows.map((b) => b.t)),
    n = each * blows.length,
    [where, speed, look] = [0, 1, 2].map(() => new Float32Array(3 * n));
  for (const [i, b] of blows.entries())
    for (let k = 0; k < each; k++) {
      const [a, c, d, e] = [0, 1, 2, 3].map((v) => noise("dust", i, k, v)),
        at = 3 * (i * each + k),
        hard = Math.min(1.3, b.speed / 11),
        turn = 2 * Math.PI * a,
        out = hard * (2 + 7 * c);
      where.set([b.x + 0.8 * Math.cos(turn), 0.25, b.z + 0.8 * Math.sin(turn)], at);
      speed.set([out * Math.cos(turn), hard * (0.5 + 3 * d * d), out * Math.sin(turn)], at);
      look.set([b.t - zero, hard * (0.7 + 1.5 * e), 1.6 + 3.4 * d], at);
    }
  const cloud = new T.BufferGeometry();
  for (const [name, list] of Object.entries({ position: where, speed, look }))
    cloud.setAttribute(name, new T.BufferAttribute(list, 3));
  const points = new T.Points(cloud, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  scene.add(points);
  return {
    frame(t) {
      material.uniforms.t.value = Math.min(1e4, Math.max(-1, t - zero));
      points.visible = t >= zero && t < zero + 30;
    },
    close() {
      scene.remove(points);
      cloud.dispose();
    },
  };
}
