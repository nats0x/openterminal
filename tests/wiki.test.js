import assert from "node:assert/strict";
import test from "node:test";
import { header } from "../server/frame.js";
import { markdown } from "../server/markdown.js";
import { wiki } from "../server/wiki.js";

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
    own = ["/", "/en/", "/sobre-mi/", "/en/about/", "/contacto/", "/en/contact/"];
  assert.equal(pages.size, 32);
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
