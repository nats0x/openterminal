import * as T from "three";
import { t } from "../i18n/index.js";
import { guardRails } from "../model/guardrail.js";
import { addLight } from "./light.js";
// Main gate: booths, canopy, offices and fence. Trucks belong to the yard stations.
export function entrance({
  G,
  stations,
  box,
  beam,
  flush,
  group,
  cylinder,
  sign,
  arrow,
  lamps,
  surface,
  strip,
  corner,
}) {
  const navy = 0x123752,
    glass = 0x295469,
    white = 0xe7eeed,
    steel = 0x597282,
    amber = 0xf5ab33,
    asphalt = 0x354858,
    teal = 0x119689;
  const { x: gx, portal: P, fence: F, lanes, width: W } = G.gate,
    rearEdge = G.rear - G.rearWidth / 2,
    w = W / 2;
  const gates = [],
    go = new T.MeshBasicMaterial({ color: 0x42ff9b }),
    stop = new T.MeshBasicMaterial({ color: 0xff4031 });
  const crown = new T.DodecahedronGeometry(0.5);
  // Plaza with tapers towards the yard and the avenue.
  surface(
    [
      [gx - G.R, rearEdge],
      [gx - G.R, P + 62],
      [gx - w, P + 24],
      [gx - w, P - 60],
      [gx - 8, P - 124],
      [gx + 8, P - 124],
      [gx + w, P - 60],
      [gx + w, P + 24],
      [gx + G.R, P + 62],
      [gx + G.R, rearEdge],
    ],
    0.05,
    asphalt,
  );
  // Two lanes each way between the gate and the yard: the outer ones turn right.
  const { R, off } = G,
    start = P + 64,
    long = rearEdge - start,
    mid = (rearEdge + start) / 2;
  strip(gx, mid, 0.3, long, 0xf0c245);
  for (const d of [-1, 1]) {
    strip(gx + d * (R - 0.4), mid - corner / 2, 0.16, long - corner);
    for (let z = start + 3; z < rearEdge - 3; z += 9) strip(gx + d * 2 * off, z, 0.18, 4);
    for (const k of [1, 3]) arrow(gx + d * k * off, mid, d < 0 ? 0 : Math.PI);
    // The mouth is wider than the crossing painted on the rear road.
    box(
      gx + d * (0.75 * R + 0.5),
      0.13,
      G.rear - G.rearWidth / 4,
      R / 2 + 3,
      0.05,
      G.rearWidth / 2 - 0.4,
      asphalt,
    );
  }
  strip(gx - 2 * off, rearEdge - 1.2, R - 1.4, 0.5);
  strip(gx + R + 2.6, G.rear - G.rearWidth / 4, 0.5, G.rearWidth / 2 - 1.4);
  // Portal that reads plates and containers before the booths.
  const reader = P - 42,
    a0 = gx - 4,
    a1 = gx - w + 2;
  for (const x of [a0, a1]) box(x, 3.4, reader, 0.6, 6.8, 0.6, steel);
  box((a0 + a1) / 2, 6.9, reader, a0 - a1 + 0.6, 0.7, 0.9, steel);
  for (let k = 0; k < lanes; k++) {
    const x = G.gate.lane(1, k);
    box(x, 6.35, reader - 0.2, 1.4, 0.4, 0.8, navy);
    box(x, 6.12, reader - 0.2, 1, 0.08, 0.5, lamps);
  }
  sign(t("LECTURA AUTOMÁTICA"), (a0 + a1) / 2, 8, reader - 0.3, 12, 1.5, navy, white, Math.PI);
  for (const d of [-1, 1])
    for (let k = 0; k <= lanes; k++) {
      const x = gx - d * (5 + 10 * k);
      if (k < lanes || k === lanes) {
        box(x, 0.45, P, 2.1, 0.8, 27, 0xbcc4be);
        for (const z of [-12, 12]) {
          box(x, 0.9, P + z, 2.2, 1.05, 1.2, amber);
          box(x, 4.35, P + z, 0.78, 8, 0.78, steel);
          beam([x, 5, P + z], [x + 2.6, 8.2, P + z], 0.35, white);
          beam([x, 5, P + z], [x - 2.6, 8.2, P + z], 0.35, white);
        }
      }
      if (k > 0) {
        box(x, 2.3, P, 2.4, 3.8, 5.2, white);
        box(x, 3.16, P, 2.48, 1.55, 5.28, navy);
        box(x, 4.28, P, 2.8, 0.29, 5.8, teal);
      }
      if (k < lanes && k > 0) for (const z of [-40, 22]) strip(x, P + z, 0.2, z < 0 ? 38 : 14);
      if (k === lanes) continue;
      const lx = G.gate.lane(d, k);
      for (const z of [-44, -26, 20]) arrow(lx, P + z, d > 0 ? 0 : Math.PI);
      strip(lx, P - 16 * d, 7, 0.6);
      for (const z of [-9, 9]) {
        box(lx, 7.86, P + z, 5.7, 0.16, 0.52, lamps);
        addLight(lx, P + z, 26, false, 0.8);
      }
      for (const face of [-1, 1])
        sign(
          t(d > 0 ? "ENTRADA {n}" : "SALIDA {n}", { n: k + 1 }),
          lx,
          8.4,
          P + face * 15.3,
          8.6,
          1.65,
          navy,
          white,
          face < 0 ? Math.PI : 0,
        );
      const z = P + 9 * d;
      box(lx - 3.7, 1.35, z, 0.7, 2.5, 0.75, amber);
      const arm = group();
      arm.position.set(lx - 3.7, 1.8, z);
      box(3.55, 0, 0, 7.1, 0.26, 0.23, white, arm);
      for (let q = 1; q <= 7; q++) box(q - 0.4, 0, 0, 0.52, 0.27, 0.25, 0xdb4124, arm);
      box(lx, 7.85, P - 14 * d, 0.16, 0.6, 0.16, steel);
      box(lx, 6.92, P - 14 * d, 1.8, 1.38, 0.4, navy);
      const lamp = box(lx, 6.92, P - 14 * d, 1.15, 0.85, 0.53, stop, group());
      gates.push({ arm, lamp, d, k });
    }
  box(gx, 8.64, P, W + 2, 1.25, 30, navy);
  box(gx, 9.52, P, W + 3, 0.55, 31, white);
  box(gx, 9.95, P, W + 3, 0.32, 31, teal);
  for (let x = -w + 2; x <= w - 2; x += 2) box(gx + x, 10.22, P, 1.85, 0.22, 26, glass);
  box(gx, 11.8, P - 14.5, 24, 3.85, 0.45, navy);
  for (const face of [-1, 1])
    sign(
      "OpenTerminal",
      gx,
      11.82,
      P - 14.5 + face * 0.3,
      21,
      3.45,
      navy,
      white,
      face < 0 ? Math.PI : 0,
    );
  // Offices on each side, when the plot is wide enough.
  for (const d of G.offices) {
    const x = gx + d * (w + 38);
    box(x, 0.18, P, 61, 0.35, 55, 0xb3bfc0);
    box(x, 7.65, P, 43, 15, 24, white);
    for (let floor = 0; floor < 4; floor++) {
      const y = 2.3 + floor * 3.65;
      box(x, y, P, 43.25, 2.75, 24.3, glass);
      box(x, y + 1.57, P, 45, 0.4, 25.9, white);
      for (let i = -20; i <= 20; i += 4)
        for (const f of [-1, 1]) box(x + i, y, P + f * 12.23, 0.2, 2.85, 0.35, steel);
      // A few offices stay lit at night.
      for (let i = -18; i <= 18; i += 4)
        if ((i * 7 + floor * 5 + d) % 3 === 0)
          for (const f of [-1, 1]) box(x + i, y, P + f * 12.2, 3.2, 1.9, 0.1, lamps);
    }
    box(x, 15.3, P, 45, 0.6, 26, teal);
    box(x, 16.75, P + 1, 15, 2.4, 12, steel);
    box(x, 4.5, P - 15, 17, 0.55, 7, navy);
    for (const i of [-7, 7]) box(x + i, 2.2, P - 17, 0.32, 4.4, 0.32, white);
    // Light box that stands clear of the floor slabs, which reach P - 12.95.
    box(x, 11.4, P - 12.7, 23.5, 3.7, 1.1, white);
    sign(
      t(d < 0 ? "CONTROL DE ACCESOS" : "OPERACIONES"),
      x,
      11.4,
      P - 13.27,
      23,
      3.2,
      navy,
      white,
      Math.PI,
    );
    // Visitor parking and planted verge.
    box(x, 0.055, P - 42, 60, 0.09, 22, asphalt);
    for (let j = -9; j <= 9; j++) strip(x + j * 3, P - 37, 0.12, 5.6);
    for (let j = -8; j <= 8; j += 1)
      if ((j * j + 3) % 4) {
        const c = [0xd9dfe2, 0x7d1f22, 0x25405c, 0x30363b][(j + 8) % 4];
        box(x + j * 3 + 1.5, 0.75, P - 37, 1.8, 0.7, 4.3, c);
        for (const u of [-0.75, 0.75])
          for (const v of [-1.35, 1.35])
            box(
              x + j * 3 + 1.5 + u,
              0.41,
              P - 37 + v,
              0.64,
              0.24,
              0.64,
              0x14191d,
              null,
              cylinder,
            ).rotation.z = Math.PI / 2;
        box(x + j * 3 + 1.5, 1.35, P - 36.8, 1.6, 0.7, 2.3, 0x1b2c38);
      }
    box(x, 0.31, P - 24, 56, 0.58, 4.8, 0x557962);
    for (let j = -3; j <= 3; j++) {
      const u = x + j * 8;
      box(u, 2, P - 24, 0.35, 4, 0.35, 0x6a4830, null, cylinder);
      box(u, 4.45, P - 24, 4.5, 5.2, 4.5, 0x42715a, null, crown);
    }
    for (const u of [-22, 22]) addLight(x + u, P - 34, 34);
  }
  // Guard rails: a double-wave beam on short posts, with a bright end facing the traffic
  for (const line of guardRails(G))
    for (const [k, [x1, z1]] of line.slice(1).entries()) {
      const [x0, z0] = line[k],
        long = Math.hypot(x1 - x0, z1 - z0),
        n = Math.max(1, Math.round(long / 4));
      for (let i = k ? 1 : 0; i <= n; i++) {
        const u = i / n;
        box(x0 + (x1 - x0) * u, 0.46, z0 + (z1 - z0) * u, 0.14, 0.92, 0.14, steel);
      }
      for (const y of [0.55, 0.81]) beam([x0, y, z0], [x1, y, z1], 0.17, 0xc3ccd0);
      beam([x0, 0.68, z0], [x1, 0.68, z1], 0.12, 0x8d9aa1);
      for (const [end, x, z] of [
        [k === 0, x0, z0],
        [k === line.length - 2, x1, z1],
      ])
        if (end) box(x, 0.68, z, 0.36, 0.5, 0.36, amber);
    }
  function fence(x, z, dx, dz) {
    const len = Math.hypot(dx, dz);
    if (len < 5) return;
    const count = Math.ceil(len / 5);
    for (let k = 0; k <= count; k++)
      box(x + (dx * k) / count, 1.55, z + (dz * k) / count, 0.18, 3.1, 0.18, navy);
    for (let h = 0.3; h < 3; h += 0.45)
      box(x + dx / 2, h, z + dz / 2, Math.abs(dx) || 0.08, 0.09, Math.abs(dz) || 0.08, steel);
  }
  const e = G.half - 1,
    { rail } = G,
    // It ends where a quay begins on that side, or before the crane rails of the main one.
    [west, s] = [G.line[0][1], G.line.at(-1)[1]].map((z) => z || -30);
  // The fence opens at the gate and where the railway leaves the terminal.
  const cuts = [[gx - w, gx + w]];
  if (rail) cuts.push([Math.min(...rail.lineX) - 3.2, Math.max(...rail.lineX) + 3.2]);
  let from = -e;
  for (const [a, b] of [...cuts.sort((p, q) => p[0] - q[0]), [e, e]]) {
    fence(from, F, a - from, 0);
    from = b;
  }
  fence(-e, F, 0, west - F);
  fence(e, F, 0, s - F);
  if (G.side) fence(e, s, 45, 0);
  flush();
  return (t) => {
    for (const { arm, lamp, d, k } of gates) {
      let open = 0;
      for (const st of stations) {
        if (st.lane !== k) continue;
        for (const [dir, at] of st.passes) {
          if (dir !== d) continue;
          const u = t + st.phase - at,
            every = st.period * st.boxes,
            v = u - Math.round(u / every) * every;
          open = Math.max(
            open,
            Math.min(1, Math.max(0, (v + 2.4) / 2)) *
              Math.min(1, Math.max(0, (6.5 + 3 * st.boxes - v) / 2)),
          );
        }
      }
      arm.rotation.z = open * 1.52;
      lamp.material = open === 1 ? go : stop;
    }
  };
}
