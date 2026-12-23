// Builds the wiki from docs/wiki/<language>/*.md. A page has the same file name in both
// languages, so they stay paired, and its links and images also work on GitHub.
import { existsSync, readFileSync } from "node:fs";
import { alternates, footer, header, origin, texts } from "./frame.js";
import { esc, markdown } from "./markdown.js";

const root = new URL("../", import.meta.url);
// Groups in the order of the index: file and address of each page in English.
// The third is the picture of the page in the index. One that ends in * has an English version.
export const groups = [
  {
    es: "Usar OpenTerminal",
    en: "Using OpenTerminal",
    pages: [
      ["empezar", "getting-started", "wiki/terminal"],
      ["moverse", "moving-around", "muelle*"],
      ["disenar", "designing", "editor*"],
      ["atraques", "berth-plan", "berthing*"],
      ["movimientos", "movements", "historico*"],
      ["tren", "rail", "wiki/rmg"],
    ],
  },
  {
    es: "Conectar tus datos",
    en: "Connecting your data",
    pages: [
      ["instalar", "installing", "red"],
      ["tos", "tos", "orden"],
      ["ficheros", "files", "wiki/bloque"],
      ["barcos", "ships", "barcos"],
    ],
  },
  {
    es: "Conceptos y ayuda",
    en: "Concepts and help",
    pages: [
      ["terminal", "how-a-terminal-works", "wiki/sts"],
      ["glosario", "glossary", "wiki/rtg"],
      ["problemas", "troubleshooting", "wiki/camion"],
      ["preguntas", "faq", "wiki/puerta"],
      ["licencia", "licence", "wiki/bolardo"],
    ],
  },
];
const words = {
  es: {
    search: "Buscar en la wiki",
    index: "Índice",
    before: "Anterior",
    after: "Siguiente",
    none: "Sin resultados.",
    title: "Wiki de OpenTerminal",
    about:
      "Cómo se usa OpenTerminal, qué ficheros lee, cómo se conecta con un TOS y un glosario de terminal.",
  },
  en: {
    search: "Search the wiki",
    index: "Index",
    before: "Previous",
    after: "Next",
    none: "No results.",
    title: "OpenTerminal wiki",
    about:
      "How to use OpenTerminal, which files it reads, how it connects to a TOS and a glossary of terminal terms.",
  },
};
const files = groups.flatMap((g) => g.pages),
  address = (file, lang) => {
    const page = files.find(([es]) => es === file);
    return page && `${texts[lang].wiki}${page[lang === "es" ? 0 : 1]}/`;
  };
export const pairOf = (file) => ({ es: address(file, "es"), en: address(file, "en") });

function readPage(file, lang) {
  const url = new URL(`docs/wiki/${lang}/${file}.md`, root),
    link = (href) => {
      const [, name, anchor = ""] = /^([\w-]+)\.md(#.*)?$/.exec(href) ?? [];
      if (!name) return href;
      const to = address(name, lang);
      if (!to) throw Error(`${url.pathname}: no existe la página ${href}`);
      return to + anchor;
    },
    // The pictures are those of the website.
    image = (src) => {
      const at = new URL(src, url),
        web = new URL("web/", root);
      if (!at.href.startsWith(web.href) || !existsSync(at))
        throw Error(`${url.pathname}: no está la imagen ${src} en web/`);
      return at.href.slice(web.href.length - 1);
    },
    { html, headings } = markdown(readFileSync(url, "utf8"), { link, image }),
    [{ title, text }] = headings;
  return { file, lang, url: address(file, lang), html, headings, title, text: text.trim() };
}
const short = (text) => (text.length < 160 ? text : `${text.slice(0, 155).replace(/\s\S*$/, "")}…`);

function layout({ lang, pair, title, description, body, json }) {
  return `<!doctype html>
<html lang="${lang}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    ${alternates(lang, pair)}
    <link rel="icon" href="/favicon.ico" sizes="32x32" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
    <meta property="og:type" content="article" />
    <meta property="og:locale" content="${lang === "es" ? "es_ES" : "en_GB"}" />
    <meta property="og:site_name" content="OpenTerminal" />
    <meta property="og:url" content="${origin}${pair[lang]}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:image" content="${origin}/compartir.jpg" />
    <link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/wiki.css" />${json ? `\n    <script type="application/ld+json">${json}</script>` : ""}
  </head>
  <body>
    ${header(lang, pair)}
    ${body}
    ${footer(lang)}
    <script type="module" src="/search.js"></script>
  </body>
</html>
`;
}
const box = (lang) => {
  const w = words[lang];
  return `<search><input type="search" id="buscar" placeholder="${w.search}" aria-label="${w.search}" aria-controls="resultados" autocomplete="off" data-index="${texts[lang].wiki}index.json" data-none="${w.none}" /></search>`;
};
const results = '<div id="resultados" role="status" hidden></div>';

// What search engines read about a page: what it is and where it hangs from.
function data({ url, title, text, lang }) {
  const w = words[lang],
    crumb = (position, name, path) => ({
      "@type": "ListItem",
      position,
      name,
      item: origin + path,
    });
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "TechArticle",
        headline: title,
        description: short(text || w.about),
        url: origin + url,
        inLanguage: lang,
        image: `${origin}/compartir.jpg`,
        author: { "@type": "Person", name: "Alejandro Natera", url: origin + texts[lang].about },
        isPartOf: { "@id": `${origin}/#web` },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          crumb(1, "OpenTerminal", texts[lang].home),
          crumb(2, "Wiki", texts[lang].wiki),
          crumb(3, title, url),
        ],
      },
    ],
  }).replaceAll("<", "\\u003c");
}
// llms.txt is the index for assistants. llms-full.txt and llms-full-es.txt have the whole wiki
// in one file, with full addresses and without pictures.
function assistants() {
  const list = (lang) =>
      groups
        .map((g) => {
          const lines = g.pages.map(([file]) => {
            const { url, title, text } = readPage(file, lang);
            return `- [${title}](${origin}${url}): ${text.split(/(?<=\.) /)[0]}`;
          });
          return `## ${g[lang]}\n\n${lines.join("\n")}\n`;
        })
        .join("\n"),
    whole = (lang) =>
      files
        .map(([file]) =>
          readFileSync(new URL(`docs/wiki/${lang}/${file}.md`, root), "utf8")
            .replace(/^!\[.*\n\n?/gm, "")
            .replace(/!\[\]\([^)]*\) /g, "")
            .replace(/\]\(([\w-]+)\.md/g, (_, name) => `](${origin}${address(name, lang)}`)
            .trim(),
        )
        .join("\n\n---\n\n");
  return [
    [
      "llms.txt",
      `# OpenTerminal

> Open source 3D simulator of container terminals that runs in the browser: ships, STS and yard cranes, trucks and trains. You can draw your own terminal, look for a container and load the exports of a TOS.

It is in beta. The demo runs on sample data and shows no real terminal, and the connection has not been tested with a real TOS yet. The pages are in English and in Spanish.

- [Website](${origin}/en/)
- [Demo](${texts.en.demo})
- [Source code](https://github.com/nats0x/openterminal)
- [About the author](${origin}${texts.en.about})
- [Contact](${origin}${texts.en.contactUrl})
- [The whole wiki in one file](${origin}/llms-full.txt)
- [The whole wiki in one file, in Spanish](${origin}/llms-full-es.txt)

${list("en")}
## Optional

- [Wiki in Spanish](${origin}${texts.es.wiki})
`,
    ],
    ["llms-full.txt", `${whole("en")}\n`],
    ["llms-full-es.txt", `${whole("es")}\n`],
  ];
}

