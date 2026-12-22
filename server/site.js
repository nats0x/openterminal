// Finishes the website after the builds: the wiki, what the pages share, the map for search
// engines, the version number for the update notice, and a mark of its content on every file
// address, because servers and browsers keep files for years.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { futuros } from "../src/web/futuros.js";
import { alternates, footer, header, origin, texts } from "./frame.js";
import { groups, pairOf, wiki } from "./wiki.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")),
  site = new URL("../site/", import.meta.url),
  read = (file) => readFileSync(new URL(file, site), "utf8"),
  write = (file, content) => {
    mkdirSync(new URL(".", new URL(file, site)), { recursive: true });
    writeFileSync(new URL(file, site), content);
  };
const own = [
    { es: texts.es.home, en: texts.en.home },
    { es: texts.es.about, en: texts.en.about },
    { es: texts.es.contactUrl, en: texts.en.contactUrl },
  ],
  pages = [];
for (const pair of own)
  for (const lang of ["es", "en"]) {
    const file = `${pair[lang].slice(1)}index.html`;
    pages.push([
      file,
      read(file)
        .replace("<!--idiomas-->", () => alternates(lang, pair))
        .replace("<!--cabecera-->", () => header(lang, pair))
        .replace("<!--futuros-->", () => futuros(lang))
        .replace("<!--pie-->", () => footer(lang)),
    ]);
  }
// The page for broken links, whose header leads to the home page in the other language
for (const lang of ["es", "en"]) {
  const file = `${texts[lang].home.slice(1)}404.html`;
  pages.push([
    file,
    read(file)
      .replace("<!--cabecera-->", () => header(lang, own[0]))
      .replace("<!--pie-->", () => footer(lang)),
  ]);
}
for (const [file, content] of wiki())
  if (file.endsWith(".html")) pages.push([file, content]);
  else write(file, content);

const marks = new Map(),
  hash = (file) =>
    createHash("sha256")
      .update(readFileSync(new URL(file, site)))
      .digest("hex")
      .slice(0, 8),
  mark = (file) => {
    if (!marks.has(file)) {
      const there = existsSync(new URL(file, site));
      if (!there) console.warn(`Falta ${file} en la web`);
      marks.set(file, there ? `?v=${hash(file)}` : "");
    }
    return marks.get(file);
  };
for (const [file, content] of pages)
  write(
    file,
    content.replace(
      /"((?:https:\/\/openterminal\.eu)?\/)([\w/-]+\.(?:css|js|json|svg|ico|png|jpg|mp4|webm))"/g,
      (_, start, asset) => `"${start}${asset}${mark(asset)}"`,
    ),
  );

const pairs = [
  ...own,
  { es: texts.es.wiki, en: texts.en.wiki },
  ...groups.flatMap((g) => g.pages.map(([file]) => pairOf(file))),
];
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pairs
  .flatMap((pair) =>
    ["es", "en"].map(
      (lang) =>
        `  <url><loc>${origin}${pair[lang]}</loc>${["es", "en"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${origin}${pair[l]}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${origin}${pair.es}"/></url>`,
    ),
  )
  .join("\n")}
</urlset>
`,
);
write("version.json", JSON.stringify({ version }));
