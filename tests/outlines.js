import { draw, preset } from "../src/model/layout.js";
import { place, tugLength } from "../src/model/motion.js";
import { compose } from "../src/model/shapes.js";

// Convex outlines, as lists of [x, z], and whether two of them meet.
const outline = (frame, points) =>
  points.map(([u, v]) => {
    const p = place(frame, u, v);
    return [p.x, p.z];
  });
// Rectangle between two corners of a frame
export const boxOf = (frame, u0, v0, u1, v1) =>
  outline(frame, [
    [u0, v0],
    [u1, v0],
    [u1, v1],
    [u0, v1],
  ]);
// Place of a container of cargoAt() on the machine that has it, given the pose of that one
export const aboard = (p, pose) => {
  const angle = pose.box ?? pose.angle;
  return {
    ...p,
    ...pose,
    angle,
    x: pose.x + p.aside * Math.cos(angle),
    z: pose.z - p.aside * Math.sin(angle),
  };
};
export const hullOf = (pose, { stern, bow, beam, centre: c }) =>
  outline(pose, [
    [stern, c - beam / 2],
    [bow - 0.5 * beam, c - beam / 2],
    [bow, c - 2],
    [bow, c + 2],
    [bow - 0.5 * beam, c + beam / 2],
    [stern, c + beam / 2],
  ]);
export const tugOf = (g) =>
  outline(g, [
    [-4.6, -tugLength / 2],
    [4.6, -tugLength / 2],
    [4.6, tugLength / 2],
    [-4.6, tugLength / 2],
  ]);
export function meet(a, b) {
  if (Math.hypot(a[0][0] - b[0][0], a[0][1] - b[0][1]) > 900) return false;
  for (const p of [a, b])
    for (const [i, [x, z]] of p.entries()) {
      const [u, w] = p[(i + 1) % p.length],
        along = (q) => (q[0] - x) * (w - z) - (q[1] - z) * (u - x),
        [ka, kb] = [a.map(along), b.map(along)];
      if (Math.max(...ka) < Math.min(...kb) || Math.max(...kb) < Math.min(...ka)) return false;
    }
  return true;
}
export const pilotOf = (g) =>
  outline(g, [
    [-2.4, -7],
    [2.4, -7],
    [2.4, 7],
    [-2.4, 7],
  ]);
// Metres from a point to the land of a chain of quays, less than 0 inside. The land goes from the quay,
// whose corners are `line`, to the sides of the terminal and inland without end.
export function ashore({ line, half }, x, z) {
  const ring = [...line, [half, line.at(-1)[1]], [half, -1e5], [-half, -1e5], [-half, line[0][1]]];
  let least = Infinity,
    inside = false;
  for (const [i, [a, b]] of ring.entries()) {
    const [c, d] = ring[(i + 1) % ring.length],
      long = (c - a) ** 2 + (d - b) ** 2,
      k = long ? Math.min(1, Math.max(0, ((x - a) * (c - a) + (z - b) * (d - b)) / long)) : 0;
    least = Math.min(least, Math.hypot(x - a - k * (c - a), z - b - k * (d - b)));
    if (b > z !== d > z && x < a + ((z - b) * (c - a)) / (d - b)) inside = !inside;
  }
  return inside ? -least : least;
}
// Invented quays at any angle, that go back or that are very large. Degrees and metres of each stretch,
// and 0 when no ship berths there
const chain = (list) =>
  list.map(([degrees, length, berth = 1]) => ({
    dir: degrees / 90,
    length,
    berth: Boolean(berth),
  }));
export const angled = {
  "en bisel": () =>
    chain([
      [0, 480],
      [38, 300],
      [0, 220],
    ]),
  "que se abre": () =>
    chain([
      [-2, 640],
      [2, 620],
    ]),
  "en dientes": () =>
    chain([
      [12, 420],
      [-20, 380],
      [6, 400],
    ]),
  "en uve": () =>
    chain([
      [0, 340],
      [62, 330],
      [0, 170, 0],
      [-50, 340],
      [0, 320],
    ]),
  "con los lados abiertos": () =>
    chain([
      [-60, 380],
      [0, 420],
      [70, 360],
    ]),
  "con un espigón inclinado": () =>
    chain([
      [0, 380],
      [-58, 360],
      [32, 130, 0],
      [122, 330],
      [0, 420],
    ]),
  "que vuelve hacia atrás": () =>
    chain([
      [0, 260],
      [-90, 420],
      [0, 620],
      [90, 110, 0],
      [180, 500],
      [90, 310, 0],
      [0, 520],
    ]),
  "de cinco kilómetros": () =>
    chain([
      [0, 1900],
      [90, 800],
      [0, 420, 0],
      [-90, 800],
      [0, 1700],
      [40, 900],
      [0, 500],
    ]),
};

