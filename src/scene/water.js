import * as T from "three";
import { place } from "../model/motion.js";
import { shoreMap } from "../model/shore.js";
import { G, port, scale } from "./plan.js";
import { ctrl, scene, skyLight } from "./stage.js";

// Outline of every ship on the water: centre and half sizes, narrowing at both ends. Unused
// ones stay far away.
const count = port.berths.length * 2 || 8,
  hulls = Array.from({ length: count }, () => new T.Vector4(1e5, 1e5, 1, 1)),
  headings = Array.from({ length: count }, () => new T.Vector2(1, 0));

// Distance to the terminal, whose walls darken the water by day and light it at night
const map = shoreMap(G),
  shore = new T.DataTexture(map.data, map.cols, map.rows, T.RedFormat);
shore.minFilter = shore.magFilter = T.LinearFilter;
shore.unpackAlignment = 1;
shore.needsUpdate = true;
const toWall = `max(0.,${map.from.toFixed(1)}+${(map.to - map.from).toFixed(1)}*texture2D(shore,(vec2(p.x,-p.y)-vec2(${map.x.toFixed(2)},${map.z.toFixed(2)}))/vec2(${(map.cols * map.step).toFixed(1)},${(map.rows * map.step).toFixed(1)})).r)`;

const reach = 1.15 * G.span; // metres of sea on each side of the quay
const hidden = 1540 * scale; // metres from the camera at which the haze hides the water
// Noise and trains of waves, as GLSL, for the shaders of the water
export const ripples = `float hash(vec2 p){p=mod(p,1024.);vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
 // Smooth noise and its slope along both axes
 vec3 n(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);
 float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+1.),k=a-b-c+d;
 return vec3(a+(b-a)*u.x+(c-a)*u.y+k*u.x*u.y,du*(vec2(b-a,c-a)+k*u.yx));}
 // Slope of a train of waves: length in metres, heading, cells that it has moved and steepness
 vec3 train(vec2 p,float l,float a,float moved,float steep){mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 k=vec2(1.,.6)/l,q=m*p*k-vec2(moved,0.);
 vec3 w=n(q);float seen=1.-smoothstep(.3,1.1,length(fwidth(q)));return vec3((w.x-.5)*seen,(w.yz*vec2(1.,.6)*steep*seen)*m);}
`;
// Four trains of waves, each one shorter, that give the slope of the water. The slope decides
// how much sky the water mirrors and where the sun glitters. A train smaller than a pixel
// flattens out, or the water far away would be full of dots. `wall` is the distance to the
// land, `alpha` how much the water hides what is below it and `haze` its colour far away, as GLSL.
// `shore` is the texture that `wall` reads, if it needs one.
export function sea({
  hulls,
  headings,
  wall,
  shore = null,
  alpha = "1.",
  haze = ".77,.886,.955",
  light = skyLight,
}) {
  const count = hulls.length;
  const material = new T.ShaderMaterial({
    uniforms: {
      flow: { value: new T.Vector4() },
      wide: { value: 0 },
      hulls: { value: hulls },
      headings: { value: headings },
      shore: { value: shore },
      ...light,
    },
    vertexShader:
      "varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: `varying vec2 v;uniform vec4 flow;uniform float wide,day,warmth;uniform sampler2D shore;uniform vec3 sunlight;uniform vec4 hulls[${count}];uniform vec2 headings[${count}];
${ripples} float wall(vec2 p){return ${wall};}
 void main(){vec3 w=train(v,17.,.5,flow.x,.17)+train(v,7.3,-.25,flow.y,.15)+train(v,3.1,1.05,flow.z,.13)+train(v,1.25,.1,flow.w,.11);
 vec3 at=vec3(v.x,-2.6,-v.y),e=cameraPosition-at;float dist=length(e);e/=dist;
 vec3 normal=normalize(vec3(-w.y,1.,w.z));
 float up=max(dot(normal,e),.02),fresnel=.03+.72*pow(1.-up,4.);
 vec3 r=reflect(-e,normal);r.y=abs(r.y);
 // Body of the water, with wide patches, and brighter on the crests
 float patches=n(v*.012+wide).x;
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
 // Lights of the terminal at night, which the water mirrors only towards whoever looks from the sea:
 // where its reflection goes to the land and low over it, in a streak for each lamp. The ships hide some.
 if(day<1.){float far=wall(v);vec2 away=vec2(wall(v+vec2(8.,0.))-wall(v-vec2(8.,0.)),wall(v+vec2(0.,8.))-wall(v-vec2(0.,8.)))/16.,to=vec2(r.x,-r.z);
 float face=max(-dot(to,away),.05),go=(far+8.)/face,lamp=.157*dot(v+to*go,vec2(-away.y,away.x)),streak=mix(pow(.5+.5*cos(lamp),3.),.31,smoothstep(.4,2.,fwidth(lamp)));
 c+=vec3(1.,.74,.42)*pow(1.-day,1.5)*(.2+fresnel)*exp(-go*r.y/12.)*smoothstep(.12,.5,face)*(1.-smoothstep(80.,150.,far))*(.25+.75*streak)*(.3+.7*smoothstep(10.,60.,coast));}
 c=mix(c,mix(mix(vec3(.10,.185,.31),vec3(${haze}),day),vec3(.93,.70,.56),warmth*.4),smoothstep(${(480 * scale).toFixed(1)},${hidden.toFixed(1)},dist));
 // The colour of the sky at the horizon before the sheet ends, which a high camera sees
 c=mix(c,mix(mix(vec3(.10,.185,.315),vec3(.88,.94,.98),day),vec3(1.,.51,.24),warmth*.63),smoothstep(.3,.95,abs(v.y)/${reach.toFixed(1)}));
 gl_FragColor=vec4(c,${alpha});}`,
  });
  // Along the quay it goes on beyond the ships, because the camera may follow one until it is out
  // of sight. In pieces: with one corner level with the camera, a sheet of kilometres loses its
  // precision and the sea turns white for a frame.
  const long = 2 * (port.far + G.half + hidden),
    water = new T.Mesh(new T.PlaneGeometry(long, 2 * reach, 144, 64), material);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -2.6;
  return water;
}
const water = sea({ hulls, headings, wall: toWall, shore });
scene.add(water);

// On every frame: the hulls around which the water darkens and foams, from ships as { pose, ship }.
// Those without a pose get none. If more than `count` have one, which only happens with real ships,
// it goes to the nearest to what the camera looks at. The sheet of the sea lies turned, so its y
// is -Z.
function updateWake(vessels) {
  let i = 0;
  const seen = vessels.filter((v) => v.pose),
    // Metres from a ship to what the camera looks at
    away = ({ pose }) => Math.hypot(pose.x - ctrl.target.x, pose.z - ctrl.target.z);
  if (seen.length > count) seen.sort((a, b) => away(a) - away(b));
  for (const { pose, ship } of seen.slice(0, count)) {
    const { stern, bow, beam, centre } = ship.design;
    const at = place(pose, (stern + bow) / 2, centre);
    headings[i].set(Math.cos(pose.angle), Math.sin(pose.angle));
    hulls[i++].set(at.x, -at.z, (bow - stern) / 2 - 9, beam / 2 - 5);
  }
  for (; i < count; i++) hulls[i].set(1e5, 1e5, 1, 1);
}

// Cells of noise that each train of waves moves in a second, its speed by its length. The noise
// repeats every 1024 cells, so the sea never jumps, and the graphics card, which has few
// figures, never gets a large number.
const pace = [1.9 / 17, 1.3 / 7.3, 0.9 / 3.1, 0.6 / 1.25];
// On every frame, with t in seconds: moves the waves of this sea, or of any other that sea() makes.
function drift({ material: { uniforms } }, t) {
  uniforms.flow.value.set(...pace.map((v) => (v * t) % 1024));
  uniforms.wide.value = (t * 0.01) % 1024;
}

export { drift, updateWake, water };
