// The cable that feeds an electric crane comes out of a pit, lies in a channel beside the rail and
// goes up to a reel on the crane, which lets it out and takes it in as the crane travels.

// Metres from a crane to its pit when there is room, and between a pit and the limit of its stretch
const away = 24,
  gap = 1.4;
// Where the pit of each crane of a quay goes, for cranes at `xs` whose cable falls `drop` metres from
// their middle, on a quay from `from` to `to`. Each crane has its own stretch, up to halfway to the
// next one, so no cable reaches another. The pit goes on the side of the reel, or on the other one
// when the quay ends too soon.
export function cablePits(xs, drop, from, to) {
  const row = xs.toSorted((a, b) => a - b),
    side = Math.sign(drop);
  return xs.map((x) => {
    const i = row.indexOf(x),
      room = (d) => {
        const next = row[i + d];
        return Math.abs((next === undefined ? (d > 0 ? to : from) : (x + next) / 2) - x) - gap;
      },
      d = room(side) > Math.abs(drop) + 7 || room(side) >= room(-side) ? side : -side;
    return x + d * Math.min(away, room(d));
  });
}
// Radians that a reel has turned with so many metres of cable on the ground, 0 at the pit. `radius` is
// that of the cable on it, and `side` that of X where the cable falls.
export const reelTurn = (metres, radius, side) => (-side * Math.abs(metres)) / radius;
