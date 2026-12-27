import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { code, colors, firsts, lines } from "../model/sim.js";
import { half, long, longOf } from "../model/sizes.js";
import { mark } from "./brands.js";
import { box, group, hex, paint, random } from "./kit.js";
import { scene } from "./stage.js";

const white = 0xffffff;

// One atlas per livery: sides on top, roof, doors and front below, and under the roof the side of
// one of 20 ft. A reefer is white, with the name in the colour of its line and the cooling unit at
// the front. With the number `mate` it is for two of 20 ft, whose sides take the place of the long
// one.
function skins(i, n, reefer, mate) {
  const number = typeof n === "number" ? code(n) : n,
    base = reefer ? "#eef1f1" : hex(colors[i] ?? white);
  // Drawn at twice the size of its coordinates, so the names stay sharp up close
  const skin = paint(1024, 512, (g) => {
    g.scale(2, 2);
    // Side with the livery of its carrier, and the number if the atlas is for one container. The
    // ends of the long one go on past its corner posts in one of 45 ft, so the number keeps away
    // from them.
    const side = (w, h, own = number) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let j = 7; j < w - 7; j += 11) {
        g.fillStyle = "#0002";
        g.fillRect(j, 6, 4, h - 12);
        g.fillStyle = "#fff3";
        g.fillRect(j + 4, 6, 2, h - 12);
      }
      mark(g, i, lines, reefer ? hex(colors[i]) : undefined, w);
      g.fillStyle =
        reefer || i === undefined || i === 0 || i === 1 || i === 7 ? "#132432" : "white";
      g.textAlign = "center";
      if (n !== undefined) {
        // On one of 20 ft it is smaller, to stay in its corner and not over the logo.
        const [size, x, y] = w < 512 ? [11, w - 50, 19] : [15, 414, 22];
        g.font = `bold ${size}px monospace`;
        g.fillText(own, x, y);
      }
      g.strokeStyle = "#0004";
      g.lineWidth = 5;
      g.strokeRect(0, 0, w, h);
    };
    // Roof, with its corrugations across
    const top = (w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let j = 3; j < 254; j += 6) {
        g.fillStyle = "#0002";
        g.fillRect(j, 4, 2, 56);
        g.fillStyle = "#fff2";
        g.fillRect(j + 2, 4, 1, 56);
      }
      g.strokeStyle = "#0004";
      g.lineWidth = 3;
      g.strokeRect(0, 0, w, h);
    };
    // Doors with their locking bars, and the number. Of the carriers, only COSCO has its mark here.
    const end = (w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#1b2b3866";
      g.lineWidth = 6;
      g.strokeRect(1, 1, 126, 126);
      g.fillStyle = "#152636aa";
      g.fillRect(63, 1, 3, h);
      for (const x of [14, 48, 80, 113]) {
        g.fillStyle = "#13222b99";
        g.fillRect(x, 3, 6, 122);
        g.fillStyle = "#c9d0cc";
        g.fillRect(x, 4, 3, 120);
        g.fillRect(x - 5, 85, 11, 4);
      }
      if (i === 6) {
        g.save();
        g.translate(-75, 5);
        g.scale(0.36, 0.36);
        mark(g, i, lines, reefer ? hex(colors[i]) : undefined);
        g.restore();
      }
      if (n !== undefined) {
        g.fillStyle = reefer || i === undefined ? "#132432" : "#fff";
        g.font = "bold 12px monospace";
        g.fillText(number, 69, 32, 55);
      }
    };
    // Blind end, which looks forward on a trailer
    const front = (w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let j = 8; j < w - 8; j += 14) {
        g.fillStyle = "#0002";
        g.fillRect(j, 6, 5, h - 12);
        g.fillStyle = "#fff3";
        g.fillRect(j + 5, 6, 2, h - 12);
      }
      g.strokeStyle = "#1b2b3866";
      g.lineWidth = 6;
      g.strokeRect(1, 1, w - 2, h - 2);
    };
    // Condenser fan, compressor bay and control panel
    const unit = (w, h) => {
      g.fillStyle = "#dfe4e4";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#1b2b3866";
      g.lineWidth = 6;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.fillStyle = "#aab4b7";
      g.fillRect(12, 10, w - 24, 34);
      g.fillStyle = "#26323a";
      g.fillRect(12, 52, w - 24, 64);
      g.fillStyle = "#6d7b82";
      g.beginPath();
      g.arc(40, 84, 24, 0, 7);
      g.fill();
      g.fillStyle = "#26323a";
      for (const r of [18, 10]) {
        g.beginPath();
        g.arc(40, 84, r, 0, 7);
        g.fill();
        g.fillStyle = "#8b979c";
      }
      g.fillStyle = "#c9d0cc";
      g.fillRect(74, 60, 26, 22);
      g.fillStyle = "#42c77d";
      g.fillRect(78, 64, 12, 7);
    };
    for (const [draw, x, y, w, h] of [
      [reefer ? unit : front, 400, 124, 112, 128],
      ...(mate === undefined
        ? [[side, 0, 0, 512, 112]]
        : [
            [side, 0, 0, 256, 112],
            [(w, h) => side(w, h, code(mate)), 256, 0, 256, 112],
          ]),
      [
        (w, h) => {
          // Flattened, to fit there. It comes out right on the container.
          g.scale(1, h / 112);
          side(w, 112);
        },
        ...[0, 191, 256, 64],
      ],
      [top, 0, 124, 256, 64],
      [end, 272, 124, 128, 128],
    ]) {
      g.save();
      g.translate(x, y);
      g.beginPath();
      g.rect(0, 0, w, h);
      g.clip();
      g.textBaseline = "alphabetic";
      draw(w, h);
      g.restore();
    }
  });
  skin.map.wrapS = T.RepeatWrapping;
  // A mesh or an instance says its size with its scale, and all of them go in the same draw call.
  const light = skin.onBeforeCompile;
  skin.onBeforeCompile = (shader) => {
    light(shader);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 uv20;attribute vec2 uv45;")
      .replace(
        "#include <uv_vertex>",
        `#include <uv_vertex>
#ifdef USE_INSTANCING
float metres=length(instanceMatrix[0].xyz);
#else
float metres=length(modelMatrix[0].xyz);
#endif
if(metres>5.&&metres<9.)vMapUv=uv20;else if(metres>13.)vMapUv=uv45;`,
      );
  };
  skin.customProgramCacheKey = () => "container";
  return skin;
}
const doors = [272, 124, 128, 128],
  front = [400, 124, 112, 128],
  roof = [0, 124, 256, 64],
  flank = [0, 0, 512, 112],
  flank20 = [0, 191, 256, 64];
