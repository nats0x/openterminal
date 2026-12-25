// What the terminal sets up from the browser, in files of its own folder. All of them can only
// be read by the user of the connector, and the password of the TOS has one apart.
import { randomInt, timingSafeEqual } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const { QUAY_STATE, STATE_DIRECTORY } = process.env;
export const folder = QUAY_STATE || STATE_DIRECTORY || join(homedir(), ".openterminal");
// Path of a file in that folder.
const at = (name) => join(folder, name);

// Text of a file, or undefined if there is none. Any other fault is thrown, so a file without
// permission is not taken for a missing one.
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
// What a JSON file holds, or null if there is none. A broken one throws a SyntaxError.
const json = (name) => {
  const text = read(name);
  return text === undefined ? null : JSON.parse(text);
};
// A broken file is set aside: the connector starts and it can be set up again.
function mended(name) {
  try {
    return json(name);
  } catch (e) {
    if (!(e instanceof SyntaxError)) throw e;
    renameSync(at(name), at(`${name}.roto`));
    // Without the reason, which may carry a piece of the file: one of them has the password.
    console.error(`${at(name)} está dañado. Se aparta como ${name}.roto.`);
    return null;
  }
}

// { draft, live }: the assistant works on the first and «Empezar» copies it to the second.
export const settings = () => mended("ajustes.json") ?? { draft: {}, live: null };
// Writes both at once. The password of the TOS never goes in here.
export const saveSettings = (value) => write("ajustes.json", JSON.stringify(value, null, 2));
// The same two, each with its password and the connection that it is for, or {} without any.
export const secrets = () => mended("tos-clave.json") ?? {};
// The only file with the password of the TOS.
export const saveSecrets = (value) => write("tos-clave.json", JSON.stringify(value));
// The plan that «Empezar» gave to every screen, or null. A broken file is not set aside: it throws.
export const plan = () => json("plano.json");
// The plan of the draft, until «Empezar» gives it to everybody, or null
export const draftPlan = () => json("plano-borrador.json");
// The plan has to be valid already, because the connector will serve this file as it is.
export const saveDraftPlan = (value) => write("plano-borrador.json", JSON.stringify(value));
// Whether the draft has a plan of its own
export const hasDraftPlan = () => existsSync(at("plano-borrador.json"));
// The draft goes back to the plan of the screens.
export const dropDraftPlan = () => rmSync(at("plano-borrador.json"), { force: true });
// Copies the plan of the screens, if the draft has another one to take its place.
export function keepPlan() {
  if (hasDraftPlan() && existsSync(at("plano.json")))
    copyFileSync(at("plano.json"), at("plano-anterior.json"));
}
// The draft becomes the plan of every screen. Without a draft it does nothing.
export function publishPlan() {
  if (hasDraftPlan()) renameSync(at("plano-borrador.json"), at("plano.json"));
}

// The key that opens the assistant. It is made once, to be typed by hand.
const signs = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const keyFile = at("clave-instalacion");
// The key in its file or, the first time, a new one: five groups of four signs. It also closes a
// file that others could read.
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
// To call once, when the connector starts. Until then `isKey` says no to everything.
export function openKey() {
  key = makeKey();
  return key;
}
// A key as it is compared: in capitals, and only with letters and digits.
const bare = (s) => Buffer.from(s.toUpperCase().replace(/[^A-Z0-9]/g, ""));
// Whether it is the key, in capitals or not and with or without dashes. A key of fewer than 16
// signs, written by hand in the file, opens nothing.
export function isKey(text) {
  if (!key || typeof text !== "string") return false;
  const [a, b] = [bare(key), bare(text)];
  return a.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}
