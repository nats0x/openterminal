import assert from "node:assert/strict";
import test from "node:test";
import { sizeOf, styles } from "../src/model/buildings.js";
import { checkFront, problems } from "../src/model/drawing.js";
import { outline } from "../src/model/front.js";
import { draw, fits, key, maxCranes, preset, terminal, validate } from "../src/model/layout.js";
import { compose, mirror, openGate, shapes } from "../src/model/shapes.js";
import { models as ships } from "../src/model/shipmodels.js";
import { dispatch, yardTour } from "../src/model/traffic.js";
import { editor } from "../src/ui/editor.js";
import { angled, fenced, gated } from "./outlines.js";

// An element of the page, with just what the editor uses of one
class Node extends EventTarget {
  nodeType = 1;
  childNodes = [];
  style = {};
  constructor(nodeName, props) {
    super();
    Object.assign(this, { nodeName }, props);
  }
  get textContent() {
    return this.data ?? this.childNodes.map((n) => n.textContent).join("");
  }
  set textContent(text) {
    this.childNodes = [];
    this.append(text);
  }
  append(...list) {
    for (const n of list) {
      const node = n instanceof Node ? n : new Node("#text", { nodeType: 3, data: n });
      node.remove();
      node.parent = this;
      this.childNodes.push(node);
    }
  }
  replaceChildren(...list) {
    this.childNodes = [];
    this.append(...list);
  }
  remove() {
    this.replaceWith();
  }
  // Without a node it only takes this one away.
  replaceWith(...nodes) {
    const list = this.parent?.childNodes ?? [];
    if (list.includes(this)) list.splice(list.indexOf(this), 1, ...nodes);
    for (const n of nodes) n.parent = this.parent;
  }
  add(option) {
    this.append(option);
  }
  contains(node) {
    return node === this || this.childNodes.some((n) => n.contains(node));
  }
  focus() {
    document.activeElement = this;
  }
  blur() {
    document.activeElement = document.body;
  }
  // Of the properties that are attributes too, the ones that the tests look at, and the drawings, which
  // on a page are nodes inside this one.
  get attributes() {
    return ["title", "className", "innerHTML", "disabled"]
      .filter((name) => this.hasAttribute(name))
      .map((name) => ({ name, value: this[name] }));
  }
  // One that is on or off is only there when it is on.
  hasAttribute(name) {
    return this[name] !== undefined && this[name] !== false;
  }
  setAttribute(name, value) {
    this[name] = value;
  }
  removeAttribute(name) {
    delete this[name];
  }
  matches() {
    return ["input", "select"].includes(this.nodeName);
  }
}
const later = setTimeout,
  timers = [];
// Opens the drawing board in a new page. `plan` is the one of the scene, `common` the one of the
// connector and `own` the one that this computer keeps. In `said` go the notices.
function open({ plan = preset(), common, own } = {}) {
  // The page before stops what it was still working out, as in a browser.
  for (const id of timers.splice(0)) clearTimeout(id);
  // What the plan has in setTransform(), now and when the last drag began. It is the second one of each
  // drawing, which begins as the canvas takes its size.
  let sight, from, calls, frame;
  const parts = {},
    part = (q) => (parts[q] ??= new Node(q)),
    said = [],
    store = (kept = {}) => ({
      kept,
      getItem: (k) => kept[k] ?? null,
      setItem: (k, v) => Object.assign(kept, { [k]: v }),
      removeItem: (k) => delete kept[k],
    }),
    // A canvas that takes any call and any property. `hear` gets their names and values.
    drawn = (hear) => ({
      getContext: () =>
        new Proxy(
          {},
          {
            get:
              (_, name) =>
              (...values) => {
                hear?.(name, values);
                return { width: 0 };
              },
            set: () => true,
          },
        ),
      toDataURL: () => "",
    }),
    page = {
      document: {
        body: new Node("body"),
        createElement: (tag) => Object.assign(new Node(tag), tag === "canvas" && drawn()),
        querySelector: part,
        querySelectorAll: () => tools,
      },
      localStorage: store(own && { [key]: JSON.stringify(own) }),
      sessionStorage: store(),
      location: { reloads: 0, reload: () => page.location.reloads++ },
      history: { replaceState() {} },
      devicePixelRatio: 1,
      setTimeout: (...own) => timers[timers.push(later(...own)) - 1],
      // The next frame, and a person who wants no movement: the view turns at once.
      requestAnimationFrame(next) {
        frame = next;
      },
      matchMedia: () => ({ matches: true }),
      Option: class extends Node {
        constructor(data, value) {
          super("option", { data, value });
        }
      },
      addEventListener() {},
    },
    tools = ["select", "several", "roads", "blocks", "zones", "ships", "rail", "pregates"].map(
      (tool) => new Node("button", { dataset: { tool } }),
    );
  for (const [name, value] of Object.entries(page))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  // The dots where a truck stands on its way, in pixels. Each drawing of the marks begins with that call.
  let stops = [];
  Object.assign(
    part("#planMarks"),
    drawn((name, [x, y, r]) => {
      if (name === "setTransform") stops = [];
      if (name === "arc" && r === 5.5) stops.push([x, y].map(Math.round));
    }),
  );
  part("#gallery").hidden = true;
  const canvas = Object.assign(part("#plan"), {
    ...drawn((name, values) => {
      if (name === "setTransform" && ++calls === 2) sight = values;
    }),
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    setPointerCapture() {},
  });
  Object.defineProperty(canvas, "width", { set: () => (calls = 0) });
  editor(
    plan,
    (text) => said.push(text),
    () => {},
    common,
  )();
  const all = (node) => [node, ...node.childNodes.flatMap(all)],
    find = (tag, text) =>
      all(part("#inspector")).find((n) => n.nodeName === tag && n.textContent.startsWith(text)),
    // A pointer goes down, moves, goes up or is cancelled at a point in metres.
    point = (type, [x, z], pointerId = 1, more) => {
      if (type === "down" && pointerId === 1) from = sight;
      const [a, b, c, d, left, top] = from,
        at = { clientX: x * a + z * c + left, clientY: x * b + z * d + top };
      canvas[`onpointer${type}`]({ pointerId, button: 0, ...at, ...more });
    },
    button = (text) => find("button", text),
    // Goes down at the first point, over the others and up at the last one.
    drag = (...points) => {
      point("down", points[0]);
      for (const p of points.slice(1)) point("move", p);
      point("up", points.at(-1));
    },
    // The same with what is picked, which is let loose before and held again after.
    pull = (...points) => {
      button("Mover").onclick();
      drag(...points);
      button("Listo").onclick();
    };
  return {
    ...page,
    part,
    said,
    point,
    sight: () => sight,
    stops: () => stops,
    title: () => find("h3", "").textContent,
    button,
    // One of the drawings of the panel of a block
    drawing: (name) => all(part("#inspector")).find((n) => n.className?.split(" ").includes(name)),
    // A button that only has a drawing
    icon: (name) => all(part("#inspector")).find((n) => n.title === name),
    // The plans to begin with
    plans: () => part("#beginnings").childNodes,
    // Runs the frames that are waiting, one after another.
    frames() {
      for (let k = 0; frame; k++) {
        assert.ok(k < 99, "no acaba");
        const next = frame;
        frame = null;
        next(performance.now() + 20);
      }
    },
    // The plan that the browser keeps while it is drawn
    kept: () => JSON.parse(page.sessionStorage.kept["ot3d.draft"] ?? "null"),
    // The controls of a colour, by the name of the row
    colours: (row) => find("div", row).childNodes.slice(1),
    // The names of a drop-down, also of those in groups
    options: (text) =>
      find("label", text)
        .childNodes[1].childNodes.flatMap((o) => (o.nodeName === "optgroup" ? o.childNodes : [o]))
        .map((o) => o.textContent),
    // The control with that name, and what it has
    field: (text) => find("label", text).childNodes[1],
    value: (text) => find("label", text).childNodes[1].value,
    // The names of the buttons with a drawing that choose something
    tiles: (name) =>
      all(part("#inspector"))
        .find((n) => n.ariaLabel === name)
        .childNodes.map((n) => n.textContent),
    // Writes a value in the control with that name.
    write: (text, value) => find("label", text).childNodes[1].onchange({ target: { value } }),
    // Ticks a box, or takes its mark away.
    tick: (text, checked) =>
      find("label", ` ${text}`).childNodes[0].onchange({ target: { checked } }),
    tool: (name) => tools.find((b) => b.dataset.tool === name).onclick(),
    // A key goes down on the canvas.
    press(k, more) {
      const e = Object.assign(new Event("keydown"), { key: k, ...more });
      Object.defineProperty(e, "target", { value: canvas });
      part("#editor").dispatchEvent(e);
    },
    drag,
    pull,
    // Picks what is at the first point and takes it over the others.
    carry(...points) {
      drag(points[0]);
      pull(...points);
    },
    // Picks one more, with the Shift key down
    add(p) {
      point("down", p, 1, { shiftKey: true });
      point("up", p, 1, { shiftKey: true });
    },
  };
}

