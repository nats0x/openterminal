import * as T from "three";
import { colors, lines } from "../model/sim.js";
import { mark, shipMark } from "./brands.js";
import { container, storage } from "./containers.js";
import {
  beam,
  box,
  cylinder,
  dark,
  flush,
  mat,
  orange,
  paint,
  random,
  sign,
  steel,
  white,
} from "./kit.js";
import { berths } from "./plan.js";
import { lamps, scene } from "./stage.js";

// The length changes in the parallel midbody; end fittings keep their scale.
for (const ship of berths) {
  const { stern, bow, x, vessel, from, to } = ship;
  const hl = ship.line === 2,
    maersk = ship.line === 0,
    color = hl ? 0x192f41 : maersk ? 0x48a7ce : colors[ship.line],
    skin = 25 + ship.beamM / 2;
  const hull = new T.Shape();
  hull.moveTo(stern + 3, -14);
  hull.lineTo(bow - 34, -14);
  hull.quadraticCurveTo(bow - 11, -12, bow, 0);
  hull.quadraticCurveTo(bow - 11, 12, bow - 34, 14);
  hull.lineTo(stern + 3, 14);
  hull.quadraticCurveTo(stern - 3, 0, stern + 3, -14);
  for (const [h, y, c] of [
    [7.5, 6, color],
    [1.6, -1.5, 0xac3c2b],
    [0.3, 6.3, 0x885341],
  ]) {
    const mesh = new T.Mesh(new T.ExtrudeGeometry(hull, { depth: h, bevelEnabled: false }), mat(c));
    mesh.rotation.x = -Math.PI / 2;
    mesh.scale.y = ship.beamM / 28;
    mesh.position.set(0, y - h, 25);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  // Two carriers have their own hull lettering. The rest reuse the container livery.
  const own = hl || maersk,
    brand = hl ? "hl" : "maersk";
  const livery = (g, w, h) => {
    g.scale(w / 330, h / 112);
    g.translate(-67, 0);
    mark(g, ship.line, lines);
  };
  const logo = own ? paint(1024, 180, (g) => shipMark(g, brand, false)) : paint(1024, 180, livery);
  logo.transparent = true;
  const funnel = own ? paint(256, 256, (g) => shipMark(g, brand, true)) : paint(256, 128, livery);
  funnel.transparent = true;
  for (const d of [-1, 1]) {
    const face = 25 + d * (ship.beamM / 2 + 0.065);
    box(x, 2.55, face, hl ? 46 : 37, 5.6, 0.035, logo).rotation.y = d < 0 ? Math.PI : 0;
    for (const end of [stern + 18, bow - 48])
      sign(vessel.toUpperCase(), end, 3.8, face, 18, 2.15, color, white, d < 0 ? Math.PI : 0);
    box(stern + 5, 20, 25 + d * 3.1, 4.6, hl ? 3.1 : 4.6, 0.055, funnel).rotation.y =
      d < 0 ? Math.PI : 0;
  }
  const imo = { "Barcelona Express": 9626053, "Maersk Namsos": 1036109 }[vessel];
  if (imo) sign(`IMO ${imo}`, stern + 18, 1.93, skin + 0.07, 9, 1.15, color);
  const bridge = stern + 14;
  for (let k = 0; k < 4; k++) box(stern + 6 + k * 4, 9, 25, 3, 6, 17, white);
  box(bridge, 16, 25, 10, 15, 14, white);
  for (let k = 0; k < 5; k++) box(bridge, 13 + k * 2, 32, 8, 0.78, 0.1, dark);
  box(bridge, 24, 25, 12, 3, 27, white);
  box(bridge, 24.5, 25, 12.2, 1.2, 27.15, dark);
  box(bridge, 26, 25, 12.8, 0.5, 28, white);
  box(bridge, 29, 25, 0.45, 7, 0.45, white);
  box(bridge, 31, 25, 4, 0.3, 0.5, white);
  for (const d of [-1, 1]) {
    for (let j = -5; j <= 5; j += 2) box(bridge + j, 24.5, 25 + d * 13.62, 0.16, 1.24, 0.15, white);
    for (let z = 12; z <= 38; z += 2) box(bridge + d * 6.13, 24.5, z, 0.15, 1.24, 0.16, white);
    box(bridge, 26.8, 25 + d * 13.65, 12, 0.1, 0.1, white);
    for (let dx = -6; dx <= 6; dx += 2)
      box(bridge + dx, 26.44, 25 + d * 13.65, 0.08, 0.8, 0.08, white);
    box(bridge, 26.8, 25 + d * 5, 1.9, 1.6, 1.9, white, null, cylinder);
    box(bridge, 28.5, 25 + d * 5, 2.1, 2.1, 2.1, white, null, new T.SphereGeometry(0.5, 12, 8));
    box(bridge, 25.9, 25 + d * 14, 0.58, 0.45, 0.5, d < 0 ? 0xc42424 : 0x00b272);
  }
  box(bridge, 32.1, 25, 0.38, 0.53, 0.38, lamps);
  for (let y = 13; y <= 21; y += 2)
    for (let k = -3; k <= 3; k += 2) box(bridge + k, y, 32.07, 0.15, 1, 0.1, white);
  box(stern + 5, 18, 25, 5.6, 14, 6, hl ? orange : dark);
  box(stern + 5, 25, 25, 5.8, 1.4, 6.15, dark);
  for (const z of [23, 25, 27]) box(stern + 5, 26.5, z, 1.4, 2, 1.4, steel, null, cylinder);
  for (let k = 0; k < 3; k++) box(bow - 15 + k * 3, 7, 25, 1.5, 1.5, 1.5, dark, null, cylinder);
  for (const d of [-1, 1]) {
    for (let j = 0; j < 8; j++)
      box(bow - 30 + j * 2.5, 6.85, 25 + d * (13 - j * 0.7), 0.09, 1.1, 0.09, white);
    beam([bow - 30, 7.36, 25 + d * 13], [bow - 12.5, 7.36, 25 + d * 8.1], 0.11, white);
    for (const [end, b] of [
      [stern + 4, from],
      [bow - 18, to],
    ]) {
      box(end, 6.9, 17 + d * 1.5, 1.2, 1.25, 1.2, dark, null, cylinder);
      beam([end, 6.9, 17 + d * 1.5], [b.x, 0.7, -0.75 + d * 0.2], 0.15, 0xc3aa82);
    }
  }
  flush();
}
for (const ship of berths)
  for (let col = -ship.lastCol; col <= ship.lastCol; col++)
    for (let row = -5; row <= 5; row++) {
      const levels = ship.columns.includes(col) ? 3 : 2 + Math.floor(random() * 3);
      for (let k = 0; k < levels; k++)
        container(
          ship.x + col * 12.8,
          7.65 + 2.64 * k,
          25 + row * 2.7,
          undefined,
          null,
          ship.vessel,
        );
    }
flush(storage);
