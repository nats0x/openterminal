// Five other faces of the main view, to choose one of them. They are only in the demo, with ?ui=1 to
// ?ui=5 in the address, and what they show and what it does is that of the usual one.
import { t } from "../i18n/index.js";
import { $, all, icon, make, notice, text, typing } from "./dom.js";
import "./looks.css";

const faces = [
    [t("Actual"), t("La interfaz de ahora")],
    [t("Barra"), t("Todo en una barra, abajo")],
    [t("Isla"), t("Una cápsula arriba, que crece al tocarla")],
    [t("Lateral"), t("Una columna fina a la izquierda")],
    [t("Esquinas"), t("Cuatro piezas, que se esconden si no mueves el ratón")],
    [t("Buscador"), t("Busca o elige qué hacer")],
  ],
  rest = 4000; // ms without moving the pointer until the pieces of the corners hide
// Letters to compare, without accents or capitals
const plain = (s) =>
  s
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "")
    .toLowerCase();

export function looks() {
  const { body } = document,
    header = $("header"),
    find = $("#find"),
    field = $("#findInput"),
    hint = field.placeholder,
    hour = $("#timeHour"),
    list = $("#findList"),
    shipList = $("#shipList"),
    canvas = $("body > canvas"),
    time = make("button", ""),
    ships = make("button", ""),
    count = make("span", ""),
    close = make("button", ""),
    full = make("button", "", t("Pantalla completa")),
    found = make("div", ""),
    quick = make("div", ""),
    picker = make("nav", "");
  let face = 0,
    idle;

  // The hour is the button of the line of time.
  time.id = "lookTime";
  time.title = t("Ver lo que ha pasado");
  time.append(make("i", ""));
  time.onclick = () => open(body.dataset.open === "time" ? "" : "time");
  ships.id = "lookShips";
  ships.title = t("Barcos");
  ships.append(icon("ship"), count);
  if (shipList) ships.popoverTargetElement = shipList;
  ships.hidden = !shipList;
  header.insertBefore(time, find);
  header.insertBefore(ships, find);
  // Closes the card, and leaves what the camera follows.
  close.id = "lookClose";
  close.ariaLabel = t("Cerrar");
  close.append(icon("cross"));
  close.onclick = () => ($("#focus").hidden ? $("#card").classList.add("fold") : home());
  $("#card > .row").append(close);
  $("#reset").append(make("span", "", t("Ver todo")));
  full.id = "lookFull";
  full.onclick = () => $("#full").click();
  $("#guideOpen").after(full);
  $("#findButton").dataset.short = t("Buscar");
  found.id = "found";
  quick.id = "quick";

  // One thing open at a time: the line of time or nothing. The menu closes by itself.
  function open(name) {
    body.dataset.open = name;
    time.setAttribute("aria-expanded", String(name === "time"));
    if (name) $("#menu").classList.remove("open");
  }
  function home() {
    $("#focusExit").click();
    body.classList.remove("moved");
  }
  // What the field offers besides the containers: the panels, and the ships that there are
  function offer() {
    const q = plain(field.value),
      entries = [
        ...all("#menu button:not([hidden])").map((b) => ({
          b,
          name: b.childNodes[1].textContent.trim(),
          more: b.querySelector("small").textContent,
          sign: icon(b.dataset.icon),
        })),
        ...all("#shipList button").map((b) => ({
          b,
          name: b.children[1].textContent.split(",")[0],
          more: b.children[2].textContent,
          sign: icon("ship"),
        })),
      ].filter(({ name }) => plain(name).includes(q));
    quick.replaceChildren(
      ...entries.map(({ b, name, more, sign }) => {
        const e = make("button", "");
        e.append(sign, make("b", "", name), make("small", "", more));
        e.onclick = () => {
          field.value = "";
          e.blur();
          b.click();
        };
        return e;
      }),
    );
  }
  field.addEventListener("focus", () => face === 5 && offer());
  field.addEventListener("input", () => face === 5 && offer());

  // Puts on a face. The pieces that it does not take stay where they were.
  function wear(n) {
    face = n;
    body.dataset.look = n;
    body.classList.toggle("slim", n > 0);
    open("");
    (n ? time : $("#timeline")).append(hour);
    if (n === 5) {
      found.append(quick, list);
      find.append(found);
    } else {
      find.append(list);
      found.remove();
    }
    field.placeholder = n === 5 ? t("Busca un contenedor o un barco") : hint;
    [...picker.children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === n)));
    const url = new URL(location.href);
    url.searchParams.set("ui", n);
    history.replaceState(null, "", url);
    stir();
  }
  // Somebody is there, so the pieces of the corners show for a while.
  function stir() {
    body.classList.remove("quiet");
    clearTimeout(idle);
    idle = setTimeout(() => {
      const busy =
        body.dataset.open ||
        $("#timeline").classList.contains("past") ||
        $("#menu").classList.contains("open") ||
        all("aside").some((e) => !e.hidden) ||
        $(":popover-open") ||
        $("header :is(:hover, :focus-visible), #find :focus");
      if (busy) stir();
      else body.classList.add("quiet");
    }, rest);
  }
  for (const name of ["pointermove", "pointerdown", "keydown", "wheel"])
    addEventListener(name, stir, { passive: true });
  // The way back to the whole terminal only shows once the camera has left it.
  canvas.addEventListener("wheel", () => body.classList.add("moved"), { passive: true });
  canvas.addEventListener("pointermove", (e) => e.buttons && body.classList.add("moved"));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape") open("");
    else if (!typing(e) && /^(Arrow|Key[WASD])/.test(e.code)) body.classList.add("moved");
  });
  for (const b of all("[data-view]"))
    b.addEventListener("click", () => body.classList.add("moved"));
  $("#reset").addEventListener("click", () => body.classList.remove("moved"));
  $("#focusExit").addEventListener("click", () => body.classList.remove("moved"));
  $("#menuButton").addEventListener("click", () => open(""));

  picker.id = "looks";
  picker.ariaLabel = t("Interfaces para elegir");
  faces.forEach(([name, about], i) => {
    const b = make("button", "", i ? String(i) : t("Hoy"));
    b.title = name;
    b.onclick = () => {
      wear(i);
      notice(`${name}. ${about}.`);
    };
    picker.append(b);
  });
  body.append(picker);
  setInterval(
    () => text(count, String(all('#shipList [data-state]:not([data-state="due"])').length)),
    1000,
  );
  const asked = Number(new URLSearchParams(location.search).get("ui"));
  wear(faces[asked] ? asked : 1);
}
