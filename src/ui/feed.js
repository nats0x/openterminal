import { t } from "../i18n/index.js";
import { box, cylinder } from "../scene/kit.js";
import { scene } from "../scene/stage.js";
import { clock } from "./clock.js";
import { $, text } from "./dom.js";
import { tag, untag } from "./tags.js";

// Server clock and positions of external equipment, live or from the server's history.
const markers = new Map();
let base = Date.now() / 1000,
  stamp = performance.now(),
  online = false,
  tracks = null,
  gap = 30; // seconds without a position before the equipment is hidden
export const serverTime = (now) => base + (now - stamp) / 1000;

function put(id, x, z, ts) {
  if (!markers.has(id))
    markers.set(id, {
      label: tag(id, 0, 0, 0, "sensor"),
      obj: box(0, 0, 0, 3, 4, 3, 0x763ad1, scene, cylinder),
    });
  const m = markers.get(id);
  m.ts = ts;
  m.obj.position.set(x, 2, z);
  m.label.pos.set(x, 9, z);
}
function clear() {
  for (const [id, m] of markers) {
    untag(m.label);
    scene.remove(m.obj);
    markers.delete(id);
  }
}
function connect() {
  if (location.protocol !== "https:") return;
  const socket = new WebSocket(`wss://${location.host}/live`);
  socket.onmessage = (e) => {
    const data = JSON.parse(e.data);
    base = online
      ? base + ((performance.now() - stamp) / 1000) * 0.9 + (data.time - base) * 0.1
      : data.time;
    stamp = performance.now();
    online = true;
    if (!clock.window) for (const p of data.positions) put(p.id, p.x, p.z, p.ts);
  };
  socket.onclose = () => {
    online = false;
    setTimeout(connect, 3200);
  };
  const watchdog = setInterval(() => {
    if (socket.readyState === 3) clearInterval(watchdog);
    else if (performance.now() - stamp > 15000 && socket.readyState === 1) socket.close();
  }, 2000);
}
connect();

export async function loadTracks([from, to]) {
  clear();
  tracks = {};
  if (location.protocol !== "https:") return;
  try {
    const res = await fetch(`/history?from=${from}&to=${to}`);
    if (!res.ok) return;
    const found = await res.json();
    if (!tracks) return;
    tracks = found.tracks;
    gap = Math.max(30, 2 * (found.step || 0));
  } catch {
    // Without a server the replay only has the simulated operation.
  }
}
export function dropTracks() {
  tracks = null;
  clear();
}
function replayTracks(t) {
  for (const [id, points] of Object.entries(tracks)) {
    const i = points.findLastIndex((p) => p[0] <= t);
    if (i < 0 || t - points[i][0] > gap) continue;
    const [ta, xa, za] = points[i],
      [tb, xb, zb] = points[i + 1] || points[i],
      k = tb > ta && tb - ta < gap ? (t - ta) / (tb - ta) : 0;
    put(id, xa + (xb - xa) * k, za + (zb - za) * k, t);
  }
}
export function updateFeed(now, time) {
  if (tracks) replayTracks(time);
  const at = tracks ? time : now;
  for (const [key, m] of markers) {
    if (Math.abs(at - m.ts) > 30) {
      untag(m.label);
      scene.remove(m.obj);
      markers.delete(key);
      continue;
    }
    const stale = !tracks && (!online || at - m.ts > 5);
    m.label.el.classList.toggle("stale", stale);
    text(m.label.el, `${key} · ${stale ? t("sin señal") : t("externo")}`);
    m.obj.visible = $("#sensors").checked;
    m.label.hide = !m.obj.visible;
  }
  text(
    $("#feed"),
    t("{n} equipos externos · {link}. Las operaciones son simuladas.", {
      n: markers.size,
      link: online ? t("reloj del servidor") : t("sin enlace"),
    }),
  );
}
