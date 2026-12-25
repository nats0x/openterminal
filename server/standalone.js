// Packs the built viewer into a single HTML file that opens without a server.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const dist = new URL("../dist/", import.meta.url),
  // A file of dist/ as text.
  read = (path) => readFileSync(new URL(path, dist), "utf8");
const assets = readdirSync(new URL("assets/", dist));
const [script, style] = [".js", ".css"].map((ext) => {
  const found = assets.filter((f) => f.endsWith(ext));
  if (found.length !== 1) throw Error(`Se esperaba un único archivo ${ext}`);
  return read(`assets/${found[0]}`);
});
if (/<\/script/i.test(script)) throw Error("El código no se puede incrustar");
const licences = ["three-license.txt", "papa-license.txt"].map(read).join("\n");
const page = read("index.html")
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n<style>${style}</style>`)
  .replace(/\s*<script type="module"[^>]*><\/script>/, "")
  .replace("</body>", () => `<script type="module">/*${licences}*/\n${script}</script>\n</body>`);
writeFileSync(new URL("../OpenTerminal.html", import.meta.url), page);
