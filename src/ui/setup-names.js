// Step of the names: what the TOS calls each thing and what it is on the plan.
import { t } from "../i18n/index.js";
import { phrase } from "../i18n/phrase.js";
import {
  domains,
  gate,
  guessPosition,
  itsShip,
  rule,
  slots,
  statuses,
  translator,
  types,
} from "../model/names.js";
import { button, choice, el, field, para, table } from "./setup-kit.js";

const shown = 150; // rows of a table
// The gates are called the same in every plan, in Spanish, so they are translated to show them.
const label = (name) => (name.startsWith(gate) ? phrase(name) : name);
// Heading of each domain
const titles = () => ({
  equipment: t("Grúas y equipos"),
  place: t("Bloques y puerta"),
  quay: t("Muelles"),
  bollard: t("Bolardos"),
  status: t("Estados de una orden"),
  type: t("Tipos de movimiento"),
});
const samples = {
  equipment: ["QC{n}", "STS-{n:2}"],
  place: ["Y{x}{n}", "{x}{n:2}"],
  quay: ["ATRAQUE {n}", "Muelle {n}"],
  bollard: ["N{n}", "B{n:2}"],
};

// `plan` is only the names of its pieces, from known(). What is chosen stays here until next()
// saves it, and `found` has the names that the data bring, once they have been read.
export function namesStep({ draft, api, plan }) {
  const own = draft.names ?? {},
    tables = Object.fromEntries(domains.map((d) => [d, { ...own.tables?.[d] }])),
    rules = Object.fromEntries(
      domains.map((d) => [d, (own.rules?.[d] ?? []).map((r) => ({ ...r }))]),
    ),
    body = el("div", { className: "stack" });
  // null when they are not split, and undefined until it is chosen or guessed. The connector saves
  // that one as null too.
  let position = own.position,
    found = null;

  // A rule as a function, or null while it is half written or wrong
  const valid = (r) => {
    try {
      return rule(r);
    } catch {
      return null;
    }
  };
  // What is chosen so far, as translator() and the connector take it. The wrong rules stay out.
  const setting = () => ({
    tables,
    rules: Object.fromEntries(domains.map((d) => [d, rules[d].filter(valid)])),
    position,
  });

  // The names of a domain with what they become, the unmatched ones first. Those with the same key
  // go together, and the names of ships or of no place are left out.
  function listOf(domain, own) {
    const all = new Map();
    for (const [text, count, quay] of found[domain]) {
      const said =
        domain === "bollard"
          ? own.bollard(text, quay && own.quay(quay).to)
          : own[domain](text, domain === "place" ? t("el buque de la orden") : undefined);
      if (said.kind === "ship" && !said.key) continue;
      if (said.kind === "none") continue;
      const one = all.get(said.key);
      if (one) one.count += count;
      else all.set(said.key, { ...said, text, count });
    }
    return [...all.values()].sort(
      (a, b) => a.ok - b.ok || a.key.localeCompare(b.key, undefined, { numeric: true }),
    );
  }
  const groups = {
    // Choices of the domain, as [title, names]. The plan has no names for the trucks.
    equipment: () => [
      [t("Grúas de muelle"), plan.sts],
      [t("Grúas de patio"), plan.rtg],
    ],
    // At the end, the gates and the ship of each order
    place: () => [
      [t("Bloques"), plan.blocks],
      [t("Zonas"), plan.zones],
      ["", [...plan.gates, itsShip]],
    ],
    // Every quay of the plan
    quay: () => [["", plan.quays.map((q) => q.name)]],
    // Once each, though several quays have the same
    bollard: () => [["", [...new Set(plan.quays.flatMap((q) => q.bollards))]]],
    // The five that the viewer knows
    status: () => [["", statuses]],
    // The five types that it knows
    type: () => [["", types]],
  };
  // Text of a choice. `itsShip` is a mark and not a name.
  const nameOf = (v) => (v === itsShip ? t("El buque de la orden") : phrase(v));

  // List to choose what a name of the TOS is, which goes to `tables` and wins over the rules. ""
  // leaves the name as it comes, and "?" is for no answer yet.
  function picker(domain, one, own) {
    const byHand = Object.hasOwn(tables[domain], one.key),
      // Of a position only the block is chosen. The star stands for the ship of the order.
      block = domain === "place" && own.place(one.key, "*").to,
      now = block === "*" ? itsShip : block || one.to,
      select = el("select", { ariaLabel: t("Qué es {name}", { name: one.key }) });
    if (!one.ok) select.add(new Option(t("Elige…"), "?"));
    select.add(new Option(t("Dejarlo como viene"), ""));
    for (const [title, list] of groups[domain]()) {
      const options = list.map((v) => new Option(nameOf(v), v));
      if (!options.length) continue;
      select.append(...(title ? [el("optgroup", { label: title }, options)] : options));
    }
    const kept = tables[domain][one.key];
    let value = byHand ? kept : one.ok ? now : "?";
    // A crane that was chosen with a name that it had before goes by the one that it has now.
    if (domain === "equipment" && kept) value = one.to;
    // The name may not be on the list: from a rule, chosen for another plan or in other capitals.
    if (![...select.options].some((o) => o.value === value)) select.add(new Option(value, value));
    select.value = value;
    // refresh() makes all the lists again, so the focus goes to the one that replaces this.
    select.onchange = () => {
      if (select.value === "?") delete tables[domain][one.key];
      else tables[domain][one.key] = select.value;
      refresh();
      // The row may have moved with its new answer.
      const next = [...body.querySelectorAll("select[data-name]")].find(
        (s) => s.dataset.name === select.dataset.name,
      );
      next?.focus();
    };
    select.dataset.name = `${domain} ${one.key}`;
    return select;
  }
  // Groups of machines, by the `kind` that translator() gives. The unknown ones go first.
  const kinds = () => ({
    other: t("Sin reconocer"),
    sts: t("Grúas de muelle"),
    rtg: t("Grúas de patio"),
    truck: t("Tractoras"),
  });
  // Up to `shown` rows of a domain, or of each kind of machine, and how many are left out
  function tableOf(domain, list, own) {
    // A name, how many times it comes and what it is. Any truck is right, so it has no list.
    const row = (one) =>
      el(
        "tr",
        { className: one.ok ? "" : "odd" },
        el(
          "td",
          {},
          el("b", { textContent: one.key }),
          el("small", { textContent: `×${one.count}` }),
        ),
        el(
          "td",
          {},
          one.kind === "truck" ? el("span", { textContent: one.to }) : picker(domain, one, own),
          domain === "place" &&
            ![one.key, one.to].includes(one.text) &&
            el("small", { textContent: `${one.text} → ${label(one.to)}` }),
        ),
      );
    const rows = [];
    if (domain === "equipment")
      for (const [kind, title] of Object.entries(kinds())) {
        const some = list.filter((o) => o.kind === kind);
        if (!some.length) continue;
        rows.push(
          el(
            "tr",
            { className: "group" },
            el("th", { colSpan: 2, scope: "rowgroup", textContent: title }),
          ),
          ...some.slice(0, shown).map(row),
          ...(some.length > shown
            ? [
                el(
                  "tr",
                  {},
                  el("td", { colSpan: 2, textContent: t("y {n} más", { n: some.length - shown }) }),
                ),
              ]
            : []),
        );
      }
    else rows.push(...list.slice(0, shown).map(row));
    const hidden = domain === "equipment" ? 0 : list.length - shown;
    return [
      table(titles()[domain], [t("En el TOS"), t("En el plano")], rows),
      hidden > 0 && para(t("y {n} más", { n: hidden })),
    ].filter(Boolean);
  }

  // ---- Rules
  let typing = 0; // the table waits until the last key
  // A rule with what it changes next to it. Writing changes `r`, which is the one in `rules`.
  function ruleRow(domain, r) {
    const said = el("small"),
      // One side of the rule, `from` or `to`, with the sample of its domain
      input = (k, name) => {
        const [from, to] = samples[domain],
          box = el("input", {
            value: r[k],
            maxLength: 60,
            placeholder: k === "from" ? from : to,
            ariaLabel: name,
            spellcheck: false,
          });
        // What it changes is told at every key, and the tables wait until 0.2 s after the last one.
        box.oninput = () => {
          r[k] = box.value;
          tell();
          clearTimeout(typing);
          typing = setTimeout(refresh, 200);
        };
        return box;
      };
    // How many names fit the rule, with three of them. The table or a rule before it may still win.
    // What is wrong waits for both sides.
    const tell = () => {
      let apply = null;
      said.className = "";
      try {
        apply = rule(r);
      } catch (e) {
        said.textContent = r.from && r.to ? e.message : "";
        said.className = "bad";
        return;
      }
      const texts = [...new Set(found[domain].map(([text]) => text))].filter(
        (text) => apply(text) !== null,
      );
      said.textContent = texts.length
        ? `${texts.length === 1 ? t("Cambia un nombre") : t("Cambia {n} nombres", { n: texts.length })}: ${texts
            .slice(0, 3)
            .map((text) => `${text} → ${apply(text)}`)
            .join(", ")}`
        : t("Ningún nombre encaja.");
    };
    tell();
    return el(
      "li",
      {},
      input("from", t("En el TOS")),
      el("span", { textContent: "→", ariaHidden: "true" }),
      input("to", t("En el plano")),
      button(
        "×",
        () => {
          rules[domain].splice(rules[domain].indexOf(r), 1);
          drawRules(domain);
          refresh();
          // It is a change of this step, as writing in a field.
          boxes[domain].rules.dispatchEvent(new Event("change", { bubbles: true }));
        },
        { ariaLabel: t("Quitar la regla") },
      ),
      said,
    );
  }
  const boxes = {};
  // Rules of a domain and the button to add one, in the box that draw() has made for them
  function drawRules(domain) {
    const some = rules[domain].length > 0;
    boxes[domain].rules.replaceChildren(
      ...[
        some &&
          para(
            t(
              "{n} es un número y {x} cualquier texto. {n:2} lo escribe con dos cifras. Las mayúsculas, los guiones y los espacios dan igual.",
            ),
          ),
        some && el("ul", { className: "rules" }, ...rules[domain].map((r) => ruleRow(domain, r))),
        button(t("Cambiar muchos con una regla"), () => {
          rules[domain].push({ from: "", to: "" });
          drawRules(domain);
          [...boxes[domain].rules.querySelectorAll("li")].at(-1).querySelector("input").focus();
        }),
      ].filter(Boolean),
    );
  }

  // ---- Positions
  const cutting = el("div", { className: "stack" }),
    cutSaid = el("div", { className: "cuts" });
  // Fields for `position`. refresh() leaves them as they are, so that writing keeps the focus.
  function drawCut() {
    const how = choice(
      [
        ["", t("Tal como vienen")],
        ["chars", t("Todo seguido, contando letras y cifras")],
        ["parts", t("Con separadores, por trozos")],
      ],
      position?.mode ?? "",
      (mode) => {
        // The usual sizes to start from: A030804 is block A03, bay 08, row 0 and tier 4.
        position = {
          "": null,
          chars: { mode, skip: 0, block: 3, bay: 2, row: 1, tier: 1 },
          parts: { mode, skip: 0, block: 1, bay: 0, row: 0, tier: 0 },
        }[mode];
        drawCut();
        refresh();
        cutting.querySelector("select").focus();
      },
    );
    const names = {
      skip: t("Se saltan"),
      block: t("Bloque"),
      bay: t("Bahía"),
      row: t("Fila"),
      tier: t("Altura"),
    };
    // How many characters go to each slot or, with separators, how many parts go to the first two
    const sizes =
      position &&
      (position.mode === "parts" ? slots.slice(0, 2) : slots).map((k) => {
        const input = el("input", {
          type: "number",
          min: k === "block" ? 1 : 0,
          max: 20,
          value: position[k],
        });
        // Until the number is right nothing changes.
        input.oninput = () => {
          const n = Number(input.value);
          if (!input.value || !Number.isInteger(n) || n < +input.min || n > 20) return;
          position[k] = n;
          refresh();
        };
        return field(names[k], input);
      });
    cutting.replaceChildren(
      ...[
        field(t("Cómo se parten las posiciones"), how),
        sizes && el("div", { className: "sizes" }, ...sizes),
        cutSaid,
      ].filter(Boolean),
    );
  }
  // Up to three places of the data, with some digit, that change as they are read now. It stops
  // looking when it has them.
  function tellCut(own) {
    const lines = [];
    for (const [text] of found.place) {
      if (!/\d/.test(text)) continue;
      const o = { text, ...own.place(text) };
      if (o.kind !== "ship" && o.text !== o.to) lines.push(o);
      if (lines.length === 3) break;
    }
    // By characters, each piece goes with its name. If they do not match, only the result is shown.
    cutSaid.replaceChildren(
      ...lines.map((o) => {
        const parts = position?.mode === "chars" ? o.to.split("-") : [],
          filled = position?.mode === "chars" ? slots.slice(1).filter((k) => position[k]) : [],
          names = { block: t("bloque"), bay: t("bahía"), row: t("fila"), tier: t("altura") };
        return para(
          `${o.text} → ${
            parts.length === filled.length && parts.length
              ? parts.map((p, i) => `${names[filled[i]]} ${p}`).join(", ")
              : label(o.to)
          }`,
        );
      }),
    );
  }

  const sum = el("p", { role: "status" });
  // To call after any change in `tables`, `rules` or `position`. It translates all the names again,
  // up to 4,000 for each domain, and replaces the tables with everything in them.
  function refresh() {
    const own = translator(setting(), plan);
    let total = 0,
      good = 0;
    for (const domain of Object.keys(boxes)) {
      const list = listOf(domain, own),
        odd = list.filter((o) => !o.ok).length,
        { head, table } = boxes[domain];
      total += list.length;
      good += list.length - odd;
      head.textContent = odd
        ? odd === 1
          ? t("1 sin emparejar")
          : t("{n} sin emparejar", { n: odd })
        : t("Todo emparejado");
      head.className = odd ? "bad" : "";
      table.replaceChildren(...tableOf(domain, list, own));
    }
    tellCut(own);
    sum.textContent = total
      ? t("{good} de {total} nombres emparejados. Los demás se ven como los escribe el TOS.", {
          good,
          total,
        })
      : t("No ha llegado ningún nombre que emparejar.");
  }
  // Makes the step from `found`, with a section for each domain that has names to look at
  function draw() {
    for (const d of Object.keys(boxes)) delete boxes[d];
    const own = translator(setting(), plan),
      parts = domains
        .filter((d) => found[d].length && listOf(d, own).length)
        .map((domain) => {
          // The section opens if something in it has no match. refresh() fills its box.
          const box = {
            head: el("small"),
            rules: el("div", { className: "stack" }),
            table: el("div"),
          };
          boxes[domain] = box;
          if (samples[domain]) drawRules(domain);
          if (domain === "place") drawCut();
          return el(
            "details",
            { open: listOf(domain, own).some((o) => !o.ok) },
            el("summary", {}, el("b", { textContent: titles()[domain] }), " ", box.head),
            domain === "place" && cutting,
            box.table,
            samples[domain] && box.rules,
          );
        });
    body.replaceChildren(
      sum,
      ...parts,
      el("div", {}, button(t("Volver a leer los nombres"), read)),
    );
    refresh();
  }
  // Asks for the names that the data bring. The connector reads them all for it, so it may take a
  // minute. While `position` is undefined, it also guesses it.
  async function read() {
    body.replaceChildren(para(t("Leyendo los nombres del TOS…")));
    try {
      const answer = await api("found", {});
      found = answer.names;
      if (position === undefined) {
        const texts = found.place.map(([text]) => text);
        position = guessPosition(texts.slice(0, 400), setting(), plan) ?? undefined;
      }
      draw();
    } catch (e) {
      body.replaceChildren(
        para(e.message, "bad"),
        el("div", {}, button(t("Volver a leer los nombres"), read)),
      );
    }
  }
  read();
  return {
    title: t("Nombres"),
    lead: t(
      "A la izquierda, cómo llama tu TOS a cada cosa. A la derecha, lo que es en el plano. Revisa lo que está sin emparejar.",
    ),
    body,
    // An empty rule does not count, but a half written one stops here: setting() would lose it.
    async next() {
      const wrong = domains.flatMap((d) => rules[d]).find((r) => (r.from || r.to) && !valid(r));
      if (wrong) throw Error(t("Hay una regla a medias. Termínala o quítala."));
      return api("names", setting());
    },
  };
}
