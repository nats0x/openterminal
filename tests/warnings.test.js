import assert from "node:assert/strict";
import test from "node:test";
import { preset, terminal } from "../src/model/layout.js";
import { job, right } from "./orders.js";

// An element of the page, with just what the list of warnings uses of one
class Element {
  children = [];
  hidden = false;
  textContent = "";
  classes = new Set();
  classList = { toggle: (name, on) => this.classes[on ? "add" : "delete"](name) };
  constructor(id = "") {
    this.id = id;
  }
  append(...list) {
    for (const e of list) {
      e.remove();
      e.parentNode = this;
      this.children.push(e);
    }
  }
  remove() {
    const list = this.parentNode?.children ?? [];
    if (list.includes(this)) list.splice(list.indexOf(this), 1);
  }
  replaceChildren(...list) {
    this.children = [];
    this.append(...list);
  }
  contains(e) {
    return e === this || this.children.some((c) => c.contains(e));
  }
  addEventListener(type, does) {
    this[`on${type}`] = does;
  }
  click() {
    this.onclick();
  }
  scrollIntoView() {}
}
const parts = {},
  part = (q) => (parts[q] ??= new Element(q.slice(1))),
  dots = ["#menuButton", "#jobsTab", "#showTos"].map(part);
Object.assign(globalThis, {
  __DEMO__: false,
  document: {
    querySelector: part,
    querySelectorAll: (q) => (q.startsWith("#menuButton") ? dots : []),
    createElement: () => Object.assign(new Element(), { content: { firstChild: new Element() } }),
  },
});
const { warnings } = await import("../src/ui/warnings.js");

const G = terminal(preset()),
  base = right(G, {}, 400, 1),
  far = (n) => Array.from({ length: n }, (_, i) => job({ destination: `A02-0${2 * i + 2}-09-01` })),
  lost = () => job({ destination: "Z99-02-01-01" });
// Opens the list in a new page. `gone` has the blocks that the camera has been sent to, and `opened`
// what the links have opened.
function open({ covered = false, ways } = {}) {
  part("#warningList").replaceChildren();
  part("#warningsLine").children = [];
  const gone = [],
    opened = [],
    approach = (block) => {
      gone.push(block);
      return covered;
    },
    own = warnings(G, {
      approach,
      sift() {},
      ways: ways ?? { names: () => opened.push("names"), plan: (block) => opened.push(block) },
    }),
    rows = () => part("#warningList").children.flatMap((group) => group.children[1].children);
  return {
    ...own,
    gone,
    opened,
    line: () => part("#warningsLine").children[1].textContent,
    // The warnings as they are read, with how many orders each one has
    said: () => rows().map((li) => li.children[0].children.map((e) => e.textContent)),
    press: (i) => rows()[i].children[0].click(),
    button: (i) => rows()[i].children[0],
    // The links of a warning
    doors: (i) => rows()[i].children[1].children,
  };
}

test("Sin nada que avisar, la lista de avisos está vacía y ningún botón lleva punto", () => {
  const page = open();
  page.check(base, {});
  assert.deepEqual(page.said(), []);
  assert.ok(dots.every((b) => !b.classes.has("misfit")));
});

test("La línea dice cuántas órdenes no encajan, y cada aviso su frase y las suyas", () => {
  const page = open(),
    rows = far(5),
    one = lost();
  page.check([...base, ...rows, one], {});
  assert.equal(page.line(), "6 órdenes no encajan con el plano");
  assert.deepEqual(page.said(), [
    ["«Z99» no está en el plano.", "1 orden"],
    ["A02 tiene 5 filas y el TOS usa hasta la 9.", "5 órdenes"],
  ]);
  assert.equal(page.of(one.id), "«Z99» no está en el plano.");
  assert.equal(page.of(base[0].id), undefined);
  assert.ok(dots.every((b) => b.classes.has("misfit")));
  page.check([...base, one], {});
  assert.equal(page.line(), "1 orden no encaja con el plano");
});

test("Al pulsar un aviso la cámara va a su bloque y la lista se queda con sus órdenes", () => {
  const page = open(),
    rows = far(5),
    jobs = [...base, ...rows];
  page.check(jobs, {});
  assert.equal(page.keep(jobs), jobs);
  page.press(0);
  assert.deepEqual(page.gone, ["A02"]);
  assert.deepEqual(page.keep(jobs), rows);
  assert.equal(page.button(0).ariaPressed, "true");
  page.press(0);
  assert.deepEqual(page.gone, ["A02", undefined]);
  assert.equal(page.keep(jobs), jobs);
});

test("Si el conector trae otra lista, el aviso pulsado sigue pulsado hasta que se arregla", () => {
  const page = open(),
    rows = far(5),
    jobs = [...base, ...rows];
  page.check(jobs, {});
  page.press(0);
  const button = page.button(0),
    [link] = page.doors(0);
  page.check([...jobs, lost()], {});
  assert.equal(page.button(1), button, "se ha rehecho con el puntero encima");
  assert.equal(page.doors(1)[0], link);
  assert.deepEqual(page.keep(jobs), rows);
  page.check(base, {});
  assert.deepEqual(page.said(), []);
  assert.equal(page.keep(base), base);
  assert.deepEqual(page.gone, ["A02", undefined]);
  // If it comes back, nobody has pressed it.
  page.check(jobs, {});
  assert.equal(page.keep(jobs), jobs);
});

test("Un aviso lleva a donde se arregla, y solo a donde se puede ir", () => {
  const jobs = [...base, ...far(5), lost()],
    // The links of both warnings, one after the other
    links = (page, file) => {
      page.check(jobs, {}, file);
      return [0, 1].map((i) => {
        page.press(i);
        return page.doors(i).map((b) => b.textContent);
      });
    },
    page = open(),
    [names, plan] = ["Emparejar el nombre", "Cambiar el plano"];
  assert.deepEqual(links(page), [[names, plan], [plan]]);
  page.doors(1)[0].click();
  page.press(0);
  page.doors(0)[0].click();
  assert.deepEqual(page.opened, ["A02", "names"]);
  // The names of the assistant are not for a file, and the public demo has nothing to open.
  assert.deepEqual(links(open(), true), [[plan], [plan]]);
  assert.deepEqual(links(open({ ways: {} })), [[], []]);
  // On a phone the list covers the block.
  assert.deepEqual(links(open({ covered: true, ways: {} }))[1], ["Ver el bloque"]);
});
