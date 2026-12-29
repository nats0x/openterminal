import { t } from "../i18n/index.js";
import { code } from "../model/sim.js";
import { $, notice } from "./dom.js";

// How numbers are compared: in capitals, without spaces or signs
const plain = (s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");
// Finds a container by its number, or by a part of it. `all` lists what there is now as
// [number, where, open], and the list stays short: more letters narrow it down.
export function finder(all) {
  const box = $("#find"),
    input = $("#findInput"),
    list = $("#findList"),
    most = 8;
  let found = [],
    at = 0;
  // Hides the list. The field keeps its text.
  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  // Marks the entry that Enter opens, going round at both ends. The list cannot be empty.
  function mark(k) {
    at = (k + found.length) % found.length;
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === at)));
    input.setAttribute("aria-activedescendant", `find${at}`);
  }
  // Number of an entry as text. The simulated containers come as the integer that code() takes.
  const named = ([name]) => (typeof name === "number" ? code(name) : name);
  // Closes the list and goes to its entry k, or says that the container has gone meanwhile
  function open(k) {
    const name = found[k]?.[0];
    if (!name) return;
    input.value = name;
    close();
    input.blur();
    box.classList.remove("open");
    // The boxes are used again, so the one of the list may be another container by now.
    for (const entry of all()) if (named(entry) === name) return entry[2]();
    notice(t("Ese contenedor no está en la terminal"));
  }
  // On every key and when the field takes the focus, from two letters on. It goes through all the
  // containers of the terminal, so `where` is only asked for the ones that are shown.
  function search() {
    const q = plain(input.value);
    if (q.length < 2) return close();
    const seen = new Set();
    found = [];
    let total = 0;
    for (const entry of all()) {
      const name = named(entry);
      if (!plain(name).includes(q) || seen.has(name)) continue;
      seen.add(name);
      total++;
      if (found.length < most) found.push([name, entry[1]]);
    }
    // An option for each one, with its number and where it is
    list.replaceChildren(
      ...found.map(([name, where], i) => {
        const li = document.createElement("li"),
          b = document.createElement("b"),
          small = document.createElement("small");
        li.id = `find${i}`;
        li.role = "option";
        b.textContent = name;
        small.textContent = where();
        li.append(b, small);
        // On pressing and not on a click: by then the field has lost the focus and closed the list.
        li.onpointerdown = (e) => {
          e.preventDefault();
          open(i);
        };
        return li;
      }),
    );
    if (total > found.length || !total) {
      const li = document.createElement("li");
      li.className = "note";
      li.textContent = total
        ? t("y {n} más", { n: total - found.length })
        : t("Ese contenedor no está en la terminal");
      list.append(li);
    }
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
    if (total) mark(0);
  }
  input.oninput = input.onfocus = search;
  // On small screens an empty field folds again behind its button.
  input.onblur = () => {
    close();
    if (!input.value) box.classList.remove("open");
  };
  // The keys that it uses go no further, because Escape also closes the panels.
  input.onkeydown = (e) => {
    if (e.key === "Escape") {
      input.value = "";
      input.blur();
    } else if (list.hidden || !found.length) return;
    else if (e.key === "Enter") open(at);
    else if (e.key === "ArrowDown") mark(at + 1);
    else if (e.key === "ArrowUp") mark(at - 1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  // Small screens and the demo only show this button, which unfolds the field and folds it again. The
  // field keeps the focus until then, because without it an empty one would fold by itself.
  $("#findButton").onpointerdown = (e) => e.preventDefault();
  $("#findButton").onclick = () => {
    if (box.classList.toggle("open")) input.focus();
    else input.blur();
  };
}
