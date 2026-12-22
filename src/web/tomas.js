// Camera moves of the website. Each one gives instant, hour, camera and target for u in 0..1.
const mix = (a, b, u) => a + (b - a) * u,
  mix3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u)),
  soft = (u) => u * u * (3 - 2 * u);
const still =
  (t, hour, from, to, look, look2, fov = 39) =>
  (_, u) => ({
    t: mix(...t, u),
    hour: mix(...hour, u),
    eye: mix3(from, to, soft(u)),
    to: mix3(look, look2, soft(u)),
    fov,
  });
// The journey of one container: from the ship to a truck, along the road and into the yard.
const journey = [
  // until, seconds of the terminal, camera
  [
    0.42,
    [1746, 1794],
    () =>
      still(
        [1746, 1794],
        [11, 11],
        [-46, 6.5, -12],
        [-42, 7, -12.5],
        [-73, 13, -4],
        [-70, 6.5, -9],
        56,
      ),
  ],
  [
    0.66,
    [1802, 1827],
    (e) => (t, u) => {
      const { x, z } = e.lanes[2].load.position;
      return {
        t,
        hour: 11,
        eye: [x - 34 + 10 * u, 17, z - 20 + 6 * u],
        to: [x + 4, 2, z + 1],
        fov: 46,
      };
    },
  ],
  [
    1,
    [1846, 1892],
    () =>
      still(
        [1846, 1892],
        [11, 11],
        [-66, 10, -41.5],
        [-63, 11.5, -41],
        [-33, 6, -47],
        [-33, 7, -52],
        52,
      ),
  ],
];
export const tomas = {
  portada(e, u) {
    const i = journey.findIndex(([end]) => u < end || end === 1),
      from = i ? journey[i - 1][0] : 0,
      [end, times, shot] = journey[i],
      v = (u - from) / (end - from);
    const t = mix(...times, v);
    // The truck's place at that instant is known once the scene is there.
    if (i === 1) e.frame({ t, hour: 11, eye: [0, 500, 1], to: [0, 0, 0], fov: 1 });
    return i === 1 ? shot(e)(t, v) : shot(e)(e, v);
  },
  llegada: still(
    [-92, -8],
    [7.1, 7.5],
    [40, 15, 128],
    [26, 17, 118],
    [-140, 16, 40],
    [-140, 18, 22],
    42,
  ),
  muelle: still(
    [1410, 1470],
    [10, 10.3],
    [-122, 13, -21],
    [-116, 15, -24],
    [-68, 13, 2],
    [-68, 14, 2],
    48,
  ),
  // From the driver's cabin, which travels with the trolley and looks down at the spreader.
  cabina(e, u) {
    const t = mix(1407, 1467, u),
      c = e.crane(2, t);
    return {
      t,
      hour: 12.4,
      eye: [-72.2 + 4.6, 30.5, c.z - 7.5],
      to: [-72.2 - 0.6, Math.min(c.y - 6, 14), c.z + 2.5],
      fov: 62,
    };
  },
  patio(e, u) {
    const s = e.stations.find((x) => x.id === "B04") || e.stations[0],
      { x, lane, dir } = s.block;
    return {
      t: mix(330, 400, u),
      hour: 15.5,
      eye: [x + mix(30, 25, u), 21, lane - dir * mix(24, 21, u)],
      to: [x - 4, 5, lane + dir * 7],
      fov: 46,
    };
  },
  puerta: still(
    [300, 350],
    [17.4, 17.9],
    [-30, 17, -462],
    [-24, 16, -455],
    [4, 5, -372],
    [4, 5, -372],
    44,
  ),
  tren(e, u) {
    const t = mix(300, 360, u),
      c = e.railCrane(t);
    return {
      t,
      hour: 19.1,
      eye: [c.x + mix(40, 34, u), 15, -346],
      to: [c.x - 6, 7, -309],
      fov: 44,
    };
  },
  noche: still([240, 320], [23, 23], [210, 74, 215], [170, 70, 228], [6, 4, -80], [0, 4, -80]),
  dia(e, u) {
    const a = Math.sin(u * Math.PI * 2) * 0.12;
    return {
      t: mix(200, 500, u),
      hour: 5 + 24 * u,
      eye: [300 * Math.sin(0.72 + a), 88, 300 * Math.cos(0.72 + a) - 40],
      to: [-10, 6, -70],
      fov: 36,
    };
  },
};
