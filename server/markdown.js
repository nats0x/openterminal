// The part of Markdown that the wiki uses: headings, paragraphs, lists, tables, images, links,
// code, bold and italics. Everything else goes out as plain text, with its HTML escaped.

// Safe as text and between double quotes.
export const esc = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// Anchor of a heading: «Grúas de patio» gives gruas-de-patio.
export const slug = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const marks = /`([^`]+)`|(!?)\[([^\]]*)\]\(([^)\s]+)\)|\*\*(.+?)\*\*|\*([^*\s][^*]*)\*/g;
// What is read, without its marks. It feeds the search.
export const plain = (text) =>
  text.replace(marks, (_, code, image, label, _url, bold, italic) =>
    image ? "" : (code ?? plain(label ?? bold ?? italic)),
  );

// `link` and `image` turn an address of the file into one of the site.
export function markdown(source, { link = (url) => url, image = link } = {}) {
  // HTML of a line of text. Bold, italics and links may have other marks inside.
  function inline(text) {
    let html = "",
      from = 0;
    for (const m of text.matchAll(marks)) {
      const [all, code, picture, label, url, bold, italic] = m;
      html += esc(text.slice(from, m.index));
      from = m.index + all.length;
      if (code) html += `<code>${esc(code)}</code>`;
      else if (bold) html += `<strong>${inline(bold)}</strong>`;
      else if (italic) html += `<em>${inline(italic)}</em>`;
      else if (picture)
        html += `<img src="${esc(image(url))}" alt="${esc(label)}" loading="lazy" />`;
      else html += `<a href="${esc(link(safe(url)))}">${inline(label)}</a>`;
    }
    return html + esc(text.slice(from));
  }
  const lines = source.replace(/\r/g, "").split("\n"),
    html = [],
    headings = [], // { level, id, title, text } with the text under each one
    used = new Map();
  // Adds a text to the last heading, for the search. What comes before the first one is not kept.
  const read = (text) => {
    if (headings.length) headings.at(-1).text += `${plain(text)} `;
  };
  let i = 0;
  // Takes the lines that match and leaves `i` on the next one.
  const take = (test) => {
    const from = i;
    while (i < lines.length && test(lines[i])) i++;
    return lines.slice(from, i);
  };
  // Cells of a row of a table. A | always splits them, even with a \ in front.
  const cells = (row) =>
    row
      .trim()
      .replace(/^\||\|$/g, "")
      .split("|")
      .map((c) => c.trim());
  const block = /^(#{1,4} |```|\||- |\d+\. |\s*$)/;
  while (i < lines.length) {
    const line = lines[i],
      heading = /^(#{1,4}) +(.+)$/.exec(line),
      item = /^(- |\d+\. )/.exec(line);
    if (!line.trim()) i++;
    else if (heading) {
      i++;
      const level = heading[1].length,
        title = plain(heading[2]),
        times = (used.get(slug(title)) ?? 0) + 1,
        id = slug(title) + (times > 1 ? `-${times}` : "");
      used.set(slug(title), times);
      headings.push({ level, id, title, text: "" });
      html.push(
        level === 1
          ? `<h1>${inline(heading[2])}</h1>`
          : `<h${level} id="${id}"><a href="#${id}">${inline(heading[2])}</a></h${level}>`,
      );
    } else if (line.startsWith("```")) {
      i++;
      const code = take((l) => !l.startsWith("```")).join("\n");
      i++;
      read(code);
      html.push(`<pre tabindex="0"><code>${esc(code)}</code></pre>`);
    } else if (line.startsWith("|")) {
      const [head, , ...rows] = take((l) => l.startsWith("|")).map(cells),
        // A row in HTML, with `tag` as th or td.
        row = (list, tag) =>
          `<tr>${list.map((c) => `<${tag}>${inline(c)}</${tag}>`).join("")}</tr>`;
      for (const [first, ...others] of rows) read(`${first}: ${others.join(", ")}.`);
      html.push(
        `<div class="tabla" tabindex="0"><table><thead>${row(head, "th")}</thead><tbody>${rows.map((r) => row(r, "td")).join("")}</tbody></table></div>`,
      );
    } else if (item) {
      const start = item[1] === "- " ? /^- / : /^\d+\. /,
        tag = item[1] === "- " ? "ul" : "ol",
        items = [];
      // An indented line goes on with the item above.
      for (const l of take((l) => start.test(l) || /^ +\S/.test(l)))
        if (start.test(l)) items.push(l.replace(start, ""));
        else items[items.length - 1] += ` ${l.trim()}`;
      for (const text of items) read(text);
      html.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join("")}</${tag}>`);
    } else {
      i++;
      const text = [line, ...take((l) => !block.test(l))].map((l) => l.trim()).join(" ");
      read(text);
      html.push(/^!\[[^\]]*\]\(\S+\)$/.test(text) ? inline(text) : `<p>${inline(text)}</p>`);
    }
  }
  return { html: html.join("\n"), headings };
}
// The same address, or a fault if its scheme is not of the web or mail, such as javascript:.
function safe(url) {
  if (/^[a-z][\w+.-]*:/i.test(url) && !/^(https?|mailto):/i.test(url))
    throw Error(`Enlace no admitido: ${url}`);
  return url;
}
