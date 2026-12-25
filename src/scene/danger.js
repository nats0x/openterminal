// Dangerous goods: the diamond of its IMO class that a container carries on its four sides, and the
// tank containers.
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { longOf } from "../model/sizes.js";
import { bake, beam, box, cylinder, paint } from "./kit.js";

const both = [-1, 1];
// Drawings of the labels, around 0, 0 and some 90 pixels wide
function flame(g) {
  g.beginPath();
  g.moveTo(-2, -58);
  g.bezierCurveTo(30, -34, 6, -20, 22, -6);
  g.bezierCurveTo(26, -14, 25, -22, 22, -30);
  g.bezierCurveTo(48, -6, 40, 26, 0, 28);
  g.bezierCurveTo(-38, 26, -42, -4, -22, -24);
  g.bezierCurveTo(-22, -12, -16, -8, -12, -10);
  g.bezierCurveTo(-18, -30, 6, -40, -2, -58);
  g.fill();
  g.fillRect(-34, 34, 68, 6);
}
// A flame over a ring
function oxidizer(g) {
  g.save();
  g.translate(0, -20);
  g.scale(0.66, 0.66);
  flame(g);
  g.restore();
  g.lineWidth = 8;
  g.beginPath();
  g.arc(0, 14, 19, 0, 7);
  g.stroke();
}
// Gas bottle lying on its side
function bottle(g) {
  g.rotate(-0.9);
  g.beginPath();
  g.roundRect(-46, -13, 74, 26, 12);
  g.fill();
  g.fillRect(28, -6, 12, 12);
  g.fillRect(38, -11, 6, 22);
}
// Skull with its bones
function skull(g) {
  g.beginPath();
  g.ellipse(0, -18, 24, 23, 0, 0, 7);
  g.fill();
  g.fillRect(-14, -2, 28, 16);
  g.lineWidth = 8;
  g.lineCap = "round";
  for (const s of both) {
    g.beginPath();
    g.moveTo(-38 * s, 18);
    g.lineTo(38 * s, 40);
    g.stroke();
  }
  g.fillStyle = "#fff";
  for (const s of both) {
    g.beginPath();
    g.arc(9 * s, -16, 6.5, 0, 7);
    g.fill();
  }
}
// Two tubes that drip on a plate and on a hand
function acid(g) {
  for (const s of both) {
    g.save();
    g.translate(26 * s, -36);
    g.rotate(-0.5 * s);
    g.fillRect(-20, -7, 40, 14);
    g.restore();
    for (const y of [-14, -2]) {
      g.beginPath();
      g.ellipse(19 * s, y, 3.6, 5.5, 0, 0, 7);
      g.fill();
    }
  }
  g.fillRect(-46, 12, 38, 10);
  g.beginPath();
  g.moveTo(8, 22);
  g.quadraticCurveTo(12, 8, 30, 10);
  g.lineTo(50, 12);
  g.lineTo(50, 22);
  g.fill();
}
// Upright stripes of the upper half
function bars(g) {
  for (let i = -3; i <= 3; i++) g.fillRect(i * 17 - 4.5, -90, 9, 92);
}
const red = "#d8232a",
  black = "#111",
  // Of each class: the colour above and below, the one of its drawing, the drawing and its stripes
  labels = {
    2.1: [red, red, "#fff", flame],
    2.2: ["#1d9b4b", "#1d9b4b", "#fff", bottle],
    3: [red, red, "#fff", flame],
    4.1: ["#fff", "#fff", black, flame, red],
    5.1: ["#ffd400", "#ffd400", black, oxidizer],
    6.1: ["#fff", "#fff", black, skull],
    8: ["#fff", "#161616", black, acid],
    9: ["#fff", "#fff", black, bars],
  },
  names = Object.keys(labels),
  cell = 256;
