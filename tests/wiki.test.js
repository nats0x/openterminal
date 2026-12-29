import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { header } from "../server/frame.js";
import { markdown } from "../server/markdown.js";
import { news, wiki } from "../server/wiki.js";

test("convierte títulos, listas, tablas, código y enlaces, y escapa el HTML", () => {
  const { html, headings } = markdown(`# Uno & dos

Texto con **negrita**, *cursiva*, \`a < b\` y [enlace](otra.md#x)
en dos líneas. <script>alert("1")</script>

## Grúas de patio
- una
  y sigue
- dos

1. primero

| A | B |
| --- | --- |
| **1** | <b>2</b> |

\`\`\`
x < y
\`\`\`

## Grúas de patio
`);
  assert.match(html, /<h1>Uno &amp; dos<\/h1>/);
  assert.match(html, /<strong>negrita<\/strong>, <em>cursiva<\/em>, <code>a &lt; b<\/code>/);
  assert.match(html, /<a href="otra\.md#x">enlace<\/a> en dos líneas\./);
  assert.match(html, /<ul><li>una y sigue<\/li><li>dos<\/li><\/ul>/);
  assert.match(html, /<ol><li>primero<\/li><\/ol>/);
  assert.match(html, /<td><strong>1<\/strong><\/td><td>&lt;b&gt;2&lt;\/b&gt;<\/td>/);
  assert.match(html, /<code>x &lt; y<\/code>/);
  assert.doesNotMatch(html, /<script|<b>/);
  assert.deepEqual(
    headings.map((h) => h.id),
    ["uno-dos", "gruas-de-patio", "gruas-de-patio-2"],
  );
  assert.throws(() => markdown("[x](javascript:alert)"), /no admitido/);
});

test("los enlaces de la wiki llevan a páginas y apartados que existen", () => {
  const pages = new Map(
      wiki()
        .filter(([file]) => file.endsWith(".html"))
        .map(([file, html]) => [`/${file.replace("index.html", "")}`, html]),
    ),
    own = [
      "/",
      "/en/",
      "/sobre-mi/",
      "/en/about/",
      "/contacto/",
      "/en/contact/",
      "/blog/",
      "/en/blog/",
    ];
  assert.equal(pages.size, 36);
  for (const [url, html] of pages)
    for (const [, href] of html.matchAll(/<a [^>]*href="([/#][^"]*)"/g)) {
      const [path, id] = href.split("#"),
        target = pages.get(path || url);
      if (own.includes(path)) continue;
      assert.ok(target, `${url} enlaza a ${href}`);
      if (id) assert.ok(target.includes(` id="${id}"`), `${url} enlaza a ${href}`);
    }
});

test("cada página de la wiki tiene los mismos apartados en los dos idiomas", () => {
  const pages = new Map(wiki());
  for (const [file, html] of pages) {
    if (!file.startsWith("wiki/") || !file.endsWith(".html")) continue;
    const [, other] = /hreflang="en" href="https:\/\/openterminal\.eu\/([^"]*)"/.exec(html),
      count = (page) => page.match(/<h[123]\b/g).length;
    assert.equal(count(html), count(pages.get(`${other}index.html`)), file);
  }
});

test("las novedades de la portada llevan a su apartado, cada una con su foto y su fecha", () => {
  const pages = new Map(wiki());
  for (const [lang, file] of [
    ["es", "wiki/novedades/"],
    ["en", "en/wiki/updates/"],
  ]) {
    const page = pages.get(`${file}index.html`),
      cards = [
        ...news(lang).matchAll(/<li><a href="\/([^#]*)#([^"]*)"><img src="([^"]*)".*?<\/li>/g),
      ];
    assert.equal(cards.length, 6);
    for (const [card, path, id, src] of cards) {
      assert.equal(path, file);
      const after = page.slice(page.indexOf(` id="${id}"`));
      assert.equal(/<img src="([^"]*)"/.exec(after)[1], src, id);
      assert.match(card, /<span>\d+ (de )?\w+ (de )?20\d\d<\/span>/);
    }
  }
});

test("la cabecera marca solo Novedades en su página, y la wiki en las demás", () => {
  const marked = (url) =>
    header("es", { es: url, en: "/en/" }).match(/aria-current="page">[^<]*</g);
  assert.deepEqual(marked("/wiki/novedades/"), ['aria-current="page">Novedades<']);
  assert.deepEqual(marked("/wiki/tos/"), ['aria-current="page">Wiki<']);
});

test("la cabecera marca el idioma y enlaza la misma página en el otro", () => {
  const html = header("es", { es: "/sobre-mi/", en: "/en/about/" });
  assert.match(html, /href="\/en\/about\/" hreflang="en"/);
  assert.match(html, /href="\/sobre-mi\/" aria-current="page"/);
});

