// Search box of the wiki. The texts load the first time that someone uses it.
const box = document.querySelector("#buscar"),
  out = document.querySelector("#resultados"),
  rest = document.querySelectorAll("article, .pasos, .grupos"),
  most = 20;
// Small letters without accents. It has to be as long as the text: result() counts on it.
const plain = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
let entries;
// The index of the wiki, asked for on the first use. Without an answer it gives undefined.
const load = () => {
  entries ??= fetch(box.dataset.index)
    .then((r) => r.json())
    .then((list) =>
      list.map((e) => ({ ...e, inTitle: plain(e.title), inText: plain(`${e.page} ${e.text}`) })),
    )
    .catch(() => {
      entries = undefined; // the next letter asks again
    });
  return entries;
};
// How well an entry answers: 0 when a word is missing, and more when it is in the title.
function points(entry, words) {
  let sum = 0;
  for (const w of words) {
    if (entry.inTitle === w) sum += 9;
    else if (entry.inTitle.split(/[^a-z0-9]+/).some((t) => t.startsWith(w))) sum += 5;
    else if (entry.inTitle.includes(w)) sum += 3;
    else if (entry.inText.includes(w)) sum += 1;
    else return 0;
  }
  return sum;
}
// Link to a part of the wiki, with a piece of its text around the first word that was written
function result(entry, word) {
  const a = document.createElement("a"),
    title = document.createElement("b"),
    text = document.createElement("span"),
    // Letters keep their place without accents, so the position is good for both texts.
    at = Math.max(0, plain(entry.text).indexOf(word)),
    from = at > 60 ? entry.text.indexOf(" ", at - 50) + 1 : 0;
  a.href = entry.url;
  title.textContent = entry.title === entry.page ? entry.page : `${entry.title} | ${entry.page}`;
  text.textContent =
    (from ? "… " : "") +
    (entry.text.length > from + 150
      ? `${entry.text.slice(from, from + 150).replace(/\s\S*$/, "")}…`
      : entry.text.slice(from));
  a.append(title, text);
  return a;
}
// Runs on every letter. While there is something written, the results take the place of the page.
async function search() {
  const words = plain(box.value).match(/[a-z0-9]+/g) ?? [];
  if (words.length) {
    const list = await load(),
      asked = plain(box.value).match(/[a-z0-9]+/g) ?? [];
    if (!list || asked.join() !== words.join()) return; // more was typed meanwhile
    const found = list
      .map((e) => ({ e, p: points(e, words) }))
      .filter((f) => f.p)
      .sort((a, b) => b.p - a.p)
      .slice(0, most);
    out.replaceChildren(...found.map(({ e }) => result(e, words[0])));
    if (!found.length) out.textContent = box.dataset.none;
  }
  out.hidden = !words.length;
  for (const e of rest) e.hidden = words.length > 0;
}
box.addEventListener("focus", load, { once: true });
box.addEventListener("input", search);
box.addEventListener("keydown", (e) => {
  if (e.key === "Enter") out.querySelector("a")?.click();
});
// A result of this same page shows it again.
out.addEventListener("click", (e) => {
  if (!e.target.closest("a")) return;
  box.value = "";
  search();
});
if (box.value) search();