test("Con un plano común que no se puede abrir se aplica otro, y no se ofrece volver a él", () => {
  const offers = ({ part, plans }) => {
    part("#plans").onclick();
    const names = plans().map((b) => b.textContent);
    part("#plans").onclick();
    return names.includes("Volver al plano común");
  };
  assert.equal(offers(open({ common: preset(), own: preset() })), true);
  for (const own of [undefined, preset()]) {
    const page = open({ common: { version: 9 }, own }),
      { button, part, said, localStorage, location } = page;
    assert.equal(offers(page), false);
    button("Invertir izquierda y derecha").onclick();
    part("#save").onclick();
    assert.deepEqual(said, []);
    assert.equal(JSON.parse(localStorage.kept[key]).version, 4);
    assert.equal(location.reloads, 1);
  }
});
test("Lo que no cambia el plano no gasta un paso ni quita lo que se podía rehacer", () => {
  const plan = draw(preset());
  plan.gate.x = 200;
  const { part, said, write, tool, press, drag, pull, carry } = open({ plan }),
    { x } = plan.ships[0],
    steps = (what) =>
      assert.deepEqual(
        [part("#undoPlan").disabled, part("#redoPlan").disabled],
        [true, false],
        what,
      );
  carry([x, 20], [x - 9, 20]);
  part("#undoPlan").onclick();
  steps("al deshacer");
  carry([x, 20], [x - 9, 20], [x, 20]);
  steps("un arrastre que acaba donde empezó");
  write("Eslora", 400);
  assert.deepEqual(said.splice(0), ["No cabe en el muelle con la separación mínima."]);
  steps("un cambio imposible en un buque");
  tool("rail");
  drag([280, -300]); // there is no room between the gate and the side
  assert.equal(said.length, 1);
  steps("unas vías donde no caben");
  tool("select");
  const end = 2 - plan.quay / 2;
  drag([end, 0]);
  pull([end, 0], [end + 7, 0]); // the stretches grow 10 m at a time
  steps("un tramo que no llega a cambiar");
  press("y", { ctrlKey: true });
  assert.deepEqual([part("#undoPlan").disabled, part("#redoPlan").disabled], [false, true]);
});
test("Tras pulsar un botón que se apaga o que ya lo está, las teclas del plano siguen valiendo", () => {
  const { document, part, button } = open();
  button("Invertir izquierda y derecha").onclick();
  part("#undoPlan").focus();
  part("#undoPlan").onclick();
  assert.equal(document.activeElement, part("#plan"));
  part("#redoPlan").focus();
  part("#redoPlan").onclick();
  assert.equal(document.activeElement, part("#plan"));
  // One press more: the browser leaves the focus nowhere.
  document.activeElement = document.body;
  part("#editor").dispatchEvent(new Event("pointerup"));
  assert.equal(document.activeElement, part("#plan"));
  // The one that can go on being pressed keeps it.
  button("Invertir izquierda y derecha").onclick();
  part("#undoPlan").focus();
  part("#editor").dispatchEvent(new Event("pointerup"));
  part("#undoPlan").onclick();
  assert.equal(document.activeElement, part("#undoPlan"));
});
test("Al interrumpirse el estirado de un tramo, la vista vuelve con el plano", () => {
  const end = 2 - preset().quay / 2;
  // The browser takes the pointer, or another finger comes.
  for (const [type, pointer] of [
    ["cancel", 1],
    ["down", 2],
  ]) {
    const { button, drag, point, sight } = open();
    drag([end, 0]);
    button("Mover").onclick();
    const before = sight();
    point("down", [end, 0]);
    point("move", [end - 60, 0]);
    assert.notDeepEqual(sight(), before);
    point(type, [end - 60, 0], pointer);
    assert.deepEqual(sight(), before);
  }
});
test("Pulsar un aviso con la herramienta de zonas elegida enseña la pieza y suelta la herramienta", () => {
  const plan = draw(preset());
  plan.blocks[1].x = plan.blocks[0].x; // one on top of the other
  const { part, tool, title } = open({ plan });
  tool("zones");
  assert.equal(title(), "Zona nueva");
  assert.match(part("#planFaults").textContent, /^Se pisan/);
  part("#planFaults").onclick();
  assert.equal(title(), "Bloque");
  assert.equal(part("#toolHint").textContent, "");
});
test("Suprimir en el único tramo del muelle dice por qué no se puede", () => {
  const { said, press, drag, title } = open({ plan: { ...draw(preset()), side: 0 } });
  drag([-300, 0]);
  assert.equal(title(), "Muelle 1");
  press("Delete");
  assert.deepEqual(said, ["Hace falta al menos un tramo donde atracar."]);
});
test("Rellenar el patio solo pone bloques, con los nombres en orden", () => {
  const { button, sessionStorage } = open(),
    fields = [{ value: "6" }, { value: "4" }];
  button("Sustituir calles y bloques").onclick({
    target: { closest: () => ({ querySelectorAll: () => fields }) },
  });
  const { blocks, zones } = JSON.parse(sessionStorage.kept["ot3d.draft"]);
  assert.deepEqual([blocks.length, zones.length], [24, 0]);
  assert.equal(
    blocks
      .slice(0, 9)
      .map((b) => b.name)
      .join(" "),
    "A01 A02 A03 A04 A05 A06 A07 A08 B01",
  );
});
test("El color de las grúas se elige en el panel, sigue en otro muelle y el naranja lo quita", () => {
  const { part, plans, colours, localStorage } = open(),
    [quay, yard] = ["muelle", "patio"].map((v) => `Color de las grúas de ${v}`),
    pick = (row, name) =>
      colours(row)
        .find((n) => n.title === name)
        .onclick(),
    // The plan that the browser would keep
    saved = () => {
      part("#save").onclick();
      return JSON.parse(localStorage.kept[key]).colours;
    };
  pick(quay, "Azul");
  colours(yard)
    .at(-1)
    .onchange({ target: { value: "#123456" } });
  assert.deepEqual(saved(), { sts: "#1f55a5", yard: "#123456" });
  part("#plans").onclick();
  plans()
    .find((b) => b.textContent === "En L")
    .onclick();
  assert.deepEqual(saved(), { sts: "#1f55a5", yard: "#123456" });
  pick(quay, "Naranja");
  assert.deepEqual(saved(), { yard: "#123456" });
  pick(yard, "Naranja");
  assert.equal(saved(), undefined);
});
test("El plano común solo se queda en el equipo si se aplica desde el asistente, que lo toma de ahí", () => {
  for (const back of [null, "1"]) {
    const { part, localStorage, sessionStorage } = open({ common: preset(), own: preset() });
    if (back) sessionStorage.setItem("ot3d.setup", back);
    part("#save").onclick();
    assert.equal(Boolean(localStorage.kept[key]), Boolean(back));
  }
});
test("La puerta, sus oficinas y los edificios se eligen en su panel y no se pierden al rehacer el patio", () => {
  const plan = draw(preset());
  plan.zones = [{ name: "Nave 1", use: "building", x: 280, z: -330, w: 40, d: 40, h: 12 }];
  const { button, write, drag, press, sessionStorage } = open({ plan }),
    saved = () => JSON.parse(sessionStorage.kept["ot3d.draft"]);
  drag([280, -330]);
  write("Formato", "workshop");
  assert.equal(saved().zones[0].style, "workshop");
  write("Uso", "parking"); // only a building has a style
  assert.equal("style" in saved().zones[0], false);
  drag([plan.gate.x, terminal(plan).gate.portal]);
  button("Intercambio con shuttles").onclick();
  write("Oficinas", "terraces");
  press("Escape");
  const fields = [{ value: "4" }, { value: "4" }];
  button("Sustituir calles y bloques").onclick({
    target: { closest: () => ({ querySelectorAll: () => fields }) },
  });
  assert.deepEqual([saved().gate.type, saved().offices], ["exchange", "terraces"]);
  drag([plan.gate.x, terminal(saved()).gate.portal]);
  button("Cabinas").onclick(); // the one of always is not written
  assert.equal("type" in saved().gate, false);
});

// A plan with its quay and its gate, two streets along it and nothing else, and some zones, each one as
// [x, z] with 40 by 30 m
const bare = (...zones) => ({
  ...draw(preset()),
  side: 0,
  roads: [-270, -180].map((z) => ({ z, from: -300, to: 300, width: 16 })),
  blocks: [],
  rail: { tracks: 0, z: -300, dir: -1 },
  zones: zones.map(([x, z], i) => ({ name: `Z${i + 1}`, use: "apron", x, z, w: 40, d: 30, h: 3 })),
});
const places = (list) => list.map((o) => [o.x, o.z]);

