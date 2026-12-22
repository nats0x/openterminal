// What the TOS calls each thing, told with the names of the plan. A name is looked up in the
// table of the terminal, then in its rules and at last by its number, whatever its prefix.
import { quaysOf } from "./berthing.js";
import { fault } from "./fault.js";

const flat = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
const plain = (s) => flat(s).replace(/[^A-Z0-9]/g, "");
// The same without the zeros on the left of each number.
const short = (s) => plain(s).replace(/(^|[A-Z])0+(?=\d)/g, "$1");
const cut = (s) =>
  flat(s)
    .split(/[-. /_:]+/)
    .filter(Boolean);
const words = (s) => s.split(" ");

// Usual prefixes of each machine.
const machines = {
  sts: words(
    "STS QC QCC QGC GC GT GM SSG PT CRANE QUAYCRANE GANTRY PORTAINER GRUA GRUASTS GRUAMUELLE GRUADEMUELLE SHIPTOSHORE",
  ),
  rtg: words(
    "RTG RMG ERTG ARMG ARTG ASC YC TC YARDCRANE TRANSTAINER TRASTAINER GRUAPATIO GRUADEPATIO GRUARTG",
  ),
  truck: words(
    "TT ITV YT UTR PM HT AGV IMV TRUCK CAMION TRACTOR TRACTORA MAFI CABEZA PLATAFORMA TERMINALTRACTOR YARDTRUCK PRIMEMOVER",
  ),
};
export const statuses = ["Pendiente", "Asignada", "En curso", "Completada", "Anulada"];
export const types = ["Descarga", "Carga", "Entrada", "Salida", "Patio"];
const meanings = {
  status: {
    Pendiente: words("PENDIENTE PENDING PLANNED PLAN PLANIFICADA QUEUED OPEN NEW READY WAITING"),
    Asignada: words("ASIGNADA ASSIGNED DISPATCHED DISPATCH ALLOCATED ENVIADA"),
    "En curso": words(
      "ENCURSO INPROGRESS PROGRESS WORKING ACTIVE STARTED RUNNING FETCH CARRY INICIADA EJECUCION ENEJECUCION",
    ),
    Completada: words(
      "COMPLETADA COMPLETE COMPLETED DONE FINISHED CLOSED EXECUTED CONFIRMED TERMINADA FINALIZADA HECHA CERRADA REALIZADA",
    ),
    Anulada: words("ANULADA CANCELADA CANCELLED CANCELED CANCEL VOID DELETED ABORTED"),
  },
  type: {
    Descarga: words("DESCARGA DSCH DISCH DIS DISCHARGE DISCHARGING UNLOAD VESSELDISCHARGE"),
    Carga: words("CARGA LOAD LD LOADING VESSELLOAD EMBARQUE"),
    Entrada: words("ENTRADA RECV RECEIVE RECEIVAL RECEIVING GATEIN IN RECEPCION"),
    Salida: words("SALIDA DLVR DELIVERY DELIVER GATEOUT OUT ENTREGA"),
    Patio: words(
      "PATIO YARD YARDMOVE SHIFT SHFT SHIFTING REHANDLE RESTOW MOVE REMOCION TRASLADO REUBICACION HOUSEKEEPING",
    ),
  },
};
const gates = words("PUERTA GATE GATEIN GATEOUT GARITA PORTERIA"),
  aboard = words("BUQUE BARCO VESSEL SHIP VSL"),
  nowhere = words("SININDICAR UNKNOWN NA NONE NULL TBD DESCONOCIDO");
export const gate = "Puerta",
  itsShip = "@buque"; // in the table, the ship of each order

// Names of the plan.
export function known(G) {
  const names = (list) => list.map((o) => o.name.trim());
  return {
    sts: G.cranes.map((_, i) => `STS-${String(i + 1).padStart(2, "0")}`),
    rtg: names(G.blocks).map((name) => `RTG-${name}`),
    blocks: names(G.blocks),
    zones: names(G.zones),
    ships: G.berths.map((b) => b.vessel),
    quays: quaysOf(G).map(({ name, bollards }) => ({ name, bollards: bollards.map((b) => b.id) })),
  };
}
// The place that a position is in. After the name there is a separator, or a change between
// letters and digits: 1A0304 is in 1A.
export const findPlace = (value, places) =>
  places.find(({ name }) => {
    const code = value.toUpperCase(),
      area = name.toUpperCase();
    if (code === area) return true;
    const last = area.at(-1),
      next = code[area.length] ?? "",
      digit = /\d/;
    return (
      code.startsWith(area) && (/[-. /_:]/.test(next) || digit.test(last) !== digit.test(next))
    );
  });
