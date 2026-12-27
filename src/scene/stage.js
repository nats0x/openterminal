import * as T from "three";
import { locale, t } from "../i18n/index.js";
import { connected } from "../ui/connector.js";
import { notice, timer } from "../ui/dom.js";
import { real, zone } from "../ui/live.js";
import { orbit } from "./orbit.js";
import { G, scale } from "./plan.js";

const scene = new T.Scene(),
  // A new vector on every call. Code that runs on each frame should keep one and set it.
  V = (...v) => new T.Vector3(...v),
  cam = new T.PerspectiveCamera(39, 1, 0.45, G.span);
let r;
try {
  r = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
} catch (e) {
  document.body.classList.remove("loading");
  notice(t("Activa WebGL 2 para ver la terminal."));
  clearTimeout(timer);
  // The driver of a screen that has just been turned on, or that has failed, may need a while.
  if (connected) setTimeout(() => location.reload(), 60000);
  throw e;
}
document.body.appendChild(r.domElement);
scene.background = new T.Color(0xc0dfeb);
scene.fog = new T.FogExp2(0xc0d9e7, 0.00124);
const gl = r.getContext(),
  dbg = gl.getExtension("WEBGL_debug_renderer_info");
const software =
  dbg && /swiftshader|llvmpipe|basic render/i.test(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL));
// Some graphics cards leave the small copies of a picture half made when the browser has just been
// opened, and the containers of a carrier look black from afar. The second time they come out right.
const { generateMipmap } = gl;
gl.generateMipmap = (kind) => {
  generateMipmap.call(gl, kind);
  generateMipmap.call(gl, kind);
};
// Asking whether each program is right would wait for it, and they could not get ready side by side.
r.debug.checkShaderErrors = Boolean(import.meta.env?.DEV);
r.shadowMap.enabled = true;
r.shadowMap.autoUpdate = false; // animate() asks for them in one frame out of two
r.shadowMap.needsUpdate = true;
r.shadowMap.type = T.PCFSoftShadowMap;
// The order of three.js for what is not transparent, with the instances of each material before the
// rest, and those with colours of their own before the others: every time it goes from one kind to
// another it has to look for the program again.
r.setOpaqueSort(
  (a, b) =>
    a.groupOrder - b.groupOrder ||
    a.renderOrder - b.renderOrder ||
    a.material.id - b.material.id ||
    !a.object.isInstancedMesh - !b.object.isInstancedMesh ||
    !a.object.instanceColor - !b.object.instanceColor ||
    a.z - b.z ||
    a.id - b.id,
);
const ctrl = orbit(cam, r.domElement);
ctrl.maxPolarAngle = 1.56;
ctrl.minTargetRadius = 0;
ctrl.maxTargetRadius = (real ? 1500 : 880) * scale;
ctrl.minDistance = 10;
ctrl.maxDistance = 1250 * scale;
ctrl.screenSpacePanning = false;
const sun = new T.DirectionalLight(0xffe6c6, 2.55);
sun.position.set(-85, 158, 76);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(software ? 1024 : 2048);
Object.assign(sun.shadow.camera, {
  left: -170,
  right: 170,
  top: 170,
  bottom: -170,
  near: 1,
  far: 420,
});
sun.shadow.normalBias = 0.09;
sun.shadow.bias = -0.00015;
const ambient = new T.HemisphereLight(0xe6f4ff, 0xa7b0be, 1.55);
scene.add(sun, sun.target, ambient);
const lamps = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
const skyLight = {
  day: { value: 1 },
  warmth: { value: 0 },
  sunlight: { value: new T.Vector3() },
};
const localTime = new Intl.DateTimeFormat(locale, {
  timeZone: zone,
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export { ambient, cam, ctrl, lamps, localTime, r, scene, skyLight, software, sun, V, zone };