// Box of 1 m with a side of the atlas on each of its long faces, and its corners in the atlas as
// the attribute `name`
function mapped(geometry, side, name = "uv", stretch = 1) {
  const from = new T.BoxGeometry().attributes.uv,
    list = new Float32Array(2 * from.count);
  for (let i = 0; i < from.count; i++) {
    const face = i >> 2,
      [x, y, w, h] = [doors, front, roof, roof, side, side][face],
      u = face < 4 ? from.getX(i) : 0.5 + (from.getX(i) - 0.5) * stretch;
    list[2 * i] = (x + 1 + u * (w - 2)) / 512;
    list[2 * i + 1] = 1 - (y + 1 + (1 - from.getY(i)) * (h - 2)) / 256;
  }
  return geometry.setAttribute(name, new T.BufferAttribute(list, 2));
}
const crate = mapped(new T.BoxGeometry(), flank);
mapped(crate, flank20, "uv20");
mapped(crate, flank, "uv45", long[45] / long[40]);
// Two of 20 ft in the place of one of 40, for the ones that a crane takes together: with the skin
// of their carrier, and with the one that has their numbers. The first number goes at +X, by the
// doors.
const pairs = [
  [flank20, flank20],
  [
    [0, 0, 256, 112],
    [256, 0, 256, 112],
  ],
].map((sides) =>
  mergeGeometries(
    sides.map((side, i) =>
      mapped(new T.BoxGeometry(), side)
        .scale(long[20] / long[40], 1, 1)
        .translate(((i ? -1 : 1) * half) / long[40], 0, 0),
    ),
  ),
);
// Gives a mesh of container() another size. `twin` is for two of 20 ft, and `numbered` for a skin
// with both numbers.
function resize(mesh, feet, twin, numbered) {
  mesh.geometry = twin ? pairs[numbered ? 1 : 0] : crate;
  mesh.scale.x = longOf(twin ? 40 : feet);
}

