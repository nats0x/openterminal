// What does not fit between the orders of the TOS and the plan: a line over their list with how many
// orders it is and, under it, a button for each warning. The chosen one leaves only its orders in the
// list, and the camera goes to its block.
import { t } from "../i18n/index.js";
import { causes, mismatches } from "../model/mismatch.js";
import { $, all, icon, make, text } from "./dom.js";

// `approach` takes the camera to a block, or to none, and says whether the list covers it. `sift` draws
// the list again after a choice.
// `ways` has what the installed application can open to put a warning right: the "names" of the
// assistant and the "plan" on the drawing board, which gets the name of the block.
export function warnings(G, { approach, sift, ways }) {
  const titles = {
      place: t("Sin sitio en el plano"),
      size: t("Posiciones que no caben"),
      clash: t("Contradicciones"),
      load: t("Refrigerados y peligrosas"),
      gear: t("Grúas, muelles y barcos"),
    },
    line = $("#warningsLine"),
    box = $("#warningList"),
    says = make("span", ""),
    nodes = new Map(), // the button of each warning, by its id
    lists = new Map(
      causes.map((cause) => {
        const section = make("div", ""),
          list = make("ul", "");
        section.append(make("h3", "", titles[cause]), list);
        box.append(section);
        return [cause, list];
      }),
    );
  line.append(icon("warning"), says, icon("down"));
  let found = [],
    odd = new Map(), // what is said of each order, by its id
    byFile = false,
    chosen = null,
    covered = false,
    order = "";

  const many = (n) => (n === 1 ? t("1 orden") : t("{n} órdenes", { n }));
  // The buttons that lead to the block, if it is not in sight, and to where a warning is put right. The
  // names of the assistant are only for what comes from the connector.
  function doors({ fix, block }) {
    const names = !byFile && /names|both/.test(fix) && ways.names,
      plan = fix && (fix !== "names" || !names) && ways.plan;
    return [
      covered && [t("Ver el bloque"), () => $("#closeJobs").click()],
      names && [t("Emparejar el nombre"), names],
      plan && [t("Cambiar el plano"), () => plan(block)],
    ].flatMap((door) => {
      if (!door) return [];
      const b = make("button", "", door[0]);
      b.onclick = door[1];
      return [b];
    });
  }
  // Makes the row of a warning, empty
  function node(id) {
    const li = make("li", ""),
      button = make("button", ""),
      item = {
        li,
        button,
        text: make("span", ""),
        count: make("b", ""),
        doors: make("div", "tabs"),
      };
    button.append(item.text, item.count);
    li.append(button, item.doors);
    // A second press leaves it.
    button.onclick = () => choose(chosen === id ? null : id);
    nodes.set(id, item);
    return item;
  }
  function choose(id) {
    chosen = id;
    covered = approach(found.find((w) => w.id === id)?.block);
    draw();
    nodes.get(id)?.li.scrollIntoView({ block: "nearest" });
    sift();
  }
  // Writes only what changes: the connector may bring another list in the middle of a click.
  function draw() {
    const n = odd.size;
    text(
      says,
      n === 1
        ? t("1 orden no encaja con el plano")
        : t("{n} órdenes no encajan con el plano", { n }),
    );
    // The dot is seen with the panel closed too.
    for (const b of all('#menuButton,#menu [data-panel="jobs"],#showTos')) {
      b.classList.toggle("misfit", n > 0);
      if (b.id !== "menuButton") b.ariaDescription = n ? t("Avisos: {n}", { n: found.length }) : "";
    }
    const present = new Set(found.map((w) => w.id));
    for (const [id, { li }] of nodes)
      if (!present.has(id)) {
        li.remove();
        nodes.delete(id);
      }
    for (const w of found) {
      const item = nodes.get(w.id) ?? node(w.id),
        mine = w.id === chosen,
        leads = mine ? [w.fix, w.block, covered].join() : "";
      text(item.text, w.text);
      text(item.count, many(w.jobs.length));
      item.button.ariaPressed = String(mine);
      if (item.leads === leads) continue;
      item.leads = leads;
      item.doors.replaceChildren(...(mine ? doors(w) : []));
    }
    // Moving a row takes the focus away, so it is only done when the order changes.
    const next = found.map((w) => `${w.cause} ${w.id}`).join("\n");
    if (next === order) return;
    order = next;
    const focused = document.activeElement;
    for (const w of found) lists.get(w.cause).append(nodes.get(w.id).li);
    if (box.contains(focused)) focused.focus();
    for (const list of lists.values()) list.parentNode.hidden = !list.children.length;
  }
  // Closing the list, or going back to the usual view, leaves the chosen one.
  const leave = () => chosen !== null && choose(null);
  line.onclick = () => {
    box.hidden = !box.hidden;
    line.ariaExpanded = String(!box.hidden);
    if (box.hidden) leave();
  };
  $("#reset").addEventListener("click", leave);
  return {
    // Looks for warnings in a list of orders. `facts` are the ones of mismatches(), and `file` tells
    // that the list comes from one.
    check(jobs, facts, file) {
      byFile = file;
      found = mismatches(jobs, G, facts);
      odd = new Map();
      for (const w of found)
        for (const id of w.jobs) odd.set(id, odd.has(id) ? `${odd.get(id)} ${w.text}` : w.text);
      if (chosen !== null && !found.some((w) => w.id === chosen)) {
        chosen = null;
        approach();
      }
      draw();
    },
    // What is said of an order, or undefined
    of: (id) => odd.get(id),
    // The orders of a list that the chosen warning has, or all of them
    keep(jobs) {
      const own = found.find((w) => w.id === chosen);
      if (!own) return jobs;
      const ids = new Set(own.jobs);
      return jobs.filter((j) => ids.has(j.id));
    },
  };
}
