// Gate without booths: a long portal reads plates and containers, and the driver checks in at a kiosk
// from the cab.
import { t } from "../../i18n/index.js";
import { beam, box, cylinder, strip } from "../kit.js";
import { addLight } from "../light.js";
import { handrail, ladder } from "../makers/parts.js";
import { lamps } from "../stage.js";
import {
  barrier,
  bollard,
  camera,
  clear,
  graphite,
  hatch,
  island,
  ivory,
  kiosk,
  led,
  navy,
  planter,
  steel,
  teal,
  truss,
} from "./parts.js";

const side = 2.95; // from the middle of a lane to its island, on the side of the driver

// Draws it and returns its barriers. `stop` is the material of a red signal.
export function portal({ gate, sign, arrow, stop }) {
  const { x: gx, portal: P, lanes } = gate,
    gates = [];
  reader(gate, sign);
  for (const d of [-1, 1]) {
    for (let k = 0; k < lanes; k++) {
      const x = gate.lane(d, k),
        at = x + d * side;
      for (const e of [-1.9, 1.9]) strip(x + e, P - 11, 0.16, 48);
      for (const z of [-30, -20, 19]) arrow(x, P + z, d > 0 ? 0 : Math.PI);
      strip(x, P + 7.4 * d, 3.6, 0.5);
      island(at, P - 13 * d, P + 11.5 * d, 1.3);
      kiosk(x, P + 2 * d, d, side);
      for (const z of [-12.3, -0.4, 4.4]) bollard(at - d * 0.42, P + z * d);
      bollard(at + d * 0.42, P - 12.3 * d);
      // Plate with the number of the lane at the nose of its island
      box(at, 1.9, P - 10.6 * d, 0.14, 3.4, 0.14, graphite, null, cylinder);
      led(String(k + 1), at, 3.1, P - 10.75 * d, 1.1, 1.3, d > 0 ? Math.PI : 0, 0xffffff);
      // Cabinet of the lane
      box(at, 0.95, P - 6.4 * d, 0.6, 1.4, 1.1, 0xd4dbdb);
      box(at, 1.68, P - 6.4 * d, 0.7, 0.07, 1.2, graphite);
      // Loops in the ground that tell where the truck is
      for (const z of [0, 6])
        for (const e of [-1, 1]) {
          strip(x + e * 1.1, P + (z - 1) * d, 0.05, 2.2, 0x1e2b33);
          strip(x, P + (z - 1 + e * 1.1) * d, 2.2, 0.05, 0x1e2b33);
        }
      gates.push({ ...barrier(x, P + 9 * d, d, side, stop), d, k });
      for (const z of [-9, 9]) addLight(x, P + z, 26, false, 0.8);
      // What is left up to the next lane
      const [a, b] = [x + d * 4, x + d * (k ? 7.8 : 5.2)].sort((p, q) => p - q);
      hatch(a, b, P - 12, P + 10);
    }
    overhead(gate, d);
  }
  // Planted strip between the two directions, with the shelter of the electronics
  for (const [z0, z1] of [
    [-56, -30],
    [-16, 16],
  ])
    planter(gx, P + (z0 + z1) / 2, 7, z1 - z0);
  box(gx, 0.15, P - 23, 7.2, 0.24, 8.4, 0xa3aca8);
  box(gx, 1.75, P - 23, 3, 3, 6.6, ivory);
  box(gx, 3.32, P - 23, 3.3, 0.16, 6.9, graphite);
  for (const z of [-25, -23.6]) box(gx - 1.52, 1.45, P + z, 0.05, 2.2, 1.1, 0x9aa7ad);
  for (const z of [-21.2, -22.2]) {
    box(gx + 1.75, 1.3, P + z, 0.5, 0.8, 0.8, 0xc9d1d1);
    box(gx + 2.01, 1.3, P + z, 0.03, 0.6, 0.6, graphite, null, cylinder).rotation.z = Math.PI / 2;
  }
  // Mast with cameras in the middle, which sees both ways
  box(gx, 7, P, 0.34, 14, 0.34, steel, null, cylinder);
  box(gx, 13.6, P, 2.6, 0.12, 0.12, steel);
  for (const [u, way] of [
    [-1.2, [-0.6, -0.8]],
    [1.2, [0.6, -0.8]],
    [-0.5, [-0.6, 0.8]],
    [0.5, [0.6, 0.8]],
  ])
    camera(gx + u, 13.35, P, way);
  sign("OpenTerminal", gx, 9.6, P - 0.4, 6.4, 1.3, navy, 0xffffff, Math.PI);
  return gates;
}
// Gantry over the lanes of a direction, with a panel of lights for each one
function overhead(gate, d) {
  const { x: gx, portal: P, width, lanes } = gate,
    z = P - 13.5 * d,
    [x0, x1] = [gx - d * 4.4, gx - d * (width / 2 - 1.6)].sort((a, b) => a - b),
    turn = d > 0 ? Math.PI : 0;
  truss(x0 - 0.4, x1 + 0.4, 7.35, z, 1.5, 1.1, ivory);
  for (const x of [x0, x1]) {
    for (const e of [-0.55, 0.55]) box(x, 3.7, z + e, 0.34, 7.3, 0.2, ivory);
    for (let y = 1.4; y < 7; y += 1.5) box(x, y, z, 0.2, 0.12, 1.1, ivory);
    box(x, 0.3, z, 0.9, 0.5, 1.8, graphite);
  }
  // Walkway to look after the panels
  box((x0 + x1) / 2, 8.16, z, x1 - x0, 0.06, 1, 0x8f9ca2);
  handrail(
    [
      [x0, 8.18, z + 0.5],
      [x1, 8.18, z + 0.5],
    ],
    0xaab4b8,
    { every: 2.4, toe: false },
  );
  ladder(gx - d * (width / 2 - 1.2), 0.4, z, 7.7, Math.PI / 2);
  const words = [t("TARJETA Y RESERVA"), t("BUEN VIAJE")];
  for (let k = 0; k < lanes; k++) {
    const x = gate.lane(d, k);
    led("↓", x - d * 1.95, 7.35, z - d * 0.85, 1.3, 1.3, turn, 0x5dff9b);
    led(
      `${t(d > 0 ? "ENTRADA {n}" : "SALIDA {n}", { n: k + 1 })}\n${words[d > 0 ? 0 : 1]}`,
      x + d * 0.85,
      7.35,
      z - d * 0.85,
      3.9,
      1.3,
      turn,
    );
    box(x, 6.45, z, 3.4, 0.1, 0.34, lamps);
    camera(x - 2.6, 6.35, z - d * 0.5, [0, -d]);
  }
}
// The portal where cameras and lasers read what goes through, over all the lanes of both directions
function reader(gate, sign) {
  const { x: gx, portal: P, width, lanes } = gate,
    z0 = P - 50,
    n = 5,
    step = 3,
    far = width / 2 - 2,
    top = 7.1,
    middle = z0 + ((n - 1) * step) / 2,
    deep = (n - 1) * step;
  // Lines of columns: beside the rails between lanes and at both edges
  const lines = [
    -far,
    far,
    ...[-1, 1].flatMap((d) => Array.from({ length: lanes }, (_, k) => d * (4.2 + 10 * k))),
  ];
  for (let i = 0; i < n; i++) {
    const z = z0 + i * step;
    box(gx, top, z, 2 * far + 0.5, 0.62, 0.42, ivory);
    box(gx, top - 0.35, z, 2 * far, 0.07, 0.14, lamps);
    for (const u of lines) {
      box(gx + u, top / 2, z, 0.34, top, 0.42, ivory);
      box(gx + u, 0.4, z, 0.5, 0.7, 0.6, graphite);
    }
  }
  for (const u of lines) box(gx + u, top - 0.1, middle, 0.3, 0.4, deep, ivory);
  // Roof of pale panels between the frames, with an edge that stands out
  for (let i = 0; i < n - 1; i++)
    for (let x = -far; x < far - 0.1; x += (2 * far) / Math.round((2 * far) / 4)) {
      const w = (2 * far) / Math.round((2 * far) / 4);
      box(
        gx + x + w / 2,
        top + 0.4,
        z0 + (i + 0.5) * step,
        w - 0.12,
        0.08,
        step - 0.3,
        i === 1 || i === 2 ? 0x24506b : 0xd7e6ea,
      );
    }
  for (const z of [z0 - 0.9, z0 + deep + 0.9]) {
    box(gx, top + 0.42, z, 2 * far + 2.4, 0.95, 0.22, navy);
    box(gx, top - 0.02, z, 2 * far + 2.4, 0.08, 0.26, teal);
  }
  for (const e of [-1, 1])
    box(gx + e * (far + 1.1), top + 0.42, middle, 0.22, 0.95, deep + 1.8, navy);
  sign(t("LECTURA AUTOMÁTICA"), gx, top + 0.44, z0 - 1.03, 13, 0.86, navy, 0xffffff, Math.PI);
  for (const d of [-1, 1])
    for (let k = 0; k < lanes; k++) {
      const x = gate.lane(d, k);
      sign(
        String(k + 1),
        x,
        top + 0.44,
        middle - d * (deep / 2 + 1.03),
        0.9,
        0.86,
        teal,
        0xffffff,
        d > 0 ? Math.PI : 0,
      );
      for (const e of [-1, 1]) strip(x + e * 1.9, middle, 0.16, deep + 8);
      // Upright bars of light with their cameras, on both sides and at two frames
      for (const i of [1, 3]) {
        const z = z0 + i * step + 0.7;
        for (const e of [-1, 1]) {
          const u = x + e * 3.3;
          box(u, 2.75, z, 0.26, 5.1, 0.5, graphite);
          box(u - e * 0.15, 2.9, z, 0.05, 4.4, 0.16, lamps);
          for (const y of [1.2, 2.7, 4.2]) camera(u - e * 0.35, y, z + 0.45, [-e, 0]);
          bollard(u - e * 0.3, z - 0.75);
          bollard(u - e * 0.3, z + 1.05);
        }
        // Scanner and cameras over the roof of the container
        box(x, top - 0.75, z, 6.6, 0.16, 0.3, graphite);
        box(x, top - 0.98, z, 0.5, 0.36, 0.42, 0xf0a423);
        for (const e of [-1.7, 1.7]) camera(x + e, top - 0.98, z, [0, i > 1 ? 1 : -1]);
      }
      // A red line across the ground where the laser cuts
      strip(x, middle, 3.6, 0.07, 0xff5a3c);
      addLight(x, middle, 24, false, 1);
    }
  // Glass on both ends, against the wind
  for (const e of [-1, 1])
    for (let i = 0; i < n - 1; i++)
      box(gx + e * far, 3.4, z0 + (i + 0.5) * step, 0.06, 4.8, step - 0.5, clear);
  beam([gx - far, top + 0.6, middle], [gx + far, top + 0.6, middle], 0.12, steel);
}
