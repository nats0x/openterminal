// Finishes the website after the builds: the version number for the update notice, and a mark
// of its content on every file address, because servers and browsers keep files for years.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")),
  site = new URL("../site/", import.meta.url),
  mark = (file) =>
    createHash("sha256")
      .update(readFileSync(new URL(file, site)))
      .digest("hex")
      .slice(0, 8),
  index = new URL("index.html", site),
  page = readFileSync(index, "utf8").replace(
    /((?:href|src|poster|content|image)"?[=:] ?"(?:https:\/\/openterminal\.eu\/)?)((?:(?:img|video|tos)\/)?[\w-]+\.(?:css|js|svg|ico|png|jpg|mp4))"/g,
    (_, start, file) => `${start}${file}?v=${mark(file)}"`,
  );
writeFileSync(index, page);
writeFileSync(new URL("version.json", site), JSON.stringify({ version }));