const palettes = lines.map((_, i) => skins(i)),
  cold = [],
  // White skin of the reefers of a carrier. It is painted the first time and kept, as the yard asks
  // for it on every frame.
  reefers = (i) => {
    cold[i] ||= skins(i, undefined, true);
    return cold[i];
  },
  storage = group();
// The containers that move have a mesh of their own, but the ones that share a skin are drawn in one
// call for each skin and shape. Their meshes only say where they are, in a layer that the camera does
// not see and a click does.
const moving = new Set(),
  together = new Map();
// The instances of the skin and the shape of a mesh, with room for one more
function crowd({ material, geometry }) {
  const shapes = together.get(material) ?? new Map(),
    full = shapes.get(geometry);
  if (full && full.count < full.instanceMatrix.count) return full;
  const next = new T.InstancedMesh(
    full?.geometry ?? geometry.clone(),
    material,
    full ? 2 * full.count : 16,
  );
  next.count = 0;
  if (full) {
    next.count = full.count;
    next.instanceMatrix.array.set(full.instanceMatrix.array);
    full.removeFromParent();
    full.dispose();
  }
  next.castShadow = next.receiveShadow = true;
  next.frustumCulled = false;
  next.instanceMatrix.setUsage(T.DynamicDrawUsage);
  together.set(material, shapes.set(geometry, next));
  scene.add(next);
  return next;
}
// Before each frame, when every mesh already has its place
scene.onBeforeRender = () => {
  const crowds = [...together.values()].flatMap((shapes) => [...shapes.values()]);
  for (const c of crowds) c.count = 0;
  for (const m of moving) {
    if (!m.parent) {
      moving.delete(m);
      continue;
    }
    // One with a skin of its own, as with its number, draws itself.
    const shares = palettes.includes(m.material) || cold.includes(m.material);
    m.layers.set(shares ? 1 : 0);
    if (!shares || !m.visible) continue;
    const c = crowd(m);
    c.setMatrixAt(c.count++, m.matrixWorld);
    c.instanceMatrix.needsUpdate = true;
  }
};
let serial = 0;
// Container centred at x, y, z, with the skin that all those of its carrier share. With a parent it
// is a mesh of its own, that can move. Without one it waits for flush() and becomes an instance.
// Without i its carrier comes from the seeded random(), and all that is built later changes too.
function container(x, y, z, i = Math.floor(random() * 8), parent, area, n, reefer, feet = 40) {
  const skin = reefer ? reefers(i) : palettes[i],
    mesh = box(x, y, z, longOf(feet), 2.62, 2.44, skin, parent, crate);
  if (parent) moving.add(mesh);
  else {
    const vessel = z > 0;
    const tier = 1 + Math.round((y - (vessel ? 7.65 : 1.38)) / 2.64);
    mesh.userData.cargo = {
      n: 8 * (n ?? firsts.yard / 8 + serial++) + i,
      position: mesh.position,
      area,
      feet,
      tier,
      vessel,
    };
  }
  return mesh;
}

export { container, crate, palettes, reefers, resize, skins, storage };