test("Un toque con la herramienta de bloque pone uno entre las calles, y encima de otra pieza no pone nada", () => {
  const { tool, drag, kept, said, title, part, press } = open({ plan: bare() });
  tool("blocks");
  drag([0, -225]);
  assert.equal(title(), "Bloque");
  assert.equal(part("#toolHint").textContent, "");
  const [block] = kept().blocks,
    G = terminal(kept());
  assert.deepEqual([block.name, block.mode, block.rows], ["B1", "manual", 6]);
  assert.deepEqual(
    problems(G).filter((f) => f.stop),
    [],
  );
  tool("blocks");
  drag([block.x, block.z]);
  assert.deepEqual(said, ["Ahí ya hay otra pieza."]);
  assert.equal(kept().blocks.length, 1);
  press("z", { ctrlKey: true });
  assert.equal(kept(), null, "solo había un paso");
});
test("El modelo que se elige en el catálogo es el que se pone, y sus shuttles vienen con él", () => {
  const { tool, button, drag, kept, press } = open({ plan: bare() });
  tool("zones");
  button("Taller de máquinas").onclick();
  drag([-200, -120]);
  tool("blocks");
  button("Automático, con shuttles").onclick();
  drag([100, -110], [130, -40]);
  const { zones, blocks, carrier } = kept();
  assert.deepEqual([zones[0].use, zones[0].style], ["building", "workshop"]);
  assert.deepEqual([blocks[0].mode, blocks[0].transfer], ["auto", { lo: "shuttle", hi: "trucks" }]);
  assert.equal(carrier.type, "shuttle");
  press("z", { ctrlKey: true });
  assert.equal(kept().carrier, undefined);
});
test("Cada formato de edificio sale en el catálogo y en su panel, con su nombre y su tamaño", () => {
  const { tool, title, button, drag, options, write, kept, press } = open({ plan: bare() });
  tool("zones");
  button("Nave sencilla").onclick();
  drag([-200, -120]);
  assert.equal(title(), "Zona");
  const names = options("Formato");
  assert.equal(names.length, styles.length + 1);
  assert.equal(new Set(names).size, names.length);
  for (const style of styles) {
    write("Formato", style);
    assert.equal(kept().zones[0].style, style);
  }
  for (const name of names.slice(1)) {
    press("z", { ctrlKey: true });
    tool("zones");
    button(name).onclick();
    drag([-160, -110]);
    const { style, w, d } = kept().zones.at(-1);
    assert.deepEqual([w, d], sizeOf(style).slice(0, 2), name);
  }
});
// A quay of 1500 m with a feeder of the first carrier at its left end
const longQuay = () => {
  const plan = { ...bare(), quay: 1500 };
  plan.ships = [{ ...plan.ships[0], name: "UNO", length: 134, x: -640, line: 0 }];
  plan.ships[0].cranes = plan.ships[0].cranes.slice(0, 1);
  return plan;
};
test("El modelo de barco que se elige en el catálogo es el que atraca, con su eslora y su naviera", () => {
  const { tool, title, button, drag, kept, press } = open({ plan: longQuay() });
  tool("ships");
  assert.equal(title(), "Buque nuevo");
  assert.equal(button("Según la eslora").ariaPressed, "true");
  // The one of a carrier and one that any of them may have
  button("COSCO Universe, 21.237 TEU").onclick();
  drag([200, 30]);
  assert.equal(title(), "Buque");
  tool("ships");
  button("Feeder con grúas, 1.118 TEU").onclick();
  drag([-300, 30]);
  tool("ships");
  button("Según la eslora").onclick();
  drag([600, 30]);
  const [, big, small, plain] = kept().ships;
  assert.deepEqual([big.model, big.length, big.line], ["universe", 400, 6]);
  assert.deepEqual([small.model, small.length, small.line], ["feederGeared", 148, 2]);
  assert.deepEqual([plain.model, plain.length], [undefined, 220]);
  press("z", { ctrlKey: true });
  assert.equal(kept().ships.length, 3);
});
test("Donde no cabe el modelo elegido se pone el más corto de su clase, y si tampoco cabe se dice", () => {
  const plan = { ...longQuay(), quay: 560 };
  plan.ships[0].x = -195;
  const { tool, button, drag, kept, said } = open({ plan });
  tool("ships");
  const [least, usual] = ships.neoPanamax.length;
  assert.ok(least < usual);
  button("Triple E, 18.270 TEU").onclick();
  drag([100, 30]);
  assert.match(said.at(-1), /No queda sitio/);
  assert.equal(kept(), null);
  button("Neo-Panamax, 13.200 TEU").onclick();
  drag([100, 30]);
  assert.equal(kept().ships[1].length, least);
});
test("El modelo de un barco se elige en su panel y trae su eslora, sus grúas y su naviera", () => {
  const plan = longQuay();
  plan.ships.push({ ...plan.ships[0], name: "DOS", length: 366, x: 0, line: 5 });
  plan.ships[1].cranes = Array.from({ length: 6 }, (_, k) => ({ on: true, loading: k % 2 === 1 }));
  const { point, options, write, kept, said } = open({ plan });
  point("down", [0, 25]);
  point("up", [0, 25]);
  assert.equal(options("Modelo").length, Object.keys(ships).length + 1);
  assert.equal(options("Modelo")[0], "Según la eslora");
  // A smaller one loses the cranes that are too many, and keeps the carrier.
  write("Modelo", "handy");
  const now = () => kept().ships[1];
  assert.deepEqual([now().model, now().length, now().line], ["handy", 222, 5]);
  assert.equal(now().cranes.length, maxCranes(222, "handy"));
  // Its length stays between those of its class.
  write("Eslora (m)", "300");
  assert.equal(now().length, ships.handy.length[2]);
  assert.match(said.at(-1), /235/);
  write("Modelo", "gulsun");
  assert.deepEqual([now().model, now().length, now().line], ["gulsun", 400, 1]);
  write("Modelo", "none");
  assert.deepEqual([now().model, now().length], [undefined, 400]);
  assert.ok(!Object.hasOwn(now(), "model"));
});
test("Al volver a «Según la eslora» el barco también busca sitio, porque sus STS trabajan más separadas", () => {
  const plan = longQuay();
  Object.assign(plan.ships[0], { model: "bowFeeder", length: 204, x: -620, line: 5 });
  plan.ships[0].cranes = [0, 1].map(() => ({ on: true, loading: false }));
  assert.ok(fits(plan));
  const { point, write, kept } = open({ plan });
  point("down", [-620, 25]);
  point("up", [-620, 25]);
  write("Modelo", "none");
  const [ship] = kept().ships;
  assert.deepEqual([ship.model, ship.length, ship.cranes.length], [undefined, 204, 2]);
  assert.ok(fits(kept()));
});
test("Al elegir un modelo más largo el barco se aparta de los demás, y sin sitio se queda como estaba", () => {
  const plan = { ...longQuay(), quay: 580 };
  plan.ships[0].x = -205;
  plan.ships.push({ ...plan.ships[0], name: "DOS", x: -5, line: 5 });
  assert.ok(fits(plan));
  const { point, write, kept, said } = open({ plan });
  point("down", [-5, 25]);
  point("up", [-5, 25]);
  write("Modelo", "panamax");
  const [, two] = kept().ships;
  assert.deepEqual([two.model, two.length], ["panamax", 260]);
  assert.ok(two.x > -5 && fits(kept()));
  write("Modelo", "evergreenG");
  assert.deepEqual(kept().ships[1], two);
  assert.match(said.at(-1), /No cabe en el muelle/);
});
test("Con el plano girado las piezas siguen al puntero, y en relieve se coge la pila que se ve", () => {
  const plan = bare([-100, -130]);
  plan.blocks = [
    {
      ...{ name: "B1", mode: "manual", x: 100, z: -110, w: 120, rows: 6 },
      tiers: 6,
      dir: 1,
      turn: 0,
    },
  ];
  const { press, frames, drag, carry, kept, title, part, sight } = open({ plan }),
    before = sight();
  // Beyond the block, on the ground, there is nothing.
  drag([100, -140]);
  assert.equal(title(), "Terminal");
  for (const k of ["q", "q", "r", "r", "r", "r", "r"]) press(k);
  frames();
  assert.notDeepEqual(sight(), before);
  carry([-100, -130], [-60, -100], [-37, -92]);
  assert.deepEqual(places(kept().zones), [[-37, -92]]);
  press("Escape");
  part("#planLean").onclick(); // back to the plan from above
  frames();
  assert.deepEqual(sight().map(Math.round), before.map(Math.round));
  // Leaning but not turned, the stacks hide the ground behind them.
  for (const k of ["r", "r", "r", "r", "r"]) press(k);
  frames();
  drag([100, -134]);
  assert.equal(title(), "Bloque");
});
test("Arrastrar sobre una pieza desplaza el plano, y solo se mueve tras pulsar «Mover»", () => {
  const { drag, press, point, button, kept, title, sight, part } = open({
      plan: bare([-100, -130], [80, -130]),
    }),
    before = sight(),
    from = [-100, -130],
    to = [-60, -100];
  assert.equal(button("Mover"), undefined); // of the whole terminal
  drag(from, to);
  assert.notDeepEqual(sight(), before);
  assert.deepEqual([title(), kept()], ["Terminal", null]);
  // Picked, neither it nor its corner go with the pointer, nor with the arrows.
  drag(from);
  assert.equal(title(), "Zona");
  drag(from, to);
  drag([-80, -110], [-60, -100]);
  press("ArrowLeft");
  assert.deepEqual([title(), kept()], ["Zona", null]);
  assert.equal(part("#undoPlan").disabled, true);
  button("Mover").onclick();
  drag(from, to);
  assert.deepEqual(places(kept().zones), [to, [80, -130]]);
  // Around it the plan still moves, and it can be moved again.
  drag([0, -60], [20, -50]);
  drag(to, [-95, -100]);
  press("ArrowUp");
  assert.deepEqual(places(kept().zones), [
    [-95, -101],
    [80, -130],
  ]);
  // Escape holds it, and it stays picked.
  press("Escape");
  assert.equal(title(), "Zona");
  assert.ok(button("Mover"));
  drag([-95, -101], from);
  assert.deepEqual(places(kept().zones)[0], [-95, -101]);
  // So does picking another one, which has to be let loose too.
  button("Mover").onclick();
  drag([80, -130]);
  assert.ok(button("Mover"));
  drag([80, -130], [90, -130]);
  assert.deepEqual(places(kept().zones)[1], [80, -130]);
  // A second finger zooms, and the piece goes on loose.
  button("Mover").onclick();
  point("down", [0, -60]);
  point("down", [20, -60], 2);
  point("up", [20, -60], 2);
  point("up", [0, -60]);
  assert.ok(button("Listo"));
});
test("El botón derecho gira e inclina el plano sin tocar las piezas", () => {
  const { point, frames, sight, kept, title } = open({ plan: bare([-100, -130]) }),
    before = sight();
  point("down", [-100, -130], 1, { button: 2 });
  point("move", [0, -230]);
  point("up", [0, -230]);
  frames();
  // As the pointer went to the right, so does what is near: X goes a bit up. And Z is seen shorter.
  const [a, b, c, d] = sight();
  assert.ok(b < -0.01 && a > 0 && c > 0);
  assert.ok(Math.hypot(b, d) < 0.99 * before[3]);
  assert.deepEqual([title(), kept()], ["Terminal", null]);
});
test("Al poner un segundo dedo se deja de elegir y queda lo que había", () => {
  const { tool, point, press, kept } = open({ plan: bare([-200, -130], [-120, -110]) });
  tool("several");
  point("down", [-240, -160]);
  point("move", [-60, -80]);
  point("down", [0, -100], 2);
  point("up", [0, -100], 2);
  point("up", [-60, -80]);
  press("Delete");
  assert.equal(kept(), null);
});
test("Una pieza no sale de la terminal, ni arrastrada, ni con las flechas ni al dibujarla", () => {
  const plan = bare([-100, -130], [80, -130]),
    { half, gate } = terminal(plan),
    { drag, press, button, kept, tool } = open({ plan }),
    outside = () => problems(terminal(kept() ?? plan)).filter((f) => f.out).length,
    { w, d } = plan.zones[0];
  drag([-100, -130]);
  button("Mover").onclick();
  // It stays at the edge and goes along it with the pointer.
  drag([-100, -130], [-half - 200, -100]);
  assert.deepEqual(places(kept().zones)[0], [w / 2 - half, -100]);
  press("ArrowLeft");
  assert.deepEqual(places(kept().zones)[0], [w / 2 - half, -100]);
  drag([w / 2 - half, -100], [0, gate.fence - 300]);
  const [x, z] = places(kept().zones)[0];
  assert.equal(x, 0);
  assert.ok(Math.abs(z - d / 2 - gate.fence) < 0.5, `queda a ${z}`);
  assert.equal(outside(), 0);
  press("Escape");
  press("Escape");
  tool("zones");
  drag([half - 30, -60], [half + 300, -20]);
  assert.equal(kept().zones.length, 3);
  assert.equal(outside(), 0);
});
test("Al desplazar o alejar el plano, la terminal no se pierde de vista", () => {
  const plan = bare([-100, -130], [80, -130]),
    { drag, sight, part } = open({ plan }),
    { half } = terminal(plan),
    [scale] = sight(),
    // Point of the ground in the middle of the canvas
    middle = () => {
      const [a, , , d, left, top] = sight();
      return [(360 - left) / a, (240 - top) / d];
    };
  drag([0, -60], [5000, -5000]);
  const [x, z] = middle();
  assert.ok(x > -half - 1 && z < 67, `${x} ${z}`);
  for (let k = 0; k < 40; k++) part("#planOut").onclick();
  assert.ok(sight()[0] > 0.6 * scale && sight()[0] < scale);
});
test("Varias piezas se eligen rodeándolas o con Mayúsculas, y se mueven, se igualan y se quitan en un paso", () => {
  const plan = bare([-200, -130], [-120, -110], [0, -140], [200, -120]),
    { tool, drag, pull, add, title, kept, press, write, button } = open({ plan });
  tool("several");
  // Around two zones and one end of a street, which does not come along
  drag([-310, -195], [-100, -80], [-80, -70]);
  assert.equal(title(), "2 piezas");
  add([0, -140]);
  assert.equal(title(), "3 piezas");
  add([0, -140]); // once more takes it out
  assert.equal(title(), "2 piezas");
  // From one of them, which catches level with the fourth one, and the distance between them stays.
  pull([-200, -130], [-170, -120], [-163, -118]);
  assert.deepEqual(places(kept().zones), [
    [-163, -120],
    [-83, -100],
    [0, -140],
    [200, -120],
  ]);
  write("Ancho (m)", 50);
  assert.deepEqual(
    kept().zones.map((o) => o.w),
    [50, 50, 40, 40],
  );
  press("z", { ctrlKey: true });
  press("z", { ctrlKey: true });
  assert.equal(kept(), null);
  press("a", { ctrlKey: true });
  assert.equal(title(), "6 piezas"); // the four zones and the two streets
  button("Zonas (4)").onclick();
  press("Delete");
  assert.deepEqual([kept().zones.length, kept().roads.length], [0, 2]);
});
test("Lo elegido se alinea por un lado o se reparte con los mismos huecos", () => {
  const plan = bare([-200, -130], [-120, -110], [0, -140], [200, -120]),
    { part, press, button, kept } = open({ plan });
  press("a", { ctrlKey: true });
  button("Zonas (4)").onclick();
  const line = (name) => {
    const all = (n) => [n, ...n.childNodes.flatMap(all)];
    all(part("#inspector"))
      .find((n) => n.title === name)
      .onclick();
    return places(kept().zones);
  };
  assert.deepEqual(
    line("Alinear arriba").map((p) => p[1]),
    [-140, -140, -140, -140],
  );
  assert.deepEqual(
    line("Repartir a lo ancho").map((p) => Math.round(p[0])),
    [-200, -67, 67, 200],
  );
  assert.deepEqual(
    line("Alinear a la derecha").map((p) => Math.round(p[0])),
    [200, 200, 200, 200],
  );
});
test("Con sitio para una calle más, una ele deja solo su primer tramo, y sin sitio lo dice", () => {
  // The example on a long quay, with short streets one after another up to `n`
  const full = (n) => {
    const plan = draw(preset());
    Object.assign(plan, { quay: 3000, rail: { ...plan.rail, tracks: 0 } });
    for (let k = 0; plan.roads.length < n; k++) {
      const from = -330 + 90 * Math.floor(k / 45);
      plan.roads.push({ x: 420 + 22 * (k % 45), from, to: from + 60, width: 12 });
    }
    return plan;
  };
  const elbow = [
      [-1300, -320],
      [-1000, -320],
      [-800, -320],
      [-800, -200],
      [-800, -60],
    ],
    turned = open({ plan: full(148) });
  turned.tool("roads");
  turned.drag(...elbow);
  assert.equal(turned.kept().roads.length, 150);
  const last = open({ plan: full(149) });
  last.tool("roads");
  last.drag(...elbow);
  assert.equal(last.kept().roads.length, 150);
  assert.equal(last.part("#save").disabled, false);
  // One that a block needs is somewhere else.
  const plan = full(150),
    i = plan.roads.findIndex((r) => Math.abs(r.x) < 200 && r.to - r.from > 200);
  plan.roads[i] = { x: 1480, from: -330, to: -270, width: 12 };
  const { index } = problems(terminal(plan)).find((f) => f.kind === "blocks" && f.mend),
    board = open({ plan });
  board.drag([plan.blocks[index].x, plan.blocks[index].z]);
  board.button("Poner la calle que falta").onclick();
  assert.deepEqual(board.said, ["Caben 150 piezas de cada clase."]);
});
// Waits for what the editor finds out on its own, a bit at a time.
const until = async (done) => {
  for (const end = performance.now() + 20000; !done(); ) {
    assert.ok(performance.now() < end, "no llega");
    await new Promise((ok) => setTimeout(ok, 20));
  }
};
test("El aviso de las STS del muelle lateral abre ese muelle", async () => {
  const plan = draw(preset());
  for (const r of plan.roads) if (r.x !== undefined) r.flow = -1;
  const { part, title } = open({ plan }),
    chip = part("#planFaults"),
    names = plan.ships.map((s) => s.name);
  await until(() => !chip.hidden);
  const text = () => chip.childNodes[0]?.textContent ?? "";
  for (let i = 0; i < 40; i++) {
    chip.onclick();
    if (text().includes("las STS de") && !names.some((n) => text().includes(n))) break;
  }
  assert.ok(text().includes("las STS de"), text());
  assert.equal(title(), "Muelle 2");
});
// The sample with a street of one way, so that one STS has no gap for its trucks
const narrowed = () => {
  const plan = draw(preset());
  plan.roads.find((r) => Math.round(r.x) === -99).flow = -1;
  return plan;
};
test("El aviso de una STS sin hueco para sus camiones llega aunque se mueva el plano mientras tanto", async () => {
  const plan = narrowed(),
    { part, point, title } = open({ plan }),
    chip = part("#planFaults");
  assert.equal(chip.hidden, true);
  point("down", [0, 60]);
  point("move", [40, 60]);
  await new Promise((ok) => setTimeout(ok, 700));
  assert.equal(chip.hidden, true, "espera a que se suelte");
  point("up", [40, 60]);
  await until(() => !chip.hidden);
  assert.match(chip.textContent, /^1 STS de Maersk Namsos sin camiones/);
  chip.onclick();
  assert.equal(title(), "Buque");
});
test("Un aviso que llega más tarde no borra lo que se está escribiendo en el panel", async () => {
  const plan = narrowed(),
    { x, z } = plan.blocks[0],
    { part, drag, field } = open({ plan });
  drag([x, z]);
  const rows = field("Filas");
  rows.focus();
  rows.value = "7";
  await until(() => !part("#planFaults").hidden);
  assert.equal(rows, field("Filas"));
  assert.equal(rows.value, "7");
  rows.onchange({ target: rows });
  assert.equal(field("Filas").value, 7);
});
test("El panel dice en cuántas STS trabajan los dobles, y sigue diciéndolo al volver a él", async () => {
  const plan = { ...draw(preset()), double: true },
    { x, z } = plan.blocks[0],
    { part, drag, press } = open({ plan }),
    info = () => part("#trucksInfo").textContent;
  await until(info);
  const said = info();
  assert.match(said, /^Doble remolque en \d de 8 STS\./);
  drag([x, z]);
  part("#trucksInfo").textContent = "";
  press("Escape");
  assert.equal(info(), said);
});
test("Al elegir un bloque se dibuja el camino por la puerta que usan sus camiones", async () => {
  const plan = gated["una con intercambio"](),
    G = terminal(plan),
    { stations } = dispatch(terminal(plan)),
    gateOf = (tour) => Math.round(tour.come.at(0)[0]),
    // One whose trucks do not go through the nearest gate
    own = stations.find((s) => gateOf(yardTour(G, s.block)) !== gateOf(yardTour(G, s.block, s))),
    { drag, stops, sight } = open({ plan }),
    centre = ({ x, z }) => [x, z],
    seen = (tour) => {
      const [a, b, c, d, left, top] = sight();
      return tour.stops.map(([x, z]) =>
        [x * a + z * c + left, x * b + z * d + top].map(Math.round),
      );
    };
  drag(centre(plan.blocks[own.block.index]));
  assert.deepEqual(stops(), seen(yardTour(G, own.block)), "la más cercana, mientras lo busca");
  await until(() => String(stops()) === String(seen(yardTour(G, own.block, own))));
  // The two blocks of the exchange have no trucks of the street.
  for (const { b } of G.exchange.doors) {
    drag(centre(plan.blocks[b.index]));
    assert.deepEqual(stops(), []);
  }
  drag(centre(plan.blocks[own.block.index]));
  assert.deepEqual(stops(), seen(yardTour(G, own.block, own)), "ya se sabe");
});
test("Con calles de un solo sentido, la copia de un bloque va al mismo sitio que sin ellas", async () => {
  const places = [];
  for (const flow of [undefined, 1]) {
    const plan = draw(preset()),
      i = plan.blocks.findIndex((b) => b.name === "C04"),
      { x, z } = plan.blocks[i];
    plan.blocks.splice(i + 1, 2);
    if (flow) for (const r of plan.roads) if (r.x !== undefined) r.flow = flow;
    const { part, drag, press, kept } = open({ plan });
    // The warnings of what stays without trucks take a moment to come.
    if (flow) await until(() => !part("#planFaults").hidden);
    drag([x, z]);
    press("d", { ctrlKey: true });
    const made = kept().blocks.at(-1);
    places.push([made.x, made.z]);
  }
  assert.deepEqual(places[1], places[0]);
});
test("Duplicar varias piezas las copia juntas donde caben, con nombres nuevos", () => {
  const { press, button, kept, title } = open({ plan: bare([-200, -130], [-140, -110]) });
  press("a", { ctrlKey: true });
  button("Zonas (2)").onclick();
  button("Duplicar").onclick();
  const { zones } = kept(),
    [a, b, c, d] = places(zones);
  assert.equal(title(), "2 piezas");
  assert.equal(new Set(zones.map((o) => o.name)).size, 4);
  assert.deepEqual([d[0] - c[0], d[1] - c[1]], [b[0] - a[0], b[1] - a[1]]);
  assert.deepEqual(
    problems(terminal(kept())).filter((f) => f.stop),
    [],
  );
});
test("El aviso del plano dice primero lo que impide aplicarlo, y cada pulsación pasa a la pieza siguiente", () => {
  const plan = bare([-200, -130], [-190, -130], [100, -225], [110, -225]),
    { part, title } = open({ plan }),
    chip = part("#planFaults"),
    list = problems(terminal(plan));
  assert.ok(list.length > 1);
  const seen = [];
  for (const k of [...list.keys(), 0]) {
    chip.onclick();
    assert.ok(chip.textContent.endsWith(`${k + 1}/${list.length}`), chip.textContent);
    seen.push([title(), chip.className]);
  }
  assert.deepEqual(seen[0], ["Zona", "stop"]);
  assert.deepEqual(seen.at(-1), seen[0]);
  assert.equal(seen.at(-2)[1], ""); // the last one is only a warning
  assert.equal(part("#save").disabled, true);
  // Without faults it goes away.
  assert.equal(open().part("#planFaults").hidden, true);
});
test("Sin ratón, N recorre las piezas, G las gira e Intro pone una nueva en medio de la vista", () => {
  const { press, title, kept } = open({ plan: bare([-200, -130]) });
  press("n");
  assert.equal(title(), "Buque");
  // Before the first one goes the last one.
  const back = () => {
    press("n", { shiftKey: true });
    return title();
  };
  assert.deepEqual([1, 2, 3, 4, 5].map(back), ["Muelle 1", "Puerta", "Calle", "Calle", "Zona"]);
  press("g");
  assert.deepEqual([kept().zones[0].w, kept().zones[0].d], [30, 40]);
  press("5"); // the fifth tool
  assert.equal(title(), "Zona nueva");
  press("Enter");
  assert.equal(kept().zones.length, 2);
  assert.equal(title(), "Zona");
});
test("Sin ratón también se llega a cada puerta, y se pone la calle que cabe en medio de la vista", () => {
  const plan = draw(gated["la de ejemplo"]()),
    { press, title, kept } = open({ plan }),
    many = ["ships", "blocks", "zones", "roads"].reduce((n, k) => n + plan[k].length, 0),
    seen = new Set();
  for (let i = 0; i < many + 4; i++) {
    press("n");
    seen.add(title());
  }
  assert.deepEqual([...seen].slice(-4), ["Puerta 1", "Puerta 2", "Vías de tren", "Muelle 1"]);
  assert.equal(kept(), null);
  const board = open({ plan: bare() });
  board.press("3");
  board.press("Enter");
  assert.equal(board.kept()?.roads.length, 3, board.said.join());
  assert.equal(board.title(), "Calle");
});
test("La galería de planos enseña uno por tarjeta, y Escape la cierra sin tocar el dibujo", () => {
  const { part, plans, frames, press, kept, title, tool } = open({ plan: bare([-200, -130]) }),
    gallery = part("#gallery");
  part("#plans").onclick();
  assert.equal(gallery.hidden, false);
  frames();
  assert.equal(plans().length, 12);
  assert.ok(plans().every((b) => b.childNodes[0].src === ""));
  press("Delete"); // for the plan, not for what is over it
  press("Escape");
  assert.equal(gallery.hidden, true);
  assert.equal(kept(), null);
  part("#plans").onclick();
  plans()[0].onclick(); // blank
  assert.equal(gallery.hidden, true);
  assert.deepEqual([kept().zones, kept().roads, kept().ships.length > 0], [[], [], true]);
  assert.equal(title(), "Terminal");
  part("#plans").onclick();
  tool("roads");
  assert.equal(gallery.hidden, true);
  // With them open, «Cancelar» goes back to the drawing.
  part("#plans").onclick();
  part("#dismiss").onclick();
  assert.deepEqual([gallery.hidden, kept().zones], [true, []]);
});

