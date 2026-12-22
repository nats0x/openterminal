import * as T from "three";

// Night lighting. All lamps are painted once into a single map seen from above and
// every material samples it, so the ground, containers and vehicles are lit evenly
// with one texture read instead of hundreds of real lights.
const blank = new T.DataTexture(new Uint8Array(4), 1, 1);
blank.needsUpdate = true;
const uniforms = {
  lampMap: { value: blank },
  lampBox: { value: new T.Vector4(0, 0, 1, 1) },
  lampK: { value: 0 },
};
const lampsOn = [];
const heads = [];
// x, z are the middle of the light on the ground. head is the place of the lamp, which glows.
export function addLight(x, z, radius, warm = false, power = 1, head = null) {
  lampsOn.push([x, z, radius, warm, power]);
  if (head) heads.push([...head, warm]);
}
export function lit(material, tint = false) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vLampPos;varying float vLampUp;",
      )
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
vec4 lampP=vec4(transformed,1.);vec3 lampN=normal;
#ifdef USE_INSTANCING
lampP=instanceMatrix*lampP;lampN=mat3(instanceMatrix)*lampN;
#endif
vLampPos=(modelMatrix*lampP).xyz;vLampUp=normalize(mat3(modelMatrix)*lampN).y;`,
      );
    // The alpha of a vertex colour marks the parts painted in the vehicle colour.
    if (tint)
      shader.vertexShader = shader.vertexShader.replace(
        "#include <color_vertex>",
        `vColor=color;
#ifdef USE_INSTANCING_COLOR
vColor.rgb=mix(color.rgb,instanceColor.rgb,color.a);
#endif
vColor.a=1.;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vLampPos;varying float vLampUp;uniform sampler2D lampMap;uniform vec4 lampBox;uniform float lampK;",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
vec2 lampUv=(vLampPos.xz-lampBox.xy)/lampBox.zw;
vec2 lampIn=step(vec2(0.),lampUv)*step(lampUv,vec2(1.));
totalEmissiveRadiance+=diffuseColor.rgb*texture2D(lampMap,lampUv).rgb*lampK*lampIn.x*lampIn.y*mix(.55,1.,smoothstep(.2,.8,vLampUp))*(1.-smoothstep(16.,42.,vLampPos.y));`,
      );
  };
  material.customProgramCacheKey = () => (tint ? "lamp-tint" : "lamp");
  return material;
}
export function bakeLights(x0, z0, x1, z1) {
  const k = 2048 / Math.max(x1 - x0, z1 - z0),
    canvas = document.createElement("canvas");
  canvas.width = Math.ceil((x1 - x0) * k);
  canvas.height = Math.ceil((z1 - z0) * k);
  const g = canvas.getContext("2d");
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.globalCompositeOperation = "lighter";
  for (const [x, z, r, warm, power] of lampsOn) {
    const cx = (x - x0) * k,
      cy = (z - z0) * k,
      R = r * k;
    const c = warm ? "255,188,112" : "255,226,184",
      grad = g.createRadialGradient(cx, cy, 0, cx, cy, R);
    // Close to a cosine: neighbouring pools add up to an even level.
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      grad.addColorStop(
        u,
        `rgba(${c},${(power * 0.5 * (0.5 + 0.5 * Math.cos(Math.PI * u))).toFixed(3)})`,
      );
    }
    g.fillStyle = grad;
    g.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = T.SRGBColorSpace;
  uniforms.lampMap.value = map;
  uniforms.lampBox.value.set(x0, z0, x1 - x0, z1 - z0);
}
const glow = new T.ShaderMaterial({
  uniforms: { k: uniforms.lampK },
  vertexShader: `attribute vec3 tone;varying vec3 vTone;varying float vFade;
void main(){vTone=tone;vec4 p=modelViewMatrix*vec4(position,1.);
gl_PointSize=clamp(6500./-p.z,7.,46.);vFade=clamp(-p.z/60.,.25,1.25);gl_Position=projectionMatrix*p;}`,
  fragmentShader: `uniform float k;varying vec3 vTone;varying float vFade;
void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
gl_FragColor=vec4(vTone*(pow(1.-d,3.)*.9+smoothstep(.22,.05,d))*k*vFade*.75,1.);}`,
  transparent: true,
  depthWrite: false,
  blending: T.AdditiveBlending,
});
export function glows() {
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      heads.flatMap((h) => h.slice(0, 3)),
      3,
    ),
  );
  geo.setAttribute(
    "tone",
    new T.Float32BufferAttribute(
      heads.flatMap((h) => (h[3] ? [1, 0.72, 0.42] : [1, 0.93, 0.78])),
      3,
    ),
  );
  const points = new T.Points(geo, glow);
  points.frustumCulled = false;
  return points;
}
export function setLamps(k) {
  uniforms.lampK.value = k;
}
