// Builds the blog from docs/blog/<language>/*.md. docs/blog/posts.json has the posts, the last one
// first, with the address in English, the day and the video of each one. The videos are only on the
// website, in /video/blog/, because in the repository they would weigh more than everything else.
import { existsSync, readFileSync } from "node:fs";
import { origin, texts } from "./frame.js";
import { esc, markdown } from "./markdown.js";
import { address, layout, short, size } from "./wiki.js";

const root = new URL("../", import.meta.url);
export const posts = JSON.parse(readFileSync(new URL("docs/blog/posts.json", root), "utf8"));
const words = {
  es: {
    title: "Blog de puertos y terminales de contenedores",
    about:
      "Cómo trabajan las grúas, los camiones, los trenes y los barcos de una terminal de contenedores, con vídeos en 3D.",
    all: "Ver todos",
    more: "Más del blog",
    demo: "Ver demo",
    note: 'Escrito con IA. Si ves un error, <a href="https://github.com/nats0x/openterminal/issues">dilo en GitHub</a>.',
  },
  en: {
    title: "Ports and container terminals blog",
    about:
      "How the cranes, trucks, trains and ships of a container terminal work, with videos in 3D.",
    all: "See all",
    more: "More from the blog",
    demo: "View demo",
    note: 'Written with AI. If you see a mistake, <a href="https://github.com/nats0x/openterminal/issues">say so on GitHub</a>.',
  },
};
// Address of a post by the name of its file, or undefined if posts.json does not have it.
const place = (file, lang) => {
  const post = posts.find((p) => p.file === file);
  return post && `${texts[lang].blog}${lang === "es" ? post.file : post.en}/`;
};
// The addresses of the index and of every post, for the map of the site.
export const blogPairs = [
  { es: texts.es.blog, en: texts.en.blog },
  ...posts.map(({ file, date }) => ({ es: place(file, "es"), en: place(file, "en"), date })),
];
const day = (date, lang) =>
  new Date(`${date}T12:00Z`).toLocaleDateString(lang === "es" ? "es" : "en-GB", {
    dateStyle: "long",
  });
const moment = ({ date }) => `${date}T08:00:00+00:00`;
// The day goes after the address, so a video that is recorded again is not the one that browsers keep.
const media = ({ file, date }, type) => `/video/blog/${file}.${type}?v=${date.replaceAll("-", "")}`;

// A figure stays on the same line as its unit, and the two of a range too.
const figures = (html) =>
  html
    .replace(/(\d) (a|to) (?=\d)/g, "$1&nbsp;$2&nbsp;")
    .replace(/(\d) (?=(?:%|[ckm]?m|s|h|min|kg|t|kW|TEU|pies|feet|ft)(?![\wáéíóúñ]))/g, "$1&nbsp;");
// A post with its HTML, its title and its first paragraph. A link to a page that does not exist, or a
// picture that is not in web/, stops the build.
function read(post, lang) {
  const url = new URL(`docs/blog/${lang}/${post.file}.md`, root),
    link = (href) => {
      const [, wiki, name, anchor = ""] =
        /^(\.\.\/\.\.\/wiki\/(?:es|en)\/)?([\w-]+)\.md(#.*)?$/.exec(href) ?? [];
      if (!name) return href;
      const to = (wiki ? address : place)(name, lang);
      if (!to) throw Error(`${url.pathname}: no existe la página ${href}`);
      return to + anchor;
    },
    image = (src) => {
      const at = new URL(src, url),
        web = new URL("web/", root);
      if (!at.href.startsWith(web.href) || !existsSync(at))
        throw Error(`${url.pathname}: no está la imagen ${src} en web/`);
      return at.href.slice(web.href.length - 1);
    },
    { html, headings } = markdown(readFileSync(url, "utf8"), { link, image }),
    [{ title, text }] = headings;
  return {
    post,
    title,
    text: text.trim(),
    url: place(post.file, lang),
    html: figures(html).replace(
      /(<img src="([^"]*)".*?) \/>/g,
      (_, start, src) => `${start} ${size(src)} />`,
    ),
  };
}
const cards = (list, lang) =>
  `<ul class="novedades">${list
    .map(
      ({ post, title, url }) =>
        `<li><a href="${url}"><img src="${media(post, "jpg")}" alt="" width="1280" height="720" loading="lazy" /><span>${day(post.date, lang)}</span><b>${esc(title)}</b></a></li>`,
    )
    .join("")}</ul>`;