// Quays at any angle, very large terminals and several gates

// Pixel of a point of the ground, with the values of sight()
const pixel = ([a, b, c, d, left, top], [x, z]) => [x * a + z * c + left, x * b + z * d + top];
// Point of a stretch at u metres from its beginning and v out to the water
const onQuay = ({ frame: { x, z, angle } }, u, v = 0) => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return [x + u * c + v * s, z - u * s + v * c];
};
// Where to press a stretch of a terminal, between its cranes
const spotOn = (G, index) => {
  const q = G.stretches[index],
    cranes = G.cranes.filter((c) => c.ship.quay === q.name).map((c) => c.x);
  for (let u = 20; ; u += 10)
    if (cranes.every((v) => Math.abs(v - u) > 12)) return onQuay(q, u, -8);
};
// What keeps a drawing from being applied
const stops = (plan) =>
  problems(terminal(plan))
    .filter((o) => o.stop)
    .map((o) => o.text);
// A point some metres away from another one, by an angle in degrees from the front towards the land
const beyond = ([x, z], degrees, metres) => {
  const angle = (degrees * Math.PI) / 180;
  return [x + metres * Math.cos(angle), z - metres * Math.sin(angle)];
};

test("El extremo de un tramo va adonde lo lleva el puntero, y el otro no se mueve de la pantalla", () => {
  const plan = compose(angled["en bisel"]()),
    G = terminal(plan),
    [, two] = G.stretches,
    [start, end] = [onQuay(two, 0), onQuay(two, two.length)];
  for (const [grip, from, to, fixed] of [
    ["el final", end, beyond(start, 50, 340), 1],
    ["el principio", start, beyond(end, 180 + 50, 340), 2],
  ]) {
    const { drag, pull, kept, sight, said } = open({ plan });
    drag(spotOn(G, 1));
    const before = pixel(sight(), outline(plan.front)[fixed]);
    pull(from, to);
    const { front } = kept();
    assert.deepEqual(
      front.map((s) => [Math.round(s.dir * 90 * 1e6) / 1e6, s.length]),
      [
        [0, 480],
        [50, 340],
        [0, 220],
      ],
      grip,
    );
    const after = pixel(sight(), outline(front)[fixed]);
    for (const k of [0, 1]) assert.ok(Math.abs(after[k] - before[k]) < 1e-6, grip);
    assert.deepEqual(said, ["Las calles y los bloques se han rehecho para este muelle."]);
    assert.deepEqual(stops(kept()), []);
  }
});
test("El ángulo de un tramo se engancha al que tenía y a los rectos", () => {
  const plan = compose(angled["en bisel"]()),
    G = terminal(plan),
    [, two] = G.stretches,
    start = onQuay(two, 0);
  for (const [degrees, metres, dir, length] of [
    [36.8, 400, 38 / 90, 400],
    [1.5, 300, 0, 300],
    [88, 260, 1, 260],
    [30, 300, 30 / 90, 300],
  ]) {
    const { drag, pull, kept } = open({ plan });
    drag(spotOn(G, 1));
    pull(onQuay(two, two.length), beyond(start, degrees, metres));
    const [, now] = kept().front;
    assert.deepEqual([now.dir, now.length], [dir, length], `${degrees} grados`);
  }
});
test("Donde el muelle se cruzaría o se saldría, el extremo se queda en el último sitio posible", () => {
  for (const [name, index, degrees] of [
    ["en bisel", 0, 176],
    ["en bisel", 2, -130],
    ["que vuelve hacia atrás", 4, 95],
  ]) {
    const plan = compose(angled[name]()),
      G = terminal(plan),
      own = G.stretches[index],
      { drag, pull, kept, said } = open({ plan });
    drag(spotOn(G, index));
    pull(onQuay(own, own.length), beyond(onQuay(own, 0), degrees, 300));
    const { front, quay } = kept();
    checkFront({ front, quay });
    assert.notDeepEqual(front[index], plan.front[index], name);
    assert.ok(
      said.every((text) => text.startsWith("Las calles")),
      said.join(),
    );
  }
});
test("El ángulo de un tramo se escribe en grados, con decimales, y la lista tiene los rectos", () => {
  const plan = compose(angled["en bisel"]()),
    { drag, kept, write, options } = open({ plan });
  drag(spotOn(terminal(plan), 1));
  assert.deepEqual(options("Dirección"), [
    "A lo largo",
    "Hacia tierra",
    "Hacia el agua",
    "En ángulo",
  ]);
  write("Ángulo", 41.5);
  assert.equal(kept().front[1].dir, 41.5 / 90);
  assert.deepEqual(stops(kept()), []);
  write("Dirección", 1);
  assert.equal(kept().front[1].dir, 1);
  assert.equal(options("Dirección").includes("En ángulo"), false);
});
test("En un muelle en ángulo también se abre una dársena, y después de uno que vuelve va uno que cabe", () => {
  const plan = compose([
      { dir: 12 / 90, length: 900, berth: true },
      { dir: 0, length: 400, berth: true },
    ]),
    { drag, kept, button } = open({ plan });
  drag(spotOn(terminal(plan), 0));
  button("Abrir una dársena").onclick();
  assert.deepEqual(
    kept().front.map((s) => Math.round(s.dir * 90)),
    [12, 102, 12, -78, 12, 0],
  );
  assert.deepEqual(stops(kept()), []);
  const back = compose(angled["que vuelve hacia atrás"]()),
    page = open({ plan: back });
  page.drag(spotOn(terminal(back), 4));
  page.button("Añadir después").onclick();
  assert.deepEqual(
    page.said.filter((text) => !text.startsWith("Las calles")),
    [],
  );
  assert.equal(page.kept().front.length, back.front.length + 1);
});
test("Un tramo que vuelve hacia atrás lo sigue diciendo al dar la vuelta al plano", () => {
  const plan = compose(angled["que vuelve hacia atrás"]());
  mirror(plan);
  const G = terminal(plan),
    { drag, options, write, kept } = open({ plan });
  drag(spotOn(G, 2));
  assert.deepEqual(options("Dirección").slice(-1), ["Hacia atrás"]);
  write("Largo", 480);
  assert.equal(kept().front[2].length, 480);
});
test("Un muelle demasiado corto no se acepta y se dice cuánto tiene que medir", () => {
  const plan = compose(shapes.straight()),
    { drag, write, kept, said } = open({ plan });
  drag(spotOn(terminal(plan), 0));
  write("Largo", 40);
  assert.equal(kept(), null);
  assert.deepEqual(said, ["El muelle debe medir entre 200 y 7000 m."]);
});
test("Si al acortar el muelle no caben todas las puertas, el aviso lo dice", () => {
  const plan = compose([{ dir: 0, length: 900, berth: true }]);
  for (let k = 0; k < 3; k++) openGate(plan);
  const { drag, write, kept, said } = open({ plan });
  drag(spotOn(terminal(plan), 0));
  write("Largo", 800);
  assert.equal(kept().gates.length, 3);
  write("Largo", 300);
  assert.equal(kept().gates.length, 2);
  assert.deepEqual(said, [
    "Las calles y los bloques se han rehecho para este muelle.",
    "Las calles y los bloques se han rehecho para este muelle. Las puertas que no caben se han quitado.",
  ]);
  assert.ok(problems(terminal(kept())).every((o) => !/^gate/.test(o.kind)));
});
test("Otra puerta se añade desde el panel de la primera, se mueve por la valla y se quita", () => {
  const plan = compose(shapes.straight()),
    { drag, carry, kept, write, press, button, title, tiles, said } = open({ plan }),
    at = (k) => {
      const { x, portal } = terminal(kept() ?? plan).gates[k];
      return [x, portal];
    };
  drag(at(0));
  assert.equal(title(), "Puerta");
  assert.equal(button("Quitar"), undefined); // the only one
  assert.equal(tiles("Tipo").length, 10);
  button("Añadir otra puerta").onclick();
  assert.deepEqual(kept().gates, [{ x: 99, lanes: 2, type: "canopy" }]);
  assert.equal(title(), "Puerta 2");
  assert.equal(tiles("Tipo").length, 9); // only the first one has an exchange
  write("Carriles", 3);
  button("Gran marquesina").onclick();
  write("Desde el centro", 60);
  assert.deepEqual(kept().gates, [{ x: 60, lanes: 3, type: "canopy" }]);
  // By hand, inland as well: the fence is the same for both
  drag([0, -100]);
  const [x, z] = at(1);
  carry([x, z], [x + 20, z - 12]);
  assert.equal(title(), "Puerta 2");
  const fence = Math.round(plan.gate.z - 12);
  assert.deepEqual([kept().gates[0].x, kept().gate.z], [80, fence]);
  button("Mover").onclick();
  press("ArrowLeft");
  assert.equal(kept().gates[0].x, 79);
  // Without the first one, the other takes its place.
  drag(at(0));
  assert.equal(title(), "Puerta 1");
  button("Quitar").onclick();
  assert.deepEqual(kept().gate, { x: 79, z: fence, lanes: 3, type: "canopy" });
  assert.equal("gates" in kept(), false);
  assert.deepEqual(said, []);
  // And one that goes leaves the plan as it was.
  button("Añadir otra puerta").onclick();
  press("Delete");
  assert.equal("gates" in kept(), false);
});
test("Un toque fuera de la valla pone un pre-gate en el camino de la puerta más cercana", () => {
  const plan = gated["la de ejemplo"](),
    { tool, drag, kept, title, said, part, press } = open({ plan }),
    { fence } = terminal(plan).gate;
  tool("pregates");
  assert.notEqual(part("#toolHint").textContent, "");
  drag([-120, fence - 200]);
  assert.equal(title(), "Pre-gate 1");
  assert.equal(part("#toolHint").textContent, "");
  assert.deepEqual(kept().pregates, [{ x: -120, out: 200, turn: 0 }]);
  assert.deepEqual(kept().gate.via, [0]);
  assert.equal("via" in kept().gates[0], false);
  // Of several on the same road, trucks go first through the one that is further out.
  tool("pregates");
  drag([-60, fence - 340]);
  assert.deepEqual(kept().gate.via, [1, 0]);
  tool("pregates");
  drag([215, fence - 130]);
  assert.deepEqual(kept().gates[0].via, [2]);
  assert.deepEqual(problems(terminal(kept())), []);
  assert.deepEqual(said, []);
  // On top of another one it does not go, and there is nothing to undo.
  tool("pregates");
  drag([-115, fence - 205]);
  assert.deepEqual(said, ["Ahí ya hay otra pieza."]);
  assert.equal(kept().pregates.length, 3);
  press("z", { ctrlKey: true });
  assert.equal(kept().pregates.length, 2);
});
test("Con la herramienta de pre-gate y el plano entero a la vista se ve lo de fuera de la valla", () => {
  const plan = preset(),
    { sight, press } = open({ plan }),
    { fence } = terminal(plan).gate,
    // The canvas has 720 by 480 pixels.
    shown = (z) => {
      const [, , , d, , top] = sight();
      return z * d + top > 0 && z * d + top < 480;
    };
  assert.ok(!shown(fence - 250));
  press("8");
  assert.ok(shown(fence - 250) && shown(0));
  press("Escape");
  assert.ok(!shown(fence - 250));
});
test("Un pre-gate se arrastra, se gira con G y se quita, y las puertas siguen por los demás", () => {
  const plan = gated["la de ejemplo"](),
    { tool, drag, carry, kept, title, press, write, tick, button } = open({ plan }),
    { fence } = terminal(plan).gate;
  for (const at of [
    [-120, fence - 200],
    [215, fence - 130],
  ]) {
    tool("pregates");
    drag(at);
  }
  carry([-120, fence - 200], [-150, fence - 230]);
  assert.equal(title(), "Pre-gate 1");
  assert.deepEqual(kept().pregates[0], { x: -150, out: 230, turn: 0 });
  button("Mover").onclick();
  press("ArrowUp"); // further from the fence
  assert.equal(kept().pregates[0].out, 231);
  for (const turn of [1, -1, 0]) {
    press("g");
    assert.equal(kept().pregates[0].turn, turn);
  }
  write("Hasta la valla", 220);
  assert.equal(kept().pregates[0].out, 220);
  // The trucks of the other gate as well, and those of the first one no longer
  tick("Puerta 2", true);
  assert.deepEqual(kept().gates[0].via, [0, 1]);
  tick("Puerta 1", false);
  assert.equal("via" in kept().gate, false);
  press("Delete");
  assert.deepEqual(kept().pregates, [{ x: 215, out: 130, turn: 0 }]);
  assert.deepEqual(kept().gates[0].via, [0]);
  press("n"); // the site is picked, and the pre-gate is one more of the pieces
  drag([215, fence - 130]);
  press("Delete");
  assert.equal(kept(), null, "no vuelve al plano de antes");
});
test("El recorrido de los camiones se ordena en el panel de cada puerta", () => {
  const plan = gated["una recta"](),
    { drag, kept, button, icon, press, sight, title } = open({ plan }),
    pick = (k) => {
      const { x, portal } = terminal(kept() ?? plan).gates[k];
      drag([x, portal]);
    };
  pick(0);
  button("Añadir pre-gate").onclick();
  assert.equal(title(), "Puerta 1");
  button("Añadir pre-gate").onclick();
  assert.deepEqual([kept().gate.via.length, kept().pregates.length], [2, 2]);
  // Both of them are seen with the whole plan.
  const [a, b, c, d, left, top] = sight();
  for (const { x, z } of terminal(kept()).pregates) {
    const [u, v] = [x * a + z * c + left, x * b + z * d + top];
    assert.ok(u > 10 && u < 710 && v > 10 && v < 470, `en ${Math.round(u)}, ${Math.round(v)}`);
  }
  assert.deepEqual(stops(kept()), []);
  const [one, two] = kept().gate.via;
  icon("Pasar después").onclick();
  assert.deepEqual(kept().gate.via, [two, one]);
  icon("No pasar por aquí").onclick();
  assert.deepEqual(kept().gate.via, [one]);
  button(`Pasar por el pre-gate ${two + 1}`).onclick();
  assert.deepEqual(kept().gate.via.toSorted(), [0, 1]);
  // A press on its name picks it.
  button("Pre-gate 1").onclick();
  assert.equal(title(), "Pre-gate 1");
  // They stay as the yard is laid again, and with another quay.
  press("Escape");
  button("Sustituir calles y bloques").onclick({
    target: { closest: () => ({ querySelectorAll: () => [{ value: "6" }] }) },
  });
  assert.equal(kept().pregates.length, 2);
  assert.equal(kept().gate.via.length, 2);
  assert.deepEqual(stops(kept()), []);
});
test("«Añadir pre-gate» los deja en fila delante de su puerta, sin que los camiones den vueltas", () => {
  for (const name of ["la de ejemplo", "una recta", "una con intercambio"]) {
    const plan = gated[name](),
      { drag, kept, button, press, title, said } = open({ plan }),
      { x, portal } = terminal(plan).gates[0];
    drag([x, portal]);
    for (let n = 0; n < 7; n++) button("Añadir pre-gate").onclick();
    assert.equal(title(), "Puerta 1");
    assert.deepEqual(said, ["No queda sitio para otro pre-gate en ese recorrido."]);
    const G = terminal(kept());
    assert.deepEqual(problems(G), problems(terminal(plan)), name);
    assert.equal(G.pregates.length, 6);
    for (const { x: at, h } of [...G.pregates, ...G.gate.way.flat()])
      assert.ok(Math.abs(at - x) < 0.01 && h[1] > 0.999, `${name}: en ${at}`);
    press("z", { ctrlKey: true });
    assert.equal(kept().pregates.length, 5, "cada uno es un paso");
  }
});
test("Un pre-gate recién añadido se gira y su puerta se corre a un lado sin que falte sitio", () => {
  const plan = preset(),
    { drag, kept, button, icon, press, write } = open({ plan }),
    { x, portal } = terminal(plan).gates[0],
    clean = (what) => assert.deepEqual(problems(terminal(kept())), [], what);
  drag([x, portal]);
  button("Añadir pre-gate").onclick();
  for (const by of [8, 15, 20, -50]) {
    write("Desde el centro", x + by);
    clean(`a ${by} m`);
  }
  write("Desde el centro", x);
  button("Pre-gate 1").onclick();
  icon("Hacia la derecha").onclick();
  clean("hacia la derecha");
  press("g");
  clean("hacia la izquierda");
});
test("Un pre-gate nuevo no se pone si su carretera pisa otro, y se dice", () => {
  const { tool, drag, kept, said } = open({ plan: gated["la de ejemplo"]() }),
    { fence } = terminal(gated["la de ejemplo"]()).gate;
  for (const [x, out] of [
    [-26, 200],
    [82, 346],
    [153, 107],
  ]) {
    tool("pregates");
    drag([x, fence - out]);
  }
  assert.equal(kept().pregates.length, 2);
  assert.deepEqual(said, ["La carretera de la puerta 2 pisa el pre-gate 2"]);
});
test("Desde el panel un pre-gate no pasa de donde se puede arrastrar", () => {
  const plan = preset(),
    { tool, drag, carry, kept, write, said } = open({ plan }),
    { fence } = terminal(plan).gate,
    at = () => kept().pregates[0];
  tool("pregates");
  drag([-140, fence - 200]);
  for (const [name, wide] of [
    ["Desde el centro", 900],
    ["Hasta la valla", 200],
  ]) {
    write(name, -wide);
    const least = at();
    write(name, wide);
    assert.deepEqual(stops(kept()), [], `${name}: ${least.x}, ${least.out}`);
  }
  const { x } = at();
  carry([x, fence - 200], [x + 200, fence - 200]);
  assert.equal(at().x, x);
  assert.ok(said.every((text) => /^Valor ajustado al límite de /.test(text)));
});
test("Un toque con la herramienta de calle pone la que cabe en el hueco, de cruce a cruce", () => {
  const plan = draw(preset()),
    k = plan.roads.findIndex((r) => r.x > 0 && r.x < 200),
    [street] = plan.roads.splice(k, 1),
    { tool, drag, kept, title, said, press } = open({ plan });
  tool("roads");
  drag([street.x + 3, -150]);
  assert.equal(title(), "Calle");
  assert.deepEqual(kept().roads.at(-1), street);
  assert.deepEqual(stops(kept()), []);
  tool("roads");
  drag([plan.blocks[0].x, plan.blocks[0].z]);
  assert.deepEqual(said, ["Ahí no cabe una calle."]);
  press("z", { ctrlKey: true });
  assert.equal(kept(), null, "solo había un paso");
});
test("Al doblar la esquina mientras se arrastra quedan dos calles unidas, en un paso", () => {
  const { tool, drag, kept, title, press } = open({ plan: { ...bare(), roads: [] } });
  tool("roads");
  drag([-200, -120], [-100, -121], [60, -122], [61, -160], [62, -230]);
  assert.equal(title(), "2 piezas");
  assert.deepEqual(
    kept().roads.map(({ x, z, from, to }) => [x, z, from, to]),
    [
      [undefined, -120, -200, 62],
      [62, undefined, -230, -120],
    ],
  );
  press("z", { ctrlKey: true });
  assert.equal(kept(), null);
  // With hardly any turn it is only one.
  tool("roads");
  drag([-200, -120], [-100, -121], [60, -132]);
  assert.equal(title(), "Calle");
  assert.equal(kept().roads.length, 1);
});
test("Al arrastrar una calle, o al escribir dónde va, la siguen las que acaban en ella", () => {
  const plan = draw(preset()),
    z = Math.min(...plan.roads.map((r) => r.z ?? 0)),
    k = plan.roads.findIndex((r) => r.z === z),
    { carry, kept, write, press } = open({ plan }),
    ends = () =>
      kept()
        .roads.filter((r) => r.x !== undefined)
        .map((r) => r.from);
  carry([-200, z], [-196, z - 12], [-190, z - 30]);
  assert.deepEqual(new Set([kept().roads[k].z, ...ends()]).size, 1);
  assert.ok(Math.abs(kept().roads[k].z - z + 30) < 1);
  assert.deepEqual(
    [kept().roads[k].from, kept().roads[k].to],
    [plan.roads[k].from, plan.roads[k].to],
  );
  write("Hasta el muelle (m)", 290);
  assert.deepEqual(new Set([-290, ...ends()]).size, 1);
  press("z", { ctrlKey: true });
  press("z", { ctrlKey: true });
  assert.equal(kept(), null);
});
test("El sentido de una calle se elige en su panel o con la G", () => {
  const plan = draw(preset()),
    row = plan.roads.findIndex((r) => r.x === undefined),
    { z } = plan.roads[row],
    { drag, kept, press, icon, title } = open({ plan }),
    flow = () => kept()?.roads[row].flow;
  drag([0, z]);
  assert.equal(title(), "Calle");
  icon("Hacia la izquierda").onclick();
  assert.equal(flow(), -1);
  press("g");
  assert.equal(flow(), undefined);
  press("g");
  assert.equal(flow(), 1);
  icon("En los dos sentidos").onclick();
  assert.equal(kept(), null, "vuelve a ser como era");
  // The ones towards the quay have other names.
  const aisle = plan.roads.find((r) => r.x !== undefined);
  drag([aisle.x, (aisle.from + aisle.to) / 2]);
  assert.ok(icon("Hacia el muelle") && icon("Hacia la valla"));
});
test("Los camiones de una puerta salen por la que se elija en su panel", () => {
  const plan = gated["la de ejemplo"](),
    { drag, kept, write, options, press } = open({ plan }),
    pick = (k) => {
      const { x, portal } = terminal(kept() ?? plan).gates[k];
      drag([x, portal]);
    };
  pick(0);
  assert.deepEqual(options("Salida de los camiones"), ["Por esta puerta", "Por la puerta 2"]);
  write("Salida de los camiones", "1");
  assert.equal(kept().gate.exit, 1);
  pick(1);
  press("Delete"); // and without that one, by its own
  assert.equal("exit" in kept().gate, false);
  assert.equal("gates" in kept(), false);
});
test("En una puerta con intercambio no se elige por dónde salen sus camiones", () => {
  const { drag, button, options } = open({ plan: gated["una con intercambio"]() }),
    { x, portal } = terminal(gated["una con intercambio"]()).gate;
  drag([x, portal]);
  assert.throws(() => options("Salida de los camiones"));
  button("Pórtico automático").onclick();
  assert.deepEqual(options("Salida de los camiones"), ["Por esta puerta", "Por la puerta 2"]);
});
test("El panel de un bloque sin calle dice lo que falta y la pone", () => {
  const plan = draw(preset()),
    street = plan.roads.find((r) => r.x > 0 && r.x < 200);
  plan.roads = plan.roads.filter((r) => r !== street);
  const k = plan.blocks.findIndex((b) => b.x < street.x && b.x + b.w / 2 + 40 > street.x),
    { drag, kept, button } = open({ plan });
  drag([plan.blocks[k].x, plan.blocks[k].z]);
  assert.ok(button("Poner la calle que falta"));
  button("Poner la calle que falta").onclick();
  assert.deepEqual(kept().roads.at(-1), street);
  assert.equal(button("Poner la calle que falta"), undefined);
});
test("Un aviso que sale al cambiar una pieza no mueve los campos de su panel", () => {
  const plan = draw(preset()),
    { x, z } = plan.blocks.find((b) => b.name === "A02"),
    { drag, icon, part, drawing } = open({ plan }),
    list = () => [...part("#inspector").childNodes];
  drag([x, z]);
  const before = list(),
    more = icon("Una bahía más");
  more.focus();
  assert.ok(!drawing("wrong"));
  more.onclick();
  assert.ok(drawing("wrong"));
  assert.deepEqual(
    before.map((n) => list().indexOf(n)),
    before.map((_, k) => k),
  );
  assert.equal(document.activeElement, more);
});
test("En la sección de un bloque se eligen sus filas y alturas de un toque", () => {
  const plan = draw(preset()),
    { drag, kept, drawing, icon, said } = open({ plan }),
    own = () => kept()?.blocks[0] ?? plan.blocks[0];
  drag([plan.blocks[0].x, plan.blocks[0].z]);
  const { tiers } = own();
  drawing("section").onclick({ target: { dataset: { cell: "7 2" } } });
  assert.deepEqual([own().rows, own().tiers], [7, 2]);
  // The crane needs five rows, and a press next to the drawing changes nothing.
  drawing("section").onclick({ target: { dataset: { cell: "1 3" } } });
  assert.deepEqual([own().rows, own().tiers], [5, 3]);
  drawing("section").onclick({ target: { dataset: {} } });
  drawing("section").onclick({ target: {} });
  assert.deepEqual([own().rows, own().tiers], [5, 3]);
  icon("Una fila más").onclick();
  icon("Una altura más").onclick();
  assert.deepEqual([own().rows, own().tiers], [6, 4]);
  assert.match(drawing("section").innerHTML, />10,4 m</);
  assert.ok(tiers > 1);
  icon("Una bahía menos").onclick();
  assert.ok(Math.abs(plan.blocks[0].w - own().w - 13) < 0.01);
  // The other side of the block for its trucks
  drawing("section").onclick({ target: { dataset: { lane: String(-plan.blocks[0].dir) } } });
  assert.equal(own().dir, -plan.blocks[0].dir);
  assert.deepEqual(said, []);
});
test("Los botones de una fila más o menos se paran en los límites", () => {
  const plan = draw(preset());
  plan.blocks[0].tiers = 6;
  plan.blocks[0].rows = 5;
  const { drag, icon } = open({ plan });
  drag([plan.blocks[0].x, plan.blocks[0].z]);
  assert.deepEqual(
    ["Una fila menos", "Una fila más", "Una altura menos", "Una altura más"].map(
      (n) => icon(n).disabled,
    ),
    [true, false, false, true],
  );
});
test("Las filas que dice el panel son las del dibujo, también en un bloque con zona de transferencia", () => {
  const plan = draw(preset()),
    [a, b, c] = plan.blocks;
  for (const o of [a, b, c]) Object.assign(o, { mode: "auto", rows: 6 });
  b.transfer = { hi: "trucks" };
  c.transfer = { lo: "trucks" };
  const { drag, drawing, value, write, icon, kept, add } = open({ plan }),
    own = (i) => (kept() ?? plan).blocks[i].rows,
    // Containers on the ground in the drawing
    across = () =>
      (drawing("section").innerHTML.match(/<[^>]*data-cell="\d+ 1"[^>]*>/g) ?? []).filter(
        (s) => !s.includes('class="free"'),
      ).length;
  drag([a.x, a.z]);
  assert.deepEqual([value("Filas"), across()], [6, 6]);
  // Its truck lane is at one end, and in its place there are three rows more.
  drag([b.x, b.z]);
  assert.deepEqual([value("Filas"), across()], [9, 9]);
  icon("Una fila más").onclick();
  assert.deepEqual([value("Filas"), across(), own(1)], [10, 10, 7]);
  write("Filas", 8);
  assert.deepEqual([value("Filas"), across(), own(1)], [8, 8, 5]);
  assert.ok(icon("Una fila menos").disabled);
  write("Filas", 9);
  // Several of them, alike or not
  add([c.x, c.z]);
  assert.equal(value("Filas"), 9);
  write("Filas", 13);
  assert.deepEqual([own(0), own(1), own(2)], [6, 10, 10]);
  add([a.x, a.z]);
  assert.equal(value("Filas"), "");
  write("Filas", 10);
  assert.deepEqual([value("Filas"), own(0), own(1), own(2)], [10, 10, 7, 7]);
});
test("Con AGV en el muelle, los que llegan al extremo de un bloque son AGV", () => {
  const plan = draw(preset());
  plan.carrier = { type: "agv", maker: "kalmar" };
  const { drag, kept, button, icon } = open({ plan });
  drag([plan.blocks[1].x, plan.blocks[1].z]);
  button("Automático").onclick();
  icon("AGV, a la izquierda").onclick();
  assert.equal(kept().blocks[1].transfer.lo, "shuttle");
  assert.equal(kept().carrier.type, "agv");
});
test("El manejo, el contenido y los extremos de un bloque se eligen con botones con dibujo", () => {
  const plan = draw(preset()),
    { drag, kept, button, icon, drawing } = open({ plan }),
    own = () => kept().blocks[1];
  drag([plan.blocks[1].x, plan.blocks[1].z]);
  // The reefers of an end, up to the bay that is pressed. The last one of them again takes them away.
  const cold = (text) => drawing("above").onclick({ target: { dataset: { cold: text } } });
  cold("lo 3");
  cold("hi 1");
  assert.deepEqual(own().cold, { lo: 3, hi: 1 });
  cold("lo 3");
  assert.deepEqual(own().cold, { lo: 2, hi: 1 });
  icon("Una fila de reefer menos, a la derecha").onclick();
  icon("Una fila de reefer menos, a la izquierda").onclick();
  assert.deepEqual(own().cold, { lo: 1 });
  button("Automático").onclick();
  assert.equal(own().mode, "auto");
  icon("Shuttle carrier, a la izquierda").onclick();
  assert.equal(own().transfer.lo, "shuttle");
  icon("Sin zona, a la izquierda").onclick();
  icon("Sin zona, a la derecha").onclick();
  assert.equal(own().transfer, undefined);
  button("Künz").onclick();
  assert.equal(own().maker, "kunz");
  button("Sin marca").onclick();
  assert.equal(own().maker, undefined);
  button("IMO").onclick();
  assert.equal(own().cargo, "imo");
  button("General").onclick();
  assert.equal(own().cargo, undefined);
  icon("Perpendicular al muelle").onclick();
  assert.equal(own().turn, 1);
});
test("Los pre-gates siguen al elegir otro muelle", () => {
  const plan = gated["una recta"]();
  plan.pregates = [{ x: -300, out: 220, turn: 0 }];
  plan.gate.via = [0];
  const { kept, plans, part } = open({ plan });
  part("#plans").onclick();
  plans()
    .find((b) => b.textContent === "Dos U")
    .onclick();
  assert.equal(kept().pregates.length, 1);
  assert.deepEqual(kept().gate.via, [0]);
  assert.ok(validate(kept()));
});
test("Los pre-gates van con la puerta que los usa al elegir otro muelle y al rellenar el patio", () => {
  // The rows and, without a chain of quays, the columns
  const fields = { closest: () => ({ querySelectorAll: () => [{ value: "6" }, { value: "2" }] }) },
    from = (p) => p.pregates.map((o) => [o.x - p.gate.x, o.out]);
  for (const name of ["Recta", "En L", "En U", "Dos U", "Recta y U", "Espigón", null]) {
    const plan = draw(preset()),
      { drag, kept, plans, part, button, press } = open({ plan }),
      { x, portal } = terminal(plan).gate;
    drag([x, portal]);
    for (let n = 0; n < 2; n++) button("Añadir pre-gate").onclick();
    press("Escape");
    if (name) {
      part("#plans").onclick();
      plans()
        .find((b) => b.textContent === name)
        .onclick();
    } else button("Sustituir calles y bloques").onclick({ target: fields });
    assert.ok(!name || kept().gate.x !== x);
    assert.deepEqual(from(kept()), [
      [0, 160],
      [0, 240],
    ]);
    assert.deepEqual(kept().gate.via, [1, 0]);
    assert.deepEqual(problems(terminal(kept())), [], name);
  }
});
test("Un pre-gate que no cabe con otro muelle va delante de su puerta, y se quita con ella y se dice", () => {
  const make = () => {
      const plan = compose([{ dir: 0, length: 1100, berth: true }], { lanes: 3, tracks: 0 });
      plan.gate.via = [0];
      plan.gates = [
        { x: 380, lanes: 3, via: [1] },
        { x: -400, lanes: 6, via: [2] },
      ];
      plan.pregates = [480, 400, -480].map((x) => ({ x, out: 220, turn: 0 }));
      return validate(plan);
    },
    // Of the gates and the pre-gates, what keeps the plan from being applied
    wrong = (p) =>
      problems(terminal(p)).filter((o) => o.kind !== "ships" && (o.stop || o.kind === "gate"));
  {
    const { kept, plans, part } = open({ plan: make() });
    part("#plans").onclick();
    plans()
      .find((b) => b.textContent === "Recta")
      .onclick();
    const { gate, gates, pregates } = kept(),
      // From almost 600 m to one side
      [own] = gate.via;
    assert.deepEqual(pregates[own], { x: gate.x, out: 160, turn: 0 });
    assert.equal(pregates.length, 3);
    assert.ok(gates.every((g) => g.via.length === 1));
    assert.deepEqual(wrong(kept()), []);
  }
  const { kept, drag, write, said } = open({ plan: make() });
  drag(spotOn(terminal(make()), 0));
  write("Largo", 600);
  assert.deepEqual([kept().gates.length, kept().pregates.length], [1, 2]);
  assert.deepEqual([kept().gate.via, kept().gates[0].via], [[0], [1]]);
  assert.deepEqual(wrong(kept()), []);
  assert.match(said.at(-1), /Las puertas que no caben se han quitado\. Los pre-gates que no caben/);
});
test("La salida elegida sigue a su puerta con otro muelle o el patio relleno, y se quita si ya no está", () => {
  const plan = compose([{ dir: 0, length: 1100, berth: true }], { lanes: 6, tracks: 0 });
  plan.gate.exit = 2;
  plan.gates = [
    { x: 301, lanes: 6, type: "portal", exit: 3 },
    { x: 65, lanes: 6, type: "canopy", exit: 1 },
    { x: 183, lanes: 1, exit: 0 },
  ];
  // What each gate is like, and the one where its trucks leave
  const all = (p) => [p.gate, ...p.gates],
    outs = (p) =>
      all(p).map(({ type, lanes, exit }) => [type, lanes, all(p)[exit]?.type, all(p)[exit]?.lanes]);
  validate(plan);
  for (const [name, gone] of [
    ["Recta", true],
    ["En L", true],
    ["Dos U", false],
    [null, false],
  ]) {
    const { drag, kept, plans, part, button } = open({ plan });
    if (name) {
      part("#plans").onclick();
      plans()
        .find((b) => b.textContent === name)
        .onclick();
    } else
      button("Sustituir calles y bloques").onclick({
        target: { closest: () => ({ querySelectorAll: () => [{ value: "6" }] }) },
      });
    // Without the canopy, the trucks of the first gate leave by their own.
    assert.deepEqual(
      outs(kept()),
      outs(plan)
        .filter(([type]) => !gone || type !== "canopy")
        .map((g) => (gone && g[2] === "canopy" ? [...g.slice(0, 2), undefined, undefined] : g)),
      name,
    );
    validate(kept());
    for (const { x, portal } of terminal(kept()).gates) drag([x, portal]);
  }
});
test("El pre-gate del puente de un plano de antes sale en el recorrido y se puede quitar", () => {
  const plan = gated["una recta"]();
  plan.gate.pregate = true;
  const { drag, kept, icon } = open({ plan }),
    { x, portal } = terminal(plan).gate;
  drag([x, portal]);
  assert.ok(icon("No pasar por aquí"));
  icon("No pasar por aquí").onclick();
  assert.equal("pregate" in kept().gate, false);
  assert.equal(icon("No pasar por aquí"), undefined);
});
test("Las puertas siguen al elegir otro muelle y al rellenar el patio", () => {
  const { kept, plans, part, button, press } = open({ plan: gated["una recta"]() });
  part("#plans").onclick();
  plans()
    .find((b) => b.textContent === "Dos U")
    .onclick();
  assert.equal(kept().gates.length, 1);
  assert.deepEqual([kept().gates[0].lanes, kept().gates[0].type], [3, "canopy"]);
  assert.deepEqual(stops(kept()), []);
  press("Escape");
  button("Sustituir calles y bloques").onclick({
    target: { closest: () => ({ querySelectorAll: () => [{ value: "8" }] }) },
  });
  assert.deepEqual([kept().gates[0].lanes, kept().gates[0].type], [3, "canopy"]);
  assert.deepEqual(stops(kept()), []);
});
test("Rellenar el patio vale también detrás de un muelle en ángulo", () => {
  for (const name of ["en bisel", "que vuelve hacia atrás"]) {
    const plan = compose(angled[name]());
    plan.gate.type = "portal";
    plan.blocks = plan.blocks.slice(0, 5);
    const { kept, button } = open({ plan });
    button("Sustituir calles y bloques").onclick({
      target: { closest: () => ({ querySelectorAll: () => [{ value: "6" }] }) },
    });
    assert.ok(kept().blocks.length > 15, name);
    assert.equal(kept().gate.type, "portal");
    assert.deepEqual(stops(kept()), []);
  }
});
test("Sin filas detrás de los muelles, los de los lados llegan hasta la valla, y caben muchas", () => {
  const fill = (plan, value) => {
    const { kept, button } = open({ plan });
    button("Sustituir calles y bloques").onclick({
      target: { closest: () => ({ querySelectorAll: () => [{ value }] }) },
    });
    assert.deepEqual(stops(kept()), []);
    return kept();
  };
  for (const [name, make] of Object.entries(fenced)) {
    const plan = make();
    assert.equal(fill(compose(plan.front), "0").gate.z, plan.gate.z, name);
  }
  // A terminal of a kilometre and a half from the quay to the fence
  const deep = fill(compose(shapes.straight()), "30");
  assert.ok(62 - deep.gate.z > 1400, `${62 - deep.gate.z} m`);
});
test("Junto a un muelle en ángulo se pone un bloque donde hay tierra libre", () => {
  const plan = { ...compose(angled["en bisel"]()), blocks: [], zones: [], roads: [] },
    [, two] = terminal(plan).stretches,
    { drag, kept, tool, said } = open({ plan });
  tool("blocks");
  // On land, but in the box that goes around the quay
  drag(onQuay(two, 150, -110));
  assert.deepEqual(said, []);
  assert.equal(kept().blocks.length, 1);
  assert.deepEqual(stops(kept()), []);
});
test("Con el muelle en ángulo y sin ninguna calle, el plano se ve, se cambia y se deshace", () => {
  const plan = compose(angled["que se abre"]()),
    { part, plans, frames, kept, button, said } = open({ plan });
  part("#plans").onclick();
  // The picture of each plan to begin with
  frames();
  plans()
    .find((b) => b.textContent === "En blanco")
    .onclick();
  assert.deepEqual(kept().roads, []);
  assert.deepEqual(stops(kept()), []);
  validate(kept());
  button("Invertir izquierda y derecha").onclick();
  part("#undoPlan").onclick();
  part("#undoPlan").onclick();
  assert.equal(kept(), null, "no vuelve al plano de la escena");
  assert.deepEqual(said, []);
  // The only stretch of a straight quay, with nothing behind it, takes an angle too.
  const empty = { ...compose(shapes.straight()), roads: [], blocks: [], zones: [] },
    page = open({ plan: empty });
  page.drag(spotOn(terminal(empty), 0));
  page.write("Ángulo", 10);
  assert.equal(page.kept().front[0].dir, 10 / 90);
  assert.deepEqual(page.said, []);
});
test("Una calle cuyos extremos se enganchan a la misma no se queda en nada", () => {
  const plan = compose([
      { dir: 0, length: 3500, berth: true },
      { dir: 0, length: 3400, berth: true },
    ]),
    { drag, kept, tool, title } = open({ plan }),
    { x } = plan.roads.find((r) => r.x > 400),
    z = plan.gate.z + 12;
  // From so far away, nine pixels are more than forty metres.
  tool("roads");
  drag([x - 30, z], [x + 30, z]);
  assert.equal(kept(), null);
  assert.equal(title(), "Terminal");
  drag([x - 200, z], [x + 30, z]);
  const { from, to } = kept().roads.at(-1);
  assert.deepEqual([kept().roads.length, to], [plan.roads.length + 1, x]);
  assert.ok(to - from > 150, `${to - from} m`);
});
test("Una terminal de siete kilómetros se ve entera, se aleja y sus calles se miden enteras", () => {
  const plan = compose([
      { dir: 0, length: 3500, berth: true },
      { dir: 0, length: 3400, berth: true },
    ]),
    { part, sight, drag, kept, write, said } = open({ plan }),
    long = plan.roads.findIndex((r) => r.x === undefined && r.to - r.from > 6000),
    { z, from, to } = plan.roads[long];
  assert.ok(from < -3000 && to > 3000);
  drag([0, 60]);
  const [whole] = sight();
  part("#planOut").onclick();
  assert.ok(sight()[0] < whole, `${sight()[0]} y era ${whole}`);
  part("#planFit").onclick();
  drag([from + 60, z]);
  write("Largo", to - from - 200);
  assert.equal(kept().roads[long].to, to - 200);
  assert.deepEqual(said, []);
  validate(kept());
});

