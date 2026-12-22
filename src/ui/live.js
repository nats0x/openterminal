// Calls and ships of the local connector. The public demo and a page that does not come from
// one ask for nothing.
import { locate, quaySite } from "../model/site.js";
import { connected } from "./connector.js";

async function ask(revision) {
  const res = await fetch(`/api/ships?revision=${revision}`, {
    headers: { "X-Quay-Client": "viewer" },
    signal: AbortSignal.timeout(5000),
  });
  if (res.status === 204) return;
  if (!res.ok || !res.headers.get("content-type")?.includes("json")) throw Error();
  const data = await res.json();
  data.site = data.ais && quaySite(data.ais.ends);
  data.hulls = new Map(data.ships.map((s) => [s.mmsi, { ...locate(s, data.site), stay: s.stay }]));
  return data;
}
// The plan of the terminal, the same for every computer.
export const plan = connected
  ? await fetch("/api/plan", { signal: AbortSignal.timeout(5000) })
      .then((res) => (res.status === 200 ? res.json() : undefined))
      .catch(() => undefined)
  : undefined;
export let fleet = connected ? await ask(-1).catch(() => null) : null;
export let cut = false;
// With positions, the ships of the scene are the real ones. That does not change until the
// page loads again, so real and simulated ships are never mixed.
export const real = Boolean(fleet?.ais);
if (connected)
  setInterval(async () => {
    try {
      const next = await ask(fleet?.revision ?? -1);
      cut = false;
      if (!next) return;
      if (Boolean(next.ais) !== real) return location.reload();
      fleet = next;
    } catch {
      cut = Boolean(fleet);
    }
  }, 5000);
