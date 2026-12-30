// Builds the wiki from docs/wiki/<language>/*.md. A page has the same file name in both
// languages, so they stay paired, and its links and images also work on GitHub. There, the #part of
// a heading with accents only opens its page.
import { existsSync, readFileSync } from "node:fs";
import { alternates, footer, header, origin, texts } from "./frame.js";
import { esc, markdown } from "./markdown.js";

const root = new URL("../", import.meta.url);
// Groups in the order of the index: file and address of each page in English.
// The third is the picture of the page in the index. One that ends in * has an English version.
// The fourth, if there is one, is the title for search engines, with the words that people look for.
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
      ["simulacion", "incident-simulation", "wiki/simulacion*"],
      ["tren", "rail", "wiki/rmg"],
    ],
  },
  {
    es: "Conectar tus datos",
    en: "Connecting your data",
    pages: [
      ["instalar", "installing", "red"],
      ["tos", "tos", "orden"],
      [
        "ficheros",
        "files",
        "wiki/bloque",
        {
          es: "EDIFACT: COPRAR, COARRI, CODECO y BAPLIE | OpenTerminal",
          en: "EDIFACT: COPRAR, COARRI, CODECO and BAPLIE | OpenTerminal",
        },
      ],
      ["barcos", "ships", "barcos"],
    ],
  },
  {
    es: "Conceptos y ayuda",
    en: "Concepts and help",
    pages: [
      [
        "terminal",
        "how-a-terminal-works",
        "wiki/sts",
        {
          es: "Cómo funciona una terminal de contenedores | OpenTerminal",
          en: "How a container terminal works | OpenTerminal",
        },
      ],
      [
        "glosario",
        "glossary",
        "wiki/rtg",
        {
          es: "Glosario de terminales de contenedores | OpenTerminal",
          en: "Container terminal glossary | OpenTerminal",
        },
      ],
      ["problemas", "troubleshooting", "wiki/camion"],
      ["preguntas", "faq", "wiki/puerta"],
      ["novedades", "updates", "wiki/shuttle"],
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
  // Address of a page by the name of its file, or undefined if it is in no group.
  address = (file, lang) => {
    const page = files.find(([es]) => es === file);
    return page && `${texts[lang].wiki}${page[lang === "es" ? 0 : 1]}/`;
  };

export { address };
// The address of a page in each language, as frame.js asks for it.
export const pairOf = (file) => ({ es: address(file, "es"), en: address(file, "en") });

// Width and height of a picture of web/, as attributes. With them the text does not jump when it arrives.
export function size(src) {
  const bytes = readFileSync(new URL(`web${src}`, root));
  if (src.endsWith(".svg")) return /width="\d+" height="\d+"/.exec(bytes)[0];
  let at = 2; // A JPEG is a list of parts, and the one with its size goes from C0 to C3.
  while (bytes[at + 1] < 0xc0 || bytes[at + 1] > 0xc3) at += 2 + bytes.readUInt16BE(at + 2);
  return `width="${bytes.readUInt16BE(at + 7)}" height="${bytes.readUInt16BE(at + 5)}"`;
}
// A page with its HTML, its headings and the text under its title. A link to a page that the wiki
// does not have, or a picture that is not in web/, stops the build. A wrong #part does not.
function readPage(file, lang) {
  const url = new URL(`docs/wiki/${lang}/${file}.md`, root),
    // From other.md#part to its address in this language. The other links stay as they are.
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
    { html: plain, headings } = markdown(readFileSync(url, "utf8"), { link, image }),
    // A picture above the first section is on screen from the start, so it does not wait.
    html = plain.replace(
      /(<img src="([^"]*)".*?)( loading="lazy") \/>/g,
      (_, start, src, lazy, at) =>
        `${start} ${size(src)}${at < plain.indexOf("<h2") ? "" : lazy} />`,
    ),
    [{ title, text }] = headings;
  return { file, lang, url: address(file, lang), html, headings, title, text: text.trim() };
}
// The last changes that have a picture, for the home page. They come from the page of updates, where the
// date is above the title of each change and the picture right under it.
export function news(lang) {
  const { url, html } = readPage("novedades", lang),
    cards = [];
  let date = "";
  for (const [, day, id, title, picture] of html.matchAll(
    /<h2.*?><a.*?>(.*?)<\/a>|<h3 id="(.*?)"><a.*?>(.*?)<\/a><\/h3>\n(<img.*?>)/g,
  ))
    if (day) date = day;
    else
      cards.push(
        `<li><a href="${url}#${id}">${picture}<span>${date}</span><b>${title}</b></a></li>`,
      );
  return `<ul class="novedades">${cards.slice(0, 6).join("")}</ul>`;
}
// Less than 160 characters for what search engines show of a page: the whole sentences that fit or, if
// the first one is too long, a cut between two words.
export const short = (text) =>
  text.length < 160
    ? text
    : (/^.{40,158}\.(?= )/.exec(text)?.[0] ?? `${text.slice(0, 155).replace(/\s\S*$/, "")}…`);

// The whole page. `title` and `description` are escaped here, and `body`, `json` and `head` come
// ready. `script` is the one of src/web that the page needs.
export function layout({
  lang,
  pair,
  title,
  description,
  body,
  json,
  head = "",
  image = "/compartir.jpg",
  script = "search",
}) {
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
    <meta property="og:image" content="${origin}${image}" />
    <meta name="twitter:card" content="summary_large_image" />${head}
    <link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/style.css" />
    <link rel="stylesheet" href="/wiki.css" />${json ? `\n    <script type="application/ld+json">${json}</script>` : ""}
  </head>
  <body>
    ${header(lang, pair)}
    ${body}
    ${footer(lang)}
    <script type="module" src="/${script}.js"></script>
  </body>
</html>
`;
}
// Search box, with the address of the index that src/web/search.js asks for.
const box = (lang) => {
  const w = words[lang];
  return `<search><input type="search" id="buscar" placeholder="${w.search}" aria-label="${w.search}" aria-controls="resultados" autocomplete="off" data-index="${texts[lang].wiki}index.json" data-none="${w.none}" /></search>`;
};
const results = '<div id="resultados" role="status" hidden></div>';

// What search engines read about a page: what it is and where it hangs from.
function data({ url, title, text, lang }) {
  const w = words[lang],
    // One step of the way from the home page, which is number 1.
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
  // The pages by groups, each with its address and its first sentence.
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
    // The Markdown of all the pages, one after another.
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

> Open source 3D simulator of container terminals that runs in the browser: ships, STS and yard cranes, shuttles, trucks and trains. You can draw your own terminal, look for a container and load the exports of a TOS.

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
      // A page of this language by the name of its file.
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
        // Link to the page before or after, or nothing if there is none.
        step = (to, name, rel) =>
          to ? `<a href="${to.url}" rel="${rel}"><span>${name}</span>${esc(to.title)}</a>` : "";
      out.push([
        `${page.url.slice(1)}index.html`,
        layout({
          lang,
          pair: pairOf(page.file),
          title: files[i][3]?.[lang] ?? `${page.title} | ${w.title}`,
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
          // A card for each page, with its picture, its title and its first sentence.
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
