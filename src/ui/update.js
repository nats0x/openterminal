import { t } from "../i18n/index.js";
import { newer } from "../model/version.ts";
import { $, text } from "./dom.js";

const site = "https://openterminal.eu/",
  code = "https://github.com/nats0x/openterminal";
// Shows a link when the website has a later version than this one. Without a connection,
// or if the answer is odd, nothing is shown.
async function check(label, href) {
  try {
    const res = await fetch(`${site}version.json`, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(8000),
    });
    const { version } = await res.json();
    if (!newer(version, __VERSION__)) return;
    text($("#update"), `${label} ${version}`);
    $("#update").href = href;
    $("#update").hidden = false;
  } catch {}
}
// Once, on load. A copy on a computer asks then for a later version. The website keeps itself for
// when there is no connection, and asks each time that its tab comes back into sight. On any other
// address, the subdomains of the website included, it does nothing.
export function checkUpdate() {
  if (location.protocol === "file:" || ["127.0.0.1", "localhost"].includes(location.hostname)) {
    // A copy on someone's computer has to be downloaded again.
    $("#update").target = "_blank";
    check(t("Descargar versión"), code);
  } else if (location.href.startsWith(site)) {
    // The website and the installed app are current when they open. One left open is not.
    navigator.serviceWorker?.register(`sw.js?v=${__VERSION__}`).catch(() => {});
    addEventListener("visibilitychange", () => {
      if (!document.hidden) check(t("Actualizar a"), location.pathname);
    });
  }
}
