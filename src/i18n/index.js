// Language of the interface. The Spanish text is the key of its translation, so the source
// reads as it looks. The choice is kept in the browser and the page reloads to apply it.
import en from "./en.js";
import plan from "./en-plan.js";
import setup from "./en-setup.js";

export const languages = { es: "Español", en: "English" };
const words = { en: { ...en, ...plan, ...setup } },
  store = "ot3d.lang";
function choose() {
  const { location, navigator, localStorage } = globalThis;
  if (!location) return "es"; // tests and server
  const asked = new URLSearchParams(location.search).get("lang");
  if (Object.hasOwn(languages, asked ?? "")) return asked;
  try {
    const kept = localStorage.getItem(store);
    if (Object.hasOwn(languages, kept ?? "")) return kept;
  } catch {}
  return navigator.language?.startsWith("es") ? "es" : "en";
}
export const lang = choose();
export const locale = { es: "es-ES", en: "en-GB" }[lang];
export function setLanguage(next) {
  localStorage.setItem(store, next);
  const url = new URL(location.href);
  url.searchParams.delete("lang");
  history.replaceState(null, "", url);
  location.reload();
}
// t("Caben {n} grúas", { n: 3 })
export function t(text, values) {
  const found = words[lang]?.[text] ?? text;
  return values ? found.replace(/\{(\w+)\}/g, (_, k) => values[k]) : found;
}
