import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { blog, blogPairs, latest, posts } from "../server/blog.js";
import { header } from "../server/frame.js";
import { wiki } from "../server/wiki.js";

const pages = new Map(blog());

test("cada post está en los dos idiomas, y no hay ficheros sin su post", () => {
  for (const lang of ["es", "en"]) {
    const folder = new URL(`../docs/blog/${lang}/`, import.meta.url);
    assert.deepEqual(
      existsSync(folder) ? readdirSync(folder).sort() : [],
      posts.map((p) => `${p.file}.md`).sort(),
    );
  }
  assert.equal(new Set(posts.map((p) => p.en)).size, posts.length);
  // The last one goes first.
  assert.deepEqual(
    posts.map((p) => p.date),
    posts
      .map((p) => p.date)
      .sort()
      .reverse(),
  );
});

test("los enlaces del blog llevan a páginas y apartados que existen", () => {
  const site = new Map(
    [...pages, ...wiki()]
      .filter(([file]) => file.endsWith(".html"))
      .map(([file, html]) => [`/${file.replace("index.html", "")}`, html]),
  );
  for (const [file, html] of pages)
    for (const [, href] of html.matchAll(/<a [^>]*href="([/#][^"]*)"/g)) {
      const [path, id] = href.split("#"),
        target = site.get(path || `/${file.replace("index.html", "")}`);
      if (/^\/(en\/)?((sobre-mi|about|contacto|contact)\/)?$/.test(path)) continue;
      assert.ok(target, `${file} enlaza a ${href}`);
      if (id) assert.ok(target.includes(` id="${id}"`), `${file} enlaza a ${href}`);
    }
});

test("cada post lleva su vídeo, su día y datos para buscadores que son JSON válido", () => {
  for (const { es } of blogPairs.slice(1)) {
    const html = pages.get(`${es.slice(1)}index.html`),
      [, json] = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(html),
      [post] = JSON.parse(json)["@graph"];
    assert.match(html, /<\/h1>\s*<video src="\/video\/blog\/[\w-]+\.mp4\?v=\d{8}" poster=/);
    assert.match(html, /<time datetime="\d{4}-\d\d-\d\d">/);
    assert.equal(post.video.contentUrl.startsWith("https://openterminal.eu/video/blog/"), true);
    assert.equal((html.match(/<h1>/g) ?? []).length, 1);
  }
});

test("la cabecera marca el blog en todos sus posts", () => {
  const marked = header("es", { es: "/blog/algo/", en: "/en/blog/some/" }).match(
    /aria-current="page">[^<]*</g,
  );
  assert.deepEqual(marked, ['aria-current="page">Blog<']);
});

test("el RSS lleva los últimos posts con su dirección entera", () => {
  for (const [file, lang] of [
    ["blog/rss.xml", "es"],
    ["en/blog/rss.xml", "en"],
  ]) {
    const xml = pages.get(file);
    assert.equal((xml.match(/<item>/g) ?? []).length, Math.min(20, posts.length));
    for (const pair of blogPairs.slice(1, 21))
      assert.ok(xml.includes(`<guid>https://openterminal.eu${pair[lang]}</guid>`));
  }
});

test("la portada enseña los tres últimos cuando los hay", () => {
  assert.equal((latest("es").match(/<li>/g) ?? []).length, posts.length < 3 ? 0 : 3);
  for (const file of ["web/index.html", "web/en/index.html"])
    assert.ok(readFileSync(new URL(`../${file}`, import.meta.url), "utf8").includes("<!--blog-->"));
});