// The last three posts, for the home page. With fewer it has nothing.
export const latest = (lang) =>
  posts.length < 3
    ? ""
    : `<section>
        <div class="titulo">
          <h2>Blog</h2>
          <a href="${texts[lang].blog}">${words[lang].all}</a>
        </div>
        ${cards(
          posts.slice(0, 3).map((p) => read(p, lang)),
          lang,
        )}
      </section>`;

// What search engines read about a post: the article, its video and where it hangs from.
function data({ post, title, text, url }, lang) {
  const by = { "@type": "Organization", name: "OpenTerminal", url: `${origin}/` },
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
        "@type": "BlogPosting",
        headline: title,
        description: short(text),
        url: origin + url,
        inLanguage: lang,
        datePublished: moment(post),
        image: origin + media(post, "jpg"),
        author: by,
        publisher: by,
        video: {
          "@type": "VideoObject",
          name: title,
          description: post.shows[lang],
          thumbnailUrl: origin + media(post, "jpg"),
          contentUrl: origin + media(post, "mp4"),
          uploadDate: moment(post),
          duration: `PT${post.seconds}S`,
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          crumb(1, "OpenTerminal", texts[lang].home),
          crumb(2, "Blog", texts[lang].blog),
          crumb(3, title, url),
        ],
      },
    ],
  }).replaceAll("<", "\\u003c");
}
const feed = (list, lang) => `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(words[lang].title)}</title><link>${origin}${texts[lang].blog}</link><description>${esc(words[lang].about)}</description><language>${lang}</language>
<atom:link href="${origin}${texts[lang].blog}rss.xml" rel="self" type="application/rss+xml"/>
${list
  .slice(0, 20)
  .map(
    ({ post, title, text, url }) =>
      `<item><title>${esc(title)}</title><link>${origin}${url}</link><guid>${origin}${url}</guid><pubDate>${new Date(`${post.date}T08:00Z`).toUTCString()}</pubDate><description>${esc(short(text))}</description></item>`,
  )
  .join("\n")}
</channel></rss>
`;

// Every page of the blog as [path in the site, content], with its feed in each language.
export function blog() {
  const out = [];
  for (const lang of ["es", "en"]) {
    const w = words[lang],
      list = posts.map((p) => read(p, lang)),
      head = `\n    <link rel="alternate" type="application/rss+xml" title="${w.title}" href="${texts[lang].blog}rss.xml" />`;
    for (const page of list) {
      const { post, title, text, html } = page,
        others = list.filter((p) => p !== page).slice(0, 3);
      out.push([
        `${page.url.slice(1)}index.html`,
        layout({
          lang,
          pair: { es: place(post.file, "es"), en: place(post.file, "en") },
          title,
          description: short(text),
          json: data(page, lang),
          image: media(post, "jpg"),
          script: "web",
          head: `${head}\n    <meta property="article:published_time" content="${moment(post)}" />`,
          body: `<main class="blog">
      <article>
        <time datetime="${post.date}">${day(post.date, lang)}</time>
        ${html.replace(
          "</h1>",
          () => `</h1>
<video src="${media(post, "mp4")}" poster="${media(post, "jpg")}" width="1280" height="720" aria-label="${esc(post.shows[lang])}" controls muted loop playsinline preload="none"></video>`,
        )}
        <p><a class="boton" href="${texts[lang].demo}">${w.demo}</a></p>
        <p class="nota">${w.note}</p>
      </article>
      ${others.length ? `<section><h2>${w.more}</h2>${cards(others, lang)}</section>` : ""}
    </main>`,
        }),
      ]);
    }
    out.push([
      `${texts[lang].blog.slice(1)}index.html`,
      layout({
        lang,
        pair: blogPairs[0],
        title: `${w.title} | OpenTerminal`,
        description: w.about,
        script: "web",
        head,
        body: `<main class="blog">
      <h1>${w.title}</h1>
      ${cards(list, lang)}
    </main>`,
      }),
    ]);
    out.push([`${texts[lang].blog.slice(1)}rss.xml`, feed(list, lang)]);
  }
  return out;
}
