import * as T from "three";
import { shipDesign } from "../model/stowage.js";
import { berths, G, scale } from "./plan.js";
import { scene, skyLight } from "./stage.js";

// Irregular specular bands on the water
const water = new T.Mesh(
  new T.PlaneGeometry(G.span * 2.3, G.span * 2.3),
  new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, ...skyLight },
    vertexShader:
      "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float t,day,warmth;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
 void main(){vec2 p=v*vec2(.34,2.);float f=n(p+vec2(t*.3,t*.7))*.58+n(p*2.-t*.45)*.26+n(p*.45+t*.19)*.16;
 vec3 c=mix(vec3(.014,.19,.28),vec3(.07,.53,.62),.34+.42*n(v*.025)+.48*(f-.5));
 c+=.25*smoothstep(.72,.93,f);c*=.68+.32*smoothstep(0.,11.,abs(v.y));float coast=${berths.map((b) => ({ ...b, ...shipDesign(b) })).reduce((a, b) => `min(${a},length(max(abs(v-vec2(${((b.stern + b.bow) / 2).toFixed(2)},${(-b.centre).toFixed(2)}))-vec2(${(b.length / 2 - 9).toFixed(2)},${(b.beam / 2 - 0.5).toFixed(2)}),0.)))`, "999.")};c*=.6+.4*smoothstep(0.,8.,coast);c+=.23*(1.-smoothstep(.2,1.6,coast))*f;
 c=mix(c,vec3(.1,.34,.51),smoothstep(130.,535.,distance(cameraPosition,vec3(v.x,-2.6,-v.y))));float dist=distance(cameraPosition,vec3(v.x,-2.6,-v.y));c+=.16*smoothstep(.70,.93,f)*smoothstep(40.,280.,dist);
 c*=.23+.77*day;
 c+=vec3(.39,.14,.035)*warmth*smoothstep(.35,.8,f);
 c+=vec3(.32,.23,.12)*(1.-day)*exp(-abs(v.y)/15.)*pow(max(f,0.),2.)*(.5+.5*cos(.22*v.x));
 c=mix(c,mix(mix(vec3(.10,.185,.31),vec3(.77,.886,.955),day),vec3(.93,.70,.56),warmth*.4),smoothstep(${(480 * scale).toFixed(1)},${(1540 * scale).toFixed(1)},dist));
 gl_FragColor=vec4(c,1.);}`,
  }),
);
water.rotation.x = -Math.PI / 2;
water.position.y = -2.6;
scene.add(water);

export { water };
