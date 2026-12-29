// Packs the built viewer into a single HTML file that opens without a server.
import { readFileSync, writeFileSync } from "node:fs";
import { build } from "vite";

const dist = new URL("../dist/", import.meta.url),
  // A file of dist/ as text.
  read = (path) => readFileSync(new URL(path, dist), "utf8");
// The viewer loads the simulation apart. Here all the code goes in one piece.
const { output } = await build({
  logLevel: "warn",
  build: {
    write: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 3000,
    rolldownOptions: { output: { codeSplitting: false } },
  },
});
// What works out the cost of an incident goes in a thread, whose code is a file of its own.
const thread = output.find((f) => /\.worker-[^/]*\.js$/.test(f.fileName));
const [code, style, html] = [".js", ".css", ".html"].map((ext) => {
  const found = output.filter((f) => f.fileName.endsWith(ext) && f !== thread);
  if (found.length !== 1) throw Error(`Se esperaba un único archivo ${ext}`);
  return String(found[0].code ?? found[0].source);
});
// And the pictures of its menu and that thread inside the code
const script = code.replace(
  /new URL\(`([^`]+\.(?:webp|js))`,import\.meta\.url\)\.href/g,
  (_, name) => {
    const { source, code: own } = output.find((f) => f.fileName.endsWith(name));
    return name.endsWith(".js")
      ? `URL.createObjectURL(new Blob([${JSON.stringify(own ?? String(source))}],{type:"text/javascript"}))`
      : `"data:image/webp;base64,${Buffer.from(source).toString("base64")}"`;
  },
);
if (/\.webp`|\.worker-/.test(script)) throw Error("Queda algo fuera del código");
if (/<\/script/i.test(script)) throw Error("El código no se puede incrustar");
const licences = ["three-license.txt", "papa-license.txt"].map(read).join("\n");
const page = html
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  .replace(/\s*<link rel="stylesheet"[^>]*>/, () => `\n<style>${style}</style>`)
  .replace(/\s*<script type="module"[^>]*><\/script>/, "")
  .replace("</body>", () => `<script type="module">/*${licences}*/\n${script}</script>\n</body>`);
writeFileSync(new URL("../OpenTerminal.html", import.meta.url), page);
