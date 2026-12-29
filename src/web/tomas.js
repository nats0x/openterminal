// Camera moves of the website, over the terminal of model/waterside.js. Each one gives instant, hour,
// camera and target for u in [0, 1).

// From a to b, with u from 0 to 1
export const mix = (a, b, u) => a + (b - a) * u,
  // The same for a point [x, y, z]
  mix3 = (a, b, u) => a.map((v, i) => mix(v, b[i], u)),
  // The same u, slow at both ends
  soft = (u) => u * u * (3 - 2 * u);
// A shot between two cameras in a straight line. `t`, in seconds from the `start` of escena.js, and
// `hour` are pairs that go at an even pace, while the camera starts and stops gently.
export const still =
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
// The same shot at another hour of the day
const lit = (shot, hour) => (e, u) => ({ ...shot(e, u), hour });
// The same shot for an upright screen, where the title covers the lower half: the lens opens to `fov`
// and what it looks at goes up by `up`, shares of the height of the picture at the start and the end.
const upright = (shot, fov, up) => (e, u) => {
  const { eye, to, ...v } = shot(e, u),
    [dx, dy, dz] = to.map((c, i) => c - eye[i]),
    flat = Math.hypot(dx, dz),
    lift = Math.atan(2 * mix(...up, soft(u)) * Math.tan((fov * Math.PI) / 360));
  return {
    ...v,
    fov,
    eye,
    to: [to[0], eye[1] + flat * Math.tan(Math.atan2(dy, flat) - lift), to[2]],
  };
};
const day = [11, 11],
  // Quay crane of the journey, by its index in `lanes`, and where it stands
  sts = 6,
  stand = -500,
  // It rests on the day of `start`, so its shots are of the next week.
  week = 604800;
// The journey of one container: the quay crane leaves it on the ground, a shuttle takes it along
// the road of the quay to the end of a block, and the crane of the block stows it.
const lowered = still(
    [week + 286, week + 322],
    day,
    [-527, 6, -14.5],
    [-527, 6, -14.7],
    [stand + 1, 16, 1],
    [stand + 1, 5.4, -7.4],
    57,
  ),
  taken = still(
    [week + 388, week + 412],
    day,
    [-527, 6, -14.7],
    [-525, 6.4, -15.4],
    [stand + 1, 5, -8],
    [stand + 8, 4.6, -10],
    54,
  ),
  // The camera goes ahead of the shuttle.
  driven = (e, u) => {
    const t = week + mix(426, 437, u),
      { x, z } = e.carriers(sts, t)[1];
    return { t, hour: 11, eye: [x + mix(26, 21, u), 7, z - 13], to: [x, 3.6, z], fov: 48 };
  },
  given = still(
    [week + 438, week + 462],
    day,
    [-353, 12.5, -33],
    [-351, 12, -34],
    [-331, 3.4, -49],
    [-329, 3, -54],
    50,
  ),
  stowed = still(
    [week + 513, week + 549],
    day,
    [-319, 16.5, -36],
    [-317.5, 19, -38],
    [-330, 4.6, -63],
    [-334, 7, -74],
    50,
  );
// Two trucks come in, each one with its barrier, and a shuttle carrier loads another in the exchange.
const gate = still(
    [194, 220],
    [17, 17],
    [318, 5.4, -690],
    [319, 5, -691],
    [331, 2.4, -707],
    [332, 2.6, -705],
    50,
  ),
  loaded = still(
    [179, 211],
    [16.4, 16.4],
    [441, 12, -657],
    [442, 11, -659],
    [460, 3.2, -683],
    [460, 3, -683],
    48,
  );
