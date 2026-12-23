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
// Shots one after another, each with the share of the clip that it takes.
const film = (shots) => {
  const total = shots.reduce((sum, [share]) => sum + share, 0);
  return (e, u) => {
    let at = u * total;
    for (const [share, shot] of shots) {
      if (at < share) return shot(e, at / share);
      at -= share;
    }
  };
};
// The third crane takes this container from the ship at this instant and in this cycle.
const lift = 262.5,
  cycle = 11775866;
const day = [11, 11];
// A truck with its container, along the road of the quay. Its place at that instant is known
// once the scene is there.
const truck = (hour, from, to) => (e, u) => {
  const t = lift + mix(89, 107, u);
  e.frame({ t, hour, eye: [0, 500, 1], to: [0, 0, 0], fov: 1 });
  const { x, z } = e.lanes[2].cargo.get(cycle).position;
  return {
    t,
    hour,
    eye: mix3(from, to, u).map((v, i) => v + [x, 0, z][i]),
    to: [x + 3, 2, z],
    fov: 46,
  };
};
// The journey of one container: from the ship to a truck, along the road and into the yard.
const journey = [
  [
    0.42,
    still(
      [lift + 40, lift + 74],
      day,
      [-46, 6.5, -12],
      [-42, 7, -12.5],
      [-73, 13, -4],
      [-70, 6.5, -9],
      56,
    ),
  ],
  [0.24, truck(11, [-28, 12, -2], [-22, 12, -2])],
  [
    0.34,
    still(
      [lift + 138, lift + 182],
      day,
      [-66, 10, -41.5],
      [-63, 11.5, -41],
      [-33, 6, -47],
      [-33, 7, -52],
      52,
    ),
  ],
];
export const tomas = {
  // The cover: a day at work, from the ship to the train, several times faster than real.
  portada: film([
    [
      3.6,
      still(
        [240, 290],
        [20.3, 20.3],
        [226, 30, 240],
        [186, 33, 258],
        [-6, 16, -40],
        [-24, 16, -42],
        34,
      ),
    ],
    [3, (e, u) => ({ ...tomas.llegada(e, u), hour: 8.6 })],
    [3.4, (e, u) => ({ ...tomas.cabina(e, u), hour: 10.5 })],
    [3.4, (e, u) => ({ ...journey[0][1](e, 0.25 + 0.75 * u), hour: 11.5 })],
    // From the yard side, clear of the crane legs, and only until the truck turns.
    [2.8, (e, u) => truck(13, [17, 5, -9], [13.6, 4, -9])(e, 0.86 * u)],
    [3.4, (e, u) => ({ ...journey[2][1](e, u), hour: 15 })],
    [2.8, (e, u) => tomas.puerta(e, u)],
    [3.2, (e, u) => tomas.tren(e, u)],
  ]),
  viaje: film(journey),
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
