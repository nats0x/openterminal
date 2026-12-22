// What the terminal sets up from the browser, in files of its own folder. All of them can only
// be read by the user of the connector, and the password of the TOS has one apart.
import { randomInt, timingSafeEqual } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const { QUAY_STATE, STATE_DIRECTORY } = process.env;
export const folder = QUAY_STATE || STATE_DIRECTORY || join(homedir(), ".openterminal");
const at = (name) => join(folder, name);

function read(name) {
  try {
    return readFileSync(at(name), "utf8");
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
}
// The file is changed at once, so nobody reads half of it.
function write(name, text) {
  const part = at(`${name}.nuevo`);
  mkdirSync(folder, { recursive: true, mode: 0o700 });
  writeFileSync(part, text, { mode: 0o600, flush: true });
  chmodSync(part, 0o600); // the one of an earlier attempt keeps its own
  renameSync(part, at(name));
}
const json = (name) => {
  const text = read(name);
  return text === undefined ? null : JSON.parse(text);
};

// { draft, live }: the assistant works on the first and «Empezar» copies it to the second.
export const settings = () => json("ajustes.json") ?? { draft: {}, live: null };
export const saveSettings = (value) => write("ajustes.json", JSON.stringify(value, null, 2));
export const secrets = () => json("tos-clave.json") ?? {};
export const saveSecrets = (value) => write("tos-clave.json", JSON.stringify(value));
export const plan = () => json("plano.json");
export const savePlan = (value) => write("plano.json", JSON.stringify(value));

// The key that opens the assistant. It is made once, to be typed by hand.
const signs = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const keyFile = at("clave-instalacion");
function makeKey() {
  const known = read("clave-instalacion")?.trim();
  if (known) {
    if (statSync(keyFile).mode & 0o077) chmodSync(keyFile, 0o600);
    return known;
  }
  const key = Array.from({ length: 5 }, () =>
    Array.from({ length: 4 }, () => signs[randomInt(signs.length)]).join(""),
  ).join("-");
  write("clave-instalacion", `${key}\n`);
  return key;
}
let key;
export function openKey() {
  key = makeKey();
  return key;
}
const bare = (s) => Buffer.from(s.toUpperCase().replace(/[^A-Z0-9]/g, ""));
export function isKey(text) {
  if (!key || typeof text !== "string") return false;
  const [a, b] = [bare(key), bare(text)];
  return a.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}
