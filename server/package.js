// Packs what a server needs to run the connector. The drivers for a TOS in another database than
// PostgreSQL are left out.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const { version } = JSON.parse(readFileSync("package.json", "utf8")),
  name = `openterminal-${version}`;
execFileSync("tar", [
  "czf",
  `${name}.tar.gz`,
  "--owner=0",
  "--group=0",
  "--mode=u=rwX,go=rX",
  `--transform=s,^,${name}/,`,
  ...[
    "dist",
    "server",
    "src/model",
    "src/i18n",
    "examples",
    "docs/LINUX.md",
    "docs/TOS.md",
    "docs/BARCOS.md",
  ],
  ...["docs/MANUAL.md", "package.json", "bunfig.toml", "LICENSE", "NOTICE"],
  ...readdirSync("node_modules")
    .filter((name) => /^(papaparse|pg|pg-.*|pgpass|postgres-.*|split2|xtend)$/.test(name))
    .sort()
    .map((name) => `node_modules/${name}`),
]);
const sum = createHash("sha256")
  .update(readFileSync(`${name}.tar.gz`))
  .digest("hex");
writeFileSync(`${name}.tar.gz.sha256`, `${sum}  ${name}.tar.gz\n`);
console.log(`${name}.tar.gz`, sum);
