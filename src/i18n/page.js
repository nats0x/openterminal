// Translates the texts of index.html before the other modules read them or add their own.
import { lang, t } from "./index.js";

// The dictionary has each text in one line, and the HTML may have it in several.
const said = (text) => {
  const key = text.replace(/\s+/g, " ").trim();
  // The spaces around it stay, because some texts go on in the next element.
  return key ? text.replace(text.trim(), () => t(key)) : text;
};
if (lang !== "es") {
  document.documentElement.lang = lang;
  const nodes = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const { currentNode: node } = nodes;
    if (!/^(SCRIPT|STYLE)$/.test(node.parentNode.tagName)) node.data = said(node.data);
  }
  for (const name of ["title", "aria-label", "placeholder"])
    for (const e of document.querySelectorAll(`[${name}]`))
      e.setAttribute(name, said(e.getAttribute(name)));
  const about = document.querySelector('meta[name="description"]');
  about.content = said(about.content);
}