export const placesOf = ({ blocks, zones, ships }) =>
  [...blocks, ...zones, ...ships, gate, "GATE"]
    .map((name) => ({ name }))
    .sort((a, b) => b.name.length - a.name.length);

// ---- Rules: «QC{n}» → «STS-{n:2}». {n} and {m} are numbers, {x} and {y} any text.
const hole = /\{([^{}]*)\}/;
function pieces(pattern) {
  const list = pattern.split(hole).map((text, i) => {
    if (i % 2 === 0) return { text };
    const [, name, size] = /^([nmxy])(?::([1-9]))?$/.exec(text.trim().toLowerCase()) ?? [];
    if (!name) throw fault("Usa {a} para un número y {b} para cualquier texto.", holes);
    return { name, size: Number(size) || 0, digits: "nm".includes(name) };
  });
  if (list.some((p) => /[{}]/.test(p.text ?? ""))) throw fault("Falta cerrar una llave.");
  return list;
}
const holes = { a: "{n}", b: "{x}" };
export function rule({ from, to }) {
  if (!from.trim() || !to.trim()) throw fault("Rellena las dos partes de la regla.");
  if (from.length > 60 || to.length > 60) throw fault("La regla es demasiado larga.");
  const [read, write] = [pieces(from), pieces(to)],
    names = read.filter((p) => p.name).map((p) => p.name);
  if (names.length > 3 || new Set(names).size !== names.length)
    throw fault("Una regla admite hasta tres huecos, cada uno con su letra.");
  if (write.some((p) => p.name && !names.includes(p.name)))
    throw fault("El resultado usa un hueco que no está en el nombre del TOS.");
  const gap = "[-. /_:]*",
    form = read
      .map((p) => {
        if (!p.name) return plain(p.text);
        if (!p.digits) return p.size ? `([A-Z0-9]{${p.size}})` : "([A-Z0-9]+?)";
        return p.size ? `(\\d{${p.size}})` : "(\\d+)";
      })
      .filter(Boolean)
      .join(gap),
    whole = new RegExp(`^${gap}${form}${gap}$`);
  return (text) => {
    const found = whole.exec(flat(text));
    if (!found) return null;
    return write
      .map((p) => {
        if (!p.name) return p.text;
        const value = found[names.indexOf(p.name) + 1];
        return p.digits ? value.replace(/^0+(?=\d)/, "").padStart(p.size, "0") : value;
      })
      .join("");
  };
}

// ---- Positions: how many characters, or how many parts, the block and the rest take.
export const slots = ["skip", "block", "bay", "row", "tier"];
function split(text, how) {
  if (!how?.mode) return null;
  const { skip, block } = how;
  if (how.mode === "parts") {
    const list = cut(text);
    if (list.length < skip + block) return null;
    return [list.slice(skip, skip + block).join(""), ...list.slice(skip + block)];
  }
  const s = plain(text),
    out = [];
  if (s.length !== slots.reduce((sum, k) => sum + how[k], 0)) return null;
  let at = skip;
  for (const k of slots.slice(1)) {
    if (how[k]) out.push(s.slice(at, at + how[k]));
    at += how[k];
  }
  // REEFER-3 is as long as A030804, but it has no bay.
  if (how.bay && !/\d/.test(out[1])) return null;
  return out;
}
// The way that fits most of the positions, when they do not fit as they come.
const usual = { 2: [2, 0, 0], 3: [2, 1, 0], 4: [2, 1, 1], 5: [2, 2, 1], 6: [2, 2, 2] };
usual[7] = [3, 2, 2];
export function guessPosition(texts, names, plan) {
  const count = (how) => {
      const { place } = translator({ ...names, position: how }, plan);
      return texts.filter((s) => place(s).ok).length;
    },
    options = [];
  for (const total of new Set(texts.map((s) => plain(s).length)))
    for (let block = 1; block < 6; block++) {
      const [bay, row, tier] = usual[total - block] ?? [];
      if (bay) options.push({ mode: "chars", skip: 0, block, bay, row, tier });
    }
  for (const [skip, block] of [
    [0, 2],
    [1, 1],
  ])
    options.push({ mode: "parts", skip, block, bay: 0, row: 0, tier: 0 });
  const scored = options.map((how) => ({ how, n: count(how) })).sort((a, b) => b.n - a.n),
    [best] = scored;
  return best && best.n > count(null) + texts.length / 5 ? best.how : null;
}