// Every page of the wiki as [path in the site, content], with the files for assistants.
export function wiki() {
  const out = assistants();
  for (const lang of ["es", "en"]) {
    const w = words[lang],
      base = texts[lang].wiki,
      pages = files.map(([file]) => readPage(file, lang)),
      of = (file) => pages.find((p) => p.file === file);
    for (const [i, page] of pages.entries()) {
      const under = page.headings.filter((h) => h.level === 2),
        inside = under.length
          ? `<ul>${under.map((h) => `<li><a href="#${h.id}">${esc(h.title)}</a></li>`).join("")}</ul>`
          : "",
        index = groups
          .map(
            (g) =>
              `<p>${g[lang]}</p><ul>${g.pages
                .map(([file]) => {
                  const here = file === page.file;
                  return `<li><a href="${of(file).url}"${here ? ' aria-current="page"' : ""}>${esc(of(file).title)}</a>${here ? inside : ""}</li>`;
                })
                .join("")}</ul>`,
          )
          .join(""),
        step = (to, name, rel) =>
          to ? `<a href="${to.url}" rel="${rel}"><span>${name}</span>${esc(to.title)}</a>` : "";
      out.push([
        `${page.url.slice(1)}index.html`,
        layout({
          lang,
          pair: pairOf(page.file),
          title: `${page.title} | ${w.title}`,
          description: short(page.text || w.about),
          json: data(page),
          body: `<div class="wiki">
      <aside>
        ${box(lang)}
        <button class="abre" type="button" popovertarget="indice">${w.index}</button>
        <nav id="indice" popover aria-label="${w.index}">${index}</nav>
      </aside>
      <main>
        ${results}
        <article>
${page.html}
        </article>
        <nav class="pasos" aria-label="${w.before} / ${w.after}">${step(pages[i - 1], w.before, "prev")}${step(pages[i + 1], w.after, "next")}</nav>
      </main>
    </div>`,
        }),
      ]);
    }
    out.push([
      `${base.slice(1)}index.html`,
      layout({
        lang,
        pair: { es: texts.es.wiki, en: texts.en.wiki },
        title: w.title,
        description: w.about,
        body: `<main class="indice">
      <div class="busca">
        <h1>Wiki</h1>
        ${box(lang)}
      </div>
      ${results}
      <div class="grupos">${groups
        .map(
          (g) =>
            `<section><h2>${g[lang]}</h2><ul>${g.pages
              .map(([file, , picture]) => {
                const { url, title, text } = of(file),
                  src = picture.replace("*", lang === "en" ? "-en" : "");
                return `<li><a href="${url}"><img src="/img/${src}.jpg" alt="" loading="lazy" /><b>${esc(title)}</b><span>${esc(text.split(/(?<=\.) /)[0])}</span></a></li>`;
              })
              .join("")}</ul></section>`,
        )
        .join("")}</div>
    </main>`,
      }),
    ]);
    // One entry per heading, for the search box.
    out.push([
      `${base.slice(1)}index.json`,
      JSON.stringify(
        pages.flatMap((p) =>
          p.headings.map((h) => ({
            url: p.url + (h.level > 1 ? `#${h.id}` : ""),
            page: p.title,
            title: h.title,
            text: h.text.trim(),
          })),
        ),
      ),
    ]);
  }
  return out;
}
