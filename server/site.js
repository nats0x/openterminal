// Finishes the website after the builds: the wiki, what the pages share, the map for search
// engines, the version number for the update notice, and a mark of its content on the address of
// every file but the font, because servers and browsers keep files for years.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { blog, blogPairs, latest } from "./blog.js";
import { alternates, footer, header, origin, texts } from "./frame.js";
import { groups, news, pairOf, wiki } from "./wiki.js";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")),
  site = new URL("../site/", import.meta.url),
  // A file of site/, where the builds before this one leave theirs.
  read = (file) => readFileSync(new URL(file, site), "utf8"),
  // Also in site/, with the folders that it needs.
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
        .replace("<!--blog-->", () => latest(lang))
        .replace("<!--novedades-->", () => news(lang))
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
for (const [file, content] of [...wiki(), ...blog()])
  if (file.endsWith(".html")) pages.push([file, content]);
  else write(file, content);

const marks = new Map(),
  // The first 8 digits of the SHA-256 of a file.
  hash = (file) =>
    createHash("sha256")
      .update(readFileSync(new URL(file, site)))
      .digest("hex")
      .slice(0, 8),
  // What goes after the address of a file. One that is not there stops the build.
  mark = (file) => {
    if (!marks.has(file)) {
      if (!existsSync(new URL(file, site))) throw Error(`Falta ${file} en la web`);
      marks.set(file, `?v=${hash(file)}`);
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
  ...blogPairs,
];
write(
  "sitemap.xml",
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${pairs
  .flatMap((pair) =>
    ["es", "en"].map(
      (lang) =>
        `  <url><loc>${origin}${pair[lang]}</loc>${pair.date ? `<lastmod>${pair.date}</lastmod>` : ""}${["es", "en"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${origin}${pair[l]}"/>`).join("")}<xhtml:link rel="alternate" hreflang="x-default" href="${origin}${pair.en}"/></url>`,
    ),
  )
  .join("\n")}
</urlset>
`,
);
write("version.json", JSON.stringify({ version }));