test("Un bloque girado se coge por donde se ve, se mueve, se estira y cambia de ángulo", () => {
  const plan = { ...bare(), roads: [] };
  plan.blocks = [
    {
      ...{ name: "B1", mode: "manual", x: 60, z: -150, w: 160, rows: 6, tiers: 4 },
      ...{ dir: 1, turn: 0, angle: 30 },
    },
  ];
  const { drag, pull, carry, kept, title, value, write } = open({ plan }),
    // u metres along the block and v across it, from its middle
    at = (u, v = 0, { x, z } = kept()?.blocks[0] ?? plan.blocks[0]) => [
      x + u * Math.cos(Math.PI / 6) + v * Math.sin(Math.PI / 6),
      z - u * Math.sin(Math.PI / 6) + v * Math.cos(Math.PI / 6),
    ];
  // Inside its box but not on it, there is nothing.
  drag([-10, -190]);
  assert.equal(title(), "Terminal");
  drag(at(60));
  assert.equal(title(), "Bloque");
  assert.equal(value("Ángulo (°)"), 30);
  carry(at(0), at(0, 0, { x: 70, z: -160 }));
  assert.deepEqual(places(kept().blocks), [[70, -160]]);
  // By the middle of its right side, along itself. The left side stays.
  const left = at(-80);
  pull(at(80), at(100));
  const { w, angle } = kept().blocks[0];
  assert.deepEqual([w, angle], [180, 30]);
  assert.deepEqual(at(-90).map(Math.round), left.map(Math.round));
  write("Ángulo (°)", "0");
  assert.equal(kept().blocks[0].angle, undefined);
});

