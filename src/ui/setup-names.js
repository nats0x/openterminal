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
const label = (name) => (name === gate ? t("Puerta") : name);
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

export function namesStep({ draft, api, plan }) {
  const own = draft.names ?? {},
    tables = Object.fromEntries(domains.map((d) => [d, { ...own.tables?.[d] }])),
    rules = Object.fromEntries(
      domains.map((d) => [d, (own.rules?.[d] ?? []).map((r) => ({ ...r }))]),
    ),
    body = el("div", { className: "stack" });
  let position = own.position ?? null,
    found = null;

  const valid = (r) => {
    try {
      return rule(r);
    } catch {
      return null;
    }
  };
  const setting = () => ({
    tables,
    rules: Object.fromEntries(domains.map((d) => [d, rules[d].filter(valid)])),
    position,
  });

  // Every name of a kind, with what it becomes.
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
    equipment: () => [
      [t("Grúas de muelle"), plan.sts],
      [t("Grúas de patio"), plan.rtg],
    ],
    place: () => [
      [t("Bloques"), plan.blocks],
      [t("Zonas"), plan.zones],
      ["", [gate, itsShip]],
    ],
    quay: () => [["", plan.quays.map((q) => q.name)]],
    bollard: () => [["", [...new Set(plan.quays.flatMap((q) => q.bollards))]]],
    status: () => [["", statuses]],
    type: () => [["", types]],
  };
  const nameOf = (v) => (v === itsShip ? t("El buque de la orden") : phrase(v));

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
    const value = byHand ? tables[domain][one.key] : one.ok ? now : "?";
    // A name that a rule gives and the plan does not have
    if (![...select.options].some((o) => o.value === value)) select.add(new Option(value, value));
    select.value = value;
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
  const kinds = () => ({
    other: t("Sin reconocer"),
    sts: t("Grúas de muelle"),
    rtg: t("Grúas de patio"),
    truck: t("Tractoras"),
  });
  function tableOf(domain, list, own) {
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
  function ruleRow(domain, r) {
    const said = el("small"),
      input = (k, name) => {
        const [from, to] = samples[domain],
          box = el("input", {
            value: r[k],
            maxLength: 60,
            placeholder: k === "from" ? from : to,
            ariaLabel: name,
            spellcheck: false,
          });
        box.oninput = () => {
          r[k] = box.value;
          tell();
          refresh();
        };
        return box;
      };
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
        },
        { ariaLabel: t("Quitar la regla") },
      ),
      said,
    );
  }
  const boxes = {};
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
  function drawCut() {
    const how = choice(
      [
        ["", t("Tal como vienen")],
        ["chars", t("Todo seguido, contando letras y cifras")],
        ["parts", t("Con separadores, por trozos")],
      ],
      position?.mode ?? "",
      (mode) => {
        position = {
          "": null,
          chars: { mode, skip: 0, block: 3, bay: 2, row: 1, tier: 1 },
          parts: { mode, skip: 0, block: 1, bay: 0, row: 0, tier: 0 },
        }[mode];
        drawCut();
        refresh();
      },
    );
    const names = {
      skip: t("Se saltan"),
      block: t("Bloque"),
      bay: t("Bahía"),
      row: t("Fila"),
      tier: t("Altura"),
    };
    const sizes =
      position &&
      (position.mode === "parts" ? slots.slice(0, 2) : slots).map((k) => {
        const input = el("input", {
          type: "number",
          min: k === "block" ? 1 : 0,
          max: 20,
          value: position[k],
        });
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
  function tellCut(own) {
    const texts = found.place.map(([text]) => text).filter((text) => /\d/.test(text)),
      lines = texts
        .map((text) => ({ text, ...own.place(text) }))
        .filter((o) => o.kind !== "ship" && o.text !== o.to)
        .slice(0, 3);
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
  function draw() {
    for (const d of Object.keys(boxes)) delete boxes[d];
    const own = translator(setting(), plan),
      parts = domains
        .filter((d) => found[d].length && listOf(d, own).length)
        .map((domain) => {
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
  async function read() {
    body.replaceChildren(para(t("Leyendo los nombres del TOS…")));
    try {
      const answer = await api("found", {});
      found = answer.names;
      if (!own.tables && !position) {
        const texts = found.place.map(([text]) => text);
        position = guessPosition(texts.slice(0, 400), setting(), plan);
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
    async next() {
      const wrong = domains.flatMap((d) => rules[d]).find((r) => (r.from || r.to) && !valid(r));
      if (wrong) throw Error(t("Hay una regla a medias. Termínala o quítala."));
      return api("names", setting());
    },
  };
}