// One sheet with the diamonds of all the classes, four in a row. It is painted when a plan has any.
let sheet;
// The material of the diamonds, painted the first time that somebody asks for it
function material() {
  // Paints the diamond of each class in its cell.
  sheet ||= paint(4 * cell, 2 * cell, (g) => {
    for (const [i, n] of names.entries()) {
      const [above, below, ink, draw, stripes] = labels[n];
      // Outline of a diamond of radius r
      const rhomb = (r) => {
        g.beginPath();
        for (const [x, y] of [
          [0, -r],
          [r, 0],
          [0, r],
          [-r, 0],
        ])
          g.lineTo(x, y);
        g.closePath();
      };
      g.save();
      g.translate(((i % 4) + 0.5) * cell, (Math.floor(i / 4) + 0.5) * cell);
      rhomb(124);
      g.fillStyle = "#fff";
      g.fill();
      rhomb(118);
      g.clip();
      g.fillStyle = above;
      g.fillRect(-128, -128, 256, 128);
      g.fillStyle = below;
      g.fillRect(-128, 0, 256, 128);
      g.fillStyle = stripes;
      if (stripes) for (let x = -128; x < 128; x += 36) g.fillRect(x, -128, 18, 256);
      g.fillStyle = g.strokeStyle = ink;
      g.save();
      g.translate(0, -26);
      draw(g);
      g.restore();
      g.lineWidth = 4;
      rhomb(108);
      g.stroke();
      // The number of the class goes in the lower corner, without its division.
      g.fillStyle = n === "8" ? "#fff" : ink;
      g.font = "bold 46px Helvetica, Arial, sans-serif";
      g.textAlign = "center";
      g.fillText(n[0], 0, 74);
      g.restore();
    }
  });
  sheet.alphaTest = 0.5;
  return sheet;
}
// Square of 1 m that looks to +Z with the diamond of a class
function plate(n) {
  const g = new T.PlaneGeometry(1, 1),
    i = names.indexOf(n),
    uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++)
    uv.setXY(k, ((i % 4) + uv.getX(k)) / 4, (1 - Math.floor(i / 4) + uv.getY(k)) / 2);
  return g;
}
const four = new Map();
// The four diamonds of a container `long` metres long, for a shape of 1 m stretched to its size as
// the one of container(). They are bigger than the real ones, to be seen from afar.
function sides(n, long = longOf(40)) {
  const key = `${n} ${long}`;
  if (!four.has(key)) {
    const u = long / 2 - 0.85,
      [w, h, d] = [long, 2.62, 2.44];
    four.set(
      key,
      mergeGeometries(
        [
          [u, d / 2 + 0.015, 0],
          [0.4, w / 2 + 0.015, Math.PI / 2],
          [u, d / 2 + 0.015, Math.PI],
          [0.4, w / 2 + 0.015, -Math.PI / 2],
        ].map(([right, out, turn]) =>
          plate(n)
            .scale(1.2, 1.2, 1)
            .translate(right, 0.4, out)
            .rotateY(turn)
            .scale(1 / w, 1 / h, 1 / d),
        ),
      ),
    );
  }
  return four.get(key);
}
// A mesh with the diamonds of one container
const drawn = (geometry) => {
  const m = new T.Mesh(geometry, material());
  m.receiveShadow = true;
  // A click goes through, to the container.
  m.raycast = () => {};
  m.userData.inventory = [];
  return m;
};
// The diamonds of many containers that stay where they are, in one draw call. `list` holds the mesh
// of each one, already placed, its class and its length.
export const placards = (list) =>
  drawn(
    mergeGeometries(
      list.map(([m, n, long]) => {
        m.updateMatrix();
        return sides(n, long).clone().applyMatrix4(m.matrix);
      }),
    ),
  );
// Puts the diamonds of a class on a container that moves
export const label = (m, n) => m.add(drawn(sides(n)));
// Diamonds painted on the ground, `size` metres wide. `list` holds [x, z, turn, class].
export const marks = (list, size) =>
  drawn(
    mergeGeometries(
      list.map(([x, z, turn, n]) =>
        plate(n)
          .scale(size, size, 1)
          .rotateX(-Math.PI / 2)
          .rotateY(turn)
          .translate(x, 0.16, z),
      ),
    ),
  );
// Tank container of 20 feet, centred on 0, 0, 0 and 2.6 m high: a barrel in its frame, which takes
// the colour of the instance. It takes all that waits in the batch: see bake().
export function tank() {
  const [L, W, H] = [3.03, 1.22, 1.3],
    plain = 0xffffff,
    // Lengthwise pipe between two X, of radius r
    pipe = (a, b, r, c) => {
      beam([a, -0.05, 0], [b, -0.05, 0], 2 * r, c).geometry = cylinder;
    };
  for (const a of both) {
    for (const b of both) {
      box(a * (L - 0.08), 0, b * (W - 0.08), 0.16, 2 * H, 0.16, plain);
      beam([a * 2.94, 0.12 - H, b * 1.12], [a * 1.75, -0.8, b * 0.62], 0.12, plain);
      box(0, a * (H - 0.08), b * (W - 0.08), 2 * L - 0.3, 0.12, 0.12, plain);
      box(a * (L - 0.08), b * (H - 0.08), 0, 0.14, 0.14, 2 * W - 0.2, plain);
    }
    pipe(a * 2.55, a * 2.72, 0.86, 0xc6cdcf);
    pipe(a * 2.7, a * 2.8, 0.5, 0xc6cdcf);
  }
  pipe(-2.55, 2.55, 1.07, 0xd9dfe0);
  for (const x of [-1.7, -0.6, 0.6, 1.7]) pipe(x - 0.04, x + 0.04, 1.1, 0xb4bdc0);
  box(0, H - 0.06, 0.45, 5.2, 0.08, 0.46, 0xaab4b8);
  box(0, 1.08, 0, 0.66, 0.2, 0.66, 0x2b363d, null, cylinder);
  box(2.86, -0.85, 0, 0.3, 0.3, 0.4, 0x2b363d);
  for (const z of [-0.98, -0.62]) box(0.02 - L, 0, z, 0.05, 2.3, 0.05, 0xaab4b8);
  for (let y = -1; y < 1.2; y += 0.32) box(0.02 - L, y, -0.8, 0.05, 0.04, 0.36, 0xaab4b8);
  return bake();
}