// The first instant at which a train leaves by the tracks farther from the sea, and its track. It is
// looked for once, because the hours of the trains change with the plan.
let leaving;
const left = (e) => {
  for (let t = 0; !leaving && t < 40000; t++)
    for (const { track, s, shift } of e.trains(t)) {
      const z = e.G.rail.trackZ[track];
      if (s > 0 && shift > 0 && z < -680) leaving ??= { t, z };
    }
  return leaving;
};
// The first time that a crane of the railway takes a container from the stack to a train. It is looked
// for once, because the hours of the trains change from one version to another.
let lift;
const lifted = (e) => {
  for (let t = 60, was = true; !lift && t < 3600; t++) {
    const c = e.railCrane(t);
    if (c.locked && !was && c.z > -648) lift = { t, x: c.x };
    was = c.locked;
  }
  return lift;
};
// That train goes past on the left, with its engine in front, and the crane of the yard puts a
// container on a wagon.
const pulled = (e, u) => {
    const { t, z } = left(e);
    return {
      t: t + mix(37, 51, u),
      hour: 18.8,
      eye: mix3([-545, 7, z + 14], [-541, 6.4, z + 13], soft(u)),
      to: [-485, 2.4, z + 1],
      fov: 42,
    };
  },
  railed = (e, u) => {
    const { t, x } = lifted(e);
    return {
      t: t + mix(14, 72, u),
      hour: 18.8,
      eye: mix3([x + 30, 13, -692], [x + 27, 11, -690], soft(u)),
      to: mix3([x, 8, -650], [x, 5, -661], soft(u)),
      fov: 48,
    };
  };

// Also for the videos of the blog, in planos.js
export { gate, lit, loaded, lowered, pulled, railed, stowed, taken };
export const tomas = {
  // The cover: a day at work, from the ship to the train, several times faster than real. It starts
  // over the terminal and comes down to the ship.
  portada: film([
    [
      4.8,
      (e, u) => ({
        ...tomas.llegada(e, u),
        hour: 10,
        eye: mix3([-150, 122, 322], [-262, 34, 214], soft(u)),
        to: mix3([-500, 0, -34], [-560, 13, 34], soft(u)),
        fov: 46,
      }),
    ],
    [3.2, (e, u) => tomas.cabina(e, u)],
    [2.8, lit((e, u) => lowered(e, 0.3 + 0.7 * u), 11.5)],
    [2.8, lit(driven, 13)],
    [3.2, lit(stowed, 14.5)],
    [2.6, loaded],
    [2.6, gate],
    [3.4, pulled],
  ]),
  // The cover on a phone: the same day in an upright picture, with what moves above the title.
  movil: film([
    [
      4.8,
      upright(
        (e, u) => ({
          ...tomas.llegada(e, u),
          hour: 10,
          eye: mix3([-40, 120, 215], [-160, 38, 175], soft(u)),
          to: mix3([-480, 0, 78], [-400, 12, 112], soft(u)),
        }),
        48,
        [0.12, 0.12],
      ),
    ],
    [
      3.2,
      (e, u) => {
        const { eye, to, ...v } = tomas.cabina(e, u);
        return {
          ...v,
          eye: [eye[0] + 0.8, eye[1] + 1, eye[2] - 1.5],
          to: [to[0] - 0.6, to[1] - 4, to[2] - 1.3],
          fov: 72,
        };
      },
    ],
    [
      2.8,
      upright(
        lit((e, u) => lowered(e, 0.3 + 0.7 * u), 11.5),
        62,
        [-0.1, 0.14],
      ),
    ],
    [2.8, upright(lit(driven, 13), 52, [0.16, 0.16])],
    [3.2, upright(lit(stowed, 14.5), 58, [0.2, 0.13])],
    [2.6, upright(loaded, 58, [0.15, 0.15])],
    [2.6, upright(gate, 50, [0.16, 0.16])],
    [3.4, upright(pulled, 50, [0.18, 0.18])],
  ]),
  viaje: film([
    [5, lowered],
    [3.4, taken],
    [2.6, driven],
    [2.8, given],
    [3.6, stowed],
  ]),
  // A ship comes in with its tugs.
  llegada: (e, u) => ({
    t: e.arrival(1) + mix(-125, -65, u),
    hour: 9.5,
    eye: [-235, 46, 255],
    to: [mix(-575, -545, u), 12, 45],
    fov: 42,
  }),
  // From just under the driver's cabin, which travels with the trolley and looks down at the spreader,
  // over a crane that takes two of 20 ft at once.
  cabina(e, u) {
    const t = week + mix(860, 908, u),
      c = e.crane(sts, t);
    return {
      t,
      hour: 10.5,
      eye: [stand + 4.6, 27.9, c.z - 7.5],
      to: [stand - 0.6, Math.min(c.y - 6, 14), c.z + 2.5],
      fov: 62,
    };
  },
  puerta: film([
    [5, gate],
    [5, loaded],
  ]),
  tren: film([
    [5, pulled],
    [5, railed],
  ]),
};
