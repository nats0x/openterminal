// What does not fit between the orders of the TOS and the plan: places that nobody knows, positions
// that their block does not have, a container in two places at once… After one warning that is not true
// nobody looks at the next one, so nothing is said of what may have another explanation.
import { locale, t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import { known, label, plain, translator } from "./names.js";
import { areasOf, numbering, once, reader, seatOf, shape } from "./positions.js";
import { feetOf } from "./sizes.js";

export const causes = ["place", "size", "clash", "load", "gear"];
const most = 12, // warnings of a cause. The rest go together in one more.
  many = 4; // orders from which the plan is to blame, and not each one of them
const over = ["Completada", "Anulada"],
  moving = ["Asignada", "En curso"];
// Ends of an order that are in the yard, 0 for the origin and 1 for the destination, and what there is
// at the other one. The last end is where the container stays, or where it is until it leaves.
const ways = new Map([
  ["Descarga", { ends: [1], other: "ship" }],
  ["Entrada", { ends: [1], other: "gate" }],
  ["Carga", { ends: [0], other: "ship" }],
  ["Salida", { ends: [0], other: "gate" }],
  ["Patio", { ends: [0, 1] }],
]);
const anyWay = { ends: [0, 1] };
// Adds to the list that a map has for a key.
function add(map, key, value) {
  if (!map.has(key)) map.set(key, []);
  map.get(key).push(value);
}
const sentence = new Intl.ListFormat(locale);
// Up to five names as they go in a sentence, and how many more there are
const some = (names) =>
  sentence.format(
    names.length > 5 ? [...names.slice(0, 5), t("{n} más", { n: names.length - 5 })] : names,
  );

// What does not change while a terminal is on the screen
const facts = new WeakMap();
function factsOf(G) {
  if (!facts.has(G)) {
    const plan = known(G);
    facts.set(G, {
      plan,
      areas: areasOf(G),
      own: translator({}, plan),
      shapes: new Set(plan.blocks.map(shape)),
    });
  }
  return facts.get(G);
}

// The warnings of a list of orders, already with the names of the plan, as [{ id, cause, text, jobs,
// block, fix }]: the sentence, the ids of its orders, the block to look at, and whether it is put right
// with the "names", on the "plan" or in "both". `calls` are those of the ships, with `listed` when they
// are all of them, and `settled` has the names that somebody left by hand, by domain.
export function mismatches(all, G, { calls = [], listed = false, settled = {} } = {}) {
  const { plan, areas, own, shapes } = factsOf(G),
    // The messages of the shipping lines give ports and cells, and no positions of the yard.
    jobs = all.filter(
      ({ id, type, container }) =>
        !id.includes(container) || !id.startsWith(`${type}-${container}`),
    ),
    ships = new Set([...jobs.map((j) => j.vessel), ...calls.map((c) => c.name)].filter(Boolean)),
    read = reader(plan, areas, [...ships], settled.place),
    statusOf = once((s) => own.status(s).to),
    typeOf = once((s) => own.type(s).to),
    feet = once(feetOf),
    called = once(plain),
    // Without states in the list, all of its orders are to be done.
    bare = jobs.every((j) => !j.status),
    found = [];
  // Every order with what is known of it. One in a state that nobody knows may be done already.
  const orders = jobs.map((j) => {
    const status = j.status && statusOf(j.status),
      type = j.type && typeOf(j.type),
      going = bare || moving.includes(status);
    return {
      j,
      type,
      status,
      ship: called(j.vessel),
      way: ways.get(type) ?? anyWay,
      spots: [read(j.origin), read(j.destination)],
      live: !over.includes(status),
      going,
      sure: going || status === "Pendiente",
    };
  });
  // Notes a warning. `list` has its orders, or things that have one in `j`.
  const tell = (id, cause, text, list, more) =>
    found.push({ id, cause, text, jobs: [...new Set(list.map((o) => o.j.id))], ...more });

  // The positions of the yard. At the other end of an order there may be one of the truck lane.
  const seats = [];
  for (const o of orders)
    for (const end of o.way.ends) {
      const { area, rest } = o.spots[end];
      if (area?.rows)
        seats.push({ o, j: o.j, end, area, feet: feet(o.j.iso), rest, raw: seatOf(rest) });
    }
  const live = orders.filter((o) => o.live),
    usual = readAs(seats, "bay", "row", "tier");
  places(orders, areas, shapes, tell);
  sizes(seats, usual, tell);
  twice(live, tell);
  crowds(usual, tell);
  turned(live, tell);
  loads(live, areas, tell);
  gear(live, plan, own, settled, tell);
  berths(orders, calls, listed, tell);
  // By cause, the ones with the most orders first
  return causes.flatMap((cause) => {
    const list = found
      .filter((w) => w.cause === cause)
      .sort((a, b) => b.jobs.length - a.jobs.length);
    if (list.length <= most + 1) return list;
    const rest = list.splice(most);
    list.push({
      id: `rest ${cause}`,
      cause,
      text: t("Otros {n} avisos como estos.", { n: rest.length }),
      jobs: [...new Set(rest.flatMap((w) => w.jobs))],
    });
    return list;
  });
}

// ---- Places that are not on the plan
function places(orders, areas, shapes, tell) {
  const used = new Set(),
    strangers = new Map(),
    blank = [[], []]; // orders that do not say their origin, and the ones without destination
  let inside = 0;
  for (const o of orders) {
    const { j, type, way, spots, ship } = o;
    for (const [end, { area, none, key }] of spots.entries()) {
      const mine = way.ends.includes(end);
      if (area) {
        used.add(area);
        if (mine) inside++;
      } else if (!o.live) continue;
      else if (none) {
        // The ship may go in its own column, and in a type that nobody knows the empty end may be the
        // gate.
        const asks = mine || (way.other === "ship" && !ship);
        if (o.sure && asks && (ways.has(type) || !type)) blank[end].push(o);
      } else if (key && mine) {
        const cell = ship.length > 3 && plain(end ? j.destination : j.origin).startsWith(ship);
        // Without its type an end may be anything, unless it is written like a block.
        if (!cell && (ways.has(type) || shapes.has(shape(key))))
          add(strangers, label(key), { j, name: key });
      }
    }
  }
  const lost = [...strangers.values()].flat();
  if (strangers.size > 7 && lost.length > inside) {
    const text = t("Casi ningún sitio del TOS está en el plano: {n} nombres no se reconocen.", {
      n: strangers.size,
    });
    tell("names", "place", text, lost, { fix: "names" });
  } else {
    // Blocks that no order names, in case one of them is the same with another name
    const idle = areas.filter((a) => a.rows && !used.has(a));
    for (const [key, list] of strangers) {
      const { name } = list[0],
        only = strangers.size === 1 && shapes.has(shape(name)) && list.length > 2,
        twin = pairOf(name, idle) ?? (only && idle.length === 1 ? idle[0] : undefined),
        text = twin
          ? t("«{name}» no está en el plano y puede ser {block}, que no sale en ninguna orden.", {
              name,
              block: twin.name,
            })
          : t("«{name}» no está en el plano.", { name });
      tell(`place ${key}`, "place", text, list, {
        fix: twin ? "names" : "both",
        block: twin?.name,
      });
    }
  }
  // While an order waits, it is usual that its place has not been chosen yet. When most of a type do
  // not say it, with the ones that wait or without them, that TOS decides the place later.
  const slips = (list) =>
      [...Map.groupBy(list, (o) => o.type)].flatMap(([type, own]) => {
        const all = orders.filter((o) => o.sure && o.type === type),
          going = (some) => some.filter((o) => o.going),
          often = (some, of) => some.length >= many && some.length * 2 > of.length;
        return often(own, all) || often(going(own), going(all)) ? [] : going(own);
      }),
    [from, to] = blank.map(slips);
  if (to.length) tell("blank 1", "place", t("Hay órdenes en marcha que no dicen a dónde van."), to);
  if (from.length)
    tell("blank 0", "place", t("Hay órdenes en marcha que no dicen de dónde salen."), from);
}
// The block that a name may be, among some that no order names: the only one with the same letters and
// digits in another order, with O for 0 or I for 1, or together with a word. Undefined for none, or
// for several.
function pairOf(name, idle) {
  const s = plain(name),
    letters = (v) => v.replace(/\d/g, ""),
    figures = (v) => v.replace(/\D/g, "").replace(/^0+(?=\d)/, ""),
    alike = (v) => v.replace(/O/g, "0").replace(/[IL]/g, "1"),
    near = idle.filter((a) => {
      const b = plain(a.name),
        rest = s.endsWith(b) ? s.slice(0, -b.length) : s.startsWith(b) ? s.slice(b.length) : "";
      return (
        alike(s) === alike(b) ||
        (figures(s) && figures(s) === figures(b) && letters(s) === letters(b)) ||
        (b.length > 1 && /^[A-Z]+$/.test(rest))
      );
    });
  return near.length === 1 ? near[0] : undefined;
}

// ---- Positions that their block does not have
// For each number of a position, what the block has of it, its place in the text and what is said when
// the TOS goes further: in one order, in several ones of a block, and in many blocks
const dims = {
  row: {
    has: "rows",
    part: 1,
    one: (v) => t("{position} no existe: {block} tiene {n} filas.", v),
    some: (v) => t("{block} tiene {n} filas y el TOS usa hasta la {max}.", v),
    all: (v) =>
      t("Hay {n} bloques con menos filas de las que usa el TOS, que llega a la {max}.", v),
  },
  tier: {
    has: "tiers",
    part: 2,
    one: (v) => t("{position} no existe: {block} llega a la altura {n}.", v),
    some: (v) => t("{block} llega a la altura {n} y el TOS usa hasta la {max}.", v),
    all: (v) =>
      t("Hay {n} bloques con menos alturas de las que usa el TOS, que llega a la {max}.", v),
  },
  bay: {
    has: "bays",
    part: 0,
    one: (v) => t("{position} no existe: en {block} caben {n} bahías de 40 pies.", v),
    some: (v) => t("En {block} caben {n} bahías de 40 pies y el TOS usa hasta la {max}.", v),
    all: (v) =>
      t("Hay {n} bloques con menos bahías de las que usa el TOS, que llega a la {max}.", v),
  },
};
// A part of a position as the TOS writes it, without the zeros on the left
const written = (part) => part.replace(/^0+(?=\d)/, "").toUpperCase();
// The seats with their numbers as if they counted one by one, and how their TOS numbers. The first of
// the numbers is taken for the one of `a`, the next one for the one of `b` and the last for that of `c`.
function readAs(seats, a, b, c) {
  const list = seats.map((s) => ({
      s,
      area: s.area,
      feet: s.feet,
      bay: s.raw[a],
      row: s.raw[b],
      tier: s.raw[c],
    })),
    how = numbering(list);
  for (const o of list) {
    if (o.bay !== undefined) o.bay = how.bay(o.bay);
    if (o.row !== undefined) o.row = how.row(o.row);
    if (o.tier !== undefined) o.tier = how.tier(o.tier);
  }
  return { list, how };
}
// The lowest and the highest number of some seats, and how many have one
function range(list, dim) {
  let lo = Infinity,
    hi = -Infinity,
    n = 0;
  for (const { [dim]: v } of list) {
    if (v === undefined) continue;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
    n++;
  }
  return [lo, hi, n];
}
// The number far from all that fits that most of the blocks share. It is the name of something, such as
// 99 for the truck lane. Undefined if there is none: when a block lacks rows they use several of them.
function nameOf(groups, dim, last) {
  const over = new Set(), // numbers that do not fit
    far = new Map(); // in how many blocks is each one that does not follow the last one
  for (const [area, list] of groups)
    for (const v of new Set(list.map((s) => s[dim]))) {
      if (v > last(area)) over.add(v);
      if (v > last(area) + 1) far.set(v, (far.get(v) ?? 0) + 1);
    }
  const [first, second] = [...far].sort((a, b) => b[1] - a[1]);
  if (!first || first[1] < 2 || over.has(first[0] - 1)) return undefined;
  return (second?.[1] ?? 0) * 2 <= first[1] ? first[0] : undefined;
}
// The blocks where a number goes over the last one that fits, as [{ dim, area, out }] with the seats
// that are out. Nothing is out while it may be that the block begins at another number.
function outside({ list: seats, how }) {
  // There are four numbers for each bay of 40 ft, or two if they go one after another, and the truck
  // lane may count as one more row.
  const last = {
      bay: (a) => (how.each.has(a) ? 2 * a.most : 4 * a.most - 1),
      row: (a) => a.rows + 1,
      tier: (a) => a.tiers,
    },
    groups = [...Map.groupBy(seats, (s) => s.area)];
  return Object.entries(dims).flatMap(([dim, { has }]) => {
    const name = nameOf(groups, dim, last[dim]);
    const blocks = groups.map(([area, all]) => {
      const list = name === undefined ? all : all.filter((s) => s[dim] !== name),
        [lo, hi, n] = range(list, dim),
        // Rows with containers one over another, which the truck lane never has
        piles = new Set();
      if (dim === "row" && hi > area.rows)
        for (const s of list) if (s.tier > 1 && s.row !== undefined) piles.add(s.row);
      // One far away may be a mistake.
      const more = [...piles].filter((r) => r <= last.row(area)).length > area.rows;
      return { area, list, lo, hi, n, more, piles, fits: more ? area.rows : last[dim](area) };
    });
    if (blocks.every((b) => b.hi <= b.fits)) return [];
    // Blocks that begin at the first numbers, and how many begin after as many as they have
    const early = new Set(
        blocks.flatMap((b) => (b.n && b.lo <= 3 && b.hi <= b.fits ? [b.area] : [])),
      ),
      late = blocks.filter((b) => b.n && b.lo > b.area[has]).length,
      // Those that tell that the numbers do not go on from one block to the next one, because they are
      // in the middle of a line or at both of its ends
      proof = [...early].filter((a) => {
        const line = a.lines[dim] ?? [];
        return line.length > 1 && (a === line[0] ? early.has(line.at(-1)) : a !== line.at(-1));
      }).length;
    const bad = blocks.flatMap(({ area, list, lo, hi, n, more, piles, fits }) => {
      if (hi <= fits) return [];
      // The lane may still be there, after the last row that fits.
      const out = list.filter((s) => s[dim] > fits && (!more || piles.has(s.row)));
      // Whether it is known that the numbers of this block begin at 1
      const again =
        more ||
        dim === "tier" ||
        (late * 5 <= early.size && (area.lines[dim].length > 1 ? proof > 1 : early.size > 1));
      if (!again) {
        // They may begin at another number if they all fit from there, or all but the odd one.
        const [from, to] = range(out, dim);
        if (hi - lo <= fits || (out.length > n * 0.75 && to - from <= fits)) return [];
      }
      return [{ dim, area, out, fits }];
    });
    // The same far number in several blocks is the name of something, such as 99 for the truck lane.
    const far = new Set(bad.flatMap((o) => o.out.map((s) => s[dim]))),
      [one] = far;
    return bad.length > 1 && far.size === 1 && bad.every((o) => one > o.fits + 1) ? [] : bad;
  });
}
function sizes(seats, usual, tell) {
  const count = (bad) => bad.reduce((n, o) => n + o.out.length, 0),
    all = outside(usual);
  if (!all.length) return;
  // Some write the row before the bay, above all with straddle carriers, or the tier before the row. It
  // is so when another order explains what the usual one does not.
  for (const order of [
    ["row", "bay", "tier"],
    ["bay", "tier", "row"],
    ["row", "tier", "bay"],
    ["tier", "row", "bay"],
    ["tier", "bay", "row"],
  ])
    if (count(outside(readAs(seats, ...order))) * 3 < count(all)) return;

  for (const [dim, { has, part, ...says }] of Object.entries(dims)) {
    const bad = all.flatMap(({ out, ...o }) => {
      const live = o.dim === dim ? out.filter(({ s }) => s.o.live) : [];
      if (!live.length) return [];
      const top = live.reduce((a, b) => (b[dim] > a[dim] ? b : a));
      return [{ ...o, out: live.map(({ s }) => s), top: top.s, max: top[dim] }];
    });
    if (bad.length > many) {
      const { top } = bad.reduce((a, b) => (b.max > a.max ? b : a)),
        text = says.all({ n: bad.length, max: written(top.rest[part]) }),
        list = bad.flatMap((o) => o.out);
      tell(`wide ${dim}`, "size", text, list, { fix: "plan" });
      continue;
    }
    for (const { area, out, top } of bad) {
      const n = new Set(out.map((s) => s.j)).size,
        text = says[n > 1 ? "some" : "one"]({
          block: area.name,
          n: area[has],
          max: written(top.rest[part]),
          position: top.end ? top.j.destination : top.j.origin,
        });
      tell(`size ${area.name} ${dim}`, "size", text, out, {
        block: area.name,
        fix: n >= many ? "plan" : undefined,
      });
    }
  }
}

// ---- Orders that say opposite things
// The groups that Map.groupBy() makes, without those of a single one
function repeated(list, key) {
  const first = new Map(),
    groups = new Map();
  for (const o of list) {
    const k = key(o);
    if (!first.has(k)) first.set(k, o);
    else if (groups.has(k)) groups.get(k).push(o);
    else groups.set(k, [first.get(k), o]);
  }
  return groups;
}
// A container that leaves from two blocks, or that goes from the same ship to two of them
function twice(live, tell) {
  // The block at an end of an order, or undefined
  const block = (o, end) => (o.spots[end].area?.rows ? o.spots[end].area : undefined),
    boxes = repeated(
      live.filter((o) => o.sure),
      (o) => o.j.container,
    );
  for (const [container, list] of boxes) {
    // Some write a number like 0000000 until they know the real one.
    if (/(\d)\1{6}$/.test(container)) continue;
    // A block that another order takes it to is only its next stop.
    const next = (o) => list.some((p) => p !== o && block(p, 1) === block(o, 0)),
      from = list.filter((o) => block(o, 0) && !next(o)),
      to = list.filter((o) => o.type === "Descarga" && block(o, 1));
    for (const [end, own] of [from, to].entries()) {
      // Another number of that kind, which is in many blocks
      if (new Set(own.map((o) => block(o, end))).size >= many) break;
      const [a] = own,
        // Between a block and its truck lane. In two blocks, they are the two halves of one move.
        inner = (o) => block(o, 0) === block(o, 1),
        b = own.find(
          (o) =>
            block(o, end) !== block(a, end) &&
            !(inner(a) && inner(o)) &&
            (!end || !a.j.vessel || !o.j.vessel || a.j.vessel === o.j.vessel),
        );
      if (!b) continue;
      const names = { container, a: block(a, end).name, b: block(b, end).name },
        text = end
          ? t("{container} va a {a} y a {b} a la vez.", names)
          : t("{container} sale de {a} y de {b} a la vez.", names);
      tell(`twice ${container}`, "clash", text, [a, b], { block: names.a });
      break;
    }
  }
}
// Several containers in the same position
function crowds({ list, how }, tell) {
  if (!how.tiered) return;
  const position = (s) => (s.end ? s.j.destination : s.j.origin),
    // Whether the TOS counts from 0, as in a long list nobody gets to the last number of a block. If
    // not, a 0 says that the place is not chosen yet.
    from0 = (dim, has) => list.length > 100 && list.every((s) => !(s[dim] >= s.area[has])),
    zero = { row: from0("row", "rows"), tier: from0("tier", "tiers") },
    // The whole positions. In the truck lane, which only has the ground, one comes after another.
    seats = list.flatMap(({ s, row, tier }) => {
      const lane = s.o.way.ends.length > 1 && !(tier > 1),
        open = (row === 0 && !zero.row) || (tier === 0 && !zero.tier);
      return s.o.sure && !lane && !open && row !== undefined && tier !== undefined ? [s] : [];
    }),
    shared = [];
  for (const [text, group] of repeated(seats, position))
    for (const end of [1, 0]) {
      // The ones that come to it, or the ones that leave from it
      const own = group.filter((s) => s.end === end),
        numbers = [...new Set(own.map((s) => s.j.container))];
      // Where there are so many, it is a heap of which the TOS does not keep the positions.
      if (numbers.length < 2 || numbers.length > many) continue;
      // One that comes and leaves makes room for the next one.
      if (group.some((s) => s.end !== end && numbers.includes(s.j.container))) continue;
      // Two of 20 ft may have the same number, one at each end of a place of 40.
      if (!how.single && own.every((s) => s.feet !== 40 && s.feet !== 45)) continue;
      shared.push({ text, end, own, numbers });
    }
  // So many cannot be mistakes: the last number is something else.
  if (shared.length > Math.max(3, seats.length / 50)) return;
  for (const { text, end, own, numbers } of shared) {
    const values = { list: some(numbers), position: text },
      says = end
        ? t("{list} van a la misma posición, {position}.", values)
        : t("{list} están en la misma posición, {position}.", values);
    tell(`spot ${end} ${text}`, "clash", says, own, { block: own[0].area.name });
  }
}

// Orders whose type says one way and their ends the other one
function turned(live, tell) {
  const types = new Map();
  for (const o of live) {
    const [end] = o.way.ends;
    if (o.way.other && o.spots[end].away === o.way.other && o.spots[1 - end].area?.rows)
      add(types, o.type, o);
  }
  for (const [type, list] of types) {
    const { origin: from, destination: to } = list[0].j,
      text = t("Hay órdenes de {type} que van al revés, como la de {from} a {to}.", {
        type: t(type),
        from: phrase(from),
        to: phrase(to),
      });
    tell(`way ${type}`, "clash", text, list, { fix: list.length >= many ? "names" : undefined });
  }
}

// ---- Reefers and dangerous goods
const harmless = ["", "N", "NO", "0", "F", "FALSE", "NONE", "NULL", "NA", "LQ"];
// Only what the orders say is looked at, and only if the plan has where to put it.
function loads(live, areas, tell) {
  const plugs = areas.some((a) => a.plugs || a.use === "reefer"),
    danger = areas.some((a) => a.imo || a.use === "imo"),
    reefer = (iso) => /^(..R.|\d\d3\d)$/.test(iso),
    // A column that is also full in most of the rest says nothing about the reefers.
    rest = live.filter((o) => !reefer(o.j.iso)),
    vague = rest.filter((o) => o.j.temperature).length > rest.length / 2,
    warm = new Map(),
    classes = new Map();
  let placed = 0,
    apart = 0;
  for (const o of live) {
    const { temperature, hazard, iso } = o.j;
    if (!temperature && !hazard) continue;
    const { area } = o.spots[o.way.ends.at(-1)];
    if (!area?.rows && !["reefer", "imo", "empties"].includes(area?.use)) continue;
    // Its temperature tells that it is plugged. The type does not: empty reefers stand anywhere.
    const cold = !vague && /\d/.test(temperature) && (!iso || reefer(iso));
    if (plugs && cold && !area.plugs && area.use !== "reefer") add(warm, area, o);
    const kind = plain(hazard);
    if (!danger || harmless.includes(kind) || /\bLQ\b/i.test(hazard)) continue;
    if (!classes.has(kind)) classes.set(kind, { inside: 0, out: [] });
    if (area.imo || area.use === "imo") {
      classes.get(kind).inside++;
      placed++;
    } else {
      classes.get(kind).out.push({ j: o.j, area });
      apart++;
    }
  }
  const fix = (list) => (list.length >= many ? "plan" : undefined);
  for (const [{ name: block }, list] of warm) {
    const text = t(
      "En el plano, {block} no tiene enchufes y el TOS pone ahí contenedores con temperatura.",
      { block },
    );
    tell(`plug ${block}`, "load", text, list, { block, fix: fix(list) });
  }
  // A class that most of the times stands in any block does so because the terminal wants it.
  const out = [...classes.values()].flatMap((c) =>
    (placed ? c.out.length <= c.inside : apart < 3) ? c.out : [],
  );
  for (const [{ name: block }, list] of Map.groupBy(out, (o) => o.area)) {
    const text = t("En el plano, {block} no es de mercancías peligrosas y el TOS las pone ahí.", {
      block,
    });
    tell(`imo ${block}`, "load", text, list, { block, fix: fix(list) });
  }
}

// ---- Machines, quays and ships
// Words for a quay crane that some use for a yard crane too
const loose = ["CRANE", "GANTRY", "GRUA", "GC", "GT", "GM", "PT"];
// Quay cranes, quays and bollards that the plan does not have. Nothing can be said of the rest of the
// machines: the plan has no names for the trucks, and the yard cranes go by the name of their block.
function gear(live, plan, own, settled, tell) {
  const crane = once((name) => {
      const { kind, ok } = own.equipment(name);
      return kind === "sts" && !ok && !loose.includes(word(name)) && !equipments(name);
    }),
    dock = once(own.quay),
    // The bollards of each quay
    post = once((where) => once((id) => own.bollard(id, where).ok)),
    cranes = new Map(),
    quays = new Map(),
    posts = new Map(),
    // Whether somebody has left a name as it is
    [equipments, docks, bollards] = ["equipment", "quay", "bollard"].map((d) => {
      const names = new Set((settled[d] ?? []).map(label));
      return (name) => names.has(label(name));
    }),
    // A name without its number
    word = (s) => plain(s).replace(/\d.*$/, ""),
    words = plan.quays.map((q) => word(q.name));
  let berthed = 0,
    moored = 0;
  for (const o of live) {
    const { equipment, quay, bollardFrom, bollardTo } = o.j,
      where = quay ? dock(quay) : undefined;
    if (equipment && crane(equipment)) add(cranes, equipment, o);
    if (where?.ok) berthed++;
    else if (where) {
      if (!docks(quay)) add(quays, quay, o);
      continue; // its bollards are those of another quay
    }
    for (const id of bollardFrom === bollardTo ? [bollardTo] : [bollardFrom, bollardTo]) {
      if (!id) continue;
      if (post(where?.to)(id)) moored++;
      else if (!bollards(id)) add(posts, `${where?.to ?? ""}\n${id}`, o);
    }
  }
  if (cranes.size) {
    const names = [...cranes.keys()].sort(),
      values = { list: some(names), last: plan.sts.at(-1) },
      text =
        names.length > 1
          ? t("{list} no están en el plano, que llega a la {last}.", values)
          : t("{list} no está en el plano, que llega a la {last}.", values);
    tell("sts", "gear", text, [...cranes.values()].flat(), { fix: "both" });
  }
  // When none is on the plan, the TOS may be naming the berths of a quay and not the quays.
  for (const [name, list] of quays) {
    if (!berthed && !words.includes(word(name))) continue;
    const text = t("{name} no está entre los muelles del plano.", { name: phrase(name) });
    tell(`quay ${name}`, "gear", text, list, { fix: "both" });
  }
  // When most of them are not on the plan they are metres, or they are numbered in another way.
  if (moored <= [...posts.values()].flat().length) return;
  for (const [key, list] of posts) {
    const [quay, name] = key.split("\n"),
      text = quay
        ? t("{quay} no tiene el bolardo {name} en el plano.", { quay: phrase(quay), name })
        : t("El plano no tiene el bolardo {name}.", { name });
    tell(`post ${key}`, "gear", text, list, { fix: "both" });
  }
}
// Ships at work that have no berth in the list of calls. For one that is still to come it is usual.
function berths(orders, calls, listed, tell) {
  const placed = (c) => c.quay || c.bollardFrom,
    known = Map.groupBy(calls, (c) => plain(c.name)),
    working = Map.groupBy(
      orders.filter((o) => o.ship && o.status === "En curso" && o.way.other === "ship"),
      (o) => o.ship,
    );
  // This list says no berths at all, or it calls the ships in another way.
  if (!calls.some(placed) || ![...working.keys()].some((s) => known.has(s))) return;
  for (const [ship, list] of working) {
    const own = known.get(ship),
      { vessel } = list[0].j;
    if (list.some((o) => placed(o.j)) || (own ? own.some(placed) : !listed)) continue;
    const text = own
      ? t("{vessel} tiene órdenes en curso y su escala no dice en qué muelle está.", { vessel })
      : t("{vessel} tiene órdenes en curso y no sale en la lista de escalas.", { vessel });
    tell(`berth ${ship}`, "gear", text, list);
  }
}
