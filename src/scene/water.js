import * as T from "three";
import { place } from "../model/motion.js";
import { G, port, scale } from "./plan.js";
import { scene, skyLight } from "./stage.js";

// Outline of every ship on the water: centre and half sizes, narrowing at both ends. Unused
// ones stay far away.
const count = port.berths.length * 2 || 8,
  hulls = Array.from({ length: count }, () => new T.Vector4(1e5, 1e5, 1, 1)),
  headings = Array.from({ length: count }, () => new T.Vector2(1, 0));

// Distance to the terminal, whose walls darken the water by day and light it at night.
const depth = -G.gate.fence,
  walls = [[0, depth / 2, G.half, depth / 2]];
if (G.side) walls.push([G.half + 22.5, G.side.length / 2, 22.5, G.side.length / 2]);
const toWall = walls
  .map((w) => w.map((v) => v.toFixed(1)))
  .map(([x, y, w, h]) => `length(max(abs(p-vec2(${x},${y}))-vec2(${w},${h}),0.))`)
  .reduce((a, b) => `min(${a},${b})`);

// Irregular specular bands on the water. Those smaller than a pixel fade to their average, or
// the water far away would be full of dots.
const water = new T.Mesh(
  new T.PlaneGeometry(G.span * 2.3, G.span * 2.3),
  new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      hulls: { value: hulls },
      headings: { value: headings },
      ...skyLight,
    },
    vertexShader:
      "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float t,day,warmth;uniform vec4 hulls[${count}];uniform vec2 headings[${count}];
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 float wall(vec2 p){return ${toWall};}
 float wave(vec2 p,float w){return mix(n(p),.5,smoothstep(.5,1.6,w));}
 void main(){vec2 p=v*vec2(.34,2.);float w=length(fwidth(p));float f=wave(p+vec2(t*.3,t*.7),w)*.58+wave(p*2.-t*.45,w*2.)*.26+wave(p*.45+t*.19,w*.45)*.16;
 vec3 c=mix(vec3(.014,.19,.28),vec3(.07,.53,.62),.34+.42*n(v*.025)+.48*(f-.5));
 c+=.25*smoothstep(.72,.93,f);c*=.68+.32*smoothstep(0.,11.,wall(v));float coast=999.;for(int i=0;i<${count};i++){vec4 h=hulls[i];vec2 d=v-h.xy,a=headings[i],q=abs(vec2(dot(d,a),dot(d,vec2(-a.y,a.x))));h.w*=1.-pow(clamp(2.5*q.x/h.z-1.5,0.,1.),1.5);coast=min(coast,length(max(q-h.zw,0.)));}c*=.6+.4*smoothstep(0.,8.,coast);c+=.23*(1.-smoothstep(.2,1.6,coast))*f;
 c=mix(c,vec3(.1,.34,.51),smoothstep(130.,535.,distance(cameraPosition,vec3(v.x,-2.6,-v.y))));float dist=distance(cameraPosition,vec3(v.x,-2.6,-v.y));c+=.16*smoothstep(.70,.93,f)*smoothstep(40.,280.,dist);
 c*=.23+.77*day;
 c+=vec3(.39,.14,.035)*warmth*smoothstep(.35,.8,f);
 c+=vec3(.32,.23,.12)*(1.-day)*exp(-wall(v)/15.)*pow(max(f,0.),2.)*(.5+.5*cos(.22*v.x));
 c=mix(c,mix(mix(vec3(.10,.185,.31),vec3(.77,.886,.955),day),vec3(.93,.70,.56),warmth*.4),smoothstep(${(480 * scale).toFixed(1)},${(1540 * scale).toFixed(1)},dist));
 gl_FragColor=vec4(c,1.);}`,
  }),
);
water.rotation.x = -Math.PI / 2;
water.position.y = -2.6;
scene.add(water);

function updateWake(vessels) {
  let i = 0;
  for (const { pose, ship } of vessels) {
    if (!pose || i === count) continue;
    const { stern, bow, beam, centre } = ship.design;
    const at = place(pose, (stern + bow) / 2, centre);
    headings[i].set(Math.cos(pose.angle), Math.sin(pose.angle));
    hulls[i++].set(at.x, -at.z, (bow - stern) / 2 - 9, beam / 2 - 5);
  }
  for (; i < count; i++) hulls[i].set(1e5, 1e5, 1, 1);
}

export { updateWake, water };
