// A reach stacker at work: how far and how high its boom holds the spreader, that turns to take a
// container by its end and go with it through a narrow place, and what hangs from it
import { longOf } from "../sizes.js";
import { track } from "./hours.js";

const hinge = { behind: 2.95, up: 3.82 }, // of its boom, from the middle of its axles and the ground
  ground = 0.1,
  jacks = { ahead: 1.95, up: 1.72, out: 0.78, along: 3.15 }; // of the rams that lift the boom
export const lifter = {
  sling: 2.09, // metres from the top of a container to the end of the boom
  rest: [5.8, 5.9], // metres ahead of it and over the ground at which the boom is when it travels
  reach: 10.7, // the same ahead, with the end of a container of 40 ft just before its wheels
  low: ground + 2.62 + 2.09, // height of the end of the boom over a container on the ground
};
// What a stacker does with its boom: at(t) is the pose of the machine and `keys` have, as the pairs of
// track(), how far the end of the boom is, how `high`, the `turn` of the spreader from the axis of the
// machine and the feet to which it is `open`. Gives its props and its rods, and hold(t), the pose of the
// container that hangs from it.
export function boomOf(at, keys) {
  const [far, high, turn, open] = ["far", "high", "turn", "open"].map((k) => track(keys[k])),
    // Point of the machine some metres ahead, up and to its side, at the pose p
    point = (p, ahead, y, side = 0) => [
      p.x - ahead * Math.cos(p.angle) + side * Math.sin(p.angle),
      y,
      p.z + ahead * Math.sin(p.angle) + side * Math.cos(p.angle),
    ],
    pitchAt = (t) => Math.atan2(high(t) - hinge.up, far(t) + hinge.behind),
    // Pose of a piece at a point, as long as the machine is there
    piece = (where, heading, pitch) => (t) => {
      const p = at(t);
      if (!p) return null;
      const [x, y, z] = where(p, t);
      return { x, y, z, angle: p.angle + heading(t), pitch: pitch?.(t) ?? 0 };
    },
    end = (p, t) => point(p, far(t), high(t)),
    // From the middle of the spreader to one of its ends
    claw = (d) => (p, t) => {
      const [x, y, z] = end(p, t),
        a = p.angle + turn(t),
        half = (d * open(t)) / 2;
      return [x + half * Math.cos(a), y, z - half * Math.sin(a)];
    };
  return {
    props: [
      {
        kind: "boom",
        at: piece(
          (p) => point(p, -hinge.behind, hinge.up),
          () => Math.PI,
          pitchAt,
        ),
      },
      { kind: "arm", at: piece(end, () => Math.PI, pitchAt) },
      { kind: "clamp", at: piece(end, turn) },
      { kind: "claw", at: piece(claw(1), turn) },
      { kind: "claw", at: piece(claw(-1), (t) => turn(t) + Math.PI) },
    ],
    rods: [-1, 1].flatMap((s) => {
      const ends = (t) => {
        const p = at(t);
        if (!p) return null;
        const a = pitchAt(t);
        return [
          point(p, jacks.ahead, jacks.up, s * jacks.out),
          point(
            p,
            jacks.along * Math.cos(a) - hinge.behind,
            hinge.up + jacks.along * Math.sin(a) - 0.1,
            s * (jacks.out - 0.2),
          ),
        ];
      };
      return [
        { wide: 0.17, color: 0xc6ced2, at: ends },
        {
          ...{ wide: 0.29, color: 0x20262a },
          at(t) {
            const list = ends(t);
            return list && [list[0], list[0].map((v, i) => v + 0.52 * (list[1][i] - v))];
          },
        },
      ];
    }),
    hold(t) {
      const p = at(t);
      if (!p) return null;
      const [x, y, z] = end(p, t);
      return { x, y: y - lifter.sling - 1.31, z, angle: p.angle + turn(t) };
    },
  };
}
export const openTo = (feet) => longOf(feet) - 0.16; // metres between the ends of the spreader
