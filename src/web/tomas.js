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
// The third crane takes it from the ship at this instant and in this cycle.
const lift = 262.5,
  cycle = 11775866;
const journey = [
  // until, seconds of the terminal, camera
  [
    0.42,
    [lift + 40, lift + 74],
    () =>
      still(
        [lift + 40, lift + 74],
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
    [lift + 89, lift + 107],
    (e) => (t, u) => {
      const { x, z } = e.lanes[2].cargo.get(cycle).position;
      return {
        t,
        hour: 11,
        eye: [x - 28 + 6 * u, 12, z - 2],
        to: [x + 3, 2, z],
        fov: 46,
      };
    },
  ],
  [
    1,
    [lift + 138, lift + 182],
    () =>
      still(
        [lift + 138, lift + 182],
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
  // The cover: the quay at nightfall, low enough to leave the sky free for the title.
  portada: still(
    [252, 280],
    [20.7, 20.7],
    [232, 34, 246],
    [204, 36, 256],
    [-18, 57, -40],
    [-30, 57, -42],
    43,
  ),
  viaje(e, u) {
    const i = journey.findIndex(([end]) => u < end || end === 1),
      from = i ? journey[i - 1][0] : 0,
      [end, times, shot] = journey[i],
      v = (u - from) / (end - from);
    const t = mix(...times, v);
    // The truck's place at that instant is known once the scene is there.
    if (i === 1) e.frame({ t, hour: 11, eye: [0, 500, 1], to: [0, 0, 0], fov: 1 });
    return i === 1 ? shot(e)(t, v) : shot(e)(e, v);
  },
  // A ship comes in with its tugs.
  llegada: (e, u) => ({
    t: e.arrival(0) + mix(-125, -65, u),
    hour: 9.5,
    eye: [40, 62, 250],
    to: [mix(-200, -175, u), 0, 40],
    fov: 40,
  }),
  // From the driver's cabin, which travels with the trolley and looks down at the spreader.
  cabina(e, u) {
    const t = lift + mix(-13, 47, u),
      c = e.crane(2, t);
    return {
      t,
      hour: 12.4,
      eye: [-72.2 + 4.6, 30.5, c.z - 7.5],
      to: [-72.2 - 0.6, Math.min(c.y - 6, 14), c.z + 2.5],
      fov: 62,
    };
  },
  puerta: still(
    [412, 442],
    [17.4, 17.9],
    [-34, 13, -440],
    [-30, 13, -437],
    [6, 4, -372],
    [6, 4, -372],
    44,
  ),
  tren(e, u) {
    const t = mix(75, 110, u),
      c = e.railCrane(t);
    return {
      t,
      hour: 19.1,
      eye: [c.x + mix(40, 34, u), 15, -346],
      to: [c.x - 6, 7, -309],
      fov: 44,
    };
  },
  noche: still([260, 300], [23, 23], [210, 74, 215], [170, 70, 228], [6, 4, -80], [0, 4, -80]),
};
