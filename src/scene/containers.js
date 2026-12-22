import * as T from "three";
import { code, colors, lines } from "../model/sim.js";
import { mark } from "./brands.js";
import { box, group, hex, paint, random } from "./kit.js";

// One atlas per livery: sides on top, roof, doors and front below. A reefer is white, with
// the name in the colour of its line and the cooling unit at the front.
function skins(i, n, reefer) {
  const base = reefer ? "#eef1f1" : hex(colors[i]);
  // Drawn at twice the size of its coordinates, so the names stay sharp up close
  return paint(1024, 512, (g) => {
    g.scale(2, 2);
    const side = (w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let j = 7; j < w - 7; j += 11) {
        g.fillStyle = "#0002";
        g.fillRect(j, 6, 4, h - 12);
        g.fillStyle = "#fff3";
        g.fillRect(j + 4, 6, 2, h - 12);
      }
      mark(g, i, lines, reefer ? hex(colors[i]) : undefined);
      g.fillStyle = reefer || i === 0 || i === 1 || i === 7 ? "#132432" : "white";
      g.textAlign = "center";
      if (n !== undefined) {
        g.font = "bold 15px monospace";
        g.fillText(code(n), 446, 24);
      }
      g.strokeStyle = "#0004";
      g.lineWidth = 5;
      g.strokeRect(0, 0, w, h);
    };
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
        g.fillStyle = reefer ? "#132432" : "#fff";
        g.font = "bold 12px monospace";
        g.fillText(code(n), 69, 32, 55);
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
      [side, 0, 0, 512, 112],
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
}
const crate = new T.BoxGeometry();
{
  const uv = crate.attributes.uv,
    areas = [
      [272, 124, 128, 128],
      [400, 124, 112, 128],
      [0, 124, 256, 64],
      [0, 124, 256, 64],
      [0, 0, 512, 112],
      [0, 0, 512, 112],
    ];
  for (let i = 0; i < uv.count; i++) {
    const [x, y, w, h] = areas[i >> 2];
    uv.setXY(
      i,
      (x + 1 + uv.getX(i) * (w - 2)) / 512,
      1 - (y + 1 + (1 - uv.getY(i)) * (h - 2)) / 256,
    );
  }
}

const palettes = lines.map((_, i) => skins(i)),
  cold = [],
  reefers = (i) => {
    cold[i] ||= skins(i, undefined, true);
    return cold[i];
  },
  storage = group();
let serial = 0;
function container(x, y, z, i = Math.floor(random() * 8), parent, area, n) {
  const mesh = box(x, y, z, 12.12, 2.62, 2.44, palettes[i], parent, crate);
  if (!parent) {
    const vessel = z > 0;
    const tier = 1 + Math.round((y - (vessel ? 7.65 : 1.38)) / 2.64);
    mesh.userData.cargo = {
      n: 8 * (n ?? 10000 + serial++) + i,
      position: mesh.position,
      area,
      tier,
      vessel,
    };
  }
  return mesh;
}

export { container, crate, palettes, reefers, skins, storage };
