// What every page of the website shares: its header, its footer and the links to the same page
// in the other language.
export const origin = "https://openterminal.eu";
const repo = "https://github.com/nats0x/openterminal";
export const texts = {
  es: {
    home: "/",
    wiki: "/wiki/",
    blog: "/blog/",
    news: "/wiki/novedades/",
    about: "/sobre-mi/",
    contactUrl: "/contacto/",
    demo: "https://demo.openterminal.eu/?lang=es",
    newsName: "Novedades",
    aboutName: "Sobre mí",
    contact: "Contacto",
    open: "Ver demo",
    menu: "Menú",
    main: "Principal",
    language: "Idioma",
    licence: ["/wiki/licencia/", "Licencia"],
    note: 'OpenTerminal es un proyecto open source de <a href="https://github.com/nats0x">nats0x</a> y esta web solo guarda una cookie, con el idioma que elijas. Los logotipos son de sus dueños, que no participan en el proyecto.',
  },
  en: {
    home: "/en/",
    wiki: "/en/wiki/",
    blog: "/en/blog/",
    news: "/en/wiki/updates/",
    about: "/en/about/",
    contactUrl: "/en/contact/",
    demo: "https://demo.openterminal.eu/?lang=en",
    newsName: "Updates",
    aboutName: "About",
    contact: "Contact",
    open: "View demo",
    menu: "Menu",
    main: "Main",
    language: "Language",
    licence: ["/en/wiki/licence/", "Licence"],
    note: 'OpenTerminal is an open source project by <a href="https://github.com/nats0x">nats0x</a> and this website keeps a single cookie, with the language that you choose. Logos belong to their owners, who take no part in the project.',
  },
};
const logo =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M8 6H56a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H51V54a4 4 0 0 1-4 4H42a4 4 0 0 1-4-4V19H8a4 4 0 0 1-4-4V10A4 4 0 0 1 8 6z"/><path fill="#f05222" fill-rule="evenodd" d="M10 27H26a6 6 0 0 1 6 6V52a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V33a6 6 0 0 1 6-6zM15 36.5a1.5 1.5 0 0 0-1.5 1.5V47a1.5 1.5 0 0 0 1.5 1.5h6A1.5 1.5 0 0 0 22.5 47V38a1.5 1.5 0 0 0-1.5-1.5z"/></svg>';
// Drawn, because Windows does not show the flags of the emoji.
const flags = {
  es: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#aa151b" d="M0 0h30v20H0z"/><path fill="#f1bf00" d="M0 5h30v10H0z"/></svg>',
  en: '<svg viewBox="0 0 30 20" aria-hidden="true"><path fill="#012169" d="M0 0h30v20H0z"/><path stroke="#fff" stroke-width="4" d="m0 0 30 20M30 0 0 20"/><path stroke="#c8102e" stroke-width="1.6" d="m0 0 30 20M30 0 0 20"/><path stroke="#fff" stroke-width="6.6" d="M15 0v20M0 10h30"/><path stroke="#c8102e" stroke-width="4" d="M15 0v20M0 10h30"/></svg>',
};

// `pair` has the address of the page in each language.
export function header(lang, pair) {
  const t = texts[lang],
    here = pair[lang],
    // Link of the menu, marked if it is this page. Those of the wiki and the blog are marked in all their
    // pages, but in the updates, which have their own link.
    item = (url, name) => {
      const inside =
        url === here ||
        ((url === t.wiki || url === t.blog) && here.startsWith(url) && here !== t.news);
      return `<a href="${url}"${inside ? ' aria-current="page"' : ""}>${name}</a>`;
    },
    // Flag that leads to this same page in a language.
    tongue = (code, name) =>
      `<a href="${pair[code]}" hreflang="${code}" lang="${code}" aria-label="${name}" title="${name}"${code === lang ? ' aria-current="true"' : ""}>${flags[code]}</a>`;
  return `<header>
      <a class="marca" href="${t.home}" aria-label="openterminal.eu, Beta">${logo}<span>open<b>terminal</b><i></i><span class="eu">eu</span></span><small>Beta</small></a>
      <nav id="menu" popover aria-label="${t.main}">
        ${item(t.wiki, "Wiki")}
        ${item(t.blog, "Blog")}
        ${item(t.news, t.newsName)}
        ${item(t.about, t.aboutName)}
        ${item(t.contactUrl, t.contact)}
        ${item(repo, "GitHub")}
        <a class="demo" href="${t.demo}">${t.open}</a>
        <span class="idioma" role="group" aria-label="${t.language}">${tongue("es", "Español")}${tongue("en", "English")}</span>
      </nav>
      <a class="boton" href="${t.demo}">${t.open}</a>
      <button class="abre" type="button" popovertarget="menu">${t.menu}</button>
    </header>`;
}
// `t.note` has links, so it goes in without escaping.
export function footer(lang) {
  const t = texts[lang];
  return `<footer>
      <nav aria-label="OpenTerminal">
        <a href="${t.wiki}">Wiki</a>
        <a href="${t.blog}">Blog</a>
        <a href="${t.news}">${t.newsName}</a>
        <a href="${t.about}">${t.aboutName}</a>
        <a href="${t.contactUrl}">${t.contact}</a>
        <a href="${t.licence[0]}">${t.licence[1]}</a>
        <a href="${repo}">GitHub</a>
      </nav>
      <p>${t.note}</p>
    </footer>`;
}
// For search engines: this page in both languages, and the English one for any other language.
export const alternates = (lang, pair) =>
  `<link rel="canonical" href="${origin}${pair[lang]}" />
    <link rel="alternate" hreflang="es" href="${origin}${pair.es}" />
    <link rel="alternate" hreflang="en" href="${origin}${pair.en}" />
    <link rel="alternate" hreflang="x-default" href="${origin}${pair.en}" />`;
