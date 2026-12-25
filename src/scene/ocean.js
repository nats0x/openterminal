// The open sea around a ship under way. The ship stays still, because its cuts are in the axes of
// the scene, and the water goes by.
import * as T from "three";
import { stemAt } from "../model/hull.js";
import { breadthIn } from "../model/stow.js";
import { water } from "../model/stowage.js";
import { drift, ripples } from "./water.js";

const speed = 10, // of the ship, in metres a second
  far = 11000, // metres of sea on each side of the ship
  parts = 32, // of the outline of the hull
  // The swell: metres from crest to crest, half its height, and where it goes, in radians from the bow
  trains = [
    [190, 0.85, 2.3],
    [118, 0.6, 3],
    [71, 0.38, 1.9],
    [43, 0.24, 2.75],
    [27, 0.14, 2.2],
  ].map(([length, height, a]) => {
    const k = (2 * Math.PI) / length;
    // How fast its phase changes with the ship stopped, by itself, and with the way of the ship
    return { x: k * Math.cos(a), z: k * Math.sin(a), height, own: Math.sqrt(9.8 * k) };
  });
// Height of the water in the axes of the ship, as GLSL: the swell and the waves that the ship makes,
// a heap at the bow and short crests one after another on both sides, within the angle that every
// ship leaves.
const made = `uniform vec2 ends;uniform float way,outline[${parts + 1}];
 float side(float x){float u=clamp((x-ends.x)/(ends.y-ends.x),0.,1.)*${parts}.;int i=int(min(u,${parts - 1}.));return mix(outline[i],outline[i+1],u-float(i));}
 vec2 crests(vec2 p){float s=ends.y-p.x,d=abs(p.y),e=(d/(max(s,0.)+24.)-.33)/.085;
 return vec2(exp(-e*e)*smoothstep(0.,50.,s)/(1.+max(s,0.)*.006),.146*(d*.816-s*.578));}
 float made(vec2 p){float s=ends.y-p.x;vec2 c=crests(p);
 return way*(1.5*c.x*cos(c.y)+2.4*exp(-abs(s-5.)/16.-max(abs(p.y)-side(p.x),0.)/6.));}
 uniform vec4 swell[${trains.length}];
 float level(vec2 p){float up=made(p);for(int i=0;i<${trains.length};i++){vec4 s=swell[i];up+=s.z*sin(dot(s.xy,p)+s.w);}return up;}`;

