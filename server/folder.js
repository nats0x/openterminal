// Watched folder. A TOS leaves its exports there and they are read on their own.

import { constants } from "node:fs";
import { access, lstat, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { decode, maxSize } from "../src/model/adapter.js";

// Copies in progress under a temporary name, and files that the system leaves around.
const ignored = /^[.~]|\.(tmp|temp|part|partial|filepart|crdownload)$|^(desktop\.ini|thumbs\.db)$/i;
// Changes when the file is written again and when another one takes its name.
const stateOf = ({ size, mtimeMs, ctimeMs }) => `${size} ${mtimeMs} ${ctimeMs}`;

// A file is complete when it has not changed for `settle` ms. That works on network folders,
// which do not report changes. Reading does not block the server if the network hangs.
export async function watch(folder, receive, { every = 2000, settle = 10000, signal } = {}) {
  // By name, the `state` of each file, when it is its turn (`next`) and why it failed (`fault`).
  let seen = new Map(),
    told = new Set();

  // The path for a file in one of the two folders inside. Never overwrites, creates the watched
  // folder or leaves it through a link.
  async function room(place, name) {
    const parent = join(folder, place),
      to = join(parent, name);
    await mkdir(parent).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    if (!(await lstat(parent)).isDirectory()) throw Error(`${parent} no es una carpeta`);
    const taken = await lstat(to).catch((e) => {
      if (e.code !== "ENOENT") throw e;
    });
    if (taken) throw Error(`Ya existe ${to}`);
    return to;
  }
  // Loads a complete file, which ends in `leidos` with the date in front, or in `errores` next to a
  // .txt with the reason. It throws when the file cannot be read or moved, and then it stays: in
  // `leidos` if it was a bad one and what fails is `errores`.
  async function take(name, size, item) {
    const file = join(folder, name),
      own = `${new Date().toLocaleString("sv").replace(/\D/g, "-")}-${name}`,
      flag = constants.O_RDONLY | constants.O_NOFOLLOW,
      // First whether it can be moved, so as not to read it over and over if it cannot.
      read = await room("leidos", own);
    await access(folder, constants.W_OK);
    let bytes = size <= maxSize && (await readFile(file, { flag }));
    // One that has changed while it waited its turn or was being read has to wait again.
    if (signal?.aborted || stateOf(await lstat(file)) !== item.state) return;
    // If it cannot be moved after all, a minute goes by before it is read again.
    item.next = performance.now() + 6 * settle;
    await rename(file, read);
    // What has been moved is what counts: another one may have taken its place at the last moment.
    bytes &&= await readFile(read, { flag }).catch(() => bytes);
    // Whoever watches the folder from now on will read it.
    if (signal?.aborted) return rename(read, file);
    try {
      if (!bytes) throw Error(`Máximo ${maxSize / 1e6} MB.`);
      const { accepted, skipped, calls } = receive(decode(bytes));
      console.log(
        `${name}: ${calls ? "Escalas" : "Órdenes"} cargadas: ${accepted}${skipped ? `, sin matrícula: ${skipped}` : ""}`,
      );
    } catch (e) {
      console.log(`${name}: no se ha cargado. ${e.message}`);
      const failed = await room("errores", own);
      await rename(read, failed);
      await writeFile(
        `${failed}.txt`,
        `${e.message}\nNo se ha cargado nada de este archivo. Corrígelo y vuelve a dejarlo en la carpeta.\n`,
        { flag: "wx" },
      );
    }
  }
  // One look at the folder. The complete files are loaded one by one and the oldest first: an order
  // has to come in before the report that finishes it.
  async function scan(warn) {
    const found = new Map(),
      ready = [];
    for (const name of (await readdir(folder)).sort()) {
      if (ignored.test(name)) continue;
      const info = await lstat(join(folder, name)).catch(() => null);
      // Linux lists it, but a name in another encoding cannot be opened.
      if (!info && name.includes("\ufffd"))
        warn(`${name}: el nombre no está en UTF-8. Cámbialo para que se cargue.`);
      if (!info?.isFile() || !info.size) continue;
      const state = stateOf(info),
        last = seen.get(name),
        item = last?.state === state ? last : { state, next: performance.now() + settle };
      found.set(name, item);
      if (item.fault || performance.now() >= item.next) ready.push({ name, info, item });
    }
    seen = found;
    ready.sort((a, b) => a.info.mtimeMs - b.info.mtimeMs);
    for (const { name, info, item } of ready) {
      if (signal?.aborted) return;
      if (performance.now() >= item.next)
        item.fault = await take(name, info.size, item).catch((e) => e);
      const { fault } = item;
      if (fault)
        warn(`${name}: no se puede leer o apartar. ${fault.message}`, `${name} ${fault.code}`);
    }
  }
  while (!signal?.aborted) {
    const warnings = new Set();
    // The same warning is not repeated on every turn. The one of a file carries the hour.
    const warn = (text, key = text) => {
      if (!told.has(key)) console.log(text);
      warnings.add(key);
    };
    await scan(warn).catch((e) => warn(`No se puede leer la carpeta. ${e.message}`));
    told = warnings;
    await wait(every, undefined, { ref: false, signal }).catch(() => {});
  }
}
