// Drawing board of the terminal: streets, blocks, zones, ships, tracks and gate, each one
// drawn with the mouse or the finger and measured while it grows.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { automated } from "../model/automated.js";
import { baltic } from "../model/baltic.js";
import { accesses, accessOf, kindOf, officeStyles, sizeOf, styles } from "../model/buildings.js";
import {
  addPregate,
  circuitLimits,
  controlGround,
  dropGate,
  dropPregate,
  entriesOf,
  movePregate,
  route,
  seatPregate,
  tourOf,
  widthFor,
} from "../model/circuit.js";
import { swatches } from "../model/colours.js";
import {
  blockBox,
  blockDepth,
  blockGround,
  boxOf,
  capacity,
  checkFront,
  checkShape,
  drawLimits,
  meet,
  modes,
  pieces,
  problems,
  roadBox,
  rowsIn,
  streetGround,
  surfaces,
  zoneUses,
} from "../model/drawing.js";
import { exchanging, stalled } from "../model/exchange.js";
import { frontLimits, heading as wayTo } from "../model/front.js";
import { gateTypes, gateWidth, otherTypes } from "../model/gates.js";
import {
  bestColumns,
  draw,
  fits,
  insetOf,
  key,
  limits,
  maxCranes,
  moreCold,
  moreRows,
  oldKey,
  openDrawing,
  preset,
  repair,
  terminal,
  validate,
} from "../model/layout.js";
import { cargos, carriers, coldMost, makerNames, makers, makersOf } from "../model/makers.js";
import { place as atFrame } from "../model/motion.js";
import { inside as holds } from "../model/polygon.js";
import { reach, yardCranes, yardTracks } from "../model/railyard.ts";
import { isCold } from "../model/reefer.js";
import { rotterdam } from "../model/rotterdam.js";
import {
  chained,
  compose,
  crew,
  layYard,
  mirror,
  openGate,
  openPregate,
  reshape,
  sameGates,
  settle,
  shapes,
} from "../model/shapes.js";
import { models as ships } from "../model/shipmodels.js";
import { lines } from "../model/sim.js";
import { mended, moveStreet, placeIn, seatStreet, tiltOf, tiltStreet } from "../model/streets.js";
import { carrierNotes, dispatching, doubleNotes, stranding, yardTour } from "../model/traffic.js";
import { waterside } from "../model/waterside.js";
import { cargoPicture, cranePicture, fromAbove, section } from "./blockface.js";
import { serverNow } from "./clock.js";
import {
  drawPlan,
  drawSample,
  ink,
  modeInk,
  panorama,
  portrait,
  sample,
  silhouette,
  zoneInk,
} from "./drawplan.js";
import { gatePicture } from "./gateface.js";
import { facing, gaps, levels, room } from "./planhelp.js";
import { marker } from "./planmarks.js";
import { album } from "./planpictures.js";
import { hullOf } from "./planstacks.js";
import { fitted, sight } from "./planview.js";
import { preview } from "./planways.js";

// Keeps v between two limits, both included
const clamp = (v, [min, max]) => Math.min(max, Math.max(min, v));
// To the nearest multiple of `step`, which is whole metres unless it says otherwise
const round = (v, step = 1) => Math.round(v / step) * step;
export const modeNames = {
  manual: "Manual",
  remote: "Semiautomático",
  auto: "Automático",
};
const gateNames = {
  booths: "Cabinas",
  portal: "Pórtico automático",
  canopy: "Gran marquesina",
  arch: "Gran arco",
  sails: "Velas tensadas",
  sawtooth: "Dientes de sierra",
  tiled: "Tejado de teja",
  bridge: "Edificio puente",
  crates: "De contenedores",
  exchange: "Intercambio con shuttles",
};
const styleNames = {
  headquarters: "Sede de cristal",
  curved: "Torre curva de vidrio",
  cantilever: "Oficinas en voladizo",
  twin: "Dos edificios con pasarela",
  lattice: "Oficinas con celosía",
  courtyard: "Oficinas con patio",
  terraces: "Oficinas en terrazas",
  brick: "Edificio portuario de ladrillo",
  meadow: "Pabellón de cubierta verde",
  stacked: "Oficinas en contenedores",
  modules: "Módulos prefabricados",
  tower: "Torre de control",
  beacon: "Torre de control redonda",
  canteen: "Comedor y vestuarios",
  clinic: "Enfermería",
  academy: "Centro de formación",
  parkdeck: "Aparcamiento en altura",
  workshop: "Taller de máquinas",
  cfs: "Nave de consolidación",
  store: "Almacén automático",
  coldstore: "Nave frigorífica",
  wash: "Lavado y reparación de contenedores",
  customs: "Inspección con escáner",
  border: "Puesto de inspección fronteriza",
  scanner: "Escáner de contenedores",
  firehouse: "Parque de bomberos",
  fuel: "Combustible e hidrógeno",
  battery: "Carga de AGV",
  substation: "Subestación eléctrica",
  pumps: "Estación de bombeo",
};
// How a building or a car park is reached. `none` is only what an installation has by itself.
const accessNames = {
  out: "Por fuera de la valla",
  yard: "Por una calle del patio",
  foot: "Solo a pie",
  none: "Sin vial",
};
export const zoneNames = {
  apron: "Explanada",
  empties: "Vacíos",
  building: "Edificio",
  parking: "Aparcamiento",
  reefer: "Conexión reefer",
  imo: "Zona IMO",
};
// What a block holds. Without `cargo` it is general.
const cargoNames = { reefer: "Reefer", imo: "Mercancías peligrosas (IMO)" };
const carrierNames = { shuttle: "Shuttle carrier", agv: "AGV" };
// The pieces to choose from before drawing one, each with its usual size
const models = {
  blocks: {
    manual: { mode: "manual", w: 160, rows: 6, tiers: 5 },
    remote: { mode: "remote", w: 160, rows: 6, tiers: 5 },
    auto: { mode: "auto", w: 160, rows: 8, tiers: 5 },
    shuttle: {
      ...{ mode: "auto", w: 230, rows: 8, tiers: 5, turn: 1 },
      transfer: { lo: "shuttle", hi: "trucks" },
    },
    reefer: { mode: "manual", w: 160, rows: 6, tiers: 4, cargo: "reefer" },
    imo: { mode: "manual", w: 110, rows: 5, tiers: 3, cargo: "imo" },
  },
  zones: {
    plain: { use: "building", w: 60, d: 36, h: 12 },
    apron: { use: "apron", w: 70, d: 44, h: 3 },
    empties: { use: "empties", w: 110, d: 44, h: 14 },
    parking: { use: "parking", w: 60, d: 34, h: 12 },
    reefer: { use: "reefer", w: 100, d: 40, h: 12 },
    imo: { use: "imo", w: 80, d: 36, h: 3 },
    ...Object.fromEntries(
      styles.map((style) => {
        const [w, d, h] = sizeOf(style);
        return [style, { use: "building", style, w, d, h }];
      }),
    ),
  },
  // Of the ships, `none` takes its parts from its length.
  ships: { none: {}, ...ships },
};
// The styles of the buildings by their kind, with its name, and the shelf of the zones in the same
// order
const ofKind = (kind) => styles.filter((v) => kindOf(v) === kind),
  styleGroups = [
    ["Oficinas", ofKind("office")],
    ["Edificios de personal", ofKind("people")],
    ["Edificios de trabajo", ofKind("work")],
    ["Instalaciones", ofKind("plant")],
  ],
  zoneShelf = [
    ["Zonas abiertas", ["apron", "empties", "parking", "reefer", "imo"]],
    ...styleGroups.map(([title, list]) => [
      title,
      title === "Edificios de trabajo" ? ["plain", ...list] : list,
    ]),
  ];
// The name of each model
const modelName = {
  blocks: (k) =>
    k === "shuttle" ? t("Automático, con shuttles") : t(modeNames[k] ?? cargoNames[k]),
  zones: (k) => (k === "plain" ? t("Nave sencilla") : t(styleNames[k] ?? zoneNames[k])),
  ships: (k) =>
    k === "none"
      ? t("Según la eslora")
      : `${t(ships[k].name)}, ${ships[k].teu.toLocaleString(locale, grouped)} TEU`,
};
const shapeNames = {
  straight: "Recta",
  corner: "En L",
  dock: "En U",
  docks: "Dos U",
  mixed: "Recta y U",
  pier: "Espigón",
};
const grouped = { useGrouping: "always" };
const bay = 13; // metres of a block that a bay takes
const setback = 9, // from the end of a block to the street, for the trucks to turn
  verge = 1; // from its side to the street

