import { t } from "../i18n/index.js";
import { place } from "../model/motion.js";
import { between, doubtOf, headingOf, levelOf, lost, trail } from "../model/signal.js";
import { kindOf, outsider } from "../scene/outsiders.js";
import { clock, serverNow, setServerTime } from "./clock.js";
import { $, text } from "./dom.js";
import { tag, untag } from "./tags.js";

// Live positions of external equipment, and the hour of the server that sends them. Each unit has:
// pose: where it is seen now, between `from` and `to` since `began`, in ms of the page
// ts: when it was at `to`, in UTC seconds, and age: seconds since then
// signal: as that of laneSignal(), and ago: seconds since the last position came
// type, speed and load: what came with it
export const units = new Map();
// Most units, as in server/live.py, which is the room that the scene has for them, and the seconds
// without news after which one is taken away
const most = 100,
  kept = 30;
let heard = 0, // when the last message came, by the clock of the page
  online = false,
  pause = 3200; // before trying again, and longer every time

// Takes a position of server/live.py: adds its equipment or moves it. `x` and `z` are metres from
// the middle of the quay, with z towards the water, and `ts` is when it was there, in UTC seconds.
function put({ id, x, z, ts, type, angle, speed, quality, load }) {
  let u = units.get(id);
  if (u?.ts >= ts) return;
  // The server still sends for some seconds the ones that updateFeed() has just taken away.
  if (!u && (units.size >= most || Math.abs(serverNow() - ts) > kept - 1)) return;
  // A type that comes later, or another one, needs another shape. Without one it is what it was.
  type ??= u?.type;
  if (u && type !== u.type) drop(u);
  u = units.get(id);
  const { still, size, top } = kindOf(type),
    now = performance.now(),
    last = u?.to,
    moved = last ? Math.hypot(x - last.x, z - last.z) : 0,
    seconds = u ? ts - u.ts : 1,
    jumps = moved >= 40 * seconds; // farther than a machine can go
  if (!u) {
    // A crane looks to the water until it says otherwise, and the rest look along the quay.
    u = { id, type, size, still, headed: Boolean(still), run: 0, load };
    Object.assign(u, { signal: { trail: [] }, label: tag(id, 0, 0, 0, "sensor"), top });
    u.to = { x, z, angle: type === "STS" ? Math.PI / 2 : 0 };
    u.turned = u.to;
    u.body = outsider(u);
    units.set(id, u);
  }
  // Without an angle it looks to where it goes, once it is clear of where it was with the last one.
  // A slow machine takes several positions for that.
  const { turned } = u,
    goes = !still && Math.hypot(x - turned.x, z - turned.z) > 0.3;
  let heading = u.to.angle;
  if (angle !== undefined) heading = headingOf(angle);
  else if (goes) heading = Math.atan2(z - turned.z, turned.x - x);
  if (angle !== undefined || goes) u.headed = true;
  u.to = { x, z, angle: heading };
  if (angle !== undefined || goes) u.turned = u.to;
  u.from = u.pose && !jumps ? u.pose : u.to;
  u.pose = u.from;
  u.began = now;
  u.lasts = 1000 * Math.min(5, Math.max(0.2, seconds));
  u.ts = ts;
  u.load = load;
  u.speed = speed ?? (jumps ? 0 : moved / seconds);
  u.quality = quality;
  // A position a second in the trail, however many come
  const { trail: past } = u.signal;
  if (!(past[0]?.ts > ts - 0.9)) past.unshift({ x, z, ts });
  past.length = Math.min(past.length, trail + 1);
}
// Forgets a machine, with its label and what was drawn of it.
function drop(u) {
  untag(u.label);
  u.body.remove();
  units.delete(u.id);
}
// Takes all the equipment away. main.js calls it at the start of a replay.
export function dropMarkers() {
  for (const u of units.values()) drop(u);
}
// Only over https. When a socket closes another one follows after a pause, which doubles each time
// up to 5 minutes and goes back to 3.2 s with the first message.
function connect() {
  if (location.protocol !== "https:") return;
  const socket = new WebSocket(`wss://${location.host}/live`);
  // The 15 s of the watchdog count from here until the first message.
  socket.onopen = () => (heard = performance.now());
  // The hour and every position, as server/live.py sends them. In a replay only the hour counts.
  socket.onmessage = (e) => {
    const data = JSON.parse(e.data);
    setServerTime(data.time, 0.5);
    heard = performance.now();
    online = true;
    pause = 3200;
    if (clock.window) return;
    // No frame does it while the page is hidden.
    for (const u of units.values()) if (data.time - u.ts > kept) drop(u);
    data.positions.forEach(put);
  };
  // Also when it could not open. Meanwhile updateFeed() marks the equipment as without signal.
  socket.onclose = () => {
    online = false;
    setTimeout(connect, pause);
    pause = Math.min(pause * 2, 300000);
  };
  const watchdog = setInterval(() => {
    if (socket.readyState === 3) clearInterval(watchdog);
    else if (performance.now() - heard > 15000 && socket.readyState === 1) socket.close();
  }, 2000);
}
connect();

// On every frame, with the hour of the server in seconds. It moves the equipment, which goes without
// signal after 5 s without news, and after 30 it is taken away. It also writes the state of the link.
export function updateFeed(now) {
  const page = performance.now(),
    seen = $("#sensors").checked;
  for (const u of units.values()) {
    u.age = Math.max(0, now - u.ts);
    if (Math.abs(now - u.ts) > kept) {
      drop(u);
      continue;
    }
    const before = u.pose,
      { signal } = u;
    u.pose = between(u.from, u.to, (page - u.began) / u.lasts);
    // The wheels turn with what it goes forward
    u.run += place(
      { x: 0, z: 0, angle: -u.pose.angle },
      before.x - u.pose.x,
      before.z - u.pose.z,
    ).x;
    u.ago = (page - u.began) / 1000;
    signal.level = !online || u.age > 5 ? lost : levelOf(u.quality);
    signal.doubt = doubtOf(u.quality);
    signal.speed = u.speed;
    u.body.set(seen ? { ...u.pose, run: u.run } : null, u.load);
    u.label.pos.set(u.pose.x, u.top, u.pose.z);
    u.label.el.classList.toggle("stale", signal.level === lost);
    text(u.label.el, `${u.id}, ${stateOf(u)}`);
    u.label.hide = !seen;
  }
  text(
    $("#feed"),
    t("{n} equipos externos, {link}, con operaciones simuladas.", {
      n: units.size,
      link: online ? t("reloj del servidor") : t("sin enlace"),
    }),
  );
}
// The signal of a unit in words, and how long ago the last position came when it is not of now
export function stateOf({ signal, age }) {
  const ago = age >= 3 && t("hace {n} s", { n: Math.floor(age) }),
    state = signal.level === lost ? t("sin señal") : ago ? "" : t("externo");
  return [state, ago].filter(Boolean).join(", ");
}
