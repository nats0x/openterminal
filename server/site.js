// Finishes the website after the builds: the version number for the update notice, and the
// same number on every file address, because servers and browsers keep files for years.
import { readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")),
  file = new URL("../site/index.html", import.meta.url),
  page = readFileSync(file, "utf8").replace(
    /((?:href|src|content)="(?:https:\/\/openterminal\.eu\/)?(?:img\/)?[\w-]+\.(?:css|js|svg|ico|png|jpg))"/g,
    `$1?v=${version}"`,
  );
writeFileSync(file, page);
writeFileSync(new URL("../site/version.json", import.meta.url), JSON.stringify({ version }));