test("Una calle se inclina desde su panel sin perder el medio ni el largo, y vuelve a su eje", () => {
  const plan = bare(),
    { drag, kept, title, write } = open({
      plan: { ...plan, roads: [{ x: 40, from: -200, to: -80, width: 16, flow: 1 }] },
    });
  drag([40, -120]);
  assert.equal(title(), "Calle");
  write("Ángulo (°)", 15);
  assert.deepEqual(kept().roads, [
    { x: 40, z: -140, angle: -75, from: -60, to: 60, width: 16, flow: 1 },
  ]);
  // Back to its axis, and to the plan as it was
  write("Ángulo (°)", "0");
  assert.equal(kept(), null);
});

test("Un lado de la terminal se hace más hondo desde su panel, y vuelve a la valla", () => {
  const { kept, value, write } = open(),
    fence = -Number(value("Fondo (m)"));
  write("Más fondo a un lado", "1");
  const { back, gate } = kept();
  assert.ok(back.x > gate.x && back.z < fence);
  write("Su fondo (m)", 700);
  assert.equal(kept().back.z, -700);
  // Back to the plan as it was, which needs no draft
  write("Más fondo a un lado", "0");
  assert.equal(kept(), null);
});

test("Las vías van de un lado de la puerta o entre dos puntos, que se mueven con ellas", () => {
  const { drag, carry, kept, title, write } = open(),
    { rail } = terminal(draw(preset())),
    at = [(rail.end + rail.curve.x) / 2, rail.trackZ[0]];
  drag(at);
  assert.equal(title(), "Vías de tren");
  write("Lado", "0");
  const { from, to } = kept().rail;
  assert.deepEqual([from, to], [rail.end, rail.curve.x].map(Math.round));
  write("Topes, desde el centro (m)", from - 10 * rail.dir);
  assert.equal(kept().rail.from, from - 10 * rail.dir);
  carry(at, [at[0] - 6, at[1]]);
  assert.deepEqual([kept().rail.from, kept().rail.to], [from - 10 * rail.dir - 6, to - 6]);
  write("Lado", "1");
  assert.deepEqual([kept().rail.from, kept().rail.dir], [undefined, 1]);
});