// Returns the sheet of the sea, with fit() for the ship of `design`, sail(), which moves it on every
// frame, and `glass`, the material of the water seen through a side that is open.
export function ocean(light) {
  const uniforms = {
      swell: { value: trains.map(({ x, z, height }) => new T.Vector4(x, z, height, 0)) },
      flow: { value: new T.Vector4() },
      wide: { value: 0 },
      run: { value: 0 }, // metres that the ship has gone
      way: { value: 1 }, // 1 under way and 0 stopped
      ends: { value: new T.Vector2() },
      outline: { value: new Float32Array(parts + 1) },
      lie: { value: new T.Vector4() }, // middle of the ship, height of the sea and how much it leans
      rough: { value: 1 }, // 0 on the calm water of the quay
      ...light,
    },
    geometry = new T.PlaneGeometry(2, 2, 300, 300).rotateX(-Math.PI / 2),
    at = geometry.attributes.position,
    // The squares are small around the ship, where the swell is seen to move.
    warp = (u) => u * (700 + (far - 700) * u ** 6);
  for (let i = 0; i < at.count; i++) at.setXYZ(i, warp(at.getX(i)), 0, warp(at.getZ(i)));
  const sheet = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true, // to go after what keeps it out of the hull
      vertexShader: `varying vec2 v;varying vec3 at;
 ${made}
 void main(){v=position.xz;float up=level(v),calm=1.-smoothstep(350.,950.,length(v));vec2 push=vec2(0.);
 for(int i=0;i<${trains.length};i++){vec4 s=swell[i];push+=normalize(s.xy)*s.z*cos(dot(s.xy,v)+s.w);}
 vec4 p=modelMatrix*vec4(v.x+calm*push.x,calm*up,v.y+calm*push.y,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec2 v;varying vec3 at;uniform vec4 flow;uniform float wide,run;uniform vec3 sunlight;
 ${ripples}${made}
 void main(){vec2 p=v+vec2(run,0.);vec3 e=cameraPosition-at;float dist=length(e);e/=dist;
 float up=0.;vec2 slope=vec2(0.);
 for(int i=0;i<${trains.length};i++){vec4 s=swell[i];float a=dot(s.xy,v)+s.w,seen=1.-smoothstep(.4,1.6,fwidth(a));up+=s.z*sin(a)*seen;slope+=s.xy*s.z*cos(a)*seen;}
 float own=made(v);slope+=vec2(made(v+vec2(1.5,0.))-own,made(v+vec2(0.,1.5))-own)/1.5;
 vec3 w=train(p,17.,.5,flow.x,.2)+train(p,7.3,-.25,flow.y,.17)+train(p,3.1,1.05,flow.z,.14)+train(p,1.25,.1,flow.w,.11);
 slope+=w.yz;vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
 float patches=n(p*.009+wide).x,high=clamp(.34+.2*up+.12*own+.42*w.x+.3*(patches-.5),0.,1.);
 vec3 c=mix(vec3(.008,.075,.15),vec3(.02,.27,.36),high);
 float facing=clamp(dot(normal,e),.02,1.);vec3 r=reflect(-e,normal);
 // Far away the slopes that no pixel shows still mirror a higher sky
 float lift=clamp(abs(r.y)+.22,0.,1.);
 c=mix(c,mix(vec3(.60,.78,.89),vec3(.13,.40,.68),sqrt(lift)),.03+.62*pow(1.-facing,4.));
 // Foam: how much of the water it covers, by the ship and by the crests of the swell
 float s=ends.y-v.x,aft=max(s,0.),d=abs(v.y),over=d-side(v.x),gap=max(over,0.),back=ends.x-v.x,gone=max(back,0.),broad=outline[${Math.round(parts * 0.3)}]*.86+gone*.05;
 vec2 k=crests(v);
 // None where the hull is, that a cut leaves in sight
 float edge=smoothstep(-1.5,0.,over),along=edge*step(0.,s)*step(back,0.)*exp(-gap/(1.6+.02*aft)),
 bow=edge*exp(-length(vec2(max(abs(s-7.)-7.,0.),gap))/5.),
 wake=smoothstep(broad,broad*.55,d)*smoothstep(-12.,16.,back)*exp(-gone/520.),
 fold=(d-broad*.82)/(3.+.02*gone),rim=exp(-fold*fold)*smoothstep(0.,30.,back)*exp(-gone/340.),
 comb=k.x*smoothstep(.25,1.,cos(k.y))*exp(-aft/150.);
 float foam=way*max(max(.85*along,1.15*bow),max(.8*wake+.35*rim,1.05*comb));
 c=mix(c,vec3(.08,.40,.47),.65*way*max(wake,.7*along));
 foam=max(foam,.62*smoothstep(.62,1.25,.42*up+.9*w.x+.5*patches));
 // Its bubbles, that thin out into threads where there is little
 float fine=1.-smoothstep(120.,420.,dist),grain=.3*n(p*vec2(.11,.26)).x+.26*n(p*vec2(.45,.7)+9.).x+.2*n(p*1.6+w.xy).x+.24*mix(.5,.55*n(p*3.7+w.zy).x+.45*n(p*8.3).x,fine);
 grain=mix(grain,.5,smoothstep(350.,1600.,dist));
 foam+=grain-1.;
 c*=1.-.4*way*(1.-smoothstep(0.,14.,gap+100.*step(s,0.)+100.*step(0.,back)));
 c=mix(c,vec3(.90,.955,.98)*(.8+.2*clamp(dot(normal,sunlight)*1.3,0.,1.)),.4*smoothstep(-.06,.06,foam)+.6*smoothstep(.02,.34,foam));
 // Glitter of the sun
 float shine=max(dot(vec3(r.x,abs(r.y),r.z),sunlight),0.);
 c+=vec3(1.,.95,.84)*(.9*pow(shine,220.)+.14*pow(shine,24.));
 gl_FragColor=vec4(mix(c,vec3(.80,.89,.95),.85*smoothstep(1200.,10000.,dist)),1.);}`,
    }),
  );
  sheet.renderOrder = 2;
  const glass = new T.MeshBasicMaterial({ transparent: true, depthWrite: false });
  glass.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 at;")
      .replace(
        "#include <project_vertex>",
        "#include <project_vertex>\nat=(modelMatrix*vec4(transformed,1.)).xyz;",
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec3 at;uniform vec4 lie;uniform float rough;\n${made}`,
      )
      .replace(
        "#include <opaque_fragment>",
        `vec2 v=at.xz-lie.xy;float deep=lie.z+lie.w*v.x+rough*level(v)-at.y;if(deep<0.)discard;
 gl_FragColor=mix(vec4(.85,.95,1.,.9),vec4(0.,.075,.17,.17+.013*deep),smoothstep(.2,.42,deep));`,
      );
  };
  sheet.frustumCulled = false;
  return Object.assign(sheet, {
    glass,
    fit(design) {
      const { stern, centre } = design,
        half = (stemAt(design, water).x - stern) / 2;
      sheet.position.set(stern + half, water, centre);
      uniforms.lie.value.set(stern + half, centre, water, 0);
      uniforms.ends.value.set(-half, half);
      for (let i = 0; i <= parts; i++)
        uniforms.outline.value[i] = breadthIn(design, water, stern + (2 * half * i) / parts);
    },
    // t in seconds, dt since the last frame, and whether the ship goes on or slows down until it stops.
    // While the sea is not on show the water is that of the quay.
    sail(t, dt, going) {
      drift(sheet, t);
      const { way, run, swell, lie, rough } = uniforms;
      rough.value = Number(sheet.visible);
      way.value += (going - way.value) * (1 - Math.exp(-1.6 * dt));
      run.value = (run.value + speed * way.value * dt) % 60000;
      for (const [i, { x, own }] of trains.entries())
        swell.value[i].w = (swell.value[i].w + (x * speed * way.value - own) * dt) % (2 * Math.PI);
      // The ship rises and dips: it is the sea that does it, the other way round.
      sheet.position.y = lie.value.z = water + rough.value * 0.4 * Math.sin(t * 0.62);
      sheet.rotation.z = lie.value.w = rough.value * 0.003 * Math.sin(t * 0.5 + 1);
    },
  });
}
