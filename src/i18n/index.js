// Language of the interface. The Spanish text is the key of its translation, so the source
// reads as it looks. The choice is kept in the browser and the page reloads to apply it.
import en from "./en.js";
import plan from "./en-plan.js";
import setup from "./en-setup.js";

export const languages = { es: "Español", en: "English" };
// Without a prototype: a quay called «constructor» has no translation.
const words = { en: { __proto__: null, ...en, ...plan, ...setup } },
  store = "ot3d.lang";
// The texts of a part of the page that loads on its own
export const addWords = (more) => Object.assign(words.en, more);
// Runs once, when the module loads. The address goes first, then what was kept, then the language of
// the country, which the server of the demo leaves in a cookie, and then the browser, which gets
// English unless it is in Spanish.
function choose() {
  const { location, navigator } = globalThis;
  if (!location) return "es"; // tests and server
  const asked = new URLSearchParams(location.search).get("lang");
  if (Object.hasOwn(languages, asked ?? "")) return asked;
  try {
    // Reading it fails when the browser keeps nothing for this page.
    const kept = localStorage.getItem(store);
    if (Object.hasOwn(languages, kept ?? "")) return kept;
  } catch {}
  const local = /(?:^|; )idioma=(es|en)/.exec(globalThis.document?.cookie ?? "");
  if (local) return local[1];
  return navigator.language?.startsWith("es") ? "es" : "en";
}
export const lang = choose();
export const locale = { es: "es-ES", en: "en-GB" }[lang];
// Keeps the choice and loads the page again. When nothing can be kept, it goes in the address.
export function setLanguage(next) {
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  try {
    localStorage.setItem(store, next);
  } catch {
    url.searchParams.set("lang", next);
  }
  history.replaceState(null, "", url);
  location.reload();
}
// t("Caben {n} grúas", { n: 3 })
export function t(text, values) {
  const found = words[lang]?.[text] ?? text;
  return values ? found.replace(/\{(\w+)\}/g, (_, k) => values[k]) : found;
}
