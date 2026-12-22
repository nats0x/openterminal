import { newer } from "../model/version.ts";
import { $, text } from "./dom.js";

const site = "https://openterminal.eu/";
// A copy on someone's computer asks the website for the latest version. The website itself
// is always up to date. Without a connection, or if the answer is odd, nothing is shown.
export async function checkUpdate() {
  if (location.protocol !== "file:" && !["127.0.0.1", "localhost"].includes(location.hostname))
    return;
  try {
    const res = await fetch(`${site}version.json`, {
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.timeout(8000),
    });
    const { version } = await res.json();
    if (!newer(version, __VERSION__)) return;
    text($("#update"), `Descargar versión ${version}`);
    $("#update").href = `${site}#descargar`;
    $("#update").hidden = false;
  } catch {}
}
