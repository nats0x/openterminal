import assert from "node:assert/strict";
import test from "node:test";
import { problems } from "../src/model/drawing.js";
import { draw, key, preset, terminal } from "../src/model/layout.js";
import { editor } from "../src/ui/editor.js";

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
  // Of the properties that are attributes too, the ones that the tests look at
  get attributes() {
    return ["title", "className"]
      .filter((name) => this[name] !== undefined)
      .map((name) => ({ name, value: this[name] }));
  }
  hasAttribute(name) {
    return this[name] !== undefined;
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
// Opens the drawing board in a new page. `plan` is the one of the scene, `common` the one of the
// connector and `own` the one that this computer keeps. In `said` go the notices.
function open({ plan = preset(), common, own } = {}) {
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
    // A canvas that takes any call and any property. `hear` gets the ones of setTransform().
    drawn = (hear) => ({
      getContext: () =>
        new Proxy(
          {},
          {
            get:
              (_, name) =>
              (...values) => {
                if (name === "setTransform") hear?.(values);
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
    tools = ["select", "several", "roads", "blocks", "zones", "ships", "rail"].map(
      (tool) => new Node("button", { dataset: { tool } }),
    );
  for (const [name, value] of Object.entries(page))
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  Object.assign(part("#planMarks"), drawn());
  part("#gallery").hidden = true;
  const canvas = Object.assign(part("#plan"), {
    ...drawn((values) => {
      if (++calls === 2) sight = values;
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
    };
  return {
    ...page,
    part,
    said,
    point,
    sight: () => sight,
    title: () => find("h3", "").textContent,
    button: (text) => find("button", text),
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
    // Writes a value in the control with that name.
    write: (text, value) => find("label", text).childNodes[1].onchange({ target: { value } }),
    tool: (name) => tools.find((b) => b.dataset.tool === name).onclick(),
    // A key goes down on the canvas.
    press(k, more) {
      const e = Object.assign(new Event("keydown"), { key: k, ...more });
      Object.defineProperty(e, "target", { value: canvas });
      part("#editor").dispatchEvent(e);
    },
    // Goes down at the first point, over the others and up at the last one.
    drag(...points) {
      point("down", points[0]);
      for (const p of points.slice(1)) point("move", p);
      point("up", points.at(-1));
    },
    // The same on one point with the Shift key down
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
  const { part, said, write, tool, press, drag } = open({ plan }),
    { x } = plan.ships[0],
    steps = (what) =>
      assert.deepEqual(
        [part("#undoPlan").disabled, part("#redoPlan").disabled],
        [true, false],
        what,
      );
  drag([x, 20], [x - 9, 20]);
  part("#undoPlan").onclick();
  steps("al deshacer");
  drag([x, 20], [x - 9, 20], [x, 20]);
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
  drag([end, 0], [end + 7, 0]); // the stretches grow 10 m at a time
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
    const { drag, point, sight } = open();
    drag([end, 0]);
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
  write("Tipo", "exchange");
  write("Oficinas", "terraces");
  press("Escape");
  const fields = [{ value: "4" }, { value: "4" }];
  button("Sustituir calles y bloques").onclick({
    target: { closest: () => ({ querySelectorAll: () => fields }) },
  });
  assert.deepEqual([saved().gate.type, saved().offices], ["exchange", "terraces"]);
  drag([plan.gate.x, terminal(saved()).gate.portal]);
  write("Tipo", "booths"); // the one of always is not written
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
  const { press, frames, drag, kept, title, part, sight } = open({ plan }),
    before = sight();
  // Beyond the block, on the ground, there is nothing.
  drag([100, -140]);
  assert.equal(title(), "Terminal");
  for (const k of ["q", "q", "r", "r", "r", "r", "r"]) press(k);
  frames();
  assert.notDeepEqual(sight(), before);
  drag([-100, -130], [-60, -100], [-37, -92]);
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
test("Varias piezas se eligen rodeándolas o con Mayúsculas, y se mueven, se igualan y se quitan en un paso", () => {
  const plan = bare([-200, -130], [-120, -110], [0, -140], [200, -120]),
    { tool, drag, add, title, kept, press, write, button } = open({ plan });
  tool("several");
  // Around two zones and one end of a street, which does not come along
  drag([-310, -195], [-100, -80], [-80, -70]);
  assert.equal(title(), "2 piezas");
  add([0, -140]);
  assert.equal(title(), "3 piezas");
  add([0, -140]); // once more takes it out
  assert.equal(title(), "2 piezas");
  // From one of them, which catches level with the fourth one, and the distance between them stays.
  drag([-200, -130], [-170, -120], [-163, -118]);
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
  press("n", { shiftKey: true }); // before the first one goes the last one
  assert.equal(title(), "Calle");
  press("n", { shiftKey: true });
  press("n", { shiftKey: true });
  assert.equal(title(), "Zona");
  press("g");
  assert.deepEqual([kept().zones[0].w, kept().zones[0].d], [30, 40]);
  press("5"); // the fifth tool
  assert.equal(title(), "Zona nueva");
  press("Enter");
  assert.equal(kept().zones.length, 2);
  assert.equal(title(), "Zona");
});
test("La galería de planos enseña uno por tarjeta, y Escape la cierra sin tocar el dibujo", () => {
  const { part, plans, frames, press, kept, title, tool } = open({ plan: bare([-200, -130]) }),
    gallery = part("#gallery");
  part("#plans").onclick();
  assert.equal(gallery.hidden, false);
  frames();
  assert.equal(plans().length, 10);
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
