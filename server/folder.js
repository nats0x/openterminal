// Watched folder. A TOS leaves its exports there and they are read on their own.

import { constants } from "node:fs";
import { lstat, mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { decode, maxSize } from "../src/model/adapter.js";

// Copies in progress under a temporary name, and files that the system leaves around.
const ignored = /^[.~]|\.(tmp|temp|part|partial|filepart|crdownload)$|^(desktop\.ini|thumbs\.db)$/i;

// A file is complete when it has not changed for `settle` ms. That works on network folders,
// which do not report changes. Reading does not block the server if the network hangs.
export async function watch(folder, receive, { every = 2000, settle = 10000, signal } = {}) {
  let seen = new Map(),
    told = new Set();

  // Never overwrites, creates the watched folder or leaves it through a link.
  async function move(from, place, name) {
    const parent = join(folder, place),
      to = join(parent, name);
    await mkdir(parent).catch((e) => {
      if (e.code !== "EEXIST") throw e;
    });
    if (!(await lstat(parent)).isDirectory()) throw Error(`${parent} no es una carpeta`);
    if (await lstat(to).catch(() => null)) throw Error(`Ya existe ${to}`);
    await rename(from, to);
    return to;
  }
  async function take(name, size) {
    const file = join(folder, name),
      stamp = new Date().toLocaleString("sv").replace(/\D/g, "-"),
      flag = constants.O_RDONLY | constants.O_NOFOLLOW;
    const bytes = size <= maxSize && (await readFile(file, { flag }));
    // It is set aside first, so a file that cannot be moved is not read over and over.
    const read = await move(file, "leidos", `${stamp}-${name}`);
    try {
      if (!bytes) throw Error(`Máximo ${maxSize / 1e6} MB.`);
      const { accepted, skipped, calls } = receive(decode(bytes));
      console.log(
        `${name} · ${calls ? "Escalas" : "Órdenes"} cargadas: ${accepted}${skipped ? ` · Sin matrícula: ${skipped}` : ""}`,
      );
    } catch (e) {
      console.log(`${name} · No se ha cargado. ${e.message}`);
      const failed = await move(read, "errores", basename(read));
      await writeFile(
        `${failed}.txt`,
        `${e.message}\nNo se ha cargado nada de este archivo. Corrígelo y vuelve a dejarlo en la carpeta.\n`,
        { flag: "wx" },
      );
    }
  }
  async function scan(warn) {
    const found = new Map(),
      ready = [];
    for (const name of await readdir(folder)) {
      if (ignored.test(name)) continue;
      const info = await lstat(join(folder, name)).catch(() => null);
      if (!info?.isFile() || !info.size) continue;
      const state = `${info.size} ${info.mtimeMs} ${info.ctimeMs}`,
        last = seen.get(name),
        since = last?.state === state ? last.since : performance.now();
      found.set(name, { state, since });
      if (performance.now() - since >= settle) ready.push({ name, info });
    }
    seen = found;
    ready.sort((a, b) => a.info.mtimeMs - b.info.mtimeMs);
    for (const { name, info } of ready)
      await take(name, info.size).catch((e) =>
        warn(`${name} · No se puede leer o apartar. ${e.message}`),
      );
  }
  while (!signal?.aborted) {
    const warnings = new Set();
    // The same warning is not repeated on every turn.
    const warn = (text) => {
      if (!told.has(text)) console.log(text);
      warnings.add(text);
    };
    await scan(warn).catch((e) => warn(`No se puede leer la carpeta. ${e.message}`));
    told = warnings;
    await wait(every, undefined, { ref: false, signal }).catch(() => {});
  }
}