// Lines of the arrows of a way of the trucks
const arrows = {
  left: "M20 12H4M10 6l-6 6 6 6",
  right: "M4 12h16M14 6l6 6-6 6",
  up: "M12 20V4M6 10l6-6 6 6",
  down: "M12 4v16M6 14l6 6 6-6",
  across: "M3 12h18M8 7l-5 5 5 5M16 7l5 5-5 5",
  along: "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5",
};
// Lines of the drawings of a block: beside the quay, where its trucks go and who comes to one of its ends
const blockPaths = {
    along: "M3 5h18v7H3zM9 5v7M15 5v7M2 20q2.500-3 5 0t5 0 5 0 5 0",
    across: "M8 2h8v12H8zM8 6h8M8 10h8M2 20q2.500-3 5 0t5 0 5 0 5 0",
  },
  lanePaths = {
    below: "M4 3h16v9H4zM4 18h15M16 15l3 3-3 3",
    above: "M4 12h16v9H4zM4 6h15M16 3l3 3-3 3",
    left: "M12 4h9v16h-9zM6 20V5M3 8l3-3 3 3",
    right: "M3 4h9v16H3zM18 20V5M15 8l3-3 3 3",
  },
  comers = {
    none: "M6 6l12 12M18 6L6 18",
    trucks:
      "M2 6h11v10H2zM13 9h4l4 4v3h-8M4.5 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M15.5 18.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
    shuttle:
      "M5 18V4h14v14M8 9h8v6H8zM12 4v5M3.5 19.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M17.500 19.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  };
// What tells the ways of working of a block apart
const modeNotes = {
  manual: t("RTG con maquinista en la cabina."),
  remote: t("RTG sin cabina, llevada desde la sala de control."),
  auto: t("Grúa sobre raíles, sin nadie en el bloque, con valla."),
};
// Ways to line up several pieces, each with its name and its icon
const lineups = {
  left: [t("Alinear a la izquierda"), "M4 3v18M8 6h12v4H8zM8 14h7v4H8z"],
  right: [t("Alinear a la derecha"), "M20 3v18M4 6h12v4H4zM9 14h7v4H9z"],
  top: [t("Alinear arriba"), "M3 4h18M6 8v12h4V8zM14 8v7h4V8z"],
  bottom: [t("Alinear abajo"), "M3 20h18M6 4v12h4V4zM14 9v7h4V9z"],
  across: [t("Repartir a lo ancho"), "M3 3v18M21 3v18M9 7h6v10H9z"],
  down: [t("Repartir a lo alto"), "M3 3h18M3 21h18M7 9h10v6H7z"],
};

// Prepares the board once, as the page loads, on the plan of the scene. `common` is the one of the
// connector, if any. Returns the function to call each time that #editor is shown, with the plan to
// draw when it comes from the assistant.
// The ground of a terminal, as a text, and its pieces that are off it, out of its problems()
const lie = ({ half, gate, wing, plan }, flaws) => [
  JSON.stringify([half, gate.fence, wing, plan.front, plan.quay, plan.side]),
  new Set(flaws.filter((f) => f.out).map((f) => `${f.kind} ${f.index}`)),
];

export function editor(layout, notice, close, common) {
  // An element of the page by its selector
  const $ = (s) => document.querySelector(s),
    canvas = $("#plan"),
    g = canvas.getContext("2d"),
    marks = $("#planMarks"),
    m = marks.getContext("2d"),
    chip = $("#planFaults"),
    gallery = $("#gallery"),
    panel = $("#inspector");
  let plan = structuredClone(draw(layout)),
    G = terminal(plan),
    flaws = problems(G), // of the drawing alone
    [soil, out] = lie(G, flaws),
    faults = flaws, // the same, and then what stays without trucks when it is known
    tool = "select",
    picked = { kind: "site" }, // { kind, index }, or with several pieces { kind: "many", list }
    loose = null, // the `picked` that can be dragged, since its button was pressed
    ghost = null, // the piece that would go under the pointer: { kind, one, looks, key }, or a pre-gate
    view = null, // as in planview.js, with `whole` while it shows all the terminal
    drag = null,
    hover = null, // what is under the pointer, as `picked`
    undone = [],
    done = [],
    told = -1, // which of the faults was the last one to be pressed on its chip
    trucks = {}; // of a `plan`, what tellTrucks() has found: a `list` of faults, a `text` and `stations`
  // The page may load again in the middle of a drawing, so the browser keeps it.
  const draft = "ot3d.draft",
    applied = plan,
    asApplied = JSON.stringify(plan);
  let asked = JSON.stringify(layout); // the plan that the assistant has given to draw
  const chosen = { blocks: "manual", zones: "plain", ships: "none" }; // of `models`, for the next ones
  // Keeps the drawing while this tab is open, or forgets it when there is no `text`
  function keep(text) {
    try {
      if (text) sessionStorage.setItem(draft, text);
      else sessionStorage.removeItem(draft);
    } catch {} // it keeps nothing for this page
  }
  try {
    const kept = JSON.parse(sessionStorage.getItem(draft));
    if (kept) {
      set(openDrawing(kept));
      done.push(applied);
    }
  } catch {
    set(applied);
  }
  // Whole metres as text, written as in the language of the page
  const metres = (v) => `${round(v).toLocaleString(locale, grouped)} m`,
    // With a decimal, for the small ones
    metres1 = (v) => `${v.toLocaleString(locale, { maximumFractionDigits: v < 10 ? 1 : 0 })} m`,
    // Degrees of a direction in quarter turns
    degrees = (v) => (90 * v).toLocaleString(locale, { maximumFractionDigits: 1 }),
    // The same for square metres
    area = (v) => `${round(v).toLocaleString(locale, grouped)} m²`;

  // ---- Changes. Every one works on a copy and can be undone.
  // The only way to change `plan`, because G and `faults` are made from it. It neither draws nor
  // leaves a step to undo. If it throws, everything stays as it was.
  function set(next) {
    const site = terminal(next);
    flaws = problems(site);
    [soil, out] = lie(site, flaws);
    faults = flaws.concat(trucks.plan === next ? trucks.list : []);
    G = site;
    plan = next;
    told = -1;
  }
  // Changes a copy of the plan with `fn`. If it throws, the plan stays and the message is shown.
  // With `log` at false there is no step to undo. It draws nothing: change() does. The pieces that go
  // off the ground of the terminal come back to its edge, unless it is the ground that changes.
  function edit(fn, log = true) {
    const next = structuredClone(plan),
      before = plan,
      [ground, had] = [soil, out.size];
    try {
      fn(next);
      set(next);
      if (soil === ground && out.size > had) {
        const q = structuredClone(plan);
        for (const { kind, index, box } of astray())
          slide(q[kind][index] ?? q[kind], ...back(box), 0);
        set(q);
        if (out.size > had) throw Error(t("Ahí se sale de la terminal."));
      }
    } catch (e) {
      set(before);
      notice(e.message);
      return false;
    }
    if (log) remember(before);
    return true;
  }
  // The pieces that are off the ground of the terminal, and the metres that take a box back to its edge
  const astray = () => pieces(G).filter((o) => out.has(`${o.kind} ${o.index}`)),
    back = ([a, b, c, d]) => [
      Math.max(0, -G.half - a) - Math.max(0, c - G.half),
      Math.max(0, G.gate.fence - b) - Math.max(0, d),
    ];
  // Leaves a plan to go back to, unless it is like the present one. The last 100 stay, and what had
  // been undone cannot come back.
  function remember(p) {
    if (JSON.stringify(p) === JSON.stringify(plan)) return;
    done.push(p);
    if (done.length > 100) done.shift();
    undone = [];
  }
  // edit() and then refresh(), for buttons, fields and keys. False if the change could not be made.
  function change(fn, log) {
    const ok = edit(fn, log);
    refresh();
    return ok;
  }
  // Undoes or redoes, by taking a plan from one list and leaving the present one in the other. What
  // is picked stays if there is still a piece with its index.
  function step(from, to) {
    if (!from.length) return;
    to.push(plan);
    set(from.pop());
    refresh();
  }
  // Ctrl Z and its button
  const undo = () => step(done, undone),
    // Ctrl Y, Ctrl Shift Z and its button
    redo = () => step(undone, done);
  // Stretches of the quay. A plan of the ones without a chain has one or two.
  function edges() {
    if (G.stretches) return G.stretches;
    const far = G.half + (G.side ? 45 : 0);
    return [
      { length: far + G.half, frame: { x: -G.half, z: 0, angle: 0 } },
      ...(G.side ? [{ length: G.side.length, frame: { x: far, z: 0, angle: Math.PI / 2 } }] : []),
    ].map((q, index) => ({ ...q, index, dir: index, berth: true, name: `Muelle ${index + 1}` }));
  }
  // The piece that is picked or, for the quay, its stretch from edges(). undefined for the site,
  // the first gate and the tracks, which are not in a list.
  const item = () =>
    picked.kind === "front" ? edges()[picked.index] : plan[picked.kind]?.[picked.index];
  // A change in the shape of the quay, with `fn` on the list of its stretches. It gives the indexes
  // of the new ones and throws if that quay is not possible.
  const bend = (fn) => (p) => {
    Object.assign(p, chained(p));
    const fresh = reshape(p, fn);
    checkFront(p);
    return fresh;
  };
  // Whether the quay can change like that. It costs little, because nothing follows it.
  function possible(fn) {
    try {
      bend(fn)(structuredClone(plan));
      return true;
    } catch {
      return false;
    }
  }
  // The same with what follows it: the yard, laid again if it is in the way, and with `whole` the
  // ships of the new stretches and of those where they no longer fit. The faults that the yard
  // already had do not count. After a drag, `before` is the plan where it began, and who calls
  // leaves the step to undo.
  function reform(fn, whole, before) {
    const was = before ?? plan;
    let laid = false;
    const ok = change((p) => {
      const fresh = bend(fn)(p);
      laid = settle(p, was);
      if (whole) crew(p, fresh);
      if (!p.ships.length) throw Error(t("Hace falta al menos un buque."));
      checkShape(p);
    }, !before);
    if (ok && laid)
      notice(
        [t("Las calles y los bloques se han rehecho para este muelle."), ...shut(was)].join(" "),
      );
    return ok;
  }
  // The pieces that are picked and can go together: blocks, zones and streets
  const members = () =>
    picked.list ?? (["blocks", "zones", "roads"].includes(picked.kind) ? [picked] : []);
  const isIn = (list, one) => list.some((o) => o.kind === one?.kind && o.index === one.index);
  // Whether a piece goes with the pointer. A quay only moves by its ends.
  const goes = (one) =>
    loose === picked && one?.kind !== "front" && isIn(picked.list ?? [picked], one);
  // Picks as many pieces as there are in a list
  function gather(list) {
    picked = list.length > 1 ? { kind: "many", list } : (list[0] ?? { kind: "site" });
  }
  // Picks a piece and shows its panel, though while the zones tool is on the panel stays with it.
  // The site, the first gate and the tracks go without an index.
  function pick(kind, index) {
    picked = { kind, index };
    refresh();
  }
  // Lets what is picked be dragged, or holds it again
  function release() {
    const next = loose === picked ? null : picked;
    if (tool !== "several") choose("select");
    loose = next;
    refresh();
  }
  // `base` with the first number that nobody has. Ships, blocks and zones cannot share a name, and
  // capitals do not tell two apart.
  const freeName = (base, p = plan) => {
    const used = new Set(
      [...p.ships, ...p.blocks, ...p.zones].map((v) => v.name.trim().toUpperCase()),
    );
    let n = 1;
    while (used.has(`${base}${n}`.toUpperCase())) n++;
    return `${base}${n}`;
  };
  // Takes away what is picked. The only gate, the last ship and the only stretch of the quay cannot
  // go, and another stretch takes its ships along. With more gates the next one is then the first.
  function remove() {
    const { kind, index } = picked;
    if (kind === "gate" || kind === "gates") {
      if (!plan.gates?.length) return;
      if (index !== undefined) picked = { kind: "site" };
      return change((p) => dropGate(p, index === undefined ? 0 : index + 1));
    }
    if (kind === "rail") {
      picked = { kind: "site" };
      return change((p) => (p.rail.tracks = 0));
    }
    if (kind === "pregates") {
      picked = { kind: "site" };
      return change((p) => dropPregate(p, index));
    }
    if (kind === "many") {
      const { list } = picked;
      picked = { kind: "site" };
      return change((p) => {
        for (const k of ["blocks", "zones", "roads"])
          p[k] = p[k].filter((_, i) => !isIn(list, { kind: k, index: i }));
      });
    }
    if (!item()) return;
    if (kind === "front" && edges().length === 1)
      return notice(t("Hace falta al menos un tramo donde atracar."));
    if (kind === "front") return reform((front) => void front.splice(index, 1), true);
    if (kind === "ships" && plan.ships.length === 1)
      return notice(t("Hace falta al menos un buque."));
    picked = { kind: "site" };
    change((p) => p[kind].splice(index, 1));
  }
  // Whether there is no room for so many pieces more of a kind, which it also says.
  function full(kind, more = 1) {
    if (plan[kind].length + more <= drawLimits.items) return false;
    notice(t("Caben {n} piezas de cada clase.", { n: drawLimits.items }));
    return true;
  }
  // Copies what is picked to the nearest place where it fits, and picks the copy. It may try 320
  // places, and each one costs a terminal() with its problems().
  function copy() {
    const list = members();
    if (!list.length || picked.kind === "roads") return;
    if (list.some(({ kind }) => full(kind, list.filter((o) => o.kind === kind).length))) return;
    const ones = list.map(({ kind, index }) => [kind, structuredClone(plan[kind][index])]),
      box = boxFor[picked.kind](item()),
      // The nearest free place, better if it brings no new warning, such as a block without a street
      [w, h] = [box[2] - box[0], box[3] - box[1]],
      // How many faults keep a plan from being applied
      stops = (all) => all.filter((f) => f.stop).length,
      places = [],
      // The plan with the copies some metres away, with names that nobody has yet
      added = (dx, dz) => {
        const q = structuredClone(plan);
        for (const [kind, one] of ones) {
          const next = structuredClone(one);
          slide(next, dx, dz, 0);
          if (next.name)
            next.name = freeName(kind === "blocks" ? "B" : `${t(zoneNames[one.use])} `, q);
          q[kind].push(next);
        }
        return q;
      };
    // Side by side, or across a street
    const steps = (size, room) =>
      [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => [i * size, i * (size + plan.road + 2 * room)]);
    const ends = picked.kind === "blocks" && (ones[0][1].turn ? "z" : "x");
    for (const dx of steps(w, ends === "x" ? setback : verge))
      for (const dz of steps(h, ends === "z" ? setback : verge))
        if (dx || dz) places.push([dx, dz]);
    places.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    let spot;
    for (const place of places) {
      const now = problems(terminal(added(...place)));
      if (stops(now) > stops(flaws)) continue;
      const clean = now.length <= flaws.length;
      if (clean || !spot) spot = place;
      if (clean) break;
    }
    if (!spot) return notice(t("No hay sitio libre para otra copia."));
    const from = Object.fromEntries(["blocks", "zones", "roads"].map((k) => [k, plan[k].length]));
    change((p) => Object.assign(p, added(...spot)));
    gather(ones.map(([kind]) => ({ kind, index: from[kind]++ })));
    refresh();
  }

  // ---- View
  const boxes = { blocks: (b) => blockGround(b).box, zones: boxOf };
  // The points around a block or a street that is not square to the front, or null
  const slope = (kind, one) =>
      one?.angle ? { blocks: blockGround, roads: streetGround }[kind](one).shape : null,
    // The frame of a block at an angle, from its middle
    frameFor = ({ x, z, angle }) => ({ x, z, angle: (angle * Math.PI) / 180 }),
    // Whether a point is on a block, on a zone or on a street, or `by` metres from a square one
    over = (kind, one, x, z, by) => {
      const shape = slope(kind, one);
      return shape ? holds(shape, x, z) : inside(boxFor[kind](one), x, z, by);
    };
  // Canvas in CSS pixels. While the panel is hidden it measures 0, and this gives a usual size.
  const size = () => [canvas.clientWidth || 720, canvas.clientHeight || 480];
  const eye = () => sight(view, size());
  // The ground of the whole terminal with its ships
  function extent() {
    // As far as the measures of a quay on that side go
    const by = 66;
    return [
      -G.half - (plan.front?.[0].dir ? by : 0),
      // or up to the pre-gates, and with their tool also the ground where one may go
      Math.min(
        G.gate.fence - (tool === "pregates" ? 330 : 34),
        ...G.gates.map((g) => (g.pregate ? g.pregate - 24 : 0)),
        ...G.pregates.map((o) => o.z - 40),
      ),
      G.half + (G.side ? 45 + by : plan.front?.at(-1).dir ? by : 0),
      by,
    ];
  }
  // The view of all of it, as it is turned
  const whole = ({ turn = 0, tilt = 0 } = {}) =>
    fitted(extent(), size(), { turn, tilt, high: 20, room: 40 });
  // Sets the view on it. It does not draw: paint() goes after it.
  function frame() {
    view = { ...whole(view ?? {}), whole: true };
  }
  // Moves the view until a point of the ground is under a pixel, with its middle always on the terminal
  function hold([x, z], sx, sy) {
    const [nx, nz] = eye().under(sx, sy),
      [x0, z0, x1, z1] = extent();
    view.x = clamp(view.x + x - nx, [x0, x1]);
    view.z = clamp(view.z + z - nz, [z0, z1]);
    view.whole = false;
  }
  // Changes the scale, up to 12 pixels per metre and down to a bit more than the whole terminal, and draws.
  // The point sx, sy of the canvas, in CSS pixels, stays in its place. Without one it is the middle.
  function zoom(factor, sx = size()[0] / 2, sy = size()[1] / 2) {
    const at = eye().under(sx, sy);
    view.k = clamp(view.k * factor, [Math.min(view.k, 0.7 * whole(view).k), 12]);
    hold(at, sx, sy);
    paint(true);
  }
  // Brings a piece to the middle of the canvas unless it is in sight
  function reveal(one) {
    const points = body(one)?.points;
    if (!points) return;
    const [w, h] = size(),
      [x, z] = [0, 1].map((i) => points.reduce((s, p) => s + p[i], 0) / points.length),
      [sx, sy] = eye().seen(x, z);
    if (sx < 40 || sy < 40 || sx > w - 40 || sy > h - 40) hold([x, z], w / 2, h / 2);
  }
  let goal = null, // the turn and the tilt that the view is going to
    last = 0;
  // Takes the view there little by little, or at once if the person wants less movement
  function glide(turn, tilt) {
    if (!goal) {
      last = performance.now();
      requestAnimationFrame(swing);
    }
    goal = { turn, tilt: clamp(tilt, [0, 1.1]) };
    $("#planLean").setAttribute("aria-pressed", String(goal.tilt > 0));
  }
  function swing(now) {
    if (!goal || !view) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
      part = calm ? 1 : 1 - Math.exp((last - now) / 90),
      there = Math.abs(goal.turn - view.turn) + Math.abs(goal.tilt - view.tilt) < 0.004;
    last = now;
    for (const v of ["turn", "tilt"])
      view[v] = there ? goal[v] : view[v] + (goal[v] - view[v]) * part;
    if (there) goal = null;
    else requestAnimationFrame(swing);
    if (view.whole) frame();
    paint(!there);
  }
  // Turns the plan by some radians and leans it back by others, from where it is going
  const swivel = (turn, tilt) => {
    const from = goal ?? view;
    glide(from.turn + turn, from.tilt + tilt);
  };
  // Squares that change the size of what is loose, as [grip, x, z]
  const handles = () => {
    const one = loose === picked && item();
    if (!one) return [];
    if (picked.kind === "front")
      return [0, one.length].map((u, i) => {
        const { x, z } = atFrame(one.frame, u, 0);
        return [i ? "end" : "start", x, z];
      });
    // The ones that the knob would cover are left out.
    const at = knobOf(picked);
    return sides(one).filter(([, x, z]) => {
      const [sx, sy] = eye().seen(x, z);
      return Math.hypot(sx - at[0], sy - at[1]) > 20;
    });
  };
  // All the ones of what is picked. The one called n is on the inland side. Ships, gate and tracks have none.
  const sides = (one) => {
    if (picked.kind === "roads") return ["from", "to"].map((e) => [e, ...placeIn(one, one[e])]);
    if (!boxes[picked.kind]) return [];
    // Those of a block at an angle are on its own sides.
    const own = one.angle && frameFor(one),
      [a, b, c, d] = own ? blockBox({ ...one, x: 0, z: 0 }) : boxes[picked.kind](one),
      [mx, mz] = [(a + c) / 2, (b + d) / 2];
    return [
      ["w", a, mz],
      ["e", c, mz],
      ["n", mx, b],
      ["s", mx, d],
      ["nw", a, b],
      ["ne", c, b],
      ["sw", a, d],
      ["se", c, d],
    ].map(([grip, x, z]) => (own ? [grip, ...onQuay(own, x, z)] : [grip, x, z]));
  };
  let pictures = album();
  let settling = 0,
    toured = {}; // the last way that has been drawn, with its G, the index of its block and its station
  const corners = ([a, b, c, d]) => [
    [a, b],
    [c, b],
    [c, d],
    [a, d],
  ];
  // Height of a zone, for the uses where something stands
  const heightOf = (z) => (["building", "empties", "reefer"].includes(z.use) ? z.h : 0);
  // The ground that a piece takes, as the points around it, and its height. Nothing for the site.
  function body({ kind, index }) {
    if (kind === "gate" || kind === "gates") {
      const { x, width, portal } = G.gates[index === undefined ? 0 : index + 1];
      return { points: corners([x - width / 2, portal - 60, x + width / 2, portal + 24]), y: 9 };
    }
    if (kind === "pregates")
      return G.pregates[index] && { points: controlGround(G.pregates[index]), y: 0 };
    if (kind === "rail" && G.rail) {
      const { end, curve, trackZ } = G.rail,
        [a, c] = [end, curve.x].sort((p, q) => p - q);
      return { points: corners([a, trackZ.at(-1) - 3, c, trackZ[0] + 3]), y: 0 };
    }
    if (kind === "ships") {
      const s = G.berths.find((o) => o.name === plan.ships[index]?.name);
      return s && { points: hullOf(s), y: 7 };
    }
    if (kind === "front") {
      const q = edges()[index],
        round = [
          [0, -3],
          [q?.length, -3],
          [q?.length, 0],
          [0, 0],
        ];
      return (
        q && {
          points: round.map(([u, v]) => {
            const { x, z } = atFrame(q.frame, u, v);
            return [x, z];
          }),
          y: 0,
        }
      );
    }
    const one = plan[kind]?.[index],
      y = kind === "blocks" ? one?.tiers * 2.64 : kind === "zones" && one ? heightOf(one) : 0;
    return one && boxFor[kind] && { points: slope(kind, one) ?? corners(boxFor[kind](one)), y };
  }
  // The pixel in the middle of a piece, as it is seen, or nothing without its body
  function knobOf(one) {
    const it = body(one);
    if (!it) return;
    const all = it.points.map(([x, z]) => eye().seen(x, z, it.y));
    return [0, 1].map((i) => {
      const line = all.map((p) => p[i]);
      return (Math.min(...line) + Math.max(...line)) / 2;
    });
  }
  // A canvas of the size of the page, in its own pixels, which leaves it empty
  function clear(which) {
    const ratio = Math.min(2, devicePixelRatio || 1),
      [w, h] = size();
    which.width = Math.round(w * ratio);
    which.height = Math.round(h * ratio);
    return ratio;
  }
  // Draws the whole plan again, and its marks. It runs at every step of a drag, not on every frame,
  // and does nothing while the panel is hidden. With `quick`, as the scale or the turn change, some
  // details wait until it stops.
  function paint(quick = false) {
    clearTimeout(settling);
    if ($("#editor").hidden) return;
    if (quick) settling = setTimeout(paint, 140);
    if (!view) frame();
    const ratio = clear(canvas),
      { matrix, up } = eye();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = ink.water;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(...matrix(ratio));
    drawPlan(g, G, { px: 1 / view.k, ratio, up, quick, album: pictures });
    mark();
  }
  // Both come back blank after the browser has lost the graphics card for a moment, and so do the pictures.
  canvas.oncontextrestored = marks.oncontextrestored = () => {
    pictures = album();
    paint();
  };
  // Draws what goes over the plan: what is wrong, under the pointer or picked, and the measures of
  // a drag. It is quick, so it runs on its own as the pointer moves.
  function mark() {
    const ratio = clear(marks),
      [w] = size(),
      { seen, matrix, up } = eye(),
      { outline, plate, grip, knob, measure, tour, warning } = marker(m, seen);
    m.setTransform(ratio, 0, 0, ratio, 0, 0);
    const around = (one, ...look) => {
      const it = body(one);
      if (it) outline(it.points, it.y, ...look);
    };
    for (const f of faults) if (f.stop) around(f, ink.fault, "38");
    if (hover && !drag) around(hover, "#ffffff");
    // The way of the trucks of the gate that is picked, or of those that go through the pre-gate
    const { kind, index = -1 } = picked,
      passed = kind === "pregates" ? G.pregates[index] : null;
    for (const i of G.gates.keys())
      if (passed?.gates.includes(i) || (/^gates?$/.test(kind) && i === index + 1))
        tour(tourOf(G, i));
    // For a block, all the way of the trucks that go to it by road. Shuttles go to those of an exchange.
    if (kind === "blocks" && !drag) {
      const own = G.blocks.find((b) => b.index === index && b.transfer !== "shuttle"),
        shut = !own?.open || G.exchange?.doors.some((o) => o.b === own),
        known = trucks.plan === plan ? trucks.stations : [],
        // A block with trucks at both ends has a station at each one.
        station = known.find((s) => s.block.wx === own?.wx && s.block.wz === own.wz);
      if (toured.G !== G || toured.index !== index || toured.station !== station)
        toured = { G, index, station, way: shut ? null : yardTour(G, own, station) };
      if (toured.way) tour(toured.way);
    }
    for (const one of picked.list ?? [picked]) around(one, ink.mark, picked.list ? "26" : "38");
    // By the corner that is nearest to the top left of the canvas, clear of its grip, and red over amber
    for (const f of faults.toReversed()) {
      const it = body(f);
      if (!it) continue;
      const [[x, y]] = it.points
        .map(([x, z]) => seen(x, z, it.y))
        .sort((a, b) => a[0] + a[1] - b[0] - b[1]);
      warning([x - 11, y - 11], f.stop);
    }
    if (!drag) {
      for (const one of picked.list ?? [picked]) {
        const at = goes(one) && knobOf(one);
        if (at) knob(at);
      }
      for (const [, x, z] of handles()) grip(x, z);
    }
    if (drag?.to) {
      const [{ sx: x0, sy: y0 }, { sx: x1, sy: y1 }] = [drag.p, drag.to];
      m.fillStyle = `${ink.mark}20`;
      m.fillRect(x0, y0, x1 - x0, y1 - y0);
      m.strokeStyle = ink.mark;
      m.lineWidth = 1.5;
      m.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    // A pre-gate, how far it is from the fence. The next one goes with its road.
    const next = !drag && ghost?.node,
      control = next || passed;
    if (next) {
      m.save();
      m.globalAlpha = 0.75;
      m.setTransform(...matrix(ratio));
      preview(m, G, ghost, { px: 1 / view.k, ratio, up }, ink);
      m.restore();
    }
    if (control) {
      // Beside it, on the side where its road does not turn to the gate
      const { fence } = G.gate,
        own = G.gates[next ? ghost.gate : control.gates[0]],
        x = control.x + (own?.x > control.x ? -26 : 26);
      measure([x, control.z, x, fence], metres(fence - control.z));
    }
    // What moves, grows or is about to be put, with its measures
    const { box, said, y } = drag?.said
      ? { ...drag, y: body(picked)?.y }
      : ghost?.one && !drag
        ? { ...ghost, box: boxFor[ghost.kind](ghost.one), y: 0 }
        : {};
    if (!said) return;
    if (ghost && !drag) {
      const { one, looks } = ghost;
      m.save();
      m.globalAlpha = 0.75;
      m.setTransform(...matrix(ratio));
      if (looks) drawSample(m, looks, { x: one.x, z: one.z, px: 1 / view.k, ratio, up });
      else {
        const [a, b, c, d] = box;
        m.fillStyle = ink.road;
        m.fillRect(a, b, c - a, d - b);
      }
      m.restore();
      outline(corners(box), 0, ink.mark);
    }
    const near = nearby(drag ? picked : {}, box),
      // From there to the ground of the terminal
      at = (x, z) => (near.frame ? onQuay(near.frame, x, z) : [x, z]),
      flat = ([a, b, c, d]) => [...at(a, b), ...at(c, d)];
    for (const line of levels(box, near.level)) measure(flat(line));
    for (const { gap, line } of gaps(box, near.all, 160)) measure(flat(line), metres1(gap));
    const seat = corners(box).map(([x, z]) => seen(...at(x, z), y)),
      [xs, ys] = [0, 1].map((i) => seat.map((p) => p[i])),
      [top, bottom] = [Math.min(...ys), Math.max(...ys)];
    plate(
      said,
      [top - 20, top - 46, bottom + 20, top - 72, bottom + 46].map((v) => [
        (Math.min(...xs) + Math.max(...xs)) / 2,
        v,
      ]),
      { wide: w },
    );
  }
  // Boxes of all that is around a piece, whose own one is `box`: `level`, the blocks and zones that it
  // may be level with, and `all`, the ones to keep a distance to. A ship only looks at its quay, and it
  // and the quay itself are measured in the `frame` of that one, which may be at any angle.
  function nearby({ kind, index }, box) {
    const flat = kind === "front" && item();
    if (flat && !Number.isInteger(flat.dir)) return { frame: flat.frame, level: [], all: [] };
    if (kind === "ships") {
      const own = G.berths.find((s) => s.name === plan.ships[index].name),
        quay =
          own &&
          edges().find((q) => q.frame.angle === own.frame.angle && away(q, ...middle(own)) < 80);
      return {
        frame: own?.frame,
        level: [],
        all: [
          ...G.berths
            .filter((s) => s !== own && s.frame.angle === own?.frame.angle)
            .map((s) => shipBox(s, own.frame)),
          ...(quay
            ? [
                [-1, 0, 0, 60],
                [quay.length, 0, quay.length + 1, 60],
              ]
            : []),
        ],
      };
    }
    const own = picked.list ?? [{ kind, index }],
      rest = pieces(G).filter((o) => !isIn(own, o)),
      { half } = G,
      { fence } = G.gate;
    return {
      level: rest.filter((o) => ["blocks", "zones"].includes(o.kind)).map((o) => o.box),
      all: [
        ...inFront(rest, box),
        [-half, fence - 1, half, fence],
        ...(G.wing ? [[G.wing[0], G.wing[1] - 1, G.wing[2], G.wing[1]]] : []),
        [-half - 1, fence, -half, 0],
        [half, fence, half + 1, 0],
      ],
    };
  }

  // ---- Measures while a piece grows, and where its edges catch
  const describe = {
    // A street from end to end, with its surface
    roads(r) {
      const long = r.to - r.from;
      return `${metres(long)} × ${metres(r.width)} = ${area(long * r.width)}`;
    },
    // A block, with the TEU that fit in it
    blocks(b) {
      const deep = blockDepth(b.rows);
      return `${metres(b.w)} × ${metres(deep)} = ${area(b.w * deep)}, ${capacity(b).toLocaleString(locale, grouped)} TEU`;
    },
    // A zone and its surface
    zones: (z) => `${metres(z.w)} × ${metres(z.d)} = ${area(z.w * z.d)}`,
    // A stretch of the quay, with its name if ships berth there and its angle unless it goes along
    front: (q) =>
      [q.berth && phrase(q.name), metres(q.length), q.dir && `${degrees(q.dir)}°`]
        .filter(Boolean)
        .join(", "),
    ships: (s) => `${s.name.trim()}, ${metres(s.length)}`,
    many: () => t("{n} piezas", { n: picked.list.length }),
  };
  // Point of the ground from the frame of a quay
  const onQuay = (frame, u, v) => {
      const { x, z } = atFrame(frame, u, v);
      return [x, z];
    },
    // Box of a ship of G.berths in the frame of its quay, or of another one that goes the same way
    shipBox = (s, frame = s.frame) => {
      const { u, v } = within(frame, s.frame.x, s.frame.z);
      return [s.stern + u, 4 + v, s.bow + u, 44 + v];
    },
    middle = (s) => onQuay(s.frame, (s.stern + s.bow) / 2, 0),
    // The boxes of some pieces to measure from another one. Of a quay at an angle, only what it has in
    // front of that one
    inFront = (list, box) => list.flatMap((o) => (o.shape ? facing(o.shape, box) : [o.box]));
  const boxFor = {
    ...boxes,
    ships: (one) => {
      const s = G.berths.find((o) => o.name === one.name);
      return s && shipBox(s);
    },
    // The one around all the pieces that are picked
    many() {
      const all = picked.list.map(({ kind, index }) => boxFor[kind](plan[kind][index]));
      return [0, 1, 2, 3].map((i) => (i < 2 ? Math.min : Math.max)(...all.map((b) => b[i])));
    },
    // The line of a stretch, as a box without width. At an angle it is in its own frame.
    front({ frame, length, dir }) {
      if (!Number.isInteger(dir)) return [0, 0, length, 0];
      const [a, b] = [0, length].map((u) => atFrame(frame, u, 0));
      return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)];
    },
    // A street of the plan, up to its ends. roadBox() also takes the crossings.
    roads: (r) =>
      r.angle
        ? streetGround(r).box
        : r.x === undefined
          ? [r.from, r.z - r.width / 2, r.to, r.z + r.width / 2]
          : [r.x - r.width / 2, r.from, r.x + r.width / 2, r.to],
  };
  // Metres in 9 pixels, which is as far as an edge is attracted
  const near = () => 9 / view.k;
  // The closest of `targets` to any of the `edges`, as the distance to move, or 0 if none is near
  function pull(edges, targets) {
    let best = 0,
      least = near();
    for (const e of edges)
      for (const v of targets)
        if (Math.abs(v - e) < least) {
          least = Math.abs(v - e);
          best = v - e;
        }
    return best;
  }
  // Lines that attract the edges of a box: [lowX, highX, lowZ, highZ]. A block keeps its
  // distance to the streets, and any piece lines up with its neighbours but for the ones of `skip`.
  function guides(kind, skip, ends) {
    const out = [[], [], [], []],
      // Metres to leave between a piece and a street that crosses that axis
      gap = (axis) => (kind === "zones" ? verge : axis === ends ? setback : verge);
    for (const r of [...G.roads.h, ...G.roads.v]) {
      if (isIn(skip, { kind: "roads", index: r.index })) continue;
      const [a, b, c, d] = roadBox(r);
      if (r.axis === "v") {
        out[0].push(c + gap("x"));
        out[1].push(a - gap("x"));
      } else {
        out[2].push(d + gap("z"));
        out[3].push(b - gap("z"));
      }
    }
    for (const k of ["blocks", "zones"])
      for (const [i, one] of plan[k].entries()) {
        if (isIn(skip, { kind: k, index: i })) continue;
        const [a, b, c, d] = boxes[k](one);
        out[0].push(a, c);
        out[1].push(a, c);
        out[2].push(b, d);
        out[3].push(b, d);
      }
    return out;
  }
  // From two corners to a piece of the plan
  const shape = {
    // A street along the longer side of the drag, on the line where it began, or two that turn a corner:
    // first the way in which it began. Their ends catch on the streets that they cross.
    roads([x0, z0, x1, z1]) {
      const [dx, dz] = [Math.abs(x1 - x0), Math.abs(z1 - z0)],
        bent = Math.min(dx, dz) > Math.max(least.roads, 24 / view.k),
        flat = bent ? drag.flat : dx >= dz,
        // One on the line `at`, between two places along it in whole metres, or in the middle of a street
        leg = (flat, at, ...ends) => {
          const others = (flat ? G.roads.v : G.roads.h).map((r) => r.at),
            [from, to] = ends.map((u) => round(u + pull([u], others))).sort((a, b) => a - b);
          return { ...(flat ? { z: round(at) } : { x: round(at) }), from, to, width: plan.road };
        },
        first = flat ? leg(true, z0, x0, x1) : leg(false, x0, z0, z1);
      if (!bent) return [first];
      const on = (flat ? x1 > x0 : z1 > z0) ? first.to : first.from,
        second = flat ? leg(false, on, z0, z1) : leg(true, on, x0, x1),
        back = flat ? z1 > z0 : x1 > x0;
      second[back ? "from" : "to"] = first.x ?? first.z;
      // Not over a street that is there already
      const taken = (flat ? G.roads.v : G.roads.h).some(
        (r) =>
          Math.abs(r.at - on) < (r.width + plan.road) / 2 &&
          r.from < second.to - 1 &&
          r.to > second.from + 1,
      );
      return taken || plan.roads.length + 2 > drawLimits.items ? [first] : [first, second];
    },
    // A block of the size that has been drawn, within its limits, and turned if it is deeper than
    // wide. place() gives it a name.
    blocks([x0, z0, x1, z1]) {
      const wide = Math.abs(x1 - x0),
        deep = Math.abs(z1 - z0),
        turn = deep > wide ? 1 : 0,
        [lx, hx, lz, hz] = guides("blocks", [], turn ? "z" : "x");
      let [a, c] = [x0, x1].sort((p, q) => p - q),
        [b, d] = [z0, z1].sort((p, q) => p - q);
      a += pull([a], lx);
      c += pull([c], hx);
      b += pull([b], lz);
      d += pull([d], hz);
      const long = clamp(round(turn ? d - b : c - a), drawLimits.long),
        rows = clamp(rowsIn(turn ? c - a : d - b), drawLimits.rows),
        cross = blockDepth(rows);
      // It grows from the corner where it began.
      const [w, h] = turn ? [cross, long] : [long, cross],
        x = x1 >= x0 ? a + w / 2 : c - w / 2,
        z = z1 >= z0 ? b + h / 2 : d - h / 2;
      return {
        ...structuredClone(models.blocks[chosen.blocks]),
        x,
        z,
        w: long,
        rows,
        dir: -1,
        turn,
      };
    },
    // A zone of the chosen model, which says its height
    zones([x0, z0, x1, z1]) {
      const [lx, hx, lz, hz] = guides("zones", []);
      let [a, c] = [x0, x1].sort((p, q) => p - q),
        [b, d] = [z0, z1].sort((p, q) => p - q);
      a = round(a + pull([a], lx));
      c = round(c + pull([c], hx));
      b = round(b + pull([b], lz));
      d = round(d + pull([d], hz));
      const w = clamp(c - a, drawLimits.zone),
        h = clamp(d - b, drawLimits.zone);
      // It grows from the corner where it began.
      const x = x1 >= x0 ? a + w / 2 : c - w / 2,
        z = z1 >= z0 ? b + h / 2 : d - h / 2;
      return { ...models.zones[chosen.zones], x, z, w, d: h };
    },
  };
  // The chosen block or zone at a point: as big as usual or, between the streets and the pieces around,
  // as big as it fits. Null on top of another piece.
  function seat(kind, { x, z }) {
    const { turn, ...model } = structuredClone(models[kind][chosen[kind]]),
      all = pieces(G),
      slanted = all.filter((o) => o.shape),
      free = room([x, z], inFront(all, [x - 0.5, z - 0.5, x + 0.5, z + 0.5]), [
        ...(G.wing && z < G.gate.fence
          ? [...G.wing.slice(0, 3), 0]
          : [-G.half, G.gate.fence, G.half, 0]),
      ]);
    if (!free) return null;
    const [across, deep] = [free[2] - free[0], free[3] - free[1]],
      // Middle of `size` metres as near to `at` as `gap` metres at each end let it be
      mid = (at, size, from, to, gap) =>
        to - from < size + 2 * gap
          ? (from + to) / 2
          : clamp(at, [from + gap + size / 2, to - gap - size / 2]);
    let one, ends;
    if (kind === "zones") {
      const [w, d] = [
        [model.w, across],
        [model.d, deep],
      ].map(([usual, most]) =>
        clamp(Math.floor(Math.min(usual, most - 2 * verge)), drawLimits.zone),
      );
      ends = [verge, verge];
      one = { ...model, w, d };
    } else {
      // From street to street, unless there is much more room than usual
      const long = Math.floor((turn ? deep : across) - 2 * setback),
        rows = Math.floor(((turn ? across : deep) - 2 * verge - blockDepth(0)) / 3),
        w = long >= drawLimits.long[0] && long < 1.7 * model.w ? long : model.w;
      ends = turn ? [verge, setback] : [setback, verge];
      one = {
        ...model,
        w,
        rows: clamp(Math.min(model.rows, rows), drawLimits.rows),
        dir: -1,
        turn: turn ?? 0,
      };
    }
    const put = (x, z) => {
        const [a, b, c, d] = boxes[kind]({ ...one, x: 0, z: 0 });
        one.x = mid(x, c - a, free[0], free[2], ends[0]);
        one.z = mid(z, d - b, free[1], free[3], ends[1]);
      },
      // Near the point, lined up with what is around
      fit = () => {
        put(x, z);
        const [dx, dz] = level(kind, one);
        put(dx ? one.x + dx : round(one.x, 0.5), dz ? one.z + dz : round(one.z, 0.5));
      },
      [least] = kind === "zones" ? drawLimits.zone : drawLimits.long;
    fit();
    // What is free in front of the point may not be at the corners, next to a quay at an angle.
    while (one.w - 10 >= least && slanted.some((o) => meet(o, { box: boxes[kind](one) }))) {
      one.w -= 10;
      fit();
    }
    return one;
  }
  // How far a block or a zone is from the nearest place where its edges catch, both ways, or 0
  function level(kind, one, skip = []) {
    const [a, b, c, d] = boxes[kind](one),
      [lx, hx, lz, hz] = guides(kind, skip, one.turn ? "z" : "x");
    return [pull([a], lx) || pull([c], hx), pull([b], lz) || pull([d], hz)];
  }
  const least = { roads: 20, blocks: 12, zones: 6 };
  // Puts a new piece in the plan, with a name if it is a block or a zone, or two streets at once, and picks
  // them. It leaves no step to undo.
  function put(kind, ...list) {
    const [piece] = list,
      from = plan[kind].length;
    if (kind === "blocks") piece.name = freeName("B");
    if (kind === "zones") piece.name = freeName(`${t(zoneNames[piece.use])} `);
    const fits = edit((p) => {
      p[kind].push(...list);
      if (piece.transfer) withShuttles(p);
    }, false);
    if (!fits) return;
    gather(list.map((_, k) => ({ kind, index: from + k })));
  }
  // Shuttles between the quay and the yard when it has nothing else, or nobody would come to a transfer area
  function withShuttles(p) {
    if (p.carrier) return;
    p.carrier = { type: "shuttle", maker: "kalmar" };
    p.double = false;
  }
  // A copy of the ship at the free place of its quay nearest to x, with the `others` there. It is
  // null without one, and also while any of the `others` is out of its place.
  function moored(ship, others, x) {
    if (others.length >= limits.ships[1]) return null;
    for (let away = 0; away < plan.quay + drawLimits.depth[1]; away += 5)
      for (const v of [x - away, x + away]) {
        const one = { ...ship, x: round(v) };
        if (fits({ ...plan, ships: [...others, one] })) return one;
      }
    return null;
  }
  // Adds a ship of the chosen model with one crane at the free place nearest to a point in metres, as
  // long as usual or shorter if it does not fit. Without a place, or with too many ships, it only
  // says so.
  function addShip({ x, z }) {
    if (plan.ships.length >= limits.ships[1])
      return notice(t("Caben {n} buques como mucho.", { n: limits.ships[1] }));
    const quay = plan.front && nearest(x, z),
      model = chosen.ships,
      { length: own, line = plan.ships.length % 8 } = models.ships[model];
    for (const length of own ? [own[1], own[0]] : [220, 160, 120]) {
      const ship = moored(
        {
          name: freeName(`${t("Buque")} `),
          length,
          line,
          cranes: [{ on: true, loading: false }],
          ...(own && { model }),
          ...(quay && { quay: quay.index }),
        },
        plan.ships,
        quay ? within(quay.frame, x, z).u : x,
      );
      if (!ship) continue;
      // In a narrow dock, a shorter one
      const next = problems(terminal({ ...plan, ships: [...plan.ships, ship] })),
        // How many faults of the ships keep a plan from being applied
        bad = (list) => list.filter((f) => f.stop && f.kind === "ships").length;
      if (bad(next) > bad(faults)) continue;
      change((p) => p.ships.push(ship));
      choose("select");
      return pick("ships", plan.ships.length - 1);
    }
    notice(t("No queda sitio para otro buque. Alarga el muelle, quita uno o cámbiale el modelo."));
  }
  // Whether there cannot be more pre-gates. Then it says so.
  function crowded() {
    const { items } = circuitLimits;
    if (G.pregates.length < items) return false;
    notice(t("Caben {n} pre-gates como mucho.", { n: items }));
    return true;
  }
  // Puts a pre-gate at a place, on the way of the trucks of the nearest gate, and picks it. Where it does not
  // fit, or spoils another piece, it says why, and the plan stays as it was.
  function addControl(at) {
    if (crowded()) return;
    if (G.pregates.some((o) => holds(controlGround(o), at.x, at.z)))
      return notice(t("Ahí ya hay otra pieza."));
    const seat = seatPregate(plan, G.outside, at);
    if (!seat) return notice(t("La carretera de los camiones no llega hasta ahí."));
    const before = plan,
      index = G.pregates.length,
      had = faults.map((f) => f.text);
    edit((p) => addPregate(p, seat.piece, seat.gate), false);
    const fault = faults.find((f) => f.stop && !had.includes(f.text));
    if (fault) {
      set(before);
      notice(fault.text);
      return refresh();
    }
    remember(before);
    choose("select");
    pick("pregates", index);
  }
  // Lays the first track at z, on the side of the gate where x is: as many as there were, or two.
  // If they do not fit, the plan stays as it was.
  function addRail(x, z) {
    const dir = x < G.gate.x ? -1 : 1,
      rail = { ...plan.rail, tracks: plan.rail.tracks || 2, z: round(z), dir };
    if (!terminal({ ...plan, rail }).rail)
      return notice(t("Las vías no caben ahí. Prueba más cerca de la puerta o en el otro lado."));
    edit((p) => (p.rail = rail));
    choose("select");
    pick("rail");
  }

  // ---- Pointer
  // The pointer on the canvas: sx, sy in CSS pixels and x, z in metres
  const spot = (e) => {
    const r = canvas.getBoundingClientRect(),
      sx = e.clientX - r.left,
      sy = e.clientY - r.top;
    const [x, z] = eye().under(sx, sy);
    return { sx, sy, x, z };
  };
  // Whether a point is in a box [x0, z0, x1, z1] or less than `by` metres from it
  const inside = ([a, b, c, d], x, z, by = 0) =>
    x >= a - by && x <= c + by && z >= b - by && z <= d + by;
  // A point as seen from a quay: metres along it and out to the water
  function within({ x, z, angle }, px, pz) {
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    return { u: (px - x) * c - (pz - z) * s, v: (px - x) * s + (pz - z) * c };
  }
  // Metres from a point to a stretch
  const away = ({ frame, length }, x, z) => {
    const { u, v } = within(frame, x, z);
    return Math.hypot(u - clamp(u, [0, length]), v);
  };
  // Whether a ship of G.berths has a crane less than 11 m from u, both along its quay
  const craneAt = (ship, u) => G.cranes.some((c) => c.ship === ship && Math.abs(c.x - u) < 11);
  // The stretch where ships berth that is nearest to a point
  const nearest = (x, z) =>
    edges()
      .filter((q) => q.berth)
      .sort((a, b) => away(a, x, z) - away(b, x, z))[0];
  // What there is under the pointer, as { kind, index }, or null. When the plan leans back, what is
  // tall hides what is behind it, so it looks along the line of sight, from above to the ground. It
  // runs on every move of the mouse.
  function find({ x, z }) {
    const [ux, uz] = eye().up;
    for (let y = ux || uz ? 36 : 0; y > 0; y -= 2) {
      const hit = findAt(x - ux * y, z - uz * y, y);
      if (hit) return hit;
    }
    return findAt(x, z, 0);
  }
  // What there is y metres over a point. Ships with their cranes go first and streets last.
  function findAt(x, z, y) {
    const berth = G.berths.find((s) => {
      const { u, v } = within(s.frame, x, z);
      if (y > 24) return v > -32 && v < 48 && craneAt(s, u);
      return v > 4 && v < 48 ? u >= s.stern && u <= s.bow : v > -22 && v <= 4 && craneAt(s, u);
    });
    const ship = plan.ships.findIndex((s) => s.name === berth?.name);
    if (ship >= 0) return { kind: "ships", index: ship };
    if (y)
      for (const kind of ["blocks", "zones"]) {
        const index = plan[kind].findIndex(
          (o) => y <= (kind === "blocks" ? o.tiers * 2.64 : heightOf(o)) && over(kind, o, x, z),
        );
        if (index >= 0) return { kind, index };
      }
    if (y) return null;
    const edge = edges().find((q) => {
      const { u, v } = within(q.frame, x, z);
      return u >= 0 && u <= q.length && v > -20 && v < Math.max(4, 8 / view.k);
    });
    if (edge) return { kind: "front", index: edge.index };
    const { gates, rail, pregates } = G,
      control = pregates.findIndex((o) => holds(controlGround(o), x, z));
    if (control >= 0) return { kind: "pregates", index: control };
    const gate = gates.findIndex(
      (o) => Math.abs(x - o.x) < o.width / 2 && Math.abs(z - o.portal) < 30,
    );
    if (gate >= 0) return gate ? { kind: "gates", index: gate - 1 } : { kind: "gate" };
    for (const kind of ["blocks", "zones"])
      for (let i = plan[kind].length - 1; i >= 0; i--)
        if (over(kind, plan[kind][i], x, z)) return { kind, index: i };
    if (rail && z < rail.trackZ[0] + (rail.yard ? reach : 6) && z > rail.bottom - 6) {
      const [a, b] = [rail.end, rail.curve.x].sort((p, q) => p - q);
      if (x > a && x < b) return { kind: "rail" };
    }
    const by = Math.max(0, 5 / view.k);
    const i = plan.roads.findIndex((r) => over("roads", r, x, z, by));
    return i >= 0 ? { kind: "roads", index: i } : null;
  }
  // The grip of what is picked that is less than `by` pixels from the pointer
  const gripAt = (p, by) => {
    const { seen } = eye();
    return handles().find(([, x, z]) => {
      const [sx, sy] = seen(x, z);
      return Math.max(Math.abs(sx - p.sx), Math.abs(sy - p.sy)) < by;
    })?.[0];
  };
  // The piece whose knob is under the pointer
  const knobAt = (p) =>
    (picked.list ?? [picked]).find((one) => {
      const at = goes(one) && knobOf(one);
      return at && Math.hypot(at[0] - p.sx, at[1] - p.sy) < 14;
    });
  // Cursor with the arrows of the way in which a grip pulls, as it is seen
  function pullCursor(grip) {
    const way = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] },
      one = [...grip].map((c) => way[c]);
    if (grip.length > 2 || !one[0]) return "move";
    const [x, z] = [0, 1].map((i) => one.reduce((s, v) => s + v[i], 0)),
      { seen } = eye(),
      [a, b] = [seen(0, 0), seen(x, z)],
      eighth = Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4));
    return `${["ew", "nwse", "ns", "nesw"][(eighth + 8) % 4]}-resize`;
  }
  const fingers = new Map();
  // Leaves everything as it was before the drag that there is
  function abandon() {
    if (drag?.before) set(drag.before);
    if (drag?.view) view = drag.view;
    if (drag?.type === "new") picked = { kind: "site" };
    if (drag?.type === "frame") gather(drag.had);
  }
  // Starts a `drag`, whose type is pinch, turn, pan, tap, frame, new, size or move. `before` is the plan
  // that the last three start from, and `hit` what a pan or a frame picks if the pointer does not move.
  canvas.onpointerdown = (e) => {
    // A field that loses the focus applies what is half written in it, before the drag begins.
    if (document.activeElement !== canvas) document.activeElement?.blur();
    canvas.setPointerCapture(e.pointerId);
    const p = spot(e);
    fingers.set(e.pointerId, p);
    if (fingers.size === 2) {
      // Two fingers move and zoom the plan, whatever was being drawn.
      abandon();
      drag = { type: "pinch" };
      return paint();
    }
    if (e.button === 2 || e.ctrlKey) {
      const { turn, tilt } = goal ?? view;
      drag = { type: "turn", p, turn, tilt };
      return;
    }
    if (e.button === 1) {
      drag = { type: "pan", p };
      return;
    }
    if (["ships", "rail", "pregates"].includes(tool)) {
      drag = { type: "tap", p };
      return;
    }
    const several = tool === "several" || (tool === "select" && e.shiftKey);
    if (!several && tool !== "select") {
      if (full(tool)) return;
      let { x, z } = p;
      if (tool === "roads") {
        // It starts on the middle of a street that is less than 9 pixels away.
        x += pull(
          [x],
          G.roads.v.map((r) => r.at),
        );
        z += pull(
          [z],
          G.roads.h.map((r) => r.at),
        );
      }
      picked = { kind: "site" };
      drag = { type: "new", kind: tool, x, z, before: plan };
      return;
    }
    const held = knobAt(p),
      grip = !held && gripAt(p, e.pointerType === "touch" ? 18 : 9);
    if (grip) {
      drag = { type: "size", grip, p, before: plan, view };
      return;
    }
    const hit = held ?? find(p),
      had = several && members();
    if (goes(hit)) drag = { type: "move", p, before: plan, lead: hit };
    else drag = { type: several && loose !== picked ? "frame" : "pan", p, hit, had };
  };
  // What moves or changes its size goes from `drag.before` at every step, so that nothing adds up,
  // and costs two terminal() with their problems(), or more. The panel waits until the end. Without
  // a drag it only chooses the cursor.
  canvas.onpointermove = (e) => {
    const p = spot(e);
    if (fingers.has(e.pointerId)) {
      const [first, second] = [...fingers.values()];
      if (drag?.type === "pinch" && second) {
        // Pixels between the two fingers, and the point halfway
        const span = () => {
          const [a, b] = [...fingers.values()];
          return [Math.hypot(a.sx - b.sx, a.sy - b.sy), (a.sx + b.sx) / 2, (a.sy + b.sy) / 2];
        };
        const [was, x0, y0] = span();
        fingers.set(e.pointerId, p);
        const [now, x1, y1] = span();
        hold(eye().under(x0, y0), x1, y1);
        return zoom(now / Math.max(1, was), x1, y1);
      }
      if (first) fingers.set(e.pointerId, p);
    }
    if (!drag) {
      const held = knobAt(p),
        grip = !held && gripAt(p, 9),
        some = tool === "select" || loose === picked, // whether it picks one or moves it
        next = held ?? (some && !grip ? find(p) : null);
      if (grip) canvas.style.cursor = pullCursor(grip);
      else
        canvas.style.cursor = !some ? "crosshair" : goes(next) ? "move" : next ? "pointer" : "grab";
      if (boxes[tool] || ["roads", "pregates"].includes(tool)) {
        haunt(p);
        return mark();
      }
      if (next?.kind === hover?.kind && next?.index === hover?.index) return;
      hover = next;
      return mark();
    }
    // A sixth of a degree for each pixel, as in the 3D view
    if (drag.type === "turn")
      return glide(drag.turn - (p.sx - drag.p.sx) * 0.003, drag.tilt - (p.sy - drag.p.sy) * 0.003);
    if (drag.type === "new") {
      const { kind } = drag,
        [dx, dz] = [Math.abs(p.x - drag.x), Math.abs(p.z - drag.z)],
        grown = Math.max(dx, dz) > least[kind];
      if (grown) drag.flat ??= dx >= dz; // the way in which a street began
      set(drag.before);
      picked = { kind: "site" };
      drag.said = "";
      const made = grown ? [shape[kind]([drag, p].flatMap((o) => onSite(o, kind)))].flat() : [],
        // Both ends of a street may catch on the same one.
        list = made.filter((one) => !(one.to - one.from < least.roads));
      if (list.length) put(kind, ...list);
      if (item() ?? picked.list) {
        drag.box = boxFor[picked.kind](item());
        drag.said = picked.list
          ? list.map((r) => metres(r.to - r.from)).join(" + ")
          : describe[kind](item());
      }
      return paint();
    }
    if (drag.type === "pinch" || drag.type === "tap") return;
    if (!drag.moved && Math.hypot(p.sx - drag.p.sx, p.sy - drag.p.sy) < 4) return;
    drag.moved = true;
    if (drag.type === "pan") {
      hold([drag.p.x, drag.p.z], p.sx, p.sy);
      return paint();
    }
    if (drag.type === "frame") {
      drag.to = p;
      gather([...drag.had, ...framed(drag.p, p).filter((o) => !isIn(drag.had, o))]);
      return mark();
    }
    set(drag.before);
    if (picked.kind === "front") {
      if (drag.type === "size") stretch(p);
      return paint();
    }
    follow(drag.type === "size" ? resize : move, p.x - drag.p.x, p.z - drag.p.z);
    const one = item() ?? picked.list;
    if (one && boxFor[picked.kind]) {
      drag.box = boxFor[picked.kind](one);
      drag.said = describe[picked.kind](one);
    }
    paint();
  };
  // The blocks and zones whose middle is between two points of the canvas, and the streets that are
  // there from end to end
  function framed(p, q) {
    const { seen } = eye(),
      within = (v, a, b) => v > Math.min(a, b) && v < Math.max(a, b);
    return ["blocks", "zones", "roads"].flatMap((kind) =>
      plan[kind].flatMap((one, index) => {
        const box = boxFor[kind](one),
          points =
            kind === "roads" ? corners(box) : [[(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]];
        return points.every(([x, z]) => {
          const [sx, sy] = seen(x, z);
          return within(sx, p.sx, q.sx) && within(sy, p.sy, q.sy);
        })
          ? [{ kind, index }]
          : [];
      }),
    );
  }
  // The end of a stretch follows the pointer, at any angle, and the other one stays where it is on the
  // screen. What comes after goes along with it.
  function stretch(p) {
    const { index } = picked,
      { length, dir } = item(),
      end = drag.grip === "end",
      // The end that stays. It is looked up again because the whole terminal moves as its quay
      // grows: its middle has to be at X = 0 and its furthest point out at Z = 0.
      fixed = () => atFrame(item().frame, end ? 0 : item().length, 0),
      from = fixed(),
      moved = eye().ground(p.sx - drag.p.sx, p.sy - drag.p.sy),
      // The ways that it catches on: its own, the square ones and those of its neighbours
      ways = [index - 1, index + 1]
        .flatMap((k) => edges()[k]?.dir ?? [])
        .flatMap((d) => [d - 1, d, d + 1])
        .concat(0, 1, -1, 2, dir)
        .map((d) => (d > 2 ? d - 4 : d < -2 ? d + 4 : d));
    // The stretch as it is after a part of the way of the pointer, in whole degrees and tens of metres
    const aim = (part) => {
      const [x, z] = wayTo(dir).map((v, k) => v * length + (end ? part : -part) * moved[k]),
        [caught] = ways
          .map((d) => {
            const [u, w] = wayTo(d);
            return { d, long: x * u + z * w, off: Math.abs(x * w - z * u) };
          })
          .filter((o) => o.long > 0 && o.off < near())
          .sort((a, b) => a.off - b.off);
      return {
        dir: caught ? caught.d : Math.round((Math.atan2(-z, x) * 180) / Math.PI) / 90,
        length: clamp(round(caught ? caught.long : Math.hypot(x, z), 10), frontLimits.length),
      };
    };
    // The plan with the stretch like that, or null if the limits of the terminal do not let it
    const made = (to) => {
      if (to.dir === dir && Math.abs(to.length - length) < 10) return plan;
      const q = structuredClone(plan);
      try {
        bend((front) => void Object.assign(front[index], to))(q);
        checkShape(q);
        return q;
      } catch {
        return null;
      }
    };
    // As far as it goes towards the pointer, by halves
    let [low, high] = [0, 1],
      best = plan;
    for (let part = 1, k = 0; k < 8 && low < high; k++) {
      const next = made(aim(part));
      if (next) [low, best] = [part, next];
      else high = part;
      part = (low + high) / 2;
    }
    if (best !== plan) set(best);
    const now = fixed();
    view = { ...drag.view, x: drag.view.x + now.x - from.x, z: drag.view.z + now.z - from.z };
    drag.box = boxFor.front(item());
    drag.said = describe.front(item());
  }
  // The nearest point where a piece that is drawn may begin or end, without going off the terminal
  function onSite({ x, z }, kind) {
    const by = kind === "roads" ? plan.road / 2 : 0,
      [a, b, c] = G.wing ?? [],
      back = x > a && x < c ? b : G.gate.fence;
    return [clamp(x, [by - G.half, G.half - by]), clamp(z, [back + by, -by])];
  }
  // Moves what is picked, or changes its size, with fn(q, x, z) as far as the pointer. Where it would go
  // off the terminal it comes back to its edge, or goes along it, or stays at the last place that was good.
  function follow(fn, x, z) {
    const had = out.size,
      tries = (...at) => {
        set(drag.before);
        const ground = soil,
          q = structuredClone(plan);
        fn(q, ...at);
        set(q);
        const good = soil !== ground || out.size <= had;
        if (good) drag.good = at;
        return good;
      };
    try {
      if (tries(x, z)) return;
      const [gx, gz] = drag.good ?? [0, 0],
        boxes = astray().map((o) => o.box),
        // From all that is outside
        [dx, dz] = back(
          [Math.min, Math.min, Math.max, Math.max].map((f, i) => f(...boxes.map((b) => b[i]))),
        );
      tries(x + dx, z + dz) || tries(x, gz) || tries(gx, z) || tries(gx, gz);
    } catch (e) {
      set(drag.before);
      notice(e.message);
    }
  }
  // Moves what is picked by dx, dz metres in q, a copy of the plan. Gates, blocks and zones catch on
  // what is near, the tracks only move in Z and a ship goes along its quay as far as it fits. While
  // another ship is out of its place it does not move.
  function move(q, dx, dz) {
    const { kind, index } = picked,
      one = q[kind]?.[index];
    if (kind === "gate" || kind === "gates") {
      // All of them open on the same fence, which goes with the one that moves.
      const own = one ?? q.gate,
        to = own.x + dx,
        x =
          to +
          pull(
            [to],
            G.roads.v.map((r) => r.at),
          );
      own.x = clamp(round(x), [-G.half, G.half]);
      q.gate.z = clamp(round(q.gate.z + dz), [62 - drawLimits.depth[1], 62 - drawLimits.depth[0]]);
    } else if (kind === "pregates") {
      // It catches on its gates and on the other pre-gates.
      const x = one.x + dx,
        others = [...entriesOf(q), ...q.pregates.filter((o) => o !== one)].map((o) => o.x);
      movePregate(one, G.outside, x + pull([x], others), G.gate.fence - one.out + dz);
    } else if (kind === "rail") {
      q.rail.z = round(q.rail.z + dz);
      if (q.rail.from !== undefined)
        for (const e of ["from", "to"]) q.rail[e] = round(q.rail[e] + dx);
    } else if (kind === "ships") {
      const x = one.x,
        { angle } = q.front ? edges()[one.quay].frame : { angle: 0 },
        du = dx * Math.cos(angle) - dz * Math.sin(angle);
      one.x = round(x + du);
      if (!fits(q)) {
        one.x = x;
        for (let u = Math.abs(du); u > 0; u--) {
          one.x = round(x + Math.sign(du) * u);
          if (fits(q)) return;
        }
        one.x = x;
      }
    } else if (kind === "roads") moveStreet(q, index, dx, dz);
    else if (kind === "many") {
      // All together, as the one under the pointer catches
      const lead = structuredClone(q[drag.lead.kind][drag.lead.index]);
      slide(lead, dx, dz);
      const [sx, sz] = boxes[drag.lead.kind] ? level(drag.lead.kind, lead, picked.list) : [0, 0],
        by = lead.from === undefined ? q[drag.lead.kind][drag.lead.index] : null,
        [mx, mz] = by ? [lead.x - by.x + sx, lead.z - by.z + sz] : [round(dx), round(dz)];
      for (const o of picked.list) slide(q[o.kind][o.index], mx, mz, 0);
    } else if (one) {
      one.x += dx;
      one.z += dz;
      const [sx, sz] = level(kind, one, [picked]);
      one.x = sx ? one.x + sx : round(one.x);
      one.z = sz ? one.z + sz : round(one.z);
    }
  }
  // Moves a street, a block or a zone, to whole metres unless `step` is 0
  function slide(one, dx, dz, step = 1) {
    const to = (v, by) => (step ? round(v + by, step) : v + by);
    if (one.x !== undefined) one.x = to(one.x, dx);
    if (one.z !== undefined) one.z = to(one.z, dz);
    if (one.from === undefined || one.angle) return;
    const by = one.x === undefined ? dx : dz;
    [one.from, one.to] = [to(one.from, by), to(one.to, by)];
  }
  // Takes the grip of a street or of a block at an angle, which catches on nothing. The opposite side stays.
  function pullOut(one, dx, dz, grip) {
    if (one.from !== undefined) {
      const [dirX, dirZ] = wayTo(one.angle / 90),
        end = round(one[grip] + dx * dirX + dz * dirZ);
      one[grip] = grip === "from" ? Math.min(end, one.to - 20) : Math.max(end, one.from + 20);
      return;
    }
    const frame = frameFor(one),
      by = within({ ...frame, x: 0, z: 0 }, dx, dz),
      [a, b, c, d] = blockBox({ ...one, x: 0, z: 0 }),
      wide = c - a + by.u * (grip.includes("e") - grip.includes("w")),
      deep = d - b + by.v * (grip.includes("s") - grip.includes("n"));
    one.w = clamp(round(one.turn ? deep : wide, 0.5), drawLimits.long);
    one.rows = clamp(rowsIn(one.turn ? wide : deep), drawLimits.rows);
    const [, , w, h] = blockBox({ ...one, x: 0, z: 0 }),
      [x, z] = onQuay(
        frame,
        grip.includes("w") ? c - w : grip.includes("e") ? a + w : 0,
        grip.includes("n") ? d - h : grip.includes("s") ? b + h : 0,
      );
    Object.assign(one, { x, z });
  }
  // Takes the grip of a street, a block or a zone dx, dz metres from where the drag began, within
  // the limits of each one. The opposite side stays.
  function resize(q, dx, dz) {
    const { kind, index } = picked,
      one = q[kind][index],
      { grip } = drag;
    if (one.angle) return pullOut(one, dx, dz, grip);
    if (kind === "roads") {
      const others = one.x === undefined ? G.roads.v : G.roads.h,
        to = one[grip] + (one.x === undefined ? dx : dz),
        end = round(
          to +
            pull(
              [to],
              others.map((r) => r.at),
            ),
        );
      one[grip] = grip === "from" ? Math.min(end, one.to - 20) : Math.max(end, one.from + 20);
      return;
    }
    let [a, b, c, d] = boxes[kind](one);
    const [lx, hx, lz, hz] = guides(kind, [picked], one.turn ? "z" : "x");
    if (grip.includes("w")) a += dx + pull([a + dx], lx);
    if (grip.includes("e")) c += dx + pull([c + dx], hx);
    if (grip.includes("n")) b += dz + pull([b + dz], lz);
    if (grip.includes("s")) d += dz + pull([d + dz], hz);
    let [w, h] = [c - a, d - b];
    if (kind === "zones") {
      w = one.w = clamp(round(w, 0.5), drawLimits.zone);
      h = one.d = clamp(round(h, 0.5), drawLimits.zone);
    } else {
      one.w = clamp(round(one.turn ? h : w, 0.5), drawLimits.long);
      one.rows = clamp(rowsIn(one.turn ? w : h), drawLimits.rows);
      [w, h] = one.turn ? [blockDepth(one.rows), one.w] : [one.w, blockDepth(one.rows)];
    }
    // The opposite edge stays where it is.
    one.x = grip.includes("w") ? c - w / 2 : a + w / 2;
    one.z = grip.includes("n") ? d - h / 2 : b + h / 2;
  }
  // A whole drag is one step to undo. Ships and tracks are added here and not on pressing, because
  // a second finger turns a tap into a pinch.
  canvas.onpointerup = (e) => {
    fingers.delete(e.pointerId);
    const was = drag;
    if (was?.type === "pinch" && fingers.size) return;
    drag = null;
    if (was?.type === "tap") return putAt(was.p);
    if (was && "hit" in was && !was.moved) {
      const { hit, had } = was;
      // One more of several, or one less if it was there
      if (had && isIn(had, hit)) gather(had.filter((o) => !isIn([hit], o)));
      else if (had && ["blocks", "zones", "roads"].includes(hit?.kind)) gather([...had, hit]);
      else if (!had && !isIn([picked], hit)) picked = hit ?? { kind: "site" };
      return refresh();
    }
    if (was?.type === "frame") return refresh();
    if (was?.type === "new") {
      // Without dragging, one of the usual size
      const made = () => item() ?? picked.list;
      if (!made() && (models[tool] || tool === "roads")) place(was);
      if (!made()) return refresh();
      remember(was.before);
      // With Shift, another one after it
      if (!e.shiftKey) choose("select");
      return refresh();
    }
    if (was?.moved && was.before && plan !== was.before) {
      // The yard follows its quay once the stretch is let go.
      if (picked.kind === "front") reform(() => {}, false, was.before);
      remember(was.before);
      refresh();
    } else paint();
  };
  // The browser takes the pointer, as for a gesture of the system: the plan goes back as it was.
  canvas.onpointercancel = (e) => {
    fingers.delete(e.pointerId);
    abandon();
    drag = null;
    refresh();
  };
  canvas.onpointerleave = () => {
    if (!hover && !ghost) return;
    hover = ghost = null;
    mark();
  };
  // The next street, block or zone at a point, or null without room for it
  const seatAt = (p) =>
    tool === "roads" ? seatStreet(G, [p.x, p.z], plan.road, near()) : seat(tool, p);
  // Puts it there. It leaves no step to undo.
  function place(p) {
    const one = seatAt(p);
    if (one) put(tool, one);
    else notice(tool === "roads" ? t("Ahí no cabe una calle.") : t("Ahí ya hay otra pieza."));
  }
  // Puts what goes with a tap, one with the usual size, at a point
  function putAt(p) {
    if (tool === "ships") return addShip(p);
    if (tool === "rail") return addRail(p.x, p.z);
    if (p.z > G.gate.fence) return notice(t("Los pre-gates van fuera de la valla."));
    addControl(p);
  }
  // Puts the ghost of the next piece where the pointer is
  function haunt(p) {
    if (tool === "pregates") {
      const next = p.z < G.gate.fence && seatPregate(plan, G.outside, p);
      ghost = next ? { kind: tool, ...next } : null;
      return;
    }
    const one = seatAt(p);
    if (!one) {
      ghost = null;
      return;
    }
    if (tool === "roads") {
      ghost = { kind: tool, one, said: describe.roads(one) };
      return;
    }
    const { x, z, ...rest } = one,
      key = JSON.stringify(rest);
    ghost = {
      ...{ kind: tool, one, key, said: describe[tool](one) },
      looks: ghost?.key === key ? ghost.looks : sample(tool, { name: "", ...one }),
    };
  }
  // The right button turns the view.
  canvas.oncontextmenu = (e) => e.preventDefault();
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      const { sx, sy } = spot(e);
      zoom(Math.exp(-e.deltaY * 0.0015), sx, sy);
    },
    { passive: false },
  );
  // Keys of the whole panel. Inside a field only Escape counts. An arrow held down is one step to
  // undo. With nothing to let go of, Escape goes on to main.js, which closes the panel.
  $("#editor").addEventListener("keydown", (e) => {
    if (!gallery.hidden) {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      return browse(false);
    }
    if (e.target.matches("input, select")) {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      // First, because a field that loses the focus applies what is half written in it.
      refresh();
      return canvas.focus();
    }
    // In the middle of a drag the plan is the one of the pointer.
    if (drag) return e.stopPropagation();
    const cmd = e.ctrlKey || e.metaKey,
      k = e.key.toLowerCase(),
      far = e.shiftKey ? 10 : 1,
      arrows = {
        arrowleft: [-far, 0],
        arrowright: [far, 0],
        arrowup: [0, -far],
        arrowdown: [0, far],
      };
    // To that side of the screen, by the axis of the terminal that is closest to it
    const aside = ([dx, dy]) => {
      const [x, z] = eye().ground(dx, dy);
      return Math.abs(x) > Math.abs(z) ? [Math.sign(x) * far, 0] : [0, Math.sign(z) * far];
    };
    // Radians to turn and to lean back
    const swings = { q: [0.26, 0], e: [-0.26, 0], r: [0, 0.15], f: [0, -0.15] };
    if (cmd && k === "z") e.shiftKey ? redo() : undo();
    else if (cmd && k === "y") redo();
    else if (cmd && k === "d") copy();
    else if (!cmd && !e.altKey && swings[k]) swivel(...swings[k]);
    else if (k === "delete" || k === "backspace") remove();
    else if (cmd && k === "a") {
      gather(
        ["blocks", "zones", "roads"].flatMap((kind) =>
          plan[kind].map((_, index) => ({ kind, index })),
        ),
      );
      refresh();
    } else if (!cmd && !e.altKey && k === "g") turnOver();
    else if (!cmd && !e.altKey && k === "n") onward(e.shiftKey ? -1 : 1);
    else if (!cmd && !e.altKey && tools[k - 1]) choose(tools[k - 1]);
    else if (k === "enter" && e.target === canvas && tool !== "select") drop();
    else if (k === "escape" && loose === picked) release();
    else if (k === "escape" && (tool !== "select" || picked.kind !== "site")) {
      choose("select");
      pick("site");
    } else if (arrows[k] && loose === picked && picked.kind !== "front")
      change((q) => nudge(q, ...aside(arrows[k])), !e.repeat);
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // A press on a button that is off, or between two of them, leaves the focus nowhere, and the keys
  // still have to work.
  $("#editor").addEventListener("pointerup", () => {
    if (document.activeElement === document.body) canvas.focus({ preventScroll: true });
  });
  // Picks the next piece of the plan, or the one before, and brings it into sight
  function onward(by) {
    const some = (kind, list = []) => list.map((_, index) => ({ kind, index })),
      all = [
        ...["ships", "blocks", "zones", "roads", "pregates"].flatMap((k) => some(k, plan[k])),
        ...[{ kind: "gate" }, ...some("gates", plan.gates)],
        ...(G.rail ? [{ kind: "rail" }] : []),
        ...some("front", edges()),
      ],
      at = all.findIndex((o) => isIn([picked], o)),
      next = all.at(at < 0 && by < 0 ? -1 : (at + by) % all.length);
    reveal(next);
    pick(next.kind, next.index);
  }
  // Puts what the tool is for in the middle of the canvas, as a tap there does
  function drop() {
    const at = { x: view.x, z: view.z },
      before = plan;
    // Out of the terminal, in front of what is in the middle
    if (tool === "pregates") return addControl({ x: at.x, z: Math.min(at.z, G.gate.fence - 130) });
    if (tool === "ships" || tool === "rail") return putAt(at);
    if (full(tool)) return;
    place(at);
    if (plan === before) return;
    remember(before);
    choose("select");
    refresh();
  }
  // Turns a block or a zone a quarter around its middle, a pre-gate to the next of its three ways and a
  // street to the next one that trucks may take: both, one and the other
  function turnOver() {
    if (picked.kind === "roads")
      change((p) => {
        const one = p.roads[picked.index];
        one.flow = one.flow ? (one.flow > 0 ? -1 : undefined) : 1;
      });
    if (picked.kind === "pregates")
      change((p) => {
        const one = p.pregates[picked.index];
        one.turn = { 0: 1, 1: -1, "-1": 0 }[one.turn ?? 0];
      });
    if (boxes[picked.kind])
      change((p) => {
        const one = p[picked.kind][picked.index];
        if (picked.kind === "blocks") one.turn = one.turn ? 0 : 1;
        else [one.w, one.d] = [one.d, one.w];
      });
  }
  // The arrow keys move what is loose by the metre, or by ten with Shift, without catching on anything.
  function nudge(q, dx, dz) {
    const one = q[picked.kind]?.[picked.index];
    if (picked.kind === "roads") moveStreet(q, picked.index, dx, dz, { step: 0, held: false });
    else if (boxes[picked.kind]) slide(one, dx, dz, 0);
    else if (picked.kind === "many")
      for (const o of picked.list) slide(q[o.kind][o.index], dx, dz, 0);
    else if (picked.kind === "pregates")
      movePregate(one, G.outside, one.x + dx, G.gate.fence - one.out + dz);
    else if (picked.kind === "gate" || picked.kind === "gates") {
      const own = one ?? q.gate;
      own.x = clamp(round(own.x + dx), [-G.half, G.half]);
      q.gate.z = clamp(round(q.gate.z + dz), [62 - drawLimits.depth[1], 62 - drawLimits.depth[0]]);
    } else move(q, dx, dz);
  }

  // ---- Tools, in the order of their buttons, whose number is their key
  const tools = ["select", "several", "roads", "blocks", "zones", "ships", "rail", "pregates"];
  // Changes the tool and shows it: button, cursor, hint and, with the zones, the panel.
  function choose(next) {
    const shelved = models[tool],
      held = loose,
      wide = [tool, next].includes("pregates"); // it is looked at from further away
    if (!gallery.hidden) browse(false);
    tool = next;
    ghost = loose = null;
    for (const b of document.querySelectorAll("[data-tool]"))
      b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    canvas.style.cursor = tool === "select" ? "grab" : "crosshair";
    $("#toolHint").textContent = {
      select: "",
      several: t("Pulsa cada pieza o arrastra alrededor de ellas"),
      roads: t("Pulsa donde falta una calle, o arrastra para dibujarla"),
      blocks: t("Pulsa donde va el bloque o arrastra su superficie"),
      zones: t("Pulsa donde va la zona o arrastra su superficie"),
      ships: t("Pulsa en el muelle, donde atraca el buque"),
      rail: t("Pulsa donde va la primera vía"),
      pregates: t("Pulsa fuera de la valla, donde paran los camiones"),
    }[tool];
    if (wide && view?.whole) frame();
    if (models[tool]) pick("site");
    else if (shelved || wide || held) refresh();
  }
  for (const b of document.querySelectorAll("[data-tool]")) {
    b.onclick = () => choose(b.dataset.tool === tool ? "select" : b.dataset.tool); // on and off
    b.title = `${b.textContent.trim()} (${tools.indexOf(b.dataset.tool) + 1})`;
  }
  $("#undoPlan").onclick = undo;
  $("#redoPlan").onclick = redo;
  // Closer, around the middle
  $("#planIn").onclick = () => zoom(1.3);
  // The same step the other way
  $("#planOut").onclick = () => zoom(1 / 1.3);
  // The whole terminal in sight
  $("#planFit").onclick = () => {
    frame();
    paint();
  };
  // To the next side, clockwise
  $("#planTurn").onclick = () => swivel(Math.PI / 2, 0);
  // Leaning back and from a corner, or from right above with the land on top
  $("#planLean").onclick = () => {
    const { turn, tilt } = goal ?? view,
      whole = Math.round(turn / 2 / Math.PI) * 2 * Math.PI;
    glide(...(tilt ? [whole, 0] : [turn - 0.45, 0.8]));
  };

  // ---- Properties of what is selected
  // An element with its properties and its children. The false ones are left out.
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(Boolean));
    return node;
  };
  // A control with its name. With `wide` it takes both columns of grid().
  const label = (text, control, wide) =>
    el("label", { className: wide ? "full" : "" }, el("span", { textContent: text }), control);
  // Field for a number, kept between its limits and empty without a `value`. `apply(p, v)` writes it in
  // what `commit` gives: a copy of the plan with change(), or the stretch with own() of the quay.
  function number(text, value, [min, max], apply, step = 1, commit = change) {
    const input = el("input", {
      type: "number",
      min,
      max,
      step,
      value: value === undefined ? "" : Math.round(value * 10) / 10,
    });
    // It runs on Enter, with the arrows of the field or on leaving it. Without a number the old one
    // comes back.
    input.onchange = ({ target }) => {
      const v = Number(target.value);
      if (!target.value || !Number.isFinite(v)) return refresh();
      const ok = clamp(step >= 1 ? Math.round(v) : v, [min, max]);
      if (ok !== v) notice(t("Valor ajustado al límite de {n}.", { n: ok }));
      commit((p) => apply(p, ok));
    };
    return label(text, input);
  }
  // Drop-down with `options` as [value, name], or [title, options] for a group of them. `apply`
  // gets the value as text and has to call change() itself, which number() and check() do on their
  // own.
  function select(text, value, options, apply, wide) {
    const listed = (list) =>
        list.map(([v, name]) =>
          Array.isArray(name) ? el("optgroup", { label: v }, ...listed(name)) : new Option(name, v),
        ),
      input = el("select", {}, ...listed(options));
    input.value = value;
    // `target` is the list on the page, which after merge() may not be `input`.
    input.onchange = ({ target }) => apply(target.value);
    return label(text, input, wide);
  }
  // Box to tick. `apply` and `commit` are those of number().
  function check(text, value, apply, commit = change) {
    const input = el("input", { type: "checkbox", checked: value });
    // `target` is the box on the page, as in select().
    input.onchange = ({ target }) => commit((p) => apply(p, target.checked));
    return el("label", { className: "full check" }, input, ` ${text}`);
  }
  // Who makes a crane. Without a maker it is the one of OpenTerminal. `apply` is that of number().
  const crane = (text, maker, list, apply) =>
    select(
      text,
      maker ?? "",
      [["", t("Sin marca")], ...list.map((m) => [m, makerNames[m]])],
      (v) => change((p) => apply(p, v || undefined)),
      true,
    );
  // The colour of the cranes of the quay, `sts`, or of the yard, `yard`: the usual ones and a box for any
  // other. The first one is that of a plan that says nothing, so it takes the field away.
  function colour(text, kind) {
    const now = plan.colours?.[kind] ?? swatches[0][0],
      listed = swatches.some(([c]) => c === now),
      put = (v) =>
        change((p) => {
          const { [kind]: _, ...rest } = p.colours ?? {},
            next = v === swatches[0][0] ? rest : { ...rest, [kind]: v };
          if (Object.keys(next).length) p.colours = next;
          else delete p.colours;
        }),
      free = el("input", { type: "color", value: now, title: t("Otro color") });
    free.ariaLabel = t("Otro color");
    if (!listed) free.className = "on";
    // `target` is the box on the page, as in select().
    free.onchange = ({ target }) => put(target.value);
    return el(
      "div",
      { className: "full paints", role: "group", ariaLabel: text },
      el("span", { textContent: text }),
      ...swatches.map(([c, name]) =>
        button("", () => put(c), {
          title: t(name),
          ariaLabel: t(name),
          ariaPressed: String(c === now),
          style: `background: ${c}`,
        }),
      ),
      free,
    );
  }
  // Name of a ship, a block or a zone, with which the orders of the TOS find it
  function named(one) {
    const input = el("input", { type: "text", maxLength: 20, value: one.name });
    // An empty name is not taken, and the old one comes back.
    input.onchange = ({ target }) => {
      const name = target.value.trim();
      if (name) change((p) => (p[picked.kind][picked.index].name = name));
      else refresh();
    };
    return label(t("Nombre en el TOS"), input, true);
  }
  // Title of a part of the panel
  const heading = (textContent) => el("h4", { textContent });
  // Fields in two columns
  const grid = (...kids) => el("div", { className: "measures" }, ...kids);
  // `onclick` may change later: merge() gives the one of the new button to the one on the page.
  const button = (text, onclick, props) =>
    el("button", { type: "button", textContent: text, onclick, ...props });
  // Figures that cannot be changed, as [name, value]. The ones that do not apply come as nothing.
  const facts = (...pairs) =>
    el(
      "dl",
      {},
      ...pairs
        .filter(Boolean)
        .flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]),
    );
  // A button that only has a drawing, whose lines are `path`
  const symbol = (name, path, onclick, props) =>
    el("button", {
      ...{ type: "button", title: name, ariaLabel: name, onclick, ...props },
      innerHTML: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`,
    });
  // Buttons with arrows to choose a way out of some, as [value, name, path]. `apply` puts it in the plan.
  const aims = (name, list, now, apply) =>
    el(
      "div",
      { className: "headings", role: "group", ariaLabel: name },
      ...list.map(([v, text, path]) =>
        symbol(text, path, () => change((p) => apply(p, v)), { ariaPressed: String(v === now) }),
      ),
    );
  // A control that is not a field, with its name over it. With `wide` it takes both columns of grid().
  const choice = (name, control, wide) =>
    el(
      "div",
      { className: wide ? "choice full" : "choice" },
      el("span", { textContent: name }),
      control,
    );
  // A drawing of blockface.js. `press` gets the data of what is pressed there.
  const drawing = (className, innerHTML, press) =>
    el("div", {
      ...{ className: `drawing ${className}`, innerHTML },
      onclick: ({ target }) => press(target.dataset ?? {}),
    });
  // Buttons with a drawing over their name, to choose one of [value, name, drawing, what else it is]
  const tiles = (name, list, now, apply) =>
    el(
      "div",
      { className: "models small", role: "group", ariaLabel: name },
      ...list.map(([v, text, innerHTML, title = text]) =>
        el(
          "button",
          { type: "button", title, ariaPressed: String(v === now), onclick: () => apply(v) },
          el("span", { className: "drawing", innerHTML }),
          text,
        ),
      ),
    );
  // number() for the piece that is picked, with a button on each side to take `by` away or to add it
  function stepper(text, value, range, apply, { less, more, by = 1, step }) {
    const go = (name, path, d) =>
      symbol(name, path, () => change((p) => mine(apply)(p, clamp(value + d, range))), {
        disabled: clamp(value + d, range) === value,
      });
    return el(
      "div",
      { className: "stepper" },
      number(text, value, range, mine(apply), step),
      go(less, "M6 12h12", -by),
      go(more, "M6 12h12M12 6v12", by),
    );
  }
  // Figures that stand out, as [value, name]
  const figures = (...pairs) =>
    el(
      "dl",
      { className: "figures" },
      ...pairs
        .filter(Boolean)
        .map(([v, k]) => el("div", {}, el("dd", { textContent: v }), el("dt", { textContent: k }))),
    );
  // Turns a function of the piece that is picked into the `apply` of number()
  const mine = (fn) => (p, v) => fn(p[picked.kind][picked.index], v, p);

  // The way of the trucks of a gate outside, step by step, to choose its pre-gates and their order. `k` is
  // its place in entriesOf().
  function itinerary(k) {
    const { via = [], pregate, exit = k, type } = entriesOf(plan)[k],
      step = (...kids) => el("li", {}, ...kids),
      stop = (text) => el("span", { textContent: text }),
      swap = (n) => () =>
        change((p) => {
          const list = entriesOf(p)[k].via;
          [list[n], list[n + 1]] = [list[n + 1], list[n]];
        }),
      out = (apply) => symbol(t("No pasar por aquí"), "M6 6l12 12M18 6L6 18", () => change(apply));
    return [
      heading(t("Recorrido de los camiones")),
      el(
        "ol",
        { className: "route" },
        step(stop(t("Puente"))),
        pregate &&
          step(
            stop(t("Pre-gate del puente")),
            out((p) => delete entriesOf(p)[k].pregate),
          ),
        ...via.map((i, n) =>
          step(
            button(t("Pre-gate {n}", { n: i + 1 }), () => pick("pregates", i)),
            symbol(t("Pasar antes"), "M6 15l6-6 6 6", swap(n - 1), { disabled: !n }),
            symbol(t("Pasar después"), "M6 9l6 6 6-6", swap(n), { disabled: n === via.length - 1 }),
            out((p) => route(p, k, i, false)),
          ),
        ),
        step(stop(plan.gates ? t("Puerta {n}", { n: k + 1 }) : t("Puerta"))),
      ),
      plan.gates &&
        type !== "exchange" &&
        grid(
          select(
            t("Salida de los camiones"),
            exit,
            [
              [k, t("Por esta puerta")],
              ...G.gates
                .keys()
                .flatMap((i) => (i === k ? [] : [[i, t("Por la puerta {n}", { n: i + 1 })]])),
            ],
            (v) =>
              change((p) => {
                const own = entriesOf(p)[k];
                if (+v === k) delete own.exit;
                else own.exit = +v;
              }),
            true,
          ),
        ),
      el(
        "div",
        { className: "tabs" },
        ...G.pregates
          .filter((o) => !via.includes(o.index))
          .map(({ index: i }) =>
            button(t("Pasar por el pre-gate {n}", { n: i + 1 }), () =>
              change((p) => route(p, k, i, true)),
            ),
          ),
        button(t("Añadir pre-gate"), () => {
          if (crowded()) return;
          const ok = change((p) => {
            if (!openPregate(p, k))
              throw Error(t("No queda sitio para otro pre-gate en ese recorrido."));
          });
          if (!ok || !view.whole) return;
          frame();
          paint();
        }),
      ),
    ];
  }

  // Whether this computer keeps a plan of its own, which goes before the common one
  function hasOwn() {
    try {
      return [key, oldKey].some((k) => localStorage.getItem(k));
    } catch {
      return false;
    }
  }
  // The plan of the connector as the drawing starts from it, or null without one that opens
  let shared = null;
  try {
    shared = draw(openDrawing(common));
  } catch {}
  // `made`, a new terminal, with the gates and the offices of this one, as far as they fit there
  function sameGate(made) {
    const q = { ...made, offices: plan.offices, gate: { ...made.gate } };
    sameGates(q, plan);
    return q;
  }
  // Another terminal behind a quay with that front. Of this one it only keeps what is copied here, so
  // a new field of the plan has to be copied too.
  function behind(front) {
    const { road, gate, rail, queue, double, duo, sts, colours, carrier } = plan;
    return {
      ...sameGate(
        compose(front, {
          road: Math.min(17, Math.round(road)),
          lanes: gate.lanes,
          tracks: rail.tracks,
          queue,
        }),
      ),
      double: !!double,
      duo: !!duo,
      sts,
      colours,
      carrier,
    };
  }
  // The plans to begin with, each one with its name and how to make it
  const beginnings = () => [
    ...(shared && hasOwn() ? [[t("Volver al plano común"), () => shared]] : []),
    // The quay, its ships and the gate, on empty ground
    [
      t("En blanco"),
      () => ({ ...plan, roads: [], blocks: [], zones: [], rail: { ...plan.rail, tracks: 0 } }),
    ],
    [t("Plano de ejemplo"), preset],
    [t("Terminal automática"), automated],
    [t("Terminal de Róterdam"), rotterdam],
    [t("Terminal del Báltico"), baltic],
    [t("Terminal con varios muelles"), waterside],
    ...Object.entries(shapes).map(([k, make]) => [t(shapeNames[k]), () => behind(make())]),
  ];
  // Shows the plans to begin with over the drawing, or hides them. Their pictures come one at a time,
  // because each one takes as long as drawing its plan.
  function browse(open) {
    gallery.hidden = !open;
    $("#plans").setAttribute("aria-expanded", String(open));
    if (!open) return canvas.focus({ preventScroll: true });
    const cards = beginnings().map(([name, make]) => {
      const image = el("img", { alt: "" });
      return {
        ...{ image, make },
        card: el(
          "button",
          {
            type: "button",
            onclick: () => {
              browse(false);
              load(make());
            },
          },
          image,
          name,
        ),
      };
    });
    $("#beginnings").replaceChildren(...cards.map((c) => c.card));
    cards[0].card.focus();
    const next = () => {
      const one = cards.shift();
      if (!one || gallery.hidden) return;
      one.image.src = panorama(terminal(draw(one.make())), 240, 150);
      requestAnimationFrame(next);
    };
    requestAnimationFrame(next);
  }
  $("#plans").onclick = () => browse(gallery.hidden);
  // Anything else that is pressed hides them, and with them open #dismiss does only that.
  $("#editor").addEventListener("pointerdown", ({ target }) => {
    if (!gallery.hidden && !target.closest("#gallery, #plans, #dismiss")) browse(false);
  });

  // Changes the way a block works. A crane on rails and one on tyres are not made by the same ones, and
  // only the automatic ones have a transfer area.
  function handle(o, mode) {
    o.mode = mode;
    if (!makersOf(mode).includes(o.maker)) o.maker = undefined;
    if (mode !== "auto") o.transfer = undefined;
  }
  // Changes what a block holds. Only one of general cargo has rows of reefers at its ends.
  function stow(o, cargo) {
    o.cargo = cargo || undefined;
    if (cargo) o.cold = undefined;
  }
  // Lines up the blocks and zones that are picked by one side, or leaves the same room between them
  function lineUp(p, way) {
    const i = ["left", "right", "across"].includes(way) ? 0 : 1,
      [axis, far] = [["x", "z"][i], ["right", "bottom"].includes(way)],
      ones = picked.list
        .filter((o) => boxes[o.kind])
        .map((o) => {
          const one = p[o.kind][o.index];
          return { one, box: boxes[o.kind](one) };
        })
        .sort((a, b) => a.box[i] - b.box[i]);
    if (!["across", "down"].includes(way)) {
      const side = far ? i + 2 : i,
        to = (far ? Math.max : Math.min)(...ones.map((o) => o.box[side]));
      for (const { one, box } of ones) one[axis] += to - box[side];
      return;
    }
    const last = Math.max(...ones.map((o) => o.box[i + 2])),
      sizes = ones.map((o) => o.box[i + 2] - o.box[i]),
      room = (last - ones[0].box[i] - sizes.reduce((s, v) => s + v, 0)) / (ones.length - 1);
    let at = ones[0].box[i];
    for (const [k, { one, box }] of ones.entries()) {
      one[axis] += at - box[i];
      at += sizes[k] + room;
    }
  }
  const inland = [40, drawLimits.depth[1]]; // metres that a street or the tracks may be from the quay
  // The panel of what is picked, by its kind: the title and then what goes under it. refresh()
  // makes it again after every change.
  const sheets = {
    // Nothing is picked: the whole terminal. The fence is 62 m inland of the gate.
    site: () => [
      t("Terminal"),
      heading(t("Muelle")),
      el(
        "div",
        { className: "stretches" },
        ...edges().map((q) =>
          button(`${q.berth ? phrase(q.name) : t("Sin atraque")}, ${metres(q.length)}`, () =>
            pick("front", q.index),
          ),
        ),
        button(t("Invertir izquierda y derecha"), () =>
          change((p) => {
            Object.assign(p, chained(p));
            mirror(p);
            checkShape(p);
          }),
        ),
      ),
      heading(t("Patio")),
      grid(
        number(t("Fondo (m)"), -G.gate.fence, drawLimits.depth, (p, v) => (p.gate.z = 62 - v), 10),
        number(t("Calles nuevas (m)"), plan.road, drawLimits.width, (p, v) => (p.road = v)),
        select(
          t("Más fondo a un lado"),
          G.wing ? Math.sign(plan.back.x - plan.gate.x) : 0,
          [
            [0, t("A ninguno")],
            [-1, t("Izquierda de la puerta")],
            [1, t("Derecha de la puerta")],
          ],
          (v) =>
            change((p) => {
              const x = Math.round(p.gate.x + v * (gateWidth(p.gate.lanes) / 2 + 40));
              p.back = +v ? { x, z: Math.round(G.gate.fence - 200) } : undefined;
            }),
        ),
        G.wing &&
          number(t("Desde el centro (m)"), plan.back.x, [-G.half, G.half], (p, x) => {
            p.back = { ...p.back, x };
          }),
        G.wing &&
          number(
            t("Su fondo (m)"),
            -plan.back.z,
            [10 - G.gate.fence, drawLimits.depth[1]],
            (p, v) => (p.back = { ...p.back, z: -v }),
            10,
          ),
      ),
      filler(),
      heading(t("Máquinas")),
      grid(
        select(
          t("Del muelle al patio"),
          plan.carrier?.type ?? (plan.double ? "2" : "1"),
          [
            ["1", t("Camión, un remolque")],
            ["2", t("Camión, dos remolques")],
            ...carriers.map((c) => [c, carrierNames[c]]),
          ],
          (v) =>
            change((p) => {
              p.double = v === "2";
              p.carrier = makers[v] && { type: v, maker: makers[v][0] };
            }),
          !plan.carrier,
        ),
        plan.carrier &&
          select(
            t("Fabricante"),
            plan.carrier.maker,
            makers[plan.carrier.type].map((m) => [m, makerNames[m]]),
            (maker) => change((p) => (p.carrier = { ...p.carrier, maker })),
          ),
        crane(t("Grúas de muelle"), plan.sts?.maker, makers.sts, (p, maker) => {
          p.sts = { ...p.sts, maker };
        }),
        check(t("STS sin cabina, con control remoto de ABB"), !!plan.sts?.remote, (p, v) => {
          p.sts = { ...p.sts, remote: v };
        }),
        colour(t("Color de las grúas de muelle"), "sts"),
        colour(t("Color de las grúas de patio"), "yard"),
        number(t("Cola por grúa"), plan.queue, limits.queue, (p, v) => (p.queue = v)),
        check(t("Admitir dúo tráiler de calle"), !!plan.duo, (p, v) => (p.duo = v)),
      ),
      el("p", { id: "trucksInfo", role: "status" }),
      heading(t("Superficies")),
      totals(),
    ],
    // A stretch of the quay. Its changes go through reform(), because the yard follows them.
    front() {
      const q = item(),
        { index } = picked,
        // Half a turn is the same to both sides.
        dir = q.dir === -2 ? 2 : q.dir,
        turns = [
          [0, t("A lo largo")],
          [1, t("Hacia tierra")],
          [-1, t("Hacia el agua")],
          [2, t("Hacia atrás")],
        ];
      // Changes this stretch in the chain. `whole` is for the changes that need new ships.
      const own = (fn, whole) => reform((front) => void fn(front[index]), whole),
        // A quay cannot turn back over itself nor leave through the sides.
        may = ([way]) =>
          way === dir || possible((front) => void Object.assign(front[index], { dir: way }));
      // Puts a new stretch in the chain and picks it, unless the quay cannot take it. It goes the first
      // of some ways that is possible.
      const add = (at, ways) => {
        const one = (dir) => (front) => void front.splice(at, 0, { length: 300, dir, berth: true }),
          way = ways.find((dir) => possible(one(dir))) ?? ways[0];
        if (reform(one(way), true)) pick("front", at);
      };
      // A dock 300 m deep and some 170 m wide between two halves of the stretch. Both keep `was`, with
      // which reshape() leaves each ship on its half. Only the first one keeps the name, which cannot
      // be repeated.
      const dock = (front) => {
        const one = front[index],
          side = Math.round((q.length - 170) / 20) * 10,
          wall = (by) => {
            const dir = q.dir + by;
            return { length: 300, dir: Math.abs(dir) > 2 ? dir - 4 * by : dir, berth: true };
          };
        front.splice(
          index,
          1,
          { ...one, length: side },
          wall(1),
          { length: q.length - 2 * side, dir: q.dir, berth: false },
          wall(-1),
          { ...one, length: side, name: undefined },
        );
      };
      const name = el("input", {
        type: "text",
        maxLength: 20,
        value: plan.front?.[index].name ?? "",
        placeholder: phrase(q.name),
      });
      // Without a name it goes by its order again: Muelle 1, Muelle 2…
      name.onchange = ({ target }) =>
        own((s) => {
          s.name = target.value.trim() || undefined;
        });
      const ways = turns.filter(may);
      if (!turns.some(([way]) => way === dir)) ways.push([dir, t("En ángulo")]);
      return [
        q.berth ? phrase(q.name) : t("Tramo sin atraque"),
        grid(
          q.berth && label(t("Nombre"), name, true),
          number(t("Largo (m)"), q.length, frontLimits.length, (s, v) => (s.length = v), 10, own),
          number(
            t("Ángulo (°)"),
            90 * q.dir,
            [-180, 180],
            (s, v) => (s.dir = v / 90),
            "any",
            (fn) => own(fn, true),
          ),
          select(t("Dirección"), dir, ways, (v) => own((s) => (s.dir = +v), true), true),
          check(t("Atracan buques"), q.berth, (s, v) => (s.berth = v), own),
        ),
        el(
          "div",
          { className: "tabs" },
          button(t("Añadir antes"), () => add(index, [q.dir ? 0 : -1, -1, 1, 2])),
          button(t("Añadir después"), () => add(index + 1, [q.dir ? 0 : 1, 1, -1, 2])),
          q.length >= 330 &&
            possible(dock) &&
            button(t("Abrir una dársena"), () => reform(dock, true)),
        ),
      ];
    },
    // A gate. Its depth is that of the whole terminal, as in site(), and only the first one has the
    // offices and, if any, the exchange.
    gate() {
      const one = item() ?? plan.gate,
        others = plan.gates?.length ?? 0,
        first = one === plan.gate,
        // The same one in a copy of the plan
        own = (p) => (first ? p.gate : p.gates[picked.index]);
      return [
        others ? t("Puerta {n}", { n: first ? 1 : picked.index + 2 }) : t("Puerta"),
        grid(
          number(t("Carriles"), one.lanes, limits.lanes, (p, v) => (own(p).lanes = v)),
          number(t("Fondo (m)"), -G.gate.fence, drawLimits.depth, (p, v) => (p.gate.z = 62 - v)),
          number(t("Desde el centro (m)"), one.x, [-G.half, G.half], (p, v) => (own(p).x = v)),
          choice(
            t("Tipo"),
            tiles(
              t("Tipo"),
              (first ? gateTypes : otherTypes).map((v) => [v, t(gateNames[v]), gatePicture(v)]),
              one.type ?? "booths",
              (v) => change((p) => (own(p).type = v === "booths" ? undefined : v)),
            ),
            true,
          ),
          first &&
            select(
              t("Oficinas"),
              plan.offices ?? "",
              [["", t("Bloque clásico")], ...officeStyles.map((v) => [v, t(styleNames[v])])],
              (v) => change((p) => (p.offices = v || undefined)),
              true,
            ),
        ),
        ...itinerary(first ? 0 : picked.index + 1),
        others < drawLimits.gates &&
          el(
            "div",
            { className: "tabs" },
            button(t("Añadir otra puerta"), () => {
              const ok = change((p) => {
                if (!openGate(p)) throw Error(t("No queda sitio en la valla para otra puerta."));
              });
              if (ok) pick("gates", plan.gates.length - 1);
            }),
          ),
      ];
    },
    gates: () => sheets.gate(),
    // A pre-gate: where it looks, where it is and the gates whose trucks go through it
    pregates() {
      const one = item(),
        { index } = picked;
      return [
        t("Pre-gate {n}", { n: index + 1 }),
        aims(
          t("Sentido de los camiones"),
          [
            [-1, t("Hacia la izquierda"), arrows.left],
            [0, t("Hacia el muelle"), arrows.down],
            [1, t("Hacia la derecha"), arrows.right],
          ],
          one.turn ?? 0,
          (p, v) => (p.pregates[index].turn = v),
        ),
        grid(
          number(
            t("Hasta la valla (m)"),
            one.out,
            circuitLimits.out,
            mine((o, v) => (o.out = v)),
          ),
          number(
            t("Desde el centro (m)"),
            one.x,
            widthFor(G.outside),
            mine((o, v) => (o.x = v)),
          ),
        ),
        heading(t("Puertas que lo usan")),
        grid(
          ...entriesOf(plan).map((g, i) =>
            check(
              plan.gates ? t("Puerta {n}", { n: i + 1 }) : t("Puerta"),
              !!g.via?.includes(index),
              (p, v) => route(p, i, index, v),
            ),
          ),
        ),
      ];
    },
    // The tracks. Without room for them G.rail is null and there are no figures.
    rail() {
      const { rail } = plan;
      return [
        t("Vías de tren"),
        grid(
          number(t("Vías"), rail.tracks, [1, yardTracks], (p, v) => {
            // The stack and the lanes of a yard keep clear of the street.
            p.rail.z += insetOf(p.rail.tracks) - insetOf(v);
            p.rail.tracks = v;
          }),
          G.rail?.yard &&
            number(t("Grúas"), G.rail.yard.cranes, [1, yardCranes], (p, v) => (p.rail.cranes = v)),
          number(t("Hasta el muelle (m)"), -rail.z, inland, (p, v) => (p.rail.z = -v)),
          select(
            t("Lado"),
            rail.from === undefined ? rail.dir : 0,
            [
              [-1, t("Izquierda de la puerta")],
              [1, t("Derecha de la puerta")],
              G.rail && [0, t("Entre dos puntos")],
            ].filter(Boolean),
            (v) =>
              change((p) => {
                const { end, curve } = G.rail ?? {},
                  [from, to] = +v ? [] : [end, curve.x].map(Math.round);
                Object.assign(p.rail, { from, to, ...(+v && { dir: +v }) });
              }),
            true,
          ),
          ...(rail.from === undefined
            ? []
            : [
                [t("Topes, desde el centro (m)"), "from"],
                [t("Curva, desde el centro (m)"), "to"],
              ].map(([text, e]) =>
                number(text, rail[e], [-G.half, G.half], (p, v) => (p.rail[e] = v)),
              )),
        ),
        G.rail &&
          facts(
            [t("Largo de cada vía"), metres(Math.abs(G.rail.curve.x - G.rail.end))],
            [t("Vagones"), String(G.rail.wagons)],
            ...(G.rail.yard
              ? [[t("Largo del tren"), metres(G.rail.yard.part * G.rail.yard.cranes)]]
              : []),
          ),
      ];
    },
    // A street. The ones along the quay have z and no x.
    roads() {
      const r = item(),
        { flat, tilt } = tiltOf(r),
        [midX, midZ] = placeIn(r, (r.from + r.to) / 2);
      return [
        t("Calle"),
        aims(
          t("Sentido"),
          flat
            ? [
                [-1, t("Hacia la izquierda"), arrows.left],
                [undefined, t("En los dos sentidos"), arrows.across],
                [1, t("Hacia la derecha"), arrows.right],
              ]
            : [
                [-1, t("Hacia la valla"), arrows.up],
                [undefined, t("En los dos sentidos"), arrows.along],
                [1, t("Hacia el muelle"), arrows.down],
              ],
          r.flow,
          (p, v) => (p.roads[picked.index].flow = v),
        ),
        grid(
          number(
            t("Ancho (m)"),
            r.width,
            drawLimits.width,
            mine((o, v) => (o.width = v)),
          ),
          number(
            t("Largo (m)"),
            r.to - r.from,
            [20, drawLimits.quay[1]],
            mine((o, v) => (o.to = o.from + v)),
          ),
          flat
            ? number(t("Hasta el muelle (m)"), -midZ, inland, (p, v) =>
                moveStreet(p, picked.index, 0, -v - midZ, { step: 0 }),
              )
            : number(t("Desde el centro (m)"), midX, [-G.half, G.half], (p, v) =>
                moveStreet(p, picked.index, v - midX, 0, { step: 0 }),
              ),
          number(t("Ángulo (°)"), tilt, drawLimits.skew, mine(tiltStreet), 0.1),
        ),
        facts([t("Superficie"), area((r.to - r.from) * r.width)]),
      ];
    },
    // A block, with drawings where its measures are chosen. `dir` is the side of its truck lane, with
    // other names when the block is turned.
    blocks() {
      const b = item(),
        own = (p) => p.blocks[picked.index],
        halves = G.blocks.filter((o) => o.index === picked.index),
        racked = halves.flatMap((o) => o.bays.filter((_, i) => isCold(o, i))).length,
        extra = moreRows(b),
        looks = {
          ...{ ...b, extra, bays: halves.flatMap((o) => o.bays).length },
          color: plan.colours?.yard ?? ink.crane,
        },
        // Its two ends, as somebody sees them on the plan: the name of each one and the text for its buttons
        ends = b.turn
          ? [
              ["lo", t("Lado del muelle"), t("lado del muelle")],
              ["hi", t("Lado de tierra"), t("lado de tierra")],
            ]
          : [
              ["lo", t("Izquierda"), t("a la izquierda")],
              ["hi", t("Derecha"), t("a la derecha")],
            ],
        lanes = b.turn
          ? [
              [1, t("Izquierda"), lanePaths.left],
              [-1, t("Derecha"), lanePaths.right],
            ]
          : [
              [-1, t("Lado del muelle"), lanePaths.below],
              [1, t("Lado de la puerta"), lanePaths.above],
            ];
      // Writes what comes to an end, or how many bays of reefers it has, and takes the field away when
      // there is nothing left in it.
      const atEnd = (o, field, k, v) => {
        const both = { ...o[field], [k]: v || undefined };
        o[field] = both.lo || both.hi ? both : undefined;
      };
      const sheet = [
        t("Bloque"),
        grid(named(b)),
        drawing(
          "section",
          section({
            ...looks,
            sizes: [metres(blockDepth(b.rows)), `${(b.tiers * 2.6).toLocaleString(locale)} m`],
          }),
          ({ cell, lane }) =>
            cell
              ? change((p) => {
                  const [rows, tiers] = cell.split(" ").map(Number);
                  Object.assign(own(p), { rows: clamp(rows, drawLimits.rows), tiers });
                })
              : lane && change((p) => (own(p).dir = +lane)),
        ),
        figures(
          [
            `${halves.reduce((s, o) => s + capacity(o), 0).toLocaleString(locale, grouped)} TEU`,
            t("Capacidad"),
          ],
          [area(b.w * blockDepth(b.rows)), t("Superficie")],
          racked > 0 && [String(racked * (b.rows + moreCold(b)) * b.tiers), t("Tomas reefer")],
        ),
        grid(
          stepper(
            t("Filas"),
            b.rows + extra,
            drawLimits.rows.map((v) => v + extra),
            (o, v) => (o.rows = v - extra),
            { less: t("Una fila menos"), more: t("Una fila más") },
          ),
          stepper(t("Alturas"), b.tiers, drawLimits.tiers, (o, v) => (o.tiers = v), {
            less: t("Una altura menos"),
            more: t("Una altura más"),
          }),
          stepper(t("Largo (m)"), b.w, drawLimits.long, (o, v) => (o.w = v), {
            ...{ less: t("Una bahía menos"), more: t("Una bahía más"), by: bay, step: 0.5 },
          }),
          number(
            t("Ángulo (°)"),
            b.angle ?? 0,
            drawLimits.skew,
            mine((o, v) => (o.angle = v || undefined)),
            0.1,
          ),
          choice(
            t("Posición"),
            aims(
              t("Posición"),
              [
                [0, t("Paralelo al muelle"), blockPaths.along],
                [1, t("Perpendicular al muelle"), blockPaths.across],
              ],
              b.turn ?? 0,
              (p, v) => (own(p).turn = v),
            ),
          ),
          !b.transfer &&
            choice(
              t("Carril de camiones"),
              aims(t("Carril de camiones"), lanes, b.dir, (p, v) => (own(p).dir = v)),
              true,
            ),
        ),
        choice(
          t("Manejo"),
          tiles(
            t("Manejo"),
            modes.map((m) => [m, t(modeNames[m]), cranePicture(m, looks.color), modeNotes[m]]),
            b.mode,
            (v) => change((p) => handle(own(p), v)),
          ),
        ),
        choice(
          t("Contenido"),
          tiles(
            t("Contenido"),
            [
              ["", t("General"), cargoPicture()],
              ["reefer", t("Reefer"), cargoPicture("reefer")],
              ["imo", "IMO", cargoPicture("imo"), t(cargoNames.imo)],
            ],
            b.cargo ?? "",
            (v) => change((p) => stow(own(p), v)),
          ),
        ),
      ];
      // What each end has of its own
      if (!b.cargo || b.mode === "auto")
        sheet.push(
          choice(
            t("Extremos"),
            drawing("above", fromAbove(looks), ({ cold }) => {
              if (!cold) return;
              const [k, n] = cold.split(" ");
              // The last one of an end again takes it away.
              change((p) =>
                atEnd(own(p), "cold", k, +n === b.cold?.[k] ? n - 1 : Math.min(n, coldMost)),
              );
            }),
          ),
          el(
            "div",
            { className: "measures ends" },
            ...ends.map(([k, name, where]) =>
              el(
                "div",
                {},
                el("h5", { textContent: name }),
                b.mode === "auto" &&
                  aims(
                    t("Transferencia, {a}", { a: where }),
                    [
                      [undefined, t("Sin zona, {a}", { a: where }), comers.none],
                      ["trucks", t("Camiones de calle, {a}", { a: where }), comers.trucks],
                      [
                        "shuttle",
                        `${carrierNames[plan.carrier?.type ?? "shuttle"]}, ${where}`,
                        comers.shuttle,
                      ],
                    ],
                    b.transfer?.[k],
                    (p, v) => {
                      atEnd(own(p), "transfer", k, v);
                      if (v === "shuttle") withShuttles(p);
                    },
                  ),
                !b.cargo &&
                  stepper(
                    t("Filas de reefer"),
                    b.cold?.[k] ?? 0,
                    [0, coldMost],
                    (o, v) => atEnd(o, "cold", k, v),
                    {
                      less: t("Una fila de reefer menos, {a}", { a: where }),
                      more: t("Una fila de reefer más, {a}", { a: where }),
                    },
                  ),
              ),
            ),
          ),
        );
      sheet.push(
        choice(
          t("Fabricante de la grúa"),
          el(
            "div",
            { className: "stretches", role: "group", ariaLabel: t("Fabricante de la grúa") },
            ...[undefined, ...makersOf(b.mode)].map((m) =>
              button(m ? makerNames[m] : t("Sin marca"), () => change((p) => (own(p).maker = m)), {
                ariaPressed: String(m === b.maker),
              }),
            ),
          ),
        ),
      );
      return sheet;
    },
    // A zone. Only a building and what is stacked have a height to change.
    zones() {
      const z = item();
      return [
        t("Zona"),
        grid(
          named(z),
          select(
            t("Uso"),
            z.use,
            zoneUses.map((u) => [u, t(zoneNames[u])]),
            // Only a building has a style, and only a building and a car park choose their access.
            (v) =>
              change((p) =>
                Object.assign(p.zones[picked.index], {
                  ...{ use: v, style: undefined, access: undefined },
                }),
              ),
            true,
          ),
          z.use === "building" &&
            select(
              t("Formato"),
              z.style ?? "",
              [
                ["", t("Nave sencilla")],
                ...styleGroups.map(([title, list]) => [
                  t(title),
                  list.map((v) => [v, t(styleNames[v])]),
                ]),
              ],
              (v) => change((p) => (p.zones[picked.index].style = v || undefined)),
              true,
            ),
          ["building", "parking"].includes(z.use) &&
            select(
              t("Acceso"),
              z.access ?? "",
              [
                [
                  "",
                  `${t("Automático")}: ${t(accessNames[accessOf({ ...z, access: undefined })]).toLowerCase()}`,
                ],
                ...accesses.map((v) => [v, t(accessNames[v])]),
              ],
              (v) => change((p) => (p.zones[picked.index].access = v || undefined)),
              true,
            ),
          number(
            t("Ancho (m)"),
            z.w,
            drawLimits.zone,
            mine((o, v) => (o.w = v)),
            0.5,
          ),
          number(
            t("Fondo (m)"),
            z.d,
            drawLimits.zone,
            mine((o, v) => (o.d = v)),
            0.5,
          ),
          ["building", "empties", "reefer"].includes(z.use) &&
            number(
              t("Altura (m)"),
              z.h,
              drawLimits.height,
              mine((o, v) => (o.h = v)),
              0.5,
            ),
        ),
        facts([t("Superficie"), area(z.w * z.d)]),
      ];
    },
    // Several pieces. They change together if all of them are of the same kind.
    many() {
      const { list } = picked,
        of = (kind) => list.filter((o) => o.kind === kind),
        kinds = ["blocks", "zones", "roads"].filter((k) => of(k).length),
        ones = list.map((o) => plan[o.kind][o.index]),
        all = (fn) => (p, v) => {
          for (const o of list) fn(p[o.kind][o.index], v);
        },
        // The value that all of them share, or nothing
        alike = ([first, ...rest]) => (rest.every((v) => v === first) ? first : undefined),
        same = (k, usual) => alike(ones.map((o) => o[k] ?? usual)),
        // A list with one more option while they are not alike
        choice = (text, k, options, apply, usual) => {
          const now = same(k, usual);
          return select(
            text,
            now ?? "varied",
            [...(now === undefined ? [["varied", t("Distintos")]] : []), ...options],
            (v) => v !== "varied" && change((p) => all(apply)(p, v)),
            true,
          );
        },
        count = (text, k, range, step) =>
          number(
            text,
            same(k),
            range,
            all((o, v) => (o[k] = v)),
            step,
          );
      const fields = {
        blocks: () => [
          choice(
            t("Manejo"),
            "mode",
            modes.map((v) => [v, t(modeNames[v])]),
            handle,
          ),
          choice(
            t("Contenido"),
            "cargo",
            [["", t("General")], ...cargos.map((c) => [c, t(cargoNames[c])])],
            stow,
            "",
          ),
          count(t("Largo (m)"), "w", drawLimits.long, 0.5),
          // As many as all of them can have
          number(
            t("Filas"),
            alike(ones.map((o) => o.rows + moreRows(o))),
            [Math.max, Math.min].map((far, i) => drawLimits.rows[i] + far(...ones.map(moreRows))),
            all((o, v) => (o.rows = v - moreRows(o))),
          ),
          count(t("Alturas"), "tiers", drawLimits.tiers),
        ],
        zones: () => [
          count(t("Ancho (m)"), "w", drawLimits.zone, 0.5),
          count(t("Fondo (m)"), "d", drawLimits.zone, 0.5),
        ],
        roads: () => [count(t("Ancho (m)"), "width", drawLimits.width)],
      };
      return [
        t("{n} piezas", { n: list.length }),
        kinds.length > 1 &&
          el(
            "div",
            { className: "tabs" },
            // Only the ones of a kind
            ...kinds.map((k) =>
              button(
                `${{ blocks: t("Bloques"), zones: t("Zonas"), roads: t("Calles") }[k]} (${of(k).length})`,
                () => {
                  gather(of(k));
                  refresh();
                },
              ),
            ),
          ),
        ones.some((o) => o.name) &&
          el(
            "div",
            { className: "lineups", role: "group", ariaLabel: t("Alinear") },
            ...Object.entries(lineups).map(([way, [name, path]]) =>
              symbol(name, path, () => change((p) => lineUp(p, way))),
            ),
          ),
        kinds.length === 1 && grid(...fields[kinds[0]]()),
        facts(
          [
            t("Superficie"),
            area(
              list.reduce((s, { kind, index }) => {
                const [a, b, c, d] = boxFor[kind](plan[kind][index]);
                return s + (c - a) * (d - b);
              }, 0),
            ),
          ],
          of("blocks").length > 0 && [
            t("Capacidad"),
            `${G.blocks
              .filter((b) => isIn(list, { kind: "blocks", index: b.index }))
              .reduce((s, b) => s + capacity(b), 0)
              .toLocaleString(locale, grouped)} TEU`,
          ],
        ),
      ];
    },
    // A ship. `first` is the place of its first crane in G.cranes, for the numbers of the STS.
    ships() {
      const s = item(),
        first = G.cranes.findIndex((c) => c.ship.name === s.name);
      // Changes the ship, takes away the cranes that are too many for its length and throws if then
      // this ship, or any other one, does not fit on its quay.
      const valid = (fn) => (p, v) => {
        const o = p.ships[picked.index];
        fn(o, v);
        while (o.cranes.length > maxCranes(o.length, o.model)) o.cranes.pop();
        if (!fits(p)) throw Error(t("No cabe en el muelle con la separación mínima."));
      };
      // The same, but a fault is only shown, and the ships stay as they were.
      const attempt = (fn) => (p, v) => {
        const before = structuredClone(p.ships);
        try {
          valid(fn)(p, v);
        } catch (e) {
          p.ships = before;
          notice(e.message);
        }
      };
      return [
        t("Buque"),
        grid(
          named(s),
          plan.front &&
            select(
              t("Muelle"),
              s.quay,
              edges()
                .filter((q) => q.berth)
                .map((q) => [q.index, phrase(q.name)]),
              // To the free place nearest to the middle of the other quay. Without one, change()
              // puts the old quay back on the list.
              (v) => {
                const ship = moored(
                  { ...s, quay: +v },
                  plan.ships.filter((o) => o !== s),
                  edges()[v].length / 2,
                );
                if (!ship)
                  notice(t("{a} no cabe en {b}", { a: s.name, b: phrase(edges()[v].name) }));
                change((p) => {
                  if (ship) p.ships[picked.index] = ship;
                });
              },
              true,
            ),
          select(
            t("Modelo"),
            s.model ?? "none",
            Object.keys(models.ships).map((k) => [k, modelName.ships(k)]),
            // As long as usual, or as the shortest of its class, at the free place nearest to where
            // it was and without the cranes that are too many. Without a place it stays as it was.
            (v) => {
              const { model, ...bare } = s,
                { length: own, line = s.line } = models.ships[v],
                next = { ...bare, line, ...(own && { model: v }) };
              let ship;
              for (const length of own ? [own[1], own[0]] : [s.length])
                ship ??= moored(
                  { ...next, length, cranes: s.cranes.slice(0, maxCranes(length, next.model)) },
                  plan.ships.filter((o) => o !== s),
                  s.x,
                );
              if (!ship)
                notice(
                  t(
                    "No cabe en el muelle con la separación mínima. Alarga el muelle o quita un buque.",
                  ),
                );
              change((p) => {
                if (ship) p.ships[picked.index] = ship;
              });
            },
            true,
          ),
          number(
            t("Eslora (m)"),
            s.length,
            s.model ? [ships[s.model].length[0], ships[s.model].length[2]] : limits.shipLength,
            attempt((o, v) => (o.length = v)),
          ),
          number(
            t("Grúas STS"),
            s.cranes.length,
            [1, maxCranes(s.length, s.model)],
            attempt((o, v) => {
              while (o.cranes.length > v) o.cranes.pop();
              while (o.cranes.length < v)
                o.cranes.push({ on: true, loading: o.cranes.length % 2 === 1 });
            }),
          ),
          select(
            t("Naviera"),
            s.line,
            lines.map((name, i) => [i, name]),
            (v) => change((p) => (p.ships[picked.index].line = +v)),
            true,
          ),
          ...s.cranes.map((c, k) =>
            check(
              t("STS {n} trabaja", { n: first + k + 1 }),
              c.on,
              (p, v) => (p.ships[picked.index].cranes[k].on = v),
            ),
          ),
        ),
      ];
    },
  };
  // What to say if the plan has fewer gates or pre-gates than one that there was, in a list
  const shut = ({ gates, pregates }) => [
    ...(gates?.length > (plan.gates?.length ?? 0)
      ? [t("Las puertas que no caben se han quitado.")]
      : []),
    ...(pregates?.length > (plan.pregates?.length ?? 0)
      ? [t("Los pre-gates que no caben se han quitado.")]
      : []),
  ];
  // Says which zones of a plan that there was, and whether any of its gates, are not in this one
  function lost(was) {
    const gone = was.zones.filter((z) => !plan.zones.some((o) => o.name === z.name)),
      list = gone.map((z) => z.name).join(", "),
      said = [
        ...(list ? [t("También se han quitado las zonas: {list}.", { list })] : []),
        ...shut(was),
      ];
    if (said.length) notice(said.join(" "));
  }
  // Fields to lay the yard again from the rows and, without a chain of quays, the columns. The
  // zones that there were go away, and the gate and the tracks move with the new streets.
  function filler() {
    const behind = [0, 99],
      [min, max] = plan.front ? behind : limits.bands,
      rows = el("input", { type: "number", min, max, value: 6 }),
      best = bestColumns({ quay: plan.quay, road: Math.min(17, plan.road), cols: [1] }),
      cols = el("input", { type: "number", min: 1, max: 7, value: best });
    return el(
      "details",
      {},
      el("summary", { textContent: t("Rellenar el patio") }),
      plan.front
        ? grid(label(t("Filas detrás de los muelles"), rows))
        : grid(label(t("Filas de bloques"), rows), label(t("Columnas"), cols)),
      button(t("Sustituir calles y bloques"), ({ target }) => {
        // Streets and blocks are laid again from scratch. The numbers come from the fields on the
        // page, which after merge() may not be the ones made above.
        const [rows, cols] = target.closest("details").querySelectorAll("input");
        const was = plan;
        if (plan.front) {
          const { rail } = plan,
            made = layYard(plan.front, {
              road: Math.min(17, Math.round(plan.road)),
              bands: rows.value === "" ? 4 : clamp(Math.round(+rows.value), behind),
              lanes: plan.gate.lanes,
              tracks: rail.tracks,
            });
          Object.assign(made.rail, { cranes: rail.cranes });
          change((q) => {
            const { gates, pregates, ...now } = sameGate({ ...q, ...made });
            Object.assign(q, now, { gates, pregates });
            checkShape(q);
          });
          lost(was);
          frame();
          return paint();
        }
        const p = preset();
        Object.assign(p, {
          quay: plan.quay,
          road: Math.min(17, Math.round(plan.road)),
          bands: clamp(Math.round(+rows.value) || 6, limits.bands),
          cols: Array(clamp(Math.round(+cols.value) || best, limits.cols)).fill(1),
          gate: { x: 0, lanes: plan.gate.lanes },
          side: plan.side > 0,
          rail: plan.rail.tracks,
          ships: structuredClone(plan.ships),
          blocks: [], // repair() makes them all
        });
        const { gates, pregates, ...made } = sameGate(draw(repair(p)));
        change((q) => {
          Object.assign(q, made, {
            ...{ gates, pregates },
            queue: plan.queue,
            double: !!plan.double,
            duo: !!plan.duo,
            rail: { ...q.rail, ...made.rail },
          });
          checkShape(q);
        });
        lost(was);
        frame();
        paint();
      }),
    );
  }
  // Table of surfaces, each thing with its colour on the plan, and what is left before the total
  function totals() {
    const s = surfaces(G),
      // `value` in square metres. `extra` is the text of the middle column.
      row = (color, name, value, extra = "") =>
        el(
          "tr",
          {},
          el("th", { scope: "row" }, el("i", { style: `background:${color}` }), name),
          el("td", { textContent: extra }),
          el("td", { textContent: area(value) }),
        );
    let used = s.roads;
    const rows = [row(ink.road, t("Calles"), s.roads)];
    for (const m of modes) {
      const { count, area: size, teu } = s.blocks[m];
      if (!count) continue;
      used += size;
      rows.push(
        row(
          modeInk[m],
          `${t(modeNames[m])} (${count})`,
          size,
          `${teu.toLocaleString(locale, grouped)} TEU`,
        ),
      );
    }
    for (const u of zoneUses) {
      const { count, area: size } = s.zones[u];
      if (!count) continue;
      used += size;
      rows.push(row(zoneInk[u], `${t(zoneNames[u])} (${count})`, size));
    }
    if (s.track) rows.push(row(ink.rail, t("Vías"), 5 * s.track, metres(s.track)));
    rows.push(row(ink.yard, t("Muelle, puerta y libre"), s.total - used - 5 * s.track));
    const total = row(
      "transparent",
      t("Total"),
      s.total,
      `${(s.total / 1e4).toLocaleString(locale, { maximumFractionDigits: 1 })} ha`,
    );
    total.className = "total";
    return el("table", { className: "areas" }, el("tbody", {}, ...rows, total));
  }
  // Says one of the faults on a corner of the plan, first the ones that keep it from being applied
  function tell() {
    const now = faults[Math.max(0, told)];
    chip.hidden = !now;
    if (!now) return;
    chip.className = now.stop ? "stop" : "";
    chip.textContent = now.text;
    if (faults.length > 1)
      chip.append(el("span", { textContent: `${Math.max(0, told) + 1}/${faults.length}` }));
  }
  // It picks the piece of the fault that it says and, pressed again, that of the next one.
  chip.onclick = () => {
    const next = (told + 1) % faults.length,
      f = faults[next];
    choose("select"); // the panel of a new zone would stay in the way
    told = next;
    reveal(f);
    pick(plan[f.kind] || ["gate", "front"].includes(f.kind) ? f.kind : "site", f.index);
  };
  let thinking = 0;
  // Finds out what becomes of the trucks, and tells it on the panel and with the faults. It may take
  // seconds, so it goes a bit at a time, while nobody is drawing and only when there is something to tell.
  function tellTrucks() {
    const info = $("#trucksInfo"),
      { double, duo, carrier, gates } = plan,
      asked = plan,
      // On the panel, or on the way of a block when there is more than one gate
      shown = (info && (double || duo || carrier)) || (gates && picked.kind === "blocks");
    if (info && trucks.plan === plan) info.textContent = trucks.text;
    if (trucks.plan === plan || !(doubtful() || shown)) return;
    trucks = { plan, list: [], text: "", stations: [] };
    const steps = reckon();
    // It leaves half of each frame to the page.
    const go = () => {
      if (asked !== plan) trucks = {};
      else if (drag) thinking = setTimeout(go, 300);
      else {
        const end = performance.now() + 8;
        while (performance.now() < end) if (steps.next().done) return;
        thinking = setTimeout(go);
      }
    };
    clearTimeout(thinking);
    thinking = setTimeout(go, 300);
  }
  // Whether something may stay without trucks: only with a street of one way, or an exchange with pre-gates
  const doubtful = () =>
    plan.roads.some((r) => r.flow) || (plan.gate.type === "exchange" && !!plan.pregates);
  // The steps of tellTrucks(). dispatch() changes its terminal, so it has one of its own.
  function* reckon() {
    const add = (list) => {
      if (!list.length) return;
      trucks.list = trucks.list.concat(list);
      faults = flaws.concat(trucks.list);
      refresh(document.activeElement);
    };
    add(yield* stranding(G));
    const site = terminal(plan),
      traffic = yield* dispatching(site);
    trucks.text = [...carrierNotes(site, traffic), ...doubleNotes(site, traffic)].join(" ");
    trucks.stations = traffic.stations;
    if (doubtful()) add(stalled(site, traffic, yield* exchanging(site, traffic)));
    tellTrucks();
    paint();
  }
  // What is already on the panel changes in its place: a new field would lose the focus, and a
  // new button the click that is half done. That is why the handlers of the panel read `target`.
  // The field where someone may be `typing` keeps its text.
  function merge(old, now, typing) {
    const was = [...old.childNodes],
      next = [...now.childNodes];
    for (const [i, b] of next.entries()) {
      const a = was[i];
      if (!a) old.append(b);
      else if (a.nodeName !== b.nodeName || a.type !== b.type) a.replaceWith(b);
      else if (b.nodeType === 3) a.data = b.data;
      else {
        const own = ["value", "checked", "onclick", "onchange"].map((k) => [k, b[k]]);
        merge(a, b, typing);
        for (const { name } of [...a.attributes])
          if (name !== "open" && !b.hasAttribute(name)) a.removeAttribute(name);
        for (const { name, value } of b.attributes) a.setAttribute(name, value);
        for (const [k, v] of own) if (v !== undefined && !(k === "value" && a === typing)) a[k] = v;
      }
    }
    for (const a of was.slice(next.length)) a.remove();
  }
  // The models of a kind of piece with their pictures, to choose the one of the next pieces
  const portraits = new Map();
  function shelf(kind) {
    const draw = (k) => {
      const one = { name: k, dir: -1, turn: 0, ...models[kind][k] };
      if (kind !== "ships") return portrait(kind, one, 132, 84);
      const { length: [, length] = [0, 220], line } = one;
      return silhouette({ length, line, ...(ships[k] && { model: k }) }, 270, 36);
    };
    const image = (k) => {
      const key = `${kind} ${k}`;
      if (!portraits.has(key)) portraits.set(key, draw(k));
      return portraits.get(key);
    };
    return el(
      "div",
      {
        className: kind === "ships" ? "models long" : "models",
        role: "group",
        ariaLabel: t("Modelo"),
      },
      ...(kind === "zones" ? zoneShelf : [["", Object.keys(models[kind])]]).flatMap(
        ([title, list]) => [
          title && el("h4", { textContent: t(title) }),
          ...list.map((k) =>
            el(
              "button",
              {
                type: "button",
                ariaPressed: String(chosen[kind] === k),
                onclick: () => {
                  chosen[kind] = k;
                  refresh();
                },
              },
              el("img", { src: image(k), alt: "" }),
              modelName[kind](k),
            ),
          ),
        ],
      ),
    );
  }
  // Lays the street that a fault asks for, if there is room
  function mend(fault) {
    if (full("roads")) return;
    const next = mended(plan, fault);
    if (next) change((p) => Object.assign(p, next));
    else notice(t("Ahí no cabe una calle. Aparta lo que está en medio."));
  }
  // To call after a change in the plan, in what is picked or in the tool, though not at each step
  // of a drag. It updates the panel, the drawing that the browser keeps and the canvas.
  function refresh(typing) {
    if (picked.kind === "rail" && !plan.rail.tracks) picked = { kind: "site" };
    const listed = ["front", "gates", "pregates"].includes(picked.kind);
    if ((listed || Array.isArray(plan[picked.kind])) && !item()) picked = { kind: "site" };
    if (picked.list?.some((o) => !plan[o.kind][o.index])) picked = { kind: "site" };
    hover = null;
    const [title, ...rest] = models[tool]
      ? [
          { blocks: t("Bloque nuevo"), zones: t("Zona nueva"), ships: t("Buque nuevo") }[tool],
          shelf(tool),
        ]
      : sheets[picked.kind]();
    const own = ["blocks", "zones", "many"].includes(picked.kind),
      wrong = faults.filter(
        (f) => !models[tool] && f.kind === picked.kind && f.index === picked.index,
      ),
      inside = panel.contains(document.activeElement);
    merge(
      panel,
      el(
        "div",
        {},
        picked.kind === "site"
          ? el("h3", { textContent: title })
          : el(
              "div",
              { className: "row" },
              el("h3", { textContent: title }),
              button(loose === picked ? t("Listo") : t("Mover"), release, { className: "primary" }),
            ),
        ...rest,
        picked.kind !== "site" &&
          (picked.kind !== "gate" || plan.gates) &&
          el(
            "div",
            { className: "tabs" },
            own && button(t("Duplicar"), copy),
            (picked.kind !== "front" || edges().length > 1) && button(t("Quitar"), remove),
          ),
        // What is wrong goes last, always in sight: over the fields it would push them away from under
        // the pointer.
        wrong.length &&
          el(
            "div",
            { className: "faults" },
            ...wrong.map((f) =>
              el(
                "div",
                { className: f.stop ? "wrong stop" : "wrong" },
                el("p", { textContent: f.text }),
                f.mend && button(t("Poner la calle que falta"), () => mend(f)),
              ),
            ),
          ),
      ),
      typing,
    );
    tell();
    const now = JSON.stringify(plan);
    keep(now !== asApplied && now);
    $("#undoPlan").disabled = !done.length;
    $("#redoPlan").disabled = !undone.length;
    $("#save").disabled = faults.some((f) => f.stop);
    // When the button that was pressed goes away or turns off, the keys still have to work.
    const active = document.activeElement;
    if (active?.disabled || (inside && !panel.contains(active)))
      canvas.focus({ preventScroll: true });
    tellTrucks();
    paint();
  }

  // ---- Open, save and apply
  // Takes another plan, measured or drawn, as one more step to undo. It does not check it: that is
  // for openDrawing() or validate().
  function load(next) {
    const before = plan;
    set(structuredClone(draw(next)));
    remember(before);
    picked = { kind: "site" };
    frame();
    refresh();
  }
  // Back to the plan of the scene. Undo still brings the drawing back, until the page loads again.
  $("#dismiss").onclick = () => {
    if (!gallery.hidden) return browse(false);
    const drawn = plan;
    set(applied);
    remember(drawn);
    keep();
    asked = JSON.stringify(layout);
    picked = { kind: "site" };
    choose("select");
    close();
  };
  // The drawing as a file, even if it is not finished
  $("#exportPlan").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
    );
    a.download = "OpenTerminal-plano.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // Opens a drawing of 200 kB at most, finished or not. The same file can be chosen twice.
  $("#importPlan").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 200000) throw Error(t("Plano demasiado grande."));
      load(openDrawing(JSON.parse(await file.text())));
    } catch (err) {
      notice(err instanceof SyntaxError ? t("El archivo no es un JSON válido.") : err.message);
    }
  };
  // Keeps a finished plan in this browser, where it goes before the common one, and loads the page
  // with it. What is after the # goes away, because a plan there would win. The simulated movements
  // of the history begin at `ot3d.since`.
  $("#save").onclick = () => {
    try {
      const own = JSON.stringify(validate(plan));
      // With the common plan this computer keeps none, so it follows the changes of that one. But
      // the assistant takes from here the plan that is applied, and it may have another one waiting.
      if (!sessionStorage.getItem("ot3d.setup") && JSON.stringify(plan) === JSON.stringify(shared))
        for (const k of [key, "ot3d.since"]) localStorage.removeItem(k);
      else {
        localStorage.setItem(key, own);
        localStorage.setItem("ot3d.since", String(serverNow()));
      }
      localStorage.removeItem(oldKey);
      keep();
      history.replaceState(null, "", location.pathname + location.search);
      location.reload();
    } catch (err) {
      notice(err.message);
    }
  };
  addEventListener("resize", () => {
    if (view?.whole) frame();
    paint();
  });
  choose("select");
  // The plan of the assistant is only loaded if it is another one, to keep what is drawn on it. The
  // block or the zone called `name`, if there is one, is picked.
  return (next, name) => {
    const text = JSON.stringify(next) ?? asked;
    if (text !== asked) load(next);
    asked = text;
    view = goal = null;
    $("#planLean").setAttribute("aria-pressed", "false");
    for (const kind of name ? ["blocks", "zones"] : []) {
      const index = (plan[kind] ?? []).findIndex((o) => o.name.trim() === name);
      if (index >= 0) picked = { kind, index };
    }
    refresh();
  };
}
