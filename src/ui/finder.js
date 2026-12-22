import { t } from "../i18n/index.js";
import { code } from "../model/sim.js";
import { $ } from "./dom.js";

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
  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function mark(k) {
    at = (k + found.length) % found.length;
    [...list.children].forEach((li, i) => li.setAttribute("aria-selected", String(i === at)));
    input.setAttribute("aria-activedescendant", `find${at}`);
  }
  function open(k) {
    const go = found[k]?.[2];
    if (!go) return;
    input.value = found[k][0];
    close();
    input.blur();
    box.classList.remove("open");
    go();
  }
  function search() {
    const q = plain(input.value);
    if (q.length < 2) return close();
    const seen = new Set();
    found = [];
    let total = 0;
    for (const entry of all()) {
      const name = typeof entry[0] === "number" ? code(entry[0]) : entry[0];
      if (!plain(name).includes(q) || seen.has(name)) continue;
      seen.add(name);
      total++;
      if (found.length < most) found.push([name, entry[1], entry[2]]);
    }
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
  input.onblur = () => {
    close();
    if (!input.value) box.classList.remove("open");
  };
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
  $("#findButton").onclick = () => {
    box.classList.add("open");
    input.focus();
  };
}