test("los ficheros para asistentes llevan toda la wiki, con direcciones que existen", () => {
  const files = new Map(wiki()),
    own = ["", "en/", "en/about/", "en/contact/"];
  for (const [file, lang] of [
    ["llms.txt", "en/wiki/"],
    ["llms-full.txt", "en/wiki/"],
    ["llms-full-es.txt", "wiki/"],
  ]) {
    const text = files.get(file);
    assert.doesNotMatch(text, /\]\((?!https:|mailto:)|!\[/, file);
    for (const [, path] of text.matchAll(/\]\(https:\/\/openterminal\.eu\/([^)#]*)/g))
      assert.ok(own.includes(path) || files.has(path) || files.has(`${path}index.html`), path);
    for (const [page, html] of files) {
      if (!page.startsWith(lang) || !page.endsWith(".html") || page === `${lang}index.html`)
        continue;
      const [, title] = /<h1>(.*?)<\/h1>/.exec(html);
      assert.ok(text.includes(title.replaceAll("&amp;", "&")), `${file}: ${title}`);
    }
  }
});

test("los datos para buscadores de la wiki son JSON válido", () => {
  for (const [file, html] of wiki()) {
    const [, json] = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(html) ?? [];
    if (json) assert.equal(JSON.parse(json)["@graph"].length, 2, file);
  }
});

test("cómo funciona una terminal, el glosario y los ficheros salen en el buscador con el nombre que se busca", () => {
  const files = new Map(wiki());
  for (const [path, words] of [
    ["wiki/terminal/", "terminal de contenedores"],
    ["en/wiki/how-a-terminal-works/", "container terminal"],
    ["wiki/glosario/", "terminales de contenedores"],
    ["en/wiki/glossary/", "Container terminal"],
    ["wiki/ficheros/", "COPRAR, COARRI, CODECO y BAPLIE"],
    ["en/wiki/files/", "COPRAR, COARRI, CODECO and BAPLIE"],
  ]) {
    const [, title] = /<title>(.*?)<\/title>/.exec(files.get(`${path}index.html`));
    assert.ok(title.includes(words) && title.length <= 60, title);
  }
});

test("la portada solo pide de entrada la imagen del primer vídeo", () => {
  for (const file of ["web/index.html", "web/en/index.html"]) {
    const html = readFileSync(new URL(`../${file}`, import.meta.url), "utf8"),
      [first, ...rest] = html.match(/<video[^>]*>/g);
    assert.doesNotMatch(first, /poster/, file);
    assert.match(html, /<img src="\/video\/portada\.jpg" alt="" fetchpriority="high" \/>/, file);
    for (const video of rest) assert.match(video, / data-poster="\/video\/\w+\.jpg"/, file);
  }
});

test("en el móvil la portada lleva el vídeo vertical y su primera imagen", () => {
  const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8"),
    phone = "(max-width: 520px)";
  // The picture, the video and the style change at the same width.
  for (const file of ["web/style.css", "src/web/web.js"])
    assert.ok(read(file).includes(phone), file);
  for (const file of ["web/index.html", "web/en/index.html"]) {
    const cover = read(file).split('<div class="portada">')[1].split("</video>")[0];
    assert.ok(cover.includes(`<source srcset="/video/movil.jpg" media="${phone}" />`), file);
    assert.match(
      cover,
      /<video src="\/video\/portada\.mp4" data-phone="\/video\/movil\.mp4" /,
      file,
    );
  }
});

test("la portada dice en sus datos para buscadores dónde está el código", () => {
  for (const file of ["web/index.html", "web/en/index.html"]) {
    const html = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    const { "@graph": graph } = JSON.parse(html.split('ld+json">')[1].split("</script>")[0]);
    assert.equal(
      graph.find((node) => node["@type"] === "WebApplication").sameAs,
      "https://github.com/nats0x/openterminal",
      file,
    );
  }
});

test("cada foto de la wiki reserva su sitio, y la de la entrada no espera", () => {
  for (const [file, html] of wiki()) {
    const article = html.slice(html.indexOf("<article")),
      section = article.indexOf("<h2");
    for (const { 0: picture, index } of article.matchAll(/<img .*?>/g)) {
      assert.match(picture, / width="\d+" height="\d+"/, file);
      assert.equal(picture.includes("lazy"), index > section, file);
    }
  }
  const ships = new Map(wiki()).get("wiki/barcos/index.html");
  assert.match(ships, /barcos\.jpg"[^>]* width="1280" height="800"/);
});
