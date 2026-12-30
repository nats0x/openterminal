// Calls and ships of the local connector. The public demo and a page that does not come from
// one ask for nothing.
import { t } from "../i18n/index.js";
import { locate, quaySite } from "../model/site.js";
import { clock, setServerTime } from "./clock.js";
import { connected } from "./connector.js";
import { $, notice } from "./dom.js";

// The calls and the ships of the connector, or undefined when nothing has changed since `revision`.
// It throws after 5 s without an answer. `hulls` has the ships by their MMSI, in metres of the
// plan. The answer also sets the clock.
async function ask(revision) {
  const res = await fetch(`/api/ships?revision=${revision}`, {
    headers: { "X-Quay-Client": "viewer" },
    signal: AbortSignal.timeout(5000),
  });
  setServerTime(Date.parse(res.headers.get("date")) / 1000, 2); // it has no fractions
  if (res.status === 204) return;
  if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw Error();
  const data = await res.json();
  data.site = data.ais && quaySite(data.ais.ends);
  data.hulls = new Map(data.ships.map((s) => [s.mmsi, { ...locate(s, data.site), stay: s.stay }]));
  return data;
}
// The plan of the terminal, the same for every computer. No answer is not the same as no plan.
async function askPlan() {
  const res = await fetch("/api/plan", { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw Error();
  return res.status === 200 ? res.json() : undefined;
}
let lost = false, // the plan was not read, so the one on the screen may be another
  told = 0; // times that this could have been said
export const plan = connected
  ? await askPlan().catch(() => {
      lost = true;
    })
  : undefined;
export let fleet = connected ? await ask(-1).catch(() => null) : null;
export let cut = false;
// With positions, the ships of the scene are the real ones. That does not change until the
// page loads again, so real and simulated ships are never mixed.
export const real = Boolean(fleet?.ais);
// The time zone of the terminal, which does not change either.
export const zone = fleet?.zone ?? "Europe/Madrid";
// Every 5 s. `fleet` is replaced, never changed. The page loads again when the positions come or
// go, when the zone changes, or once the connector answers about a plan that could not be read,
// even if there is none. It waits while the page is busy(). Without an answer the last `fleet`
// stays and `cut` is true.
if (connected)
  setInterval(async () => {
    if (lost && !import.meta.env?.DEV) {
      const found = await askPlan().then(
        () => true,
        () => false,
      );
      if (found && !busy()) again();
      // Once a minute, to leave room for the other notices
      if (!found && told++ % 12 === 0)
        notice(t("No se puede leer el plano de la terminal, y el que se ve puede ser otro."));
    }
    try {
      const next = await ask(fleet?.revision ?? -1);
      cut = false;
      if (!next) return;
      if (Boolean(next.ais) !== real || next.zone !== zone) {
        if (!busy()) again();
        return;
      }
      fleet = next;
    } catch {
      cut = Boolean(fleet);
    }
  }, 5000);
// What is only on this page and would be lost: a drawing, a replay until its end, the view of a
// load or of a train on its way, the assistant once the key is in, a simulation, what is being tried in the berth plan and a file of
// orders, also while its columns are chosen.
const busy = () =>
  !$("#editor").hidden ||
  clock.window?.[1] > clock.time ||
  !$("#cargo").hidden ||
  !$("#ride").hidden ||
  !($("#setup").hidden || $("#setup ol").hidden) ||
  !($("#berthing").hidden || $("#berthTry").hidden) ||
  Boolean($("#incident")) ||
  !($("#tos").hidden || $("#fileForm").hidden) ||
  !$("#clearFile").hidden;
// Whether the page is loading again on its own. Then main.js leaves it as it was.
export let renewing = false;
// Loads the page again. The new one takes the panels, the orders and the camera of this one.
function renew() {
  renewing = true;
  location.reload();
}
// To load again when something is wrong, at most once every ten minutes.
export function again() {
  try {
    if (Math.abs(Date.now() - Number(sessionStorage.getItem("ot3d.reload"))) < 600000) return;
    sessionStorage.setItem("ot3d.reload", Date.now());
  } catch {
    // Without storage it may be the page that has just loaded again.
    if (performance.now() < 600000) return;
  }
  renew();
}
// Nobody touches the screens of a control room, so they load again on their own when the plan or
// the version of this page changes on the server.
const drawn = JSON.stringify(plan),
  script = document.querySelector("script[type=module]")?.getAttribute("src") ?? "";
// Every minute. The page names the script of its version, so another name is another version. A
// fault leaves it for the next minute.
async function look() {
  const found = JSON.stringify(await askPlan()),
    page = await fetch("./", { cache: "no-store", signal: AbortSignal.timeout(5000) });
  if (!page.ok || (found === drawn && (await page.text()).includes(script))) return;
  if (!busy()) renew();
}
if (connected) setInterval(() => look().catch(() => {}), 60000);
