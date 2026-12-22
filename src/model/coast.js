// Shoreline of the land to the west of the terminal, which the hills and the tugs' jetty share.
const clamp = (v) => Math.min(1, Math.max(0, v));
export const ease = (a, b, v) => {
  const u = clamp((v - a) / (b - a));
  return u * u * (3 - 2 * u);
};
// X below which there is land, for each Z. F, S and C are the Z of the fence, of the shore
// behind it and of the city, `left` the X where the green belt ends and `west` the metres that a
// quay on that side takes from the land.
export function coast({ F, S, C, left, west = 0 }) {
  const shore = [
    [C - 60, left - 60],
    [C + 40, left - 75],
    [S - 45, left - 55],
    [S + 10, left + 40],
    [F - 12, left + 40],
    [F + 50, left - 45 - west],
    [F * 0.5, left - 190 - west],
    [-30, left - 470 - west],
    [110, left - 1500],
  ];
  return (z) => {
    if (z <= shore[0][0]) return shore[0][1];
    for (let i = 1; i < shore.length; i++) {
      const [z1, b] = shore[i],
        [z0, a] = shore[i - 1];
      if (z <= z1) return a + (b - a) * ease(z0, z1, z);
    }
    return -1e5;
  };
}
export const coastOf = (G) =>
  coast({ F: G.gate.fence, S: G.shore, C: G.city, left: -G.half - 14, west: G.west });
