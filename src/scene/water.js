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
  walls = G.land
    ? G.land.map(([a, b, c, d]) => [(a + c) / 2, -(b + d) / 2, (c - a) / 2, (d - b) / 2])
    : [[0, depth / 2, G.half, depth / 2]];
if (G.side) walls.push([G.half + 22.5, G.side.length / 2, 22.5, G.side.length / 2]);
const toWall = walls
  .map((w) => w.map((v) => v.toFixed(1)))
  .map(([x, y, w, h]) => `length(max(abs(p-vec2(${x},${y}))-vec2(${w},${h}),0.))`)
  .reduce((a, b) => `min(${a},${b})`);

// Four trains of waves, each one shorter, that give the slope of the water. The slope decides
// how much sky the water mirrors and where the sun glitters. A train smaller than a pixel
// flattens out, or the water far away would be full of dots.
const water = new T.Mesh(
  // In pieces: with one corner level with the camera, a sheet of kilometres loses its precision
  // and the sea turns white for a frame.
  new T.PlaneGeometry(G.span * 2.3, G.span * 2.3, 64, 64),
  new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      hulls: { value: hulls },
      headings: { value: headings },
      ...skyLight,
    },
    vertexShader:
      "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform float t,day,warmth;uniform vec3 sunlight;uniform vec4 hulls[${count}];uniform vec2 headings[${count}];
 float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 // Smooth noise and its slope along both axes
 vec3 n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
 float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.),k=a-b-c+d;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
 float wall(vec2 p){return ${toWall};}
 // Slope of a train of waves: length in metres, heading, drift in m/s and steepness
 vec3 train(vec2 p,float l,float a,float speed,float steep){mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 k=vec2(1.,.6)/l,q=(m*p-vec2(speed*t,0.))*k;
 vec3 w=n(q);float seen=1.-smoothstep(.3,1.1,length(fwidth(q)));return vec3((w.x-.5)*seen,(w.yz*vec2(1.,.6)*steep*seen)*m);}
 void main(){vec3 w=train(v,17.,.5,1.9,.17)+train(v,7.3,-.25,1.3,.15)+train(v,3.1,1.05,.9,.13)+train(v,1.25,.1,.6,.11);
 vec3 at=vec3(v.x,-2.6,-v.y),e=cameraPosition-at;float dist=length(e);e/=dist;
 vec3 normal=normalize(vec3(-w.y,1.,w.z));
 float up=max(dot(normal,e),.02),fresnel=.03+.72*pow(1.-up,4.);
 vec3 r=reflect(-e,normal);r.y=abs(r.y);
 // Body of the water, with wide patches, and brighter on the crests
 float patches=n(v*.012+t*.01).x;
 vec3 c=mix(vec3(.012,.15,.22),vec3(.03,.33,.40),clamp(.25+.5*patches+.55*w.x,0.,1.));
 vec3 sky=mix(vec3(.62,.80,.90),vec3(.13,.40,.68),sqrt(clamp(r.y,0.,1.)));
 c=mix(c,sky,fresnel);
 c*=.7+.3*smoothstep(0.,11.,wall(v));float coast=999.;for(int i=0;i<${count};i++){vec4 h=hulls[i];vec2 d=v-h.xy,a=headings[i],q=abs(vec2(dot(d,a),dot(d,vec2(-a.y,a.x))));h.w*=1.-pow(clamp(2.5*q.x/h.z-1.5,0.,1.),1.5);coast=min(coast,length(max(q-h.zw,0.)));}c*=.62+.38*smoothstep(0.,9.,coast);
 c+=.2*(1.-smoothstep(.2,1.8,coast))*(.6+w.x);
 c=mix(mix(vec3(.012,.035,.07),vec3(.05,.10,.19),fresnel+.35*w.x+.15),c,day);
 // Glitter of the sun, wider the lower it stands
 float shine=max(dot(r,normalize(sunlight+vec3(0.,.02,0.))),0.);
 c+=mix(vec3(1.,.95,.84),vec3(1.,.58,.30),warmth)*step(0.,sunlight.y)*(.9*pow(shine,220.)+.16*pow(shine,24.)*(1.-.8*warmth))*max(day,warmth*.6);
 c=mix(c,vec3(.80,.47,.32),warmth*(.10+.8*fresnel));
 // Lights of the quay on the water at night
 c+=vec3(.80,.55,.29)*pow(1.-day,1.5)*exp(-wall(v)/34.)*pow(clamp(.45+w.x*1.2,0.,1.),2.)*(.35+.65*pow(.5+.5*cos(.13*v.x+3.*w.y),2.));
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
