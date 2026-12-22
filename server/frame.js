// What every page of the website shares: its header, its footer and the links to the same page
// in the other language.
export const origin = "https://openterminal.eu";
const repo = "https://github.com/nats0x/openterminal";
export const texts = {
  es: {
    home: "/",
    wiki: "/wiki/",
    about: "/sobre-mi/",
    demo: "https://demo.openterminal.eu/",
    does: "Qué hace",
    aboutName: "Sobre mí",
    contact: "Contacto",
    open: "Abrir la demo",
    menu: "Menú",
    main: "Principal",
    language: "Idioma",
    licence: ["/wiki/licencia/", "Licencia"],
    note: 'OpenTerminal, de <a href="https://github.com/nats0x">nats0x</a>. Uso libre nombrando al autor. Herramienta de consulta: no controla máquinas ni autoriza izados. Los logotipos son de sus dueños, que no participan en este proyecto. Sin cookies.',
  },
  en: {
    home: "/en/",
    wiki: "/en/wiki/",
    about: "/en/about/",
    demo: "https://demo.openterminal.eu/?lang=en",
    does: "What it does",
    aboutName: "About",
    contact: "Contact",
    open: "Open the demo",
    menu: "Menu",
    main: "Main",
    language: "Language",
    licence: ["/en/wiki/licence/", "Licence"],
    note: 'OpenTerminal, by <a href="https://github.com/nats0x">nats0x</a>. Free to use if you name the author. For consultation only: it does not control machines or authorise lifts. Logos belong to their owners, who take no part in this project. No cookies.',
  },
};
const logo =
  '<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" d="M8 6H56a4 4 0 0 1 4 4v5a4 4 0 0 1-4 4H51V54a4 4 0 0 1-4 4H42a4 4 0 0 1-4-4V19H8a4 4 0 0 1-4-4V10A4 4 0 0 1 8 6z"/><path fill="#f05222" fill-rule="evenodd" d="M10 27H26a6 6 0 0 1 6 6V52a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6V33a6 6 0 0 1 6-6zM15 36.5a1.5 1.5 0 0 0-1.5 1.5V47a1.5 1.5 0 0 0 1.5 1.5h6A1.5 1.5 0 0 0 22.5 47V38a1.5 1.5 0 0 0-1.5-1.5z"/></svg>';

// `pair` has the address of the page in each language.
export function header(lang, pair) {
  const t = texts[lang],
    here = pair[lang],
    item = (url, name) => {
      const inside = url === here || (url === t.wiki && here.startsWith(url));
      return `<a href="${url}"${inside ? ' aria-current="page"' : ""}>${name}</a>`;
    },
    tongue = (code, name) =>
      `<a href="${pair[code]}" hreflang="${code}" lang="${code}" aria-label="${name}"${code === lang ? ' aria-current="true"' : ""}>${code.toUpperCase()}</a>`;
  return `<header>
      <a class="marca" href="${t.home}">${logo}<span>open<b>terminal</b></span><small>Beta</small></a>
      <nav id="menu" popover aria-label="${t.main}">
        ${item(`${t.home}#que-hace`, t.does)}
        ${item(`${t.home}#tos`, "TOS")}
        ${item(t.wiki, "Wiki")}
        ${item(t.about, t.aboutName)}
        ${item(repo, "GitHub")}
        ${item(`${t.home}#contacto`, t.contact)}
        <a class="demo" href="${t.demo}">${t.open}</a>
        <span class="idioma" role="group" aria-label="${t.language}">${tongue("es", "Español")}${tongue("en", "English")}</span>
      </nav>
      <a class="boton" href="${t.demo}">${t.open}</a>
      <button class="abre" type="button" popovertarget="menu">${t.menu}</button>
    </header>`;
}
export function footer(lang) {
  const t = texts[lang];
  return `<footer>
      <nav aria-label="OpenTerminal">
        <a href="${t.wiki}">Wiki</a>
        <a href="${t.about}">${t.aboutName}</a>
        <a href="${t.licence[0]}">${t.licence[1]}</a>
        <a href="${repo}">GitHub</a>
      </nav>
      <p>${t.note}</p>
    </footer>`;
}
export const alternates = (lang, pair) =>
  `<link rel="canonical" href="${origin}${pair[lang]}" />
    <link rel="alternate" hreflang="es" href="${origin}${pair.es}" />
    <link rel="alternate" hreflang="en" href="${origin}${pair.en}" />
    <link rel="alternate" hreflang="x-default" href="${origin}${pair.es}" />`;
