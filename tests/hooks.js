// What some tests ask of `registerHooks` of node:module, which Bun does not have: the source that a file
// of src/ gets in the place of its own, and where its imports lead.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { plugin, resolveSync } from "bun";

// A file with the end of its address, as "?1", which makes another module of it
const addressOf = (path) => {
    const [file, end] = path.split("?");
    return pathToFileURL(file).href + (end === undefined ? "" : `?${end}`);
  },
  imported = /(\bfrom\s*|\bimport\s*\(?\s*)"([^"]+)"/g;

export function registerHooks({ resolve, load }) {
  // The source of a file, with the imports that `resolve` takes elsewhere already changed: what Bun tells
  // of who imports has no end of its address.
  function own(path) {
    const file = path.split("?")[0],
      parentURL = addressOf(path);
    return readFileSync(file, "utf8").replace(imported, (all, before, name) => {
      let usual;
      try {
        usual = pathToFileURL(resolveSync(name, dirname(file))).href;
      } catch {
        return all; // Bun itself tells what is missing.
      }
      const { url } = resolve(name, { parentURL }, () => ({ url: usual }));
      return url === usual ? all : `${before}"${url}"`;
    });
  }
  const instead = (url) => load(url, {}, () => null)?.source;
  plugin({
    name: "stands",
    setup(build) {
      build.onLoad({ filter: /\/src\/.*\.(js|ts)(\?.*)?$/ }, ({ path }) => {
        const contents = instead(addressOf(path)) ?? (resolve && own(path));
        if (contents) return { contents, loader: /\.ts(\?|$)/.test(path) ? "ts" : "js" };
      });
      build.onLoad({ filter: /.*/, namespace: "stand" }, ({ path }) => ({
        contents: instead(`stand:${path}`),
        loader: "js",
      }));
    },
  });
}
