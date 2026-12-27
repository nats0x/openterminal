// The water that a fall throws up, the foam that it leaves and the wake of the boats. All of it is a
// function of the hour: the drops fly in the vertex shader, from where and when they came out.
import * as T from "three";
import { level } from "../../model/incidents/water.js";
import { noise } from "../../model/noise.js";
import { scene, skyLight } from "../stage.js";

const each = 2600; // drops of a fall
const drops = new T.ShaderMaterial({
  uniforms: { t: { value: 0 }, dark: skyLight.day },
  // `speed` is that of a drop and `look` its hour, how big it is and how long it lasts.
  vertexShader: `attribute vec3 speed,look;uniform float t;varying float vFade,vMist;
void main(){float s=t-look.x,k=s/look.z;vFade=0.;gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);
if(k>0.&&k<1.){float slow=(1.-exp(-.35*s))/.35;
vec4 p=modelViewMatrix*vec4(position+vec3(speed.x*slow,speed.y*s-4.9*s*s,speed.z*slow),1.);
vMist=step(1.,look.y);vFade=smoothstep(0.,.06,k)*(1.-smoothstep(.5,1.,k));
gl_PointSize=clamp(look.y*(.7+.9*k*(1.+vMist))*900./-p.z,1.5,160.);gl_Position=projectionMatrix*p;}}`,
  // The small ones are water and the big ones are mist, that hardly shows.
  fragmentShader: `uniform float dark;varying float vFade,vMist;
void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
gl_FragColor=vec4(mix(vec3(.34,.42,.5),vec3(.93,.97,1.),dark),mix((1.-d*d*d)*.85,(1.-d)*(1.-d)*.34,vMist)*vFade);}`,
  transparent: true,
  depthWrite: false,
});
const foam = new T.ShaderMaterial({
  uniforms: { dark: skyLight.day },
  // `look` is how much there is, its age from 0 to 1, a number of its own and whether it is a wake.
  vertexShader: `attribute vec4 look;varying vec4 vLook;varying vec2 vAt;
void main(){vLook=look;vAt=position.xz*2.;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform float dark;varying vec4 vLook;varying vec2 vAt;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
void main(){float a;
if(vLook.w>.5){float back=.5-.5*vAt.x,arm=abs(abs(vAt.y)-.12-.8*back);
float churn=smoothstep(.30,.0,abs(vAt.y))*exp(-3.2*back);
a=(churn+.55*smoothstep(.13,.0,arm)*(1.-back)*smoothstep(0.,.08,back))*smoothstep(0.,.03,back);
a*=.55+.75*n(vec2(vAt.x*22.+vLook.z,vAt.y*9.));
}else{float d=length(vAt)+.22*(n(vAt*4.+vLook.z)-.5);
float ring=smoothstep(.22,.0,abs(d-.78)),inside=smoothstep(.95,.2,d);
a=mix(inside+ring,ring*.7+inside*.35,vLook.y)*smoothstep(vLook.y*.75,vLook.y*.75+.35,n(vAt*9.+vLook.z)*.75+.35);}
gl_FragColor=vec4(mix(vec3(.30,.38,.46),vec3(.86,.93,.95),dark),clamp(a*vLook.x,0.,.82));}`,
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  polygonOffsetUnits: -4,
});
const flat = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  o = new T.Object3D();

