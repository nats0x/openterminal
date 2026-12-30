// A train from its side, to scale and with its engine to the right, as it goes: what is on each wagon, in the
// colour of its carrier, and the places without a container. Dragging along it, or with the arrows, one goes from a
// container to the next one.
import { t } from "../i18n/index.js";
import { code, colors } from "../model/sim.js";
import { longOf } from "../model/sizes.js";
import { portrait } from "../scene/locos.js";
import { make } from "./dom.js";

const engine = 34, // metres that it takes, larger than it is
  high = 4.6, // of the drawing, and of the deck of a wagon and of a container over the rail
  deck = 1.2,
  tall = 2.7;

// Puts it at the end of `host`. `pick` gets the place of trainLoad() that is chosen. Returns open(), for the
// places of a train, its metres of wagons and the name of its engine, and mark(), which marks one of them, or none.
export function loadStrip(host, pick) {
  const canvas = make("canvas", ""),
    g = canvas.getContext("2d");
  let list = [],
    long = 1,
    name = "",
    chosen;
  canvas.tabIndex = 0;
  canvas.role = "slider";
  canvas.ariaLabel = t("Contenedores del tren");
  host.append(canvas);
  const full = () => list.filter((s) => s.box);
  function draw() {
    const { clientWidth: w, clientHeight: h } = canvas,
      k = w / (long + engine), // pixels in a metre
      up = Math.min(h / high, 8 * k), // and in one of height, which on a small screen is more
      style = getComputedStyle(host),
      // Whole pixels, or two containers would look like one
      fill = (x, y, wide, tallness, color) => {
        const [a, b] = [x - wide / 2, x + wide / 2].map((v) =>
          Math.round(devicePixelRatio * v * k),
        );
        g.fillStyle = color;
        g.fillRect(
          a,
          devicePixelRatio * (h - (y + tallness) * up),
          Math.max(1, b - a),
          devicePixelRatio * tallness * up,
        );
      };
    if (!w) return;
    canvas.width = Math.round(w * devicePixelRatio);
    canvas.height = Math.round(h * devicePixelRatio);
    for (const { wagon } of list.filter((s, i) => s.wagon !== list[i - 1]?.wagon)) {
      const own = list.filter((s) => s.wagon === wagon),
        [a, b] = [own[0], own.at(-1)].map((s, i) => s.x + (i ? 0.5 : -0.5) * (longOf(s.feet) + 1));
      fill(long - (a + b) / 2, deck - 0.6, b - a, 0.5, style.getPropertyValue("--soft"));
    }
    for (const s of list) {
      const wide = longOf(s.feet) - Math.min(0.6 / k, 1.5);
      if (s.box)
        fill(long - s.x, deck, wide, tall, `#${colors[s.box.n % 8].toString(16).padStart(6, "0")}`);
      if (s === chosen) {
        g.strokeStyle = style.getPropertyValue("--ink");
        g.lineWidth = 2 * devicePixelRatio;
        const half = Math.max(wide * k, 10) / 2 + 3;
        g.strokeRect(
          devicePixelRatio * ((long - s.x) * k - half),
          devicePixelRatio * (h - (deck + tall) * up - 3),
          devicePixelRatio * 2 * half,
          devicePixelRatio * (tall * up + 6),
        );
      }
    }
    portrait(
      g,
      name,
      canvas.width - engine * k * devicePixelRatio,
      canvas.height,
      engine * k * devicePixelRatio,
    );
  }
  const mark = (s) => {
    chosen = s;
    const n = full().indexOf(s);
    canvas.ariaValueNow = n + 1;
    canvas.ariaValueText = s ? t("Vagón {n}, {box}", { n: s.wagon, box: code(s.box.n) }) : "";
    draw();
  };
  // The container that is nearest to a point of the screen
  const near = ({ clientX }) => {
    const { left, width } = canvas.getBoundingClientRect(),
      x = long - ((clientX - left) / width) * (long + engine);
    return full().reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a));
  };
  canvas.onpointerdown = canvas.onpointermove = (e) => {
    if (!e.buttons || !full().length) return;
    if (e.type === "pointerdown") canvas.setPointerCapture(e.pointerId);
    const s = near(e);
    if (s !== chosen) pick(s);
  };
  canvas.onkeydown = (e) => {
    const all = full(),
      at = all.indexOf(chosen),
      // The engine is to the right, so the next one is to the left.
      to = { ArrowLeft: at + 1, ArrowRight: at - 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined || !all.length) return;
    e.preventDefault();
    pick(all[Math.max(0, Math.min(all.length - 1, to))]);
  };
  new ResizeObserver(draw).observe(canvas);
  return {
    open(places, metres, hauler) {
      list = places;
      long = metres;
      name = hauler;
      canvas.ariaValueMin = 1;
      canvas.ariaValueMax = full().length;
      mark();
    },
    mark,
  };
}