export const domains = ["equipment", "place", "quay", "bollard", "status", "type"];
export const label = (s) => flat(s).slice(0, 120); // how a name is written in the table
// Every answer has the name for the plan, whether it was found and the part to look up.
export function translator({ tables = {}, rules = {}, position } = {}, plan) {
  const made = Object.fromEntries(domains.map((d) => [d, (rules[d] ?? []).map(rule)])),
    places = placesOf(plan),
    areas = [...plan.blocks, ...plan.zones],
    only = (list, test) => {
      const found = list.filter(test);
      return found.length === 1 ? found[0] : undefined;
    };
  // What the terminal wrote by hand is right even if the plan does not have it.
  const byHand = (domain, text) => Object.hasOwn(tables[domain] ?? {}, label(text));
  const own = (domain, text) => {
    if (byHand(domain, text)) return tables[domain][label(text)] || text;
    for (const apply of made[domain]) {
      const to = apply(text);
      if (to !== null) return to;
    }
  };
  const numbered = (text) => /^([A-Z]*)0*(\d+)$/.exec(plain(text)),
    same = (list, text) =>
      only(list, (o) => plain(o) === plain(text)) ?? only(list, (o) => short(o) === short(text));

  function machine(text) {
    const s = plain(text),
      [, word, n] = numbered(text) ?? [],
      kind = (w) => Object.keys(machines).find((k) => machines[k].includes(w));
    const whole = same([...plan.sts, ...plan.rtg], text);
    if (whole) return { to: whole, kind: plan.sts.includes(whole) ? "sts" : "rtg" };
    if (word && kind(word) === "sts")
      return { kind: "sts", to: only(plan.sts, (o) => Number(o.slice(4)) === Number(n)) };
    // A yard crane goes with its block: YC-A03.
    for (const w of machines.rtg)
      if (s.startsWith(w) && s.length > w.length) {
        const block = same(plan.blocks, s.slice(w.length));
        if (block) return { kind: "rtg", to: `RTG-${block}` };
      }
    return { kind: kind(word ?? s.replace(/\d.*$/, "")) ?? "other" };
  }
  function equipment(text) {
    const auto = machine(text),
      set = own("equipment", text),
      to = set ?? auto.to;
    const kind = plan.sts.includes(to) ? "sts" : plan.rtg.includes(to) ? "rtg" : auto.kind;
    const ok = ["sts", "rtg"].some((k) => plan[k].includes(to));
    return {
      to: to ?? text,
      kind,
      ok: ok || kind === "truck" || byHand("equipment", text),
      key: label(text),
    };
  }
  const area = (name) => own("place", name) ?? same(areas, name),
    real = (name, text) =>
      Boolean(findPlace(name, places)) || name === itsShip || byHand("place", text);
  // `ship` is the one of the order, and `ships` tells whether a text is the name of any.
  function place(text, ship = "", ships) {
    const answer = (to, key = label(text), ok = true) => {
      if (to === itsShip) return { to: ship || text, ok, key, kind: "ship" };
      return { to, ok, key };
    };
    const s = plain(text);
    const mine = plain(ship),
      cell = mine.length > 3 && s.startsWith(mine); // EDIFACT writes the ship and the cell
    if ((mine && s === mine) || cell || ships?.has(s) || same(plan.ships, text))
      return { to: text, ok: true, kind: "ship" };
    const set = own("place", text);
    if (set !== undefined) return answer(set, label(text), real(set, text));
    if (nowhere.includes(s)) return { to: text, ok: false, kind: "none" };
    const parts = split(text, position);
    if (parts) {
      const [block, ...rest] = parts,
        to = area(block);
      if (to === itsShip || to === gate) return answer(to, block);
      return answer([to ?? block, ...rest].join("-"), block, to ? real(to, block) : false);
    }
    const [first = s, second] = cut(text);
    if (gates.includes(first.replace(/\d+$/, ""))) return answer(gate, first);
    if (aboard.includes(first)) return answer(itsShip, first);
    const there = findPlace(text, places);
    if (there) return answer(text, label(there.name));
    const all = same(areas, text); // a-03
    if (all) return answer(all);
    const to = area(first);
    if (to === itsShip || to === gate) return answer(to, first);
    if (to !== undefined)
      return answer(second ? to + text.trim().slice(first.length) : to, first, real(to, first));
    return answer(text, second && /\d/.test(text) ? first : label(text), false);
  }
  const bare = (s) =>
    short(plain(s).replace(/^(MUELLE|ATRAQUE|BERTH|QUAY|PIER|DOCK|WHARF|MOLL)(?=.)/, ""));
  function quay(text) {
    const names = plan.quays.map((q) => q.name),
      number = (s) => /^[A-Z]?(\d+)$/.exec(bare(s))?.[1];
    const to =
      own("quay", text) ??
      same(names, text) ??
      only(names, (o) => bare(o) === bare(text)) ??
      only(names, (o) => number(o) && number(o) === number(text)) ??
      (names.length === 1 ? names[0] : undefined);
    return { to: to ?? text, ok: names.includes(to) || byHand("quay", text), key: label(text) };
  }
  // `where` is the quay, already with its name in the plan.
  function bollard(text, where) {
    const here = plan.quays.find((q) => q.name === where),
      list = here?.bollards ?? [...new Set(plan.quays.flatMap((q) => q.bollards))],
      number = (s) => /^[A-Z]*[-. ]*0*(\d+)(?:[.,+]\d+)?$/.exec(flat(s))?.[1];
    const to =
      own("bollard", text) ??
      same(list, text) ??
      list.find((o) => number(o) && number(o) === number(text));
    return { to: to ?? text, ok: list.includes(to) || byHand("bollard", text), key: label(text) };
  }
  function meaning(domain, text) {
    const to =
      own(domain, text) ??
      Object.keys(meanings[domain]).find((k) => meanings[domain][k].includes(plain(text)));
    return { to: to ?? text, ok: to !== undefined, key: label(text) };
  }
  const status = (text) => meaning("status", text),
    type = (text) => meaning("type", text);

  // The texts of the TOS that change stay in `tos`.
  function told(row, next) {
    const before = Object.fromEntries(
      Object.keys(next)
        .filter((k) => String(next[k]) !== String(row[k]))
        .map((k) => [k, row[k]]),
    );
    return Object.keys(before).length ? { ...row, ...next, tos: before } : row;
  }
  const ends = (row) => {
    const where = row.quay && quay(row.quay).to;
    return {
      ...(row.quay && { quay: where }),
      ...(row.bollardFrom && { bollardFrom: bollard(row.bollardFrom, where).to }),
      ...(row.bollardTo && { bollardTo: bollard(row.bollardTo, where).to }),
    };
  };
  return {
    equipment,
    place,
    quay,
    bollard,
    status,
    type,
    job: (j, ships) =>
      told(j, {
        ...ends(j),
        ...(j.equipment && { equipment: equipment(j.equipment).to }),
        ...(j.status && { status: status(j.status).to }),
        ...(j.type && { type: type(j.type).to }),
        origin: place(j.origin, j.vessel, ships).to,
        destination: place(j.destination, j.vessel, ships).to,
      }),
    call: (c) =>
      told(c, {
        ...ends(c),
        ...(c.cranes && { cranes: c.cranes.map((name) => equipment(name).to) }),
      }),
  };
}
// As it came from the TOS.
export function original({ tos, ...row }) {
  return { ...row, ...tos };
}
export const shipNames = (list) => new Set(list.filter(Boolean).map(plain));

// ---- The names that a list of orders and one of calls bring, with how many times each.
export const maxNames = 4000;
export function collect(jobs, calls) {
  const found = Object.fromEntries(domains.map((d) => [d, new Map()])),
    ships = shipNames([...jobs.map((j) => j.vessel), ...calls.map((c) => c.name)]);
  const add = (domain, text, extra) => {
    if (!text) return;
    const key = extra ? `${text}\n${extra}` : text,
      one = found[domain].get(key);
    if (one) one[1]++;
    else if (found[domain].size < maxNames)
      found[domain].set(key, extra ? [text, 1, extra] : [text, 1]);
  };
  for (const j of jobs) {
    add("equipment", j.equipment);
    add("status", j.status);
    add("type", j.type);
    for (const end of [j.origin, j.destination]) if (!ships.has(plain(end))) add("place", end);
  }
  for (const row of [...jobs, ...calls]) {
    add("quay", row.quay);
    add("bollard", row.bollardFrom, row.quay);
    add("bollard", row.bollardTo, row.quay);
  }
  for (const c of calls) for (const name of c.cranes ?? []) add("equipment", name);
  return Object.fromEntries(domains.map((d) => [d, [...found[d].values()]]));
}