// Drops and foam of some falls, { t, x, z, angle, long, speed }, and the wakes of `boats`, { at(t), long,
// wide }. Gives { frame(t), close() }.
export function spray(falls, boats) {
  const zero = falls.length ? Math.min(...falls.map((f) => f.t)) : 0,
    n = each * falls.length,
    [where, speed, look] = [0, 1, 2].map(() => new Float32Array(3 * Math.max(1, n)));
  for (const [i, f] of falls.entries())
    for (let k = 0; k < each; k++) {
      const [a, b, c, d, e] = [0, 1, 2, 3, 4].map((v) => noise("drop", i, k, v)),
        at = 3 * (i * each + k),
        [cos, sin] = [Math.cos(f.angle), Math.sin(f.angle)],
        // Two curtains along the sides, and a jet in the middle that comes out a bit later
        jet = k % 6 === 0,
        side = k % 2 ? 1 : -1,
        u = (a - 0.5) * f.long * (jet ? 0.5 : 1.05),
        v = side * (0.9 + 0.8 * b),
        hard = f.speed / 18,
        up = hard * (jet ? 5 + 9.5 * c : 1.2 + 11 * c ** 2.2),
        out = hard * (jet ? 0.8 * (b - 0.5) : side * (1.2 + 4.2 * d)),
        along = hard * (2.4 * (e - 0.5) + (3 * u) / f.long);
      where.set([f.x + u * cos + v * sin, level + 0.1, f.z - u * sin + v * cos], at);
      speed.set([along * cos + out * sin, up, -along * sin + out * cos], at);
      look.set(
        [
          f.t - zero + (jet ? 0.45 : 0) + 0.25 * e,
          k % 11 === 0 ? 2.2 + 3 * b : 0.14 + 0.5 * b ** 3,
          up / 4.7,
        ],
        at,
      );
    }
  const cloud = new T.BufferGeometry();
  for (const [name, list] of Object.entries({ position: where, speed, look }))
    cloud.setAttribute(name, new T.BufferAttribute(list, 3));
  const points = new T.Points(cloud, drops),
    count = falls.length + boats.length,
    sheet = flat.clone(),
    looks = new T.InstancedBufferAttribute(new Float32Array(4 * Math.max(1, count)), 4),
    patches = new T.InstancedMesh(sheet, foam, Math.max(1, count));
  sheet.setAttribute("look", looks);
  points.frustumCulled = patches.frustumCulled = false;
  patches.renderOrder = 2;
  points.renderOrder = 4;
  points.visible = n > 0;
  patches.count = count;
  scene.add(points, patches);
  return {
    frame(t) {
      drops.uniforms.t.value = Math.min(1e4, Math.max(-1e4, t - zero));
      for (const [i, f] of falls.entries()) {
        const s = t - f.t,
          size = f.long * (0.6 + 1.5 * (1 - Math.exp(-Math.max(0, s) / 3.5))),
          age = Math.min(1, Math.max(0, s / 55));
        o.position.set(f.x, level + 0.05, f.z);
        o.rotation.set(0, f.angle, 0);
        o.scale.set(size, 1, size * 0.8);
        o.updateMatrix();
        patches.setMatrixAt(i, o.matrix);
        looks.setXYZW(i, s > 0 ? 1.1 * (1 - age) : 0, age, 7 * i, 0);
      }
      for (const [k, b] of boats.entries()) {
        const i = falls.length + k,
          [p, q] = [b.at(t), b.at(t - 1)],
          fast = Math.hypot(p.x - q.x, p.z - q.z),
          size = 1.5 * b.long + 5 * fast;
        // It starts at the bow and goes on behind the stern, only when it goes ahead.
        const ahead = (p.x - q.x) * Math.cos(p.angle) - (p.z - q.z) * Math.sin(p.angle),
          back = b.long * 0.42 - size / 2;
        o.position.set(
          p.x + back * Math.cos(p.angle),
          level + 0.06,
          p.z - back * Math.sin(p.angle),
        );
        o.rotation.set(0, p.angle, 0);
        o.scale.set(size, 1, b.wide * 1.3 + 0.55 * size);
        o.updateMatrix();
        patches.setMatrixAt(i, o.matrix);
        looks.setXYZW(i, ahead > 0 ? Math.min(0.85, (fast / 5) ** 1.3) : 0, 0, (t * 3) % 1024, 1);
      }
      looks.needsUpdate = patches.instanceMatrix.needsUpdate = true;
    },
    close() {
      scene.remove(points, patches);
      cloud.dispose();
      sheet.dispose();
      patches.dispose();
    },
  };
}