// Invented terminals without rows behind the quays, whose sides have ships all the way to the fence
export const fenced = Object.fromEntries(
  Object.entries({
    "en ele": [
      [0, 900],
      [90, 420],
    ],
    "en ele a la izquierda": [
      [-90, 380],
      [0, 840],
    ],
    "con los dos lados": [
      [-90, 520],
      [0, 460],
      [90, 560],
    ],
    "con un lado en ángulo": [
      [-48, 290],
      [0, 980],
      [86, 450],
    ],
    "que se abre hacia tierra": [
      [-72, 560],
      [0, 380],
      [68, 600],
    ],
    "con una dársena y un lado": [
      [0, 420],
      [90, 300],
      [0, 170, 0],
      [-90, 300],
      [0, 460],
      [90, 560],
    ],
    "de un espigón estrecho": [
      [-90, 700],
      [0, 240, 0],
      [90, 700],
    ],
  }).map(([name, list]) => [name, () => compose(chain(list), { bands: 0 })]),
);

// Invented terminals with more than one gate
export const gated = {
  "la de ejemplo": () => ({ ...draw(preset()), gates: [{ x: 215, lanes: 2 }] }),
  "una recta": () => ({
    ...compose(chain([[0, 1100]])),
    gates: [{ x: -430, lanes: 3, type: "canopy" }],
  }),
  "una con intercambio": () => {
    const plan = compose(chain([[0, 1500]]), { lanes: 4, tracks: 0 });
    plan.gate.type = "exchange";
    return { ...plan, gates: [{ x: plan.gate.x - 420, lanes: 2, type: "portal" }] };
  },
  // The last street does not get to the second gate, which comes to the one before.
  "una con cada puerta en su calle": () => {
    const plan = compose(chain([[0, 1100]]), { bands: 8 }),
      [last, next] = plan.roads.filter((r) => r.x === undefined).sort((a, b) => a.z - b.z),
      left = plan.roads.filter((r) => r.x < -300);
    last.from = Math.min(...plan.roads.filter((r) => r.x > -300).map((r) => r.x));
    for (const r of left) r.from = next.z;
    plan.blocks = plan.blocks.filter((b) => b.z > next.z || b.x > last.from);
    return { ...plan, gates: [{ x: -425, lanes: 3 }] };
  },
  "una de cinco kilómetros con cuatro": () => ({
    ...compose(angled["de cinco kilómetros"]()),
    gates: [
      { x: -1500, lanes: 6 },
      { x: 1000, lanes: 1 },
      { x: 1900, lanes: 4 },
    ],
  }),
};
// A plan with these pre-gates, [x, out, turn], and the ones that the trucks of each gate go through
export const with_ = (plan, list, ...vias) => {
  plan.pregates = list.map(([x, out, turn = 0]) => ({ x, out, turn }));
  for (const [i, g] of [plan.gate, ...(plan.gates ?? [])].entries())
    if (vias[i]?.length) g.via = vias[i];
  return plan;
};
const sample = () => draw(preset());
// Terminals whose trucks go through pre-gates
export const checked = {
  "uno delante de la puerta": with_(sample(), [[0, 112]], [0]),
  "uno a la izquierda y de lado": with_(sample(), [[-140, 130, 1]], [0]),
  "uno a la derecha y de lado": with_(sample(), [[130, 150, -1]], [0]),
  "dos seguidos": with_(
    sample(),
    [
      [-150, 250],
      [0, 112],
    ],
    [0, 1],
  ),
  "tres, y el del medio de lado": with_(
    sample(),
    [
      [0, 112],
      [-60, 230, 1],
      [-170, 330],
    ],
    [2, 1, 0],
  ),
  "uno para dos puertas": with_(gated["la de ejemplo"](), [[100, 230]], [0], [0]),
  "cada puerta con el suyo": with_(
    gated["la de ejemplo"](),
    [
      [-90, 190],
      [215, 112],
    ],
    [0],
    [1],
  ),
  "con intercambio y dúo tráiler": with_(
    { ...gated["una con intercambio"](), duo: true },
    [[-200, 230]],
    [0],
    [0],
  ),
  "con intercambio y el pre-gate a la derecha": with_(
    gated["una con intercambio"](),
    [[gated["una con intercambio"]().gate.x + 180, 260, -1]],
    [0],
    [0],
  ),
};
