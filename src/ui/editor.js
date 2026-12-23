// Drawing board of the terminal: streets, blocks, zones, ships, tracks and gate, each one
// drawn with the mouse or the finger and measured while it grows.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import {
  blockBox,
  blockDepth,
  boxOf,
  capacity,
  checkFront,
  checkShape,
  drawLimits,
  modes,
  problems,
  roadBox,
  rowsIn,
  surfaces,
  zoneUses,
} from "../model/drawing.js";
import { frontLimits, outline, widthOf } from "../model/front.js";
import {
  bestColumns,
  draw,
  fits,
  key,
  limits,
  maxCranes,
  oldKey,
  preset,
  repair,
  terminal,
  validate,
} from "../model/layout.js";
import { place as atFrame } from "../model/motion.js";
import { chained, compose, crew, mirror, reshape, settle, shapes, yard } from "../model/shapes.js";
import { lines } from "../model/sim.js";
import { dispatch, doubleNotes } from "../model/traffic.js";
import { drawPlan, ink, modeInk, zoneInk } from "./drawplan.js";

const clamp = (v, [min, max]) => Math.min(max, Math.max(min, v));
const round = (v, step = 1) => Math.round(v / step) * step;
export const modeNames = {
  manual: "Manual",
  remote: "Semiautomático",
  auto: "Automático",
};
export const zoneNames = {
  apron: "Explanada",
  empties: "Vacíos",
  building: "Edificio",
  parking: "Aparcamiento",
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
const setback = 9, // from the end of a block to the street, for the trucks to turn
  verge = 1; // from its side to the street

export function editor(layout, notice, close) {
  const $ = (s) => document.querySelector(s),
    canvas = $("#plan"),
    g = canvas.getContext("2d"),
    panel = $("#inspector");
  let plan = structuredClone(draw(layout)),
    G = terminal(plan),
    faults = problems(G),
    tool = "select",
    picked = { kind: "site" },
    zoneUse = "building",
    view = null, // { x, z, k }: corner in metres and pixels per metre
    drag = null,
    undone = [],
    done = [];
  const metres = (v) => `${round(v).toLocaleString(locale, grouped)} m`,
    area = (v) => `${round(v).toLocaleString(locale, grouped)} m²`;

  // ---- Changes. Every one works on a copy and can be undone.
  function set(next) {
    plan = next;
    G = terminal(plan);
    faults = problems(G);
  }
  function edit(fn, log = true) {
    const next = structuredClone(plan),
      before = plan;
    try {
      fn(next);
      set(next);
    } catch (e) {
      set(before);
      notice(e.message);
      return false;
    }
    if (log) {
      done.push(before);
      if (done.length > 100) done.shift();
      undone = [];
    }
    return true;
  }
  function change(fn) {
    const ok = edit(fn);
    refresh();
    return ok;
  }
  function step(from, to) {
    if (!from.length) return;
    to.push(plan);
    set(from.pop());
    if (picked.index >= (plan[picked.kind]?.length ?? Infinity)) picked = { kind: "site" };
    refresh();
  }
  const undo = () => step(done, undone),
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
  const item = () =>
    picked.kind === "front" ? edges()[picked.index] : plan[picked.kind]?.[picked.index];
  // A change in the shape of the quay
  const bend = (fn) => (p) => {
    Object.assign(p, chained(p));
    const fresh = reshape(p, fn);
    checkFront(p);
    return fresh;
  };
  // and what follows it: the yard, laid again if it is in the way, and the ships of the
  // stretches that are new.
  function reform(fn, whole) {
    let laid = false;
    const ok = change((p) => {
      const fresh = bend(fn)(p);
      laid = settle(p);
      if (whole) crew(p, fresh);
      if (!p.ships.length) throw Error(t("Hace falta al menos un buque."));
      checkShape(p);
    });
    if (ok && laid) notice(t("Las calles y los bloques se han rehecho para este muelle."));
    return ok;
  }
  function pick(kind, index) {
    picked = { kind, index };
    refresh();
  }
  const freeName = (base) => {
    const used = new Set(
      [...plan.ships, ...plan.blocks, ...plan.zones].map((v) => v.name.trim().toUpperCase()),
    );
    let n = 1;
    while (used.has(`${base}${n}`.toUpperCase())) n++;
    return `${base}${n}`;
  };
  function remove() {
    const { kind, index } = picked;
    if (kind === "rail") {
      picked = { kind: "site" };
      return change((p) => (p.rail.tracks = 0));
    }
    if (!item()) return;
    if (kind === "front") return reform((front) => void front.splice(index, 1), true);
    if (kind === "ships" && plan.ships.length === 1)
      return notice(t("Hace falta al menos un buque."));
    picked = { kind: "site" };
    change((p) => p[kind].splice(index, 1));
  }
  function copy() {
    const { kind } = picked;
    if (kind !== "blocks" && kind !== "zones") return;
    const one = structuredClone(item()),
      box = boxes[kind](one);
    one.name = freeName(kind === "blocks" ? "B" : `${t(zoneNames[one.use])} `);
    // The nearest free place, better if it brings no new warning, such as a block without a street
    const { x, z } = one,
      [w, h] = [box[2] - box[0], box[3] - box[1]],
      stops = (list) => list.filter((f) => f.stop).length,
      spots = [];
    // Side by side, or across a street
    const steps = (size, room) =>
      [-4, -3, -2, -1, 0, 1, 2, 3, 4].flatMap((i) => [i * size, i * (size + plan.road + 2 * room)]);
    const ends = kind === "blocks" && (one.turn ? "z" : "x");
    for (const dx of steps(w, ends === "x" ? setback : verge))
      for (const dz of steps(h, ends === "z" ? setback : verge)) if (dx || dz) spots.push([dx, dz]);
    spots.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    let spot;
    for (const [dx, dz] of spots) {
      const q = structuredClone(plan);
      q[kind].push({ ...one, x: x + dx, z: z + dz });
      const now = problems(terminal(q));
      if (stops(now) > stops(faults)) continue;
      const clean = now.length <= faults.length;
      if (clean || !spot) spot = [x + dx, z + dz];
      if (clean) break;
    }
    if (!spot) return notice(t("No hay sitio libre para otra copia."));
    [one.x, one.z] = spot;
    change((p) => p[kind].push(one));
    pick(kind, plan[kind].length - 1);
  }

  // ---- View
  const boxes = { blocks: blockBox, zones: boxOf };
  const size = () => [canvas.clientWidth || 720, canvas.clientHeight || 480];
  function frame() {
    const [w, h] = size(),
      left = -G.half - (plan.front?.[0].dir ? 120 : 60),
      right = G.half + (G.side || plan.front?.at(-1).dir ? 120 : 40),
      top = G.gate.fence - 40,
      bottom = 92,
      k = Math.min(w / (right - left), h / (bottom - top));
    view = {
      k,
      x: (left + right) / 2 - w / k / 2,
      z: (top + bottom) / 2 - h / k / 2,
    };
  }
  function zoom(factor, sx, sy) {
    const [w, h] = size(),
      cx = sx ?? w / 2,
      cy = sy ?? h / 2,
      k = clamp(view.k * factor, [0.2, 12]);
    view.x += cx / view.k - cx / k;
    view.z += cy / view.k - cy / k;
    view.k = k;
    paint();
  }
  const handles = () => {
    const one = item();
    if (!one) return [];
    if (picked.kind === "roads")
      return one.x === undefined
        ? [
            ["from", one.from, one.z],
            ["to", one.to, one.z],
          ]
        : [
            ["from", one.x, one.from],
            ["to", one.x, one.to],
          ];
    if (picked.kind === "front")
      return [0, one.length].map((u, i) => {
        const { x, z } = atFrame(one.frame, u, 0);
        return [i ? "end" : "start", x, z];
      });
    if (!boxes[picked.kind]) return [];
    const [a, b, c, d] = boxes[picked.kind](one),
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
    ];
  };
  function paint() {
    if ($("#editor").hidden) return;
    const ratio = Math.min(2, devicePixelRatio || 1),
      [w, h] = size();
    if (!view) frame();
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const k = view.k * ratio,
      px = 1 / view.k;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = ink.water;
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, -view.x * k, -view.z * k);
    const stretch = picked.kind === "front" && item();
    drawPlan(g, G, { px, selected: { ...picked, stretch }, faults, land: 400 });
    // Grid of 10 m, when it can be seen
    if (view.k > 3) {
      g.strokeStyle = "#142d4018";
      g.lineWidth = px;
      g.beginPath();
      for (let x = Math.ceil(view.x / 10) * 10; x < view.x + w * px; x += 10) {
        g.moveTo(x, view.z);
        g.lineTo(x, view.z + h * px);
      }
      for (let z = Math.ceil(view.z / 10) * 10; z < view.z + h * px; z += 10) {
        g.moveTo(view.x, z);
        g.lineTo(view.x + w * px, z);
      }
      g.stroke();
    }
    const tab = (text, x, z) => {
      g.font = `600 ${13 * px}px Archivo, Arial, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      const wide = g.measureText(text).width + 14 * px;
      g.fillStyle = ink.text;
      g.beginPath();
      g.roundRect(x - wide / 2, z - 12 * px, wide, 24 * px, 6 * px);
      g.fill();
      g.fillStyle = "#fff";
      g.fillText(text, x, z + px);
    };
    const said = drag?.piece ?? (drag && item());
    if (drag?.piece) {
      const [a, b, c, d] = drag.box;
      g.fillStyle = "#a01c6830";
      g.strokeStyle = ink.mark;
      g.lineWidth = 2 * px;
      g.fillRect(a, b, c - a, d - b);
      g.strokeRect(a, b, c - a, d - b);
    }
    for (const [, x, z] of drag ? [] : handles()) {
      g.fillStyle = "#fff";
      g.strokeStyle = ink.mark;
      g.lineWidth = 2 * px;
      g.beginPath();
      g.rect(x - 4.5 * px, z - 4.5 * px, 9 * px, 9 * px);
      g.fill();
      g.stroke();
    }
    if (said && drag.said) {
      const [a, b, c] = drag.box;
      tab(drag.said, (a + c) / 2, Math.max(b - 20 * px, view.z + 16 * px));
    }
  }

  // ---- Measures while a piece grows, and where its edges catch
  const describe = {
    roads(r) {
      const long = r.to - r.from;
      return `${metres(long)} × ${metres(r.width)} = ${area(long * r.width)}`;
    },
    blocks(b) {
      const deep = blockDepth(b.rows);
      return `${metres(b.w)} × ${metres(deep)} = ${area(b.w * deep)} · ${capacity(b).toLocaleString(locale, grouped)} TEU`;
    },
    zones: (z) => `${metres(z.w)} × ${metres(z.d)} = ${area(z.w * z.d)}`,
    front: (q) => (q.berth ? `${phrase(q.name)}, ${metres(q.length)}` : metres(q.length)),
  };
  const boxFor = {
    ...boxes,
    front({ frame, length }) {
      const [a, b] = [0, length].map((u) => atFrame(frame, u, 0));
      return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)];
    },
    roads: (r) =>
      r.x === undefined
        ? [r.from, r.z - r.width / 2, r.to, r.z + r.width / 2]
        : [r.x - r.width / 2, r.from, r.x + r.width / 2, r.to],
  };
  const near = () => 9 / view.k;
  // The closest of `targets` to any of the `edges`, as the distance to move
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
  // distance to the streets, and any piece lines up with its neighbours.
  function guides(kind, skip, ends) {
    const out = [[], [], [], []],
      gap = (axis) => (kind === "zones" ? verge : axis === ends ? setback : verge);
    for (const r of [...G.roads.h, ...G.roads.v]) {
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
        if (k === kind && i === skip) continue;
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
    roads([x0, z0, x1, z1]) {
      const flat = Math.abs(x1 - x0) >= Math.abs(z1 - z0),
        others = flat ? G.roads.v : G.roads.h,
        catchAt = (u) =>
          round(
            u +
              pull(
                [u],
                others.map((r) => r.at),
              ),
          );
      const [from, to] = (flat ? [x0, x1] : [z0, z1]).map(catchAt).sort((a, b) => a - b),
        base = { from, to, width: plan.road };
      return flat ? { z: round(z0), ...base } : { x: round(x0), ...base };
    },
    blocks([x0, z0, x1, z1]) {
      const wide = Math.abs(x1 - x0),
        deep = Math.abs(z1 - z0),
        turn = deep > wide ? 1 : 0,
        [lx, hx, lz, hz] = guides("blocks", -1, turn ? "z" : "x");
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
      return { x, z, w: long, rows, tiers: 5, dir: -1, turn, mode: "manual" };
    },
    zones([x0, z0, x1, z1]) {
      const [lx, hx, lz, hz] = guides("zones", -1);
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
      return { use: zoneUse, x, z, w, d: h, h: zoneUse === "apron" ? 3 : 12 };
    },
  };
  const least = { roads: 20, blocks: 12, zones: 6 };
  function place(kind, piece) {
    if (kind === "blocks") piece.name = freeName("B");
    if (kind === "zones") piece.name = freeName(`${t(zoneNames[piece.use])} `);
    edit((p) => p[kind].push(piece));
    choose("select");
    pick(kind, plan[kind].length - 1);
  }
  // The free place of a ship that is nearest to a point of its quay, with the other ones there
  function moored(ship, others, x) {
    if (others.length >= limits.ships[1]) return null;
    for (let away = 0; away < plan.quay + drawLimits.depth[1]; away += 5)
      for (const v of [x - away, x + away]) {
        const one = { ...ship, x: round(v) };
        if (fits({ ...plan, ships: [...others, one] })) return one;
      }
    return null;
  }
  function addShip({ x, z }) {
    if (plan.ships.length >= limits.ships[1])
      return notice(t("Caben {n} buques como mucho.", { n: limits.ships[1] }));
    const quay = plan.front && nearest(x, z);
    for (const length of [220, 160, 120]) {
      const ship = moored(
        {
          name: freeName(`${t("Buque")} `),
          length,
          line: plan.ships.length % 8,
          cranes: [{ on: true, loading: false }],
          ...(quay && { quay: quay.index }),
        },
        plan.ships,
        quay ? within(quay.frame, x, z).u : x,
      );
      if (!ship) continue;
      // In a narrow dock, a shorter one
      const next = problems(terminal({ ...plan, ships: [...plan.ships, ship] })),
        bad = (list) => list.filter((f) => f.stop && f.kind === "ships").length;
      if (bad(next) > bad(faults)) continue;
      change((p) => p.ships.push(ship));
      choose("select");
      return pick("ships", plan.ships.length - 1);
    }
    notice(t("No queda sitio para otro buque. Alarga el muelle o quita uno."));
  }
  function addRail(x, z) {
    const before = plan;
    edit((p) => {
      p.rail = { tracks: p.rail.tracks || 2, z: round(z), dir: x < G.gate.x ? -1 : 1 };
    });
    if (!G.rail) {
      set(before);
      done.pop();
      notice(t("Las vías no caben ahí. Prueba más cerca de la puerta o en el otro lado."));
      return refresh();
    }
    choose("select");
    pick("rail");
  }

  // ---- Pointer
  const spot = (e) => {
    const r = canvas.getBoundingClientRect(),
      sx = e.clientX - r.left,
      sy = e.clientY - r.top;
    return { sx, sy, x: view.x + sx / view.k, z: view.z + sy / view.k };
  };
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
  const craneAt = (ship, u) => G.cranes.some((c) => c.ship === ship && Math.abs(c.x - u) < 11);
  const nearest = (x, z) =>
    edges()
      .filter((q) => q.berth)
      .sort((a, b) => away(a, x, z) - away(b, x, z))[0];
  function find(x, z) {
    const berth = G.berths.find((s) => {
      const { u, v } = within(s.frame, x, z);
      return v > 4 && v < 48 ? u >= s.stern && u <= s.bow : v > -22 && v <= 4 && craneAt(s, u);
    });
    const ship = plan.ships.findIndex((s) => s.name === berth?.name);
    if (ship >= 0) return { kind: "ships", index: ship };
    const edge = edges().find((q) => {
      const { u, v } = within(q.frame, x, z);
      return u >= 0 && u <= q.length && v > -20 && v < Math.max(4, 8 / view.k);
    });
    if (edge) return { kind: "front", index: edge.index };
    const { gate, rail } = G;
    if (Math.abs(x - gate.x) < gate.width / 2 && Math.abs(z - gate.portal) < 30)
      return { kind: "gate" };
    for (const kind of ["blocks", "zones"])
      for (let i = plan[kind].length - 1; i >= 0; i--)
        if (inside(boxes[kind](plan[kind][i]), x, z)) return { kind, index: i };
    if (rail && z < rail.trackZ[0] + 6 && z > rail.bottom - 6) {
      const [a, b] = [rail.end, rail.curve.x].sort((p, q) => p - q);
      if (x > a && x < b) return { kind: "rail" };
    }
    const by = Math.max(0, 5 / view.k);
    const i = plan.roads.findIndex((r) => inside(boxFor.roads(r), x, z, by));
    return i >= 0 ? { kind: "roads", index: i } : null;
  }
  const fingers = new Map();
  canvas.onpointerdown = (e) => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(e.pointerId);
    const p = spot(e);
    fingers.set(e.pointerId, p);
    if (fingers.size === 2) {
      // Two fingers move and zoom the plan, whatever was being drawn.
      if (drag?.before) set(drag.before);
      drag = { type: "pinch" };
      return paint();
    }
    if (e.button === 1 || e.button === 2) {
      drag = { type: "pan", p };
      return;
    }
    if (tool === "ships") return addShip(p);
    if (tool === "rail") return addRail(p.x, p.z);
    if (tool !== "select") {
      let { x, z } = p;
      if (tool === "roads") {
        // It starts on the street that is under the pointer.
        x += pull(
          [x],
          G.roads.v.map((r) => r.at),
        );
        z += pull(
          [z],
          G.roads.h.map((r) => r.at),
        );
      }
      drag = { type: "new", kind: tool, x, z };
      return;
    }
    const grip = handles().find(
      ([, x, z]) =>
        Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) * view.k <
        (e.pointerType === "touch" ? 18 : 9),
    );
    if (grip) {
      drag = { type: "size", grip: grip[0], p, before: plan, view };
      return;
    }
    const hit = find(p.x, p.z);
    if (!hit) {
      picked = { kind: "site" };
      refresh();
      drag = { type: "pan", p };
      return;
    }
    picked = hit;
    refresh();
    // A quay only moves by its ends.
    drag = hit.kind === "front" ? { type: "pan", p } : { type: "move", p, before: plan };
  };
  canvas.onpointermove = (e) => {
    const p = spot(e);
    if (fingers.has(e.pointerId)) {
      const [first, second] = [...fingers.values()];
      if (drag?.type === "pinch" && second) {
        const span = () => {
          const [a, b] = [...fingers.values()];
          return [Math.hypot(a.sx - b.sx, a.sy - b.sy), (a.sx + b.sx) / 2, (a.sy + b.sy) / 2];
        };
        const [was, x0, y0] = span();
        fingers.set(e.pointerId, p);
        const [now, x1, y1] = span();
        view.x -= (x1 - x0) / view.k;
        view.z -= (y1 - y0) / view.k;
        return zoom(now / Math.max(1, was), x1, y1);
      }
      if (first) fingers.set(e.pointerId, p);
    }
    if (!drag) {
      const grip =
        tool === "select" &&
        handles().find(([, x, z]) => Math.max(Math.abs(x - p.x), Math.abs(z - p.z)) * view.k < 9);
      canvas.style.cursor =
        tool !== "select"
          ? "crosshair"
          : grip
            ? ({
                n: "ns",
                s: "ns",
                e: "ew",
                w: "ew",
                nw: "nwse",
                se: "nwse",
                ne: "nesw",
                sw: "nesw",
              }[grip[0]]?.concat("-resize") ?? "move")
            : find(p.x, p.z)
              ? "move"
              : "grab";
      return;
    }
    if (drag.type === "pan") {
      view.x -= (p.sx - drag.p.sx) / view.k;
      view.z -= (p.sy - drag.p.sy) / view.k;
      drag.p = { ...drag.p, sx: p.sx, sy: p.sy };
      return paint();
    }
    if (drag.type === "new") {
      const { kind } = drag,
        grown = Math.max(Math.abs(p.x - drag.x), Math.abs(p.z - drag.z)) > least[kind];
      drag.piece = grown ? shape[kind]([drag.x, drag.z, p.x, p.z]) : null;
      if (drag.piece) {
        drag.box = boxFor[kind](drag.piece);
        drag.said = describe[kind](drag.piece);
      }
      return paint();
    }
    if (drag.type === "pinch") return;
    if (!drag.moved && Math.hypot(p.sx - drag.p.sx, p.sy - drag.p.sy) < 4) return;
    drag.moved = true;
    set(drag.before);
    if (picked.kind === "front") {
      if (drag.type === "size") stretch(p);
      return paint();
    }
    edit((q) => (drag.type === "size" ? resize : move)(q, p.x - drag.p.x, p.z - drag.p.z), false);
    const one = item();
    if (one && boxFor[picked.kind]) {
      drag.box = boxFor[picked.kind](one);
      drag.said = describe[picked.kind](one);
    }
    paint();
  };
  // The end of a stretch follows the pointer and the other one stays where it is on the screen.
  function stretch(p) {
    const { frame, length } = item(),
      end = drag.grip === "end",
      fixed = () => atFrame(item().frame, end ? 0 : item().length, 0),
      from = fixed(),
      [dx, dz] = [p.sx - drag.p.sx, p.sy - drag.p.sy].map((v) => v / view.k),
      along = dx * Math.cos(frame.angle) - dz * Math.sin(frame.angle);
    let to = clamp(round(length + (end ? along : -along), 10), frontLimits.length);
    // As far as the limits of the terminal let it
    const works = () => {
      const q = structuredClone(plan);
      try {
        bend((front) => void Object.assign(front[picked.index], { length: to }))(q);
        checkShape(q);
        set(q);
        return true;
      } catch {
        return false;
      }
    };
    while (Math.abs(to - length) >= 10 && !works()) to -= 10 * Math.sign(to - length);
    const now = fixed();
    view = { ...drag.view, x: drag.view.x + now.x - from.x, z: drag.view.z + now.z - from.z };
    drag.box = boxFor.front(item());
    drag.said = describe.front(item());
  }
  function move(q, dx, dz) {
    const { kind, index } = picked,
      one = q[kind]?.[index];
    if (kind === "gate") {
      q.gate.x = round(
        q.gate.x +
          dx +
          pull(
            [q.gate.x + dx],
            G.roads.v.map((r) => r.at),
          ),
      );
      q.gate.z = clamp(round(q.gate.z + dz), [62 - drawLimits.depth[1], 62 - drawLimits.depth[0]]);
    } else if (kind === "rail") q.rail.z = round(q.rail.z + dz);
    else if (kind === "ships") {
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
    } else if (kind === "roads") {
      if (one.x === undefined) {
        one.z = round(one.z + dz);
        [one.from, one.to] = [round(one.from + dx), round(one.to + dx)];
      } else {
        one.x = round(one.x + dx);
        [one.from, one.to] = [round(one.from + dz), round(one.to + dz)];
      }
    } else if (one) {
      const [a, b, c, d] = boxes[kind](one),
        [lx, hx, lz, hz] = guides(kind, index, one.turn ? "z" : "x");
      const sx = pull([a + dx], lx) || pull([c + dx], hx),
        sz = pull([b + dz], lz) || pull([d + dz], hz);
      one.x = sx ? one.x + dx + sx : round(one.x + dx);
      one.z = sz ? one.z + dz + sz : round(one.z + dz);
    }
  }
  function resize(q, dx, dz) {
    const { kind, index } = picked,
      one = q[kind][index],
      { grip } = drag;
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
    const [lx, hx, lz, hz] = guides(kind, index, one.turn ? "z" : "x");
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
  canvas.onpointerup = (e) => {
    fingers.delete(e.pointerId);
    const was = drag;
    if (was?.type === "pinch" && fingers.size) return;
    drag = null;
    if (was?.piece) return place(was.kind, was.piece);
    if (was?.moved) {
      done.push(was.before);
      undone = [];
      // The yard follows its quay once the stretch is let go.
      if (picked.kind === "front" && reform(() => {})) done.pop();
      refresh();
    } else paint();
  };
  canvas.onpointercancel = (e) => {
    fingers.delete(e.pointerId);
    if (drag?.before) set(drag.before);
    drag = null;
    refresh();
  };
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
  $("#editor").addEventListener("keydown", (e) => {
    if (e.target.matches("input, select")) return;
    const cmd = e.ctrlKey || e.metaKey,
      k = e.key.toLowerCase(),
      far = e.shiftKey ? 10 : 1,
      arrows = {
        arrowleft: [-far, 0],
        arrowright: [far, 0],
        arrowup: [0, -far],
        arrowdown: [0, far],
      };
    if (cmd && k === "z") e.shiftKey ? redo() : undo();
    else if (cmd && k === "y") redo();
    else if (cmd && k === "d") copy();
    else if (k === "delete" || k === "backspace") remove();
    else if (k === "escape" && (tool !== "select" || picked.kind !== "site")) {
      choose("select");
      pick("site");
    } else if (arrows[k] && picked.kind !== "site") change((q) => nudge(q, ...arrows[k]));
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // The arrow keys move by the metre, without catching on anything.
  function nudge(q, dx, dz) {
    const one = q[picked.kind]?.[picked.index];
    if (boxes[picked.kind]) {
      one.x += dx;
      one.z += dz;
    } else move(q, dx, dz);
  }

  // ---- Tools
  function choose(next) {
    const zoning = tool === "zones";
    tool = next;
    for (const b of document.querySelectorAll("[data-tool]"))
      b.setAttribute("aria-pressed", String(b.dataset.tool === tool));
    canvas.style.cursor = tool === "select" ? "grab" : "crosshair";
    $("#toolHint").textContent = {
      select: "",
      roads: t("Arrastra de un extremo a otro de la calle"),
      blocks: t("Arrastra la superficie del bloque"),
      zones: t("Arrastra la superficie de la zona"),
      ships: t("Pulsa en el muelle, donde atraca el buque"),
      rail: t("Pulsa donde va la primera vía"),
    }[tool];
    if (tool === "zones") pick("site");
    else if (zoning) refresh();
  }
  for (const b of document.querySelectorAll("[data-tool]"))
    b.onclick = () => choose(b.dataset.tool === tool ? "select" : b.dataset.tool);
  $("#undoPlan").onclick = undo;
  $("#redoPlan").onclick = redo;
  $("#planIn").onclick = () => zoom(1.3);
  $("#planOut").onclick = () => zoom(1 / 1.3);
  $("#planFit").onclick = () => {
    frame();
    paint();
  };

  // ---- Properties of what is selected
  const el = (tag, props = {}, ...kids) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...kids.filter(Boolean));
    return node;
  };
  const label = (text, control, wide) =>
    el("label", { className: wide ? "full" : "" }, el("span", { textContent: text }), control);
  function number(text, value, [min, max], apply, step = 1, commit = change) {
    const input = el("input", {
      type: "number",
      min,
      max,
      step,
      value: Math.round(value * 10) / 10,
    });
    input.onchange = () => {
      const v = Number(input.value);
      if (!input.value || !Number.isFinite(v)) return refresh();
      const ok = clamp(step >= 1 ? Math.round(v) : v, [min, max]);
      if (ok !== v) notice(t("Valor ajustado al límite de {n}.", { n: ok }));
      commit((p) => apply(p, ok));
    };
    return label(text, input);
  }
  function select(text, value, options, apply, wide) {
    const input = el("select");
    for (const [v, name] of options) input.add(new Option(name, v));
    input.value = value;
    input.onchange = () => apply(input.value);
    return label(text, input, wide);
  }
  function check(text, value, apply, commit = change) {
    const input = el("input", { type: "checkbox", checked: value });
    input.onchange = () => commit((p) => apply(p, input.checked));
    return el("label", { className: "full check" }, input, ` ${text}`);
  }
  function named(one) {
    const input = el("input", { type: "text", maxLength: 20, value: one.name });
    input.onchange = () => {
      const name = input.value.trim();
      if (name) change((p) => (p[picked.kind][picked.index].name = name));
      else refresh();
    };
    return label(t("Nombre en el TOS"), input, true);
  }
  const grid = (...kids) => el("div", { className: "measures" }, ...kids);
  const button = (text, onclick, props) =>
    el("button", { type: "button", textContent: text, onclick, ...props });
  const facts = (...pairs) =>
    el(
      "dl",
      {},
      ...pairs.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]),
    );
  const mine = (fn) => (p, v) => fn(p[picked.kind][picked.index], v, p);

  // Seen from above, with the stretches where ships berth in a thicker line
  function sketch(front) {
    const points = outline(front),
      wide = widthOf(front),
      deep = 260 - Math.min(...points.map((p) => p[1])),
      k = Math.min(72 / wide, 38 / deep),
      at = ([x, z]) => `${40 + x * k},${42 + z * k}`,
      land = [[-wide / 2, -deep], ...points, [wide / 2, -deep]].map(at);
    const box = el("span", { className: "sketch" });
    box.innerHTML = `<svg viewBox="0 0 80 48" aria-hidden="true"><polygon points="${land.join(" ")}"/>${front
      .map((s, i) => s.berth && `<line ${line(points[i], points[i + 1], at)}/>`)
      .filter(Boolean)
      .join("")}</svg>`;
    return box;
  }
  const line = (a, b, at) => {
    const [[x1, y1], [x2, y2]] = [a, b].map((p) => at(p).split(","));
    return `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`;
  };
  // Whole terminals to begin with, and the stretches of this one
  function quaySheet() {
    const start = (front) => {
      const { road, gate, rail, queue, double, duo } = plan;
      load({
        ...compose(front, {
          road: Math.min(17, Math.round(road)),
          lanes: gate.lanes,
          tracks: rail.tracks,
          queue,
        }),
        double: !!double,
        duo: !!duo,
      });
    };
    return el(
      "div",
      { className: "quays" },
      el("p", { textContent: t("Empezar con otro muelle:") }),
      el(
        "div",
        { className: "shapes" },
        ...Object.entries(shapes).map(([k, make]) =>
          el(
            "button",
            { type: "button", onclick: () => start(make()) },
            sketch(make()),
            t(shapeNames[k]),
          ),
        ),
      ),
      el("p", { textContent: t("Tramos del muelle:") }),
      el(
        "div",
        { className: "stretches" },
        ...edges().map((q) =>
          button(`${q.berth ? phrase(q.name) : t("Sin atraque")}, ${metres(q.length)}`, () =>
            pick("front", q.index),
          ),
        ),
      ),
      button(t("Plano de ejemplo"), () => load(preset())),
      button(t("Invertir izquierda y derecha"), () =>
        change((p) => {
          Object.assign(p, chained(p));
          mirror(p);
        }),
      ),
    );
  }

  const sheets = {
    site() {
      const depth = -G.gate.fence;
      return [
        t("Terminal"),
        quaySheet(),
        grid(
          number(t("Fondo (m)"), depth, drawLimits.depth, (p, v) => (p.gate.z = 62 - v), 10),
          number(t("Calles nuevas (m)"), plan.road, drawLimits.width, (p, v) => (p.road = v)),
          number(t("Cola por grúa"), plan.queue, limits.queue, (p, v) => (p.queue = v)),
          select(
            t("Camiones"),
            plan.double ? "2" : "1",
            [
              ["1", t("Un remolque")],
              ["2", t("Doble remolque")],
            ],
            (v) => change((p) => (p.double = v === "2")),
          ),
          check(t("Admitir dúo tráiler de calle"), !!plan.duo, (p, v) => (p.duo = v)),
        ),
        el("p", { id: "trucksInfo", role: "status" }),
        filler(),
      ];
    },
    front() {
      const q = item(),
        { index } = picked,
        all = edges(),
        turns = [
          [0, t("A lo largo")],
          [1, t("Hacia tierra")],
          [-1, t("Hacia el agua")],
        ];
      const own = (fn, whole) => reform((front) => void fn(front[index]), whole),
        // A quay cannot turn back over itself nor leave through the sides.
        may = ([dir]) =>
          !dir ||
          (all[index - 1]?.dir !== -dir &&
            all[index + 1]?.dir !== -dir &&
            (dir > 0 ? index > 0 : index < all.length - 1));
      const add = (at, piece) => {
        if (reform((front) => void front.splice(at, 0, piece), true)) pick("front", at);
      };
      const name = el("input", {
        type: "text",
        maxLength: 20,
        value: plan.front?.[index].name ?? "",
        placeholder: phrase(q.name),
      });
      name.onchange = () =>
        own((s) => {
          s.name = name.value.trim() || undefined;
        });
      const next = { length: 300, dir: q.dir ? 0 : 1, berth: true },
        room = !q.dir && q.length >= 330;
      return [
        q.berth ? phrase(q.name) : t("Tramo sin atraque"),
        grid(
          q.berth && label(t("Nombre"), name, true),
          number(t("Largo (m)"), q.length, frontLimits.length, (s, v) => (s.length = v), 10, own),
          select(t("Dirección"), q.dir, turns.filter(may), (v) => own((s) => (s.dir = +v), true)),
          check(t("Atracan buques"), q.berth, (s, v) => (s.berth = v), own),
        ),
        el(
          "div",
          { className: "tabs" },
          button(t("Añadir antes"), () => add(index, { ...next, dir: q.dir ? 0 : -1 })),
          button(t("Añadir después"), () => add(index + 1, next)),
          room &&
            button(t("Abrir una dársena"), () => {
              const side = Math.round((q.length - 170) / 20) * 10;
              reform((front) => {
                const one = front[index],
                  wall = { length: 300, berth: true };
                front.splice(
                  index,
                  1,
                  { ...one, length: side },
                  { ...wall, dir: 1 },
                  { length: q.length - 2 * side, dir: 0, berth: false },
                  { ...wall, dir: -1 },
                  { ...one, length: side, name: undefined },
                );
              }, true);
            }),
        ),
      ];
    },
    gate: () => [
      t("Puerta"),
      grid(
        number(t("Carriles"), plan.gate.lanes, limits.lanes, (p, v) => (p.gate.lanes = v)),
        number(t("Fondo (m)"), -G.gate.fence, drawLimits.depth, (p, v) => (p.gate.z = 62 - v)),
        number(t("Desde el centro (m)"), plan.gate.x, [-G.half, G.half], (p, v) => (p.gate.x = v)),
      ),
    ],
    rail() {
      const { rail } = plan;
      return [
        t("Vías de tren"),
        grid(
          number(t("Vías"), rail.tracks, [1, limits.rail[1]], (p, v) => (p.rail.tracks = v)),
          number(t("Hasta el muelle (m)"), -rail.z, [40, 1100], (p, v) => (p.rail.z = -v)),
          select(
            t("Lado"),
            rail.dir,
            [
              [-1, t("Izquierda de la puerta")],
              [1, t("Derecha de la puerta")],
            ],
            (v) => change((p) => (p.rail.dir = +v)),
            true,
          ),
        ),
        G.rail &&
          facts(
            [t("Largo de cada vía"), metres(Math.abs(G.rail.curve.x - G.rail.end))],
            [t("Vagones"), String(G.rail.wagons)],
          ),
      ];
    },
    roads() {
      const r = item(),
        flat = r.x === undefined;
      return [
        t("Calle"),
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
            [20, 1600],
            mine((o, v) => (o.to = o.from + v)),
          ),
          flat
            ? number(
                t("Hasta el muelle (m)"),
                -r.z,
                [40, 1100],
                mine((o, v) => (o.z = -v)),
              )
            : number(
                t("Desde el centro (m)"),
                r.x,
                [-800, 800],
                mine((o, v) => (o.x = v)),
              ),
        ),
        facts([t("Superficie"), area((r.to - r.from) * r.width)]),
      ];
    },
    blocks() {
      const b = item(),
        sides = b.turn
          ? [
              [-1, t("Derecha")],
              [1, t("Izquierda")],
            ]
          : [
              [-1, t("Lado del muelle")],
              [1, t("Lado de la puerta")],
            ];
      const put =
        (k, cast = Number) =>
        (v) =>
          change((p) => (p.blocks[picked.index][k] = cast(v)));
      return [
        t("Bloque"),
        grid(
          named(b),
          select(
            t("Manejo"),
            b.mode,
            modes.map((m) => [m, t(modeNames[m])]),
            put("mode", String),
            true,
          ),
          number(
            t("Largo (m)"),
            b.w,
            drawLimits.long,
            mine((o, v) => (o.w = v)),
            0.5,
          ),
          number(
            t("Filas"),
            b.rows,
            drawLimits.rows,
            mine((o, v) => (o.rows = v)),
          ),
          number(
            t("Alturas"),
            b.tiers,
            drawLimits.tiers,
            mine((o, v) => (o.tiers = v)),
          ),
          select(
            t("Posición"),
            b.turn,
            [
              [0, t("Paralelo al muelle")],
              [1, t("Perpendicular")],
            ],
            put("turn"),
          ),
          select(t("Carril de camiones"), b.dir, sides, put("dir"), true),
        ),
        el("p", {
          textContent: {
            manual: t("RTG con maquinista en la cabina."),
            remote: t("RTG sin cabina, llevada desde la sala de control."),
            auto: t("Grúa sobre raíles, sin nadie en el bloque, con valla."),
          }[b.mode],
        }),
        facts(
          [t("Superficie"), area(b.w * blockDepth(b.rows))],
          [t("Fondo"), metres(blockDepth(b.rows))],
          [t("Altura de la pila"), `${(b.tiers * 2.6).toLocaleString(locale)} m`],
          [t("Capacidad"), `${capacity(b).toLocaleString(locale, grouped)} TEU`],
        ),
      ];
    },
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
            (v) => change((p) => (p.zones[picked.index].use = v)),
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
          ["building", "empties"].includes(z.use) &&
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
    ships() {
      const s = item(),
        first = G.cranes.findIndex((c) => c.ship.name === s.name);
      const valid = (fn) => (p, v) => {
        const o = p.ships[picked.index];
        fn(o, v);
        while (o.cranes.length > maxCranes(o.length)) o.cranes.pop();
        if (!fits(p)) throw Error(t("No cabe en el muelle con la separación mínima."));
      };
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
          number(
            t("Eslora (m)"),
            s.length,
            limits.shipLength,
            attempt((o, v) => (o.length = v)),
          ),
          number(
            t("Grúas STS"),
            s.cranes.length,
            [1, maxCranes(s.length)],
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
  // Streets and blocks of the same size, from a couple of numbers
  function filler() {
    const rows = el("input", { type: "number", min: 2, max: 12, value: 6 }),
      best = bestColumns({ quay: plan.quay, road: Math.min(17, plan.road), cols: [1] }),
      cols = el("input", { type: "number", min: 1, max: 7, value: best });
    return el(
      "details",
      {},
      el("summary", { textContent: t("Rellenar el patio") }),
      grid(label(t("Filas de bloques"), rows), !plan.front && label(t("Columnas"), cols)),
      button(t("Sustituir calles y bloques"), () => {
        if (plan.front) {
          const made = yard(plan.front, {
            road: Math.min(17, Math.round(plan.road)),
            bands: clamp(Math.round(+rows.value) || 4, limits.bands),
            lanes: plan.gate.lanes,
            tracks: plan.rail.tracks,
          });
          change((q) => checkShape(Object.assign(q, made)));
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
        });
        const made = draw(repair(p));
        change((q) =>
          Object.assign(q, made, { queue: plan.queue, double: !!plan.double, duo: !!plan.duo }),
        );
        frame();
        paint();
      }),
    );
  }
  function totals() {
    const s = surfaces(G),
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
  function wrongs() {
    if (!faults.length) return null;
    return el(
      "ul",
      { className: "faults" },
      ...faults.slice(0, 6).map((f) =>
        el(
          "li",
          { className: f.stop ? "stop" : "" },
          button(f.text, () => pick(plan[f.kind] || f.kind === "gate" ? f.kind : "site", f.index)),
        ),
      ),
    );
  }
  let told = null;
  function tellTrucks() {
    const info = $("#trucksInfo");
    if (!info || !(plan.double || plan.duo)) return;
    if (told?.plan === plan) {
      info.textContent = told.text;
      return;
    }
    const asked = plan;
    // The routes take a moment to work out.
    setTimeout(() => {
      if (asked !== plan) return;
      told = { plan, text: doubleNotes(G, dispatch(G)).join(" ") };
      if ($("#trucksInfo")) $("#trucksInfo").textContent = told.text;
    }, 50);
  }
  function refresh() {
    if (picked.kind === "rail" && !plan.rail.tracks) picked = { kind: "site" };
    if ((picked.kind === "front" || Array.isArray(plan[picked.kind])) && !item())
      picked = { kind: "site" };
    const kinds =
      tool === "zones" &&
      el(
        "div",
        { className: "tabs" },
        ...zoneUses.map((u) =>
          button(
            t(zoneNames[u]),
            () => {
              zoneUse = u;
              refresh();
            },
            { ariaPressed: String(u === zoneUse) },
          ),
        ),
      );
    const [title, ...rest] = kinds ? [t("Zona nueva"), kinds] : sheets[picked.kind]();
    const own = ["blocks", "zones"].includes(picked.kind);
    panel.replaceChildren(
      ...[
        el("h3", { textContent: title }),
        ...rest,
        !["site", "gate"].includes(picked.kind) &&
          el(
            "div",
            { className: "tabs" },
            own && button(t("Duplicar"), copy),
            (picked.kind !== "front" || edges().length > 1) && button(t("Quitar"), remove),
          ),
        wrongs(),
        el("h3", { textContent: t("Superficies") }),
        totals(),
      ].filter(Boolean),
    );
    $("#undoPlan").disabled = !done.length;
    $("#redoPlan").disabled = !undone.length;
    $("#save").disabled = faults.some((f) => f.stop);
    tellTrucks();
    paint();
  }

  // ---- Open, save and apply
  function load(next) {
    done.push(plan);
    undone = [];
    set(structuredClone(draw(next)));
    picked = { kind: "site" };
    frame();
    refresh();
  }
  $("#dismiss").onclick = () => {
    set(structuredClone(draw(layout)));
    done = [];
    undone = [];
    picked = { kind: "site" };
    choose("select");
    close();
  };
  // The quay, its ships and the gate, on empty ground
  $("#resetPlan").onclick = () =>
    load({ ...plan, roads: [], blocks: [], zones: [], rail: { ...plan.rail, tracks: 0 } });
  $("#exportPlan").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" }),
    );
    a.download = "OpenTerminal-plano.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("#importPlan").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      if (file.size > 200000) throw Error(t("Plano demasiado grande."));
      load(validate(JSON.parse(await file.text())));
    } catch (err) {
      notice(err instanceof SyntaxError ? t("El archivo no es un JSON válido.") : err.message);
    }
  };
  $("#save").onclick = () => {
    try {
      localStorage.setItem(key, JSON.stringify(validate(plan)));
      localStorage.setItem("ot3d.since", String(Date.now() / 1000));
      localStorage.removeItem(oldKey);
      history.replaceState(null, "", location.pathname + location.search);
      location.reload();
    } catch (err) {
      notice(err.message);
    }
  };
  addEventListener("resize", () => {
    view = null;
    paint();
  });
  choose("select");
  return () => {
    view = null;
    refresh();
  };
}
