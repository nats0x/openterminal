// What the TOS calls each thing, told with the names of the plan. A name is looked up in the
// table of the terminal, then in its rules and at last by its name or its number, with any of the
// usual prefixes.
import { quaysOf } from "./berthing.js";
import { fault } from "./fault.js";
import { yardCrane } from "./sim.js";

// Capitals without accents, trimmed. The signs and the spaces inside stay. Nothing at all gives "".
export const flat = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
// How two names are compared: letters and digits only, so «sts-03» is STS03.
export const plain = (s) => flat(s).replace(/[^A-Z0-9]/g, "");
// The same without the zeros on the left of each number.
export const short = (s) => plain(s).replace(/(^|[A-Z])0+(?=\d)/g, "$1");
// The parts of a position between its separators, without the empty ones
const cut = (s) =>
  flat(s)
    .split(/[-. /_:]+/)
    .filter(Boolean);
// For the lists below, which are compared with plain(): in capitals, without accents or signs.
const words = (s) => s.split(" ");

// Usual prefixes of each machine.
export const machines = {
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
export const gates = words("PUERTA GATE GATEIN GATEOUT GARITA PORTERIA"),
  aboard = words("BUQUE BARCO VESSEL SHIP VSL"),
  nowhere = words(
    "SININDICAR UNKNOWN UNK NA NONE NULL DESCONOCIDO TBD TBA TBC XXX 0 00 PENDIENTE PENDING UNASSIGNED NOTASSIGNED UNPLANNED SINASIGNAR NOASIGNADO NOASIGNADA PORASIGNAR PORDEFINIR SINPOSICION SINUBICAR",
  );
export const gate = "Puerta",
  itsShip = "@buque"; // in the table, the ship of each order

// Names of the plan.
export function known(G) {
  // The plan may keep spaces around a name
  const names = (list) => list.map((o) => o.name.trim());
  return {
    sts: G.cranes.map((_, i) => `STS-${String(i + 1).padStart(2, "0")}`),
    rtg: G.plan.blocks.map(yardCrane),
    blocks: names(G.plan.blocks),
    zones: names(G.zones),
    ships: G.berths.map((b) => b.vessel),
    // The first one goes without its number.
    gates: G.gates.map((_, i) => (i ? `${gate} ${i + 1}` : gate)),
    quays: quaysOf(G).map(({ name, bollards }) => ({ name, bollards: bollards.map((b) => b.id) })),
  };
}
// The crane of the plan that a terminal wrote in its table or its rules. The automatic ones were also called
// RTG before, and the names that a terminal already has are to be right.
const craneOf = (to, { sts, rtg }) =>
  [to, to.replace(/^RTG-/, "ASC-")].find((name) => sts.includes(name) || rtg.includes(name));
// The place that a position is in. After the name there is a separator, or a change between
// letters and digits: 1A0304 is in 1A.
export const findPlace = (value, places) =>
  places.find(({ name }) => {
    // The first name that fits wins, so the longest ones have to come first. Accents count.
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
// The list for findPlace(), the longest names first: «Reefer 2» is not to be taken for «Reefer».
export const placesOf = ({ blocks, zones, ships, gates = [gate] }) =>
  [...blocks, ...zones, ...ships, ...gates, "GATE"]
    .map((name) => ({ name }))
    .sort((a, b) => b.name.length - a.name.length);

// ---- Rules: «QC{n}» → «STS-{n:2}». {n} and {m} are numbers, {x} and {y} letters and digits
// without separators.
const hole = /\{([^{}]*)\}/;
// One side of a rule as a list of { text } and { name, size, digits }. A size of 0 is any length.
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
// A rule as a function that gives the new name, or null when the text does not fit. A wrong rule
// throws here, and that is how the assistant and the server check it.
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
        if (!p.name) return [...plain(p.text)].join(gap);
        if (!p.digits) return p.size ? `([A-Z0-9]{${p.size}})` : "([A-Z0-9]+?)";
        return p.size ? `(\\d{${p.size}})` : "(\\d+)";
      })
      .filter(Boolean)
      .join(gap),
    whole = new RegExp(`^${gap}${form}${gap}$`);
  // Separators do not count, and neither do the zeros on the left of a number without a size: for
  // QC{n}, QC7 and «qc-007» are the same.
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
// The block of a position and then its bay, row and tier, as far as `how` has them, or null when
// the text does not fit. With separators, all that goes after the block stays as it comes.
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
// Characters of bay, row and tier by how many are left after the block
const usual = { 2: [2, 0, 0], 3: [2, 1, 0], 4: [2, 1, 1], 5: [2, 2, 1], 6: [2, 2, 2] };
usual[7] = [3, 2, 2];
// The way that finds the most texts in the plan, or null unless it beats no way at all by more than
// a fifth of them. It places each text in each way, so the assistant only gives it some hundreds.
export function guessPosition(texts, names, plan) {
  // How many of the texts are found in the plan when their positions are read in a way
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
// Every answer has the name for the plan in `to` and whether it was found in `ok`. `key` is the
// part to look up in the table, and the name of a ship or of no place at all goes without it.
export function translator({ tables = {}, rules = {}, position } = {}, plan) {
  const made = Object.fromEntries(domains.map((d) => [d, (rules[d] ?? []).map(rule)])),
    places = placesOf(plan),
    areas = [...plan.blocks, ...plan.zones],
    cranes = [...plan.sts, ...plan.rtg],
    bollards = [...new Set(plan.quays.flatMap((q) => q.bollards))],
    // The only one that passes the test, or undefined when none or several do
    only = (list, test) => {
      const found = list.filter(test);
      return found.length === 1 ? found[0] : undefined;
    };
  // What the terminal wrote by hand is right even if the plan does not have it.
  const byHand = (domain, text) => Object.hasOwn(tables[domain] ?? {}, label(text));
  // What the terminal has said: its table or, if not, the first of its rules that fits. undefined
  // when it has said nothing. An empty name in the table leaves the text as it came.
  const own = (domain, text) => {
    if (byHand(domain, text)) return tables[domain][label(text)] || text;
    for (const apply of made[domain]) {
      const to = apply(text);
      if (to !== null) return to;
    }
  };
  // Letters and number of a name such as QC-03, or null when it is made in another way
  const numbered = (text) => /^([A-Z]*)0*(\d+)$/.exec(plain(text));
  // The names of a list by how they are read, so that looking one up does not go through all of
  // them: this is done several times for each of thousands of orders. Two alike are nobody. The
  // lists have to be always the same ones, as each new one is indexed again.
  const indexes = new WeakMap();
  // A list by plain() and by short(), read once.
  function index(list) {
    const made = [plain, short].map((read) => {
      const at = new Map();
      for (const o of list) at.set(read(o), at.has(read(o)) ? undefined : o);
      return at;
    });
    indexes.set(list, made);
    return made;
  }
  // The name of a list that reads like the text, with or without its zeros on the left
  const same = (list, text) => {
    const [whole, bare] = indexes.get(list) ?? index(list);
    return whole.get(plain(text)) ?? bare.get(short(text));
  };

  // Kind of machine of a name (sts, rtg, truck or other) and its crane in the plan, if there is one
  function machine(text) {
    const s = plain(text),
      [, word, n] = numbered(text) ?? [],
      // The kind of machine that a word names, if any
      kind = (w) => Object.keys(machines).find((k) => machines[k].includes(w));
    const whole = same(cranes, text);
    if (whole) return { to: whole, kind: plan.sts.includes(whole) ? "sts" : "rtg" };
    if (word && kind(word) === "sts")
      return { kind: "sts", to: only(plan.sts, (o) => Number(o.slice(4)) === Number(n)) };
    // A yard crane goes with its block: YC-A03.
    for (const w of machines.rtg)
      if (s.startsWith(w) && s.length > w.length) {
        const block = same(plan.blocks, s.slice(w.length));
        if (block) return { kind: "rtg", to: plan.rtg[plan.blocks.indexOf(block)] };
      }
    return { kind: kind(word ?? s.replace(/\d.*$/, "")) ?? "other" };
  }
  // A crane or a truck. Any truck is right, because the plan has no names for them.
  function equipment(text) {
    const auto = machine(text),
      set = own("equipment", text),
      to = set === undefined ? auto.to : (craneOf(set, plan) ?? set);
    const kind = plan.sts.includes(to) ? "sts" : plan.rtg.includes(to) ? "rtg" : auto.kind;
    const ok = ["sts", "rtg"].some((k) => plan[k].includes(to));
    return {
      to: to ?? text,
      kind,
      ok: ok || kind === "truck" || byHand("equipment", text),
      key: label(text),
    };
  }
  // The block or zone of a name, or what the terminal has said that it is, such as the gate
  const area = (name) => own("place", name) ?? same(areas, name),
    // Whether a name is in the plan. What the terminal wrote by hand always counts as if it were.
    real = (name, text) =>
      Boolean(findPlace(name, places)) || name === itsShip || byHand("place", text);
  // `ship` is the one of the order, and `ships` tells whether a text is the name of any. The names
  // of ships go before the table.
  function place(text, ship = "", ships) {
    // Here `itsShip` becomes the ship of the order. `key` is the part of the text to look up.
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
    const [, word, n] = /^(.*?)(\d*)$/s.exec(first);
    if (gates.includes(word)) {
      const other = plan.gates[Number(n || second) - 1] ?? gate;
      return other === gate ? answer(gate, first) : answer(other);
    }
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
  // Name of a quay without the word for quay, unless it has nothing else
  const bare = (s) =>
    short(plain(s).replace(/^(MUELLE|ATRAQUE|BERTH|QUAY|PIER|DOCK|WHARF|MOLL)(?=.)/, ""));
  const quays = plan.quays.map((q) => q.name);
  // By what the terminal has said, its name or its number. A plan with one quay takes any name.
  function quay(text) {
    // Number of a quay with one letter in front at most, such as M1
    const number = (s) => /^[A-Z]?(\d+)$/.exec(bare(s))?.[1];
    const to =
      own("quay", text) ??
      same(quays, text) ??
      only(quays, (o) => bare(o) === bare(text)) ??
      only(quays, (o) => number(o) && number(o) === number(text)) ??
      (quays.length === 1 ? quays[0] : undefined);
    return { to: to ?? text, ok: quays.includes(to) || byHand("quay", text), key: label(text) };
  }
  // `where` is the quay, already with its name in the plan.
  function bollard(text, where) {
    const here = plan.quays.find((q) => q.name === where),
      list = here?.bollards ?? bollards,
      // Number of a bollard without letters, zeros or decimals: 12 for BOL 12, B-012 and 12+5
      number = (s) => /^[A-Z]*[-. ]*0*(\d+)(?:[.,+]\d+)?$/.exec(flat(s))?.[1];
    const to =
      own("bollard", text) ??
      same(list, text) ??
      list.find((o) => number(o) && number(o) === number(text));
    return { to: to ?? text, ok: list.includes(to) || byHand("bollard", text), key: label(text) };
  }
  // A status or a type by the whole text, not by a part of it: 40WORKING says nothing.
  function meaning(domain, text) {
    const to =
      own(domain, text) ??
      Object.keys(meanings[domain]).find((k) => meanings[domain][k].includes(plain(text)));
    return { to: to ?? text, ok: to !== undefined, key: label(text) };
  }
  // A word of the TOS as one of `statuses`
  const status = (text) => meaning("status", text),
    // A word of the TOS as one of `types`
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
  // Quay and bollards of an order or of a call, only the ones that it brings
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
    // An order with the names of the plan. `ships` comes from shipNames(), once for the whole list.
    job: (j, ships) =>
      told(j, {
        ...ends(j),
        ...(j.equipment && { equipment: equipment(j.equipment).to }),
        ...(j.status && { status: status(j.status).to }),
        ...(j.type && { type: type(j.type).to }),
        origin: place(j.origin, j.vessel, ships).to,
        destination: place(j.destination, j.vessel, ships).to,
      }),
    // A call. The name of its ship stays, because the AIS is searched with it.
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
// The names of the ships as plain() leaves them, for place() and job()
export const shipNames = (list) => new Set(list.filter(Boolean).map(plain));
// What somebody has said by hand that the plan does not have, left as it came or with another name, as
// the orders have it once they are translated. For each domain that has any, a list of names.
export function settled({ tables = {} }, plan) {
  const places = placesOf(plan),
    has = {
      place: (to) => to === itsShip || findPlace(to, places),
      equipment: (to) => craneOf(to, plan),
      quay: (to) => plan.quays.some((q) => q.name === to),
      bollard: (to) => plan.quays.some((q) => q.bollards.includes(to)),
    },
    list = Object.keys(has).map((d) => [
      d,
      Object.entries(tables[d] ?? {}).flatMap(([from, to]) =>
        to && has[d](to) ? [] : [to || from],
      ),
    ]);
  return Object.fromEntries(list.filter(([, names]) => names.length));
}

// ---- The names that a list of orders and one of calls bring, with how many times each.
export const maxNames = 4000;
// For each domain, a list of [text, times], or of [text, times, quay] for the bollards that come
// with one. The places leave the ships out. From `maxNames` on, a domain takes no new names.
export function collect(jobs, calls) {
  const found = Object.fromEntries(domains.map((d) => [d, new Map()])),
    ships = shipNames([...jobs.map((j) => j.vessel), ...calls.map((c) => c.name)]);
  // Counts a name. `extra` is the quay of a bollard, whose number may be on more than one.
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
