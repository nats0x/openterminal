import * as T from "three";
import { daylight } from "../model/sim.js";
import { $, text } from "../ui/dom.js";
import { setLamps } from "./light.js";
import { ambient, cam, ctrl, lamps, localTime, r, scene, skyLight, sun, V } from "./stage.js";
import { windows } from "./surroundings.js";

const sunDirection = V(-85, 158, 76).normalize();
let priorHour = -1;
// On every frame, with t in UTC seconds. It writes the clock and, only when the minute or the hour
// chosen in #lighting changes, sets the sun, the sky, the fog, the lamps, the windows and the dark
// theme of the page.
function updateLighting(t) {
  const clock = localTime.format(t * 1000),
    override = $("#lighting").value;
  text($("#clock"), clock);
  const hour = override
    ? Number(override)
    : Number(clock.slice(0, 2)) + Number(clock.slice(3, 5)) / 60;
  if (hour === priorHour) return;
  priorHour = hour;
  const { day, altitude, angle, warmth } = daylight(hour);
  skyLight.day.value = day;
  document.body.classList.toggle("dark", day < 0.35);
  skyLight.warmth.value = warmth;
  sunDirection.set(-180 * Math.cos(angle), Math.max(28, altitude * 170), 78).normalize();
  skyLight.sunlight.value.set(-180 * Math.cos(angle), altitude * 170, 78).normalize();
  sun.intensity = 0.44 + day * (0.95 + 1.25 * Math.max(0, altitude));
  sun.color
    .set(0xffedd7)
    .lerp(new T.Color(0xff9949), warmth)
    .lerp(new T.Color(0x9ebeff), 1 - day);
  ambient.intensity = 1.05 + day * 0.52;
  ambient.color.set(0xb3ceee).lerp(new T.Color(0xe6f4ff), day);
  ambient.groundColor.set(0x738399).lerp(new T.Color(0xa7b0be), day);
  scene.fog.color
    .set(0x1a3050)
    .lerp(new T.Color(0xc0d9e7), day)
    .lerp(new T.Color(0xe79e7a), warmth * 0.5);
  lamps.color.set(0xffe6ac).lerp(new T.Color(0xb4cbd0), day);
  const night = Math.min(1, 1 - day + 0.25 * warmth);
  setLamps(night * 2.3);
  for (const m of windows) m.emissiveIntensity = night * 0.9;
  placeSun();
}
// The shadow map covers the area in view and moves in steps to avoid flicker.
const shade = { x: 1e9, z: 1e9, size: 0 };
// On every frame, once the camera is in its place. The area takes from 90 to 520 m to each side,
// more the farther the camera is, and moves a quarter of that at a time.
function aimShadow() {
  const reach = cam.position.distanceTo(ctrl.target),
    size = Math.min(520, Math.max(90, Math.ceil((reach * 0.62) / 60) * 60)),
    grid = size / 4,
    x = Math.round(ctrl.target.x / grid) * grid,
    z = Math.round(ctrl.target.z / grid) * grid;
  shadeArea(x, z, size, 0.05 + size / 3000);
}
// Takes the shadows to `size` metres on each side of x, z. Nothing happens when they are already
// there. `bias`, in metres, keeps a surface from shading itself.
function shadeArea(x, z, size, bias) {
  if (shade.x === x && shade.z === z && shade.size === size) return;
  Object.assign(shade, { x, z, size });
  Object.assign(sun.shadow.camera, {
    left: -size,
    right: size,
    top: size,
    bottom: -size,
    near: 1,
    far: 420 + 2.4 * size,
  });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = bias;
  placeSun();
}
const across = V(0, 0, 0),
  along = V(0, 0, 0),
  up = V(0, 1, 0);
// Puts the sun over that area, on the side of the hour, and asks for a new shadow map
function placeSun() {
  // Whole pixels of the map at a time: otherwise the edges of the shadows crawl.
  const at = sun.target.position.set(shade.x, 0, shade.z),
    dot = (2 * shade.size) / sun.shadow.mapSize.x;
  across.crossVectors(up, sunDirection).normalize();
  along.crossVectors(sunDirection, across);
  for (const axis of [across, along]) {
    const far = at.dot(axis);
    at.addScaledVector(axis, Math.round(far / dot) * dot - far);
  }
  sun.position
    .copy(sunDirection)
    .multiplyScalar(200 + 1.2 * shade.size)
    .add(sun.target.position);
  sun.target.updateMatrixWorld();
  r.shadowMap.needsUpdate = true;
}

export { aimShadow, shadeArea, updateLighting };
