/* =========================================================
   PAGE WRITEUP — affiche un writeup à partir de ?w=<slug>
   ========================================================= */
(async () => {
  "use strict";
  const { esc, slugify, md, loadJSON, paintCats, CAT_COLORS } = UI;
  document.getElementById("year").textContent = new Date().getFullYear();
  const slug = new URLSearchParams(location.search).get("w");
  const title = document.getElementById("title"), body = document.getElementById("body");
  try {
    const [{ writeups = [] }, profile] = await Promise.all([loadJSON("content/writeups.json"), loadJSON("content/profile.json")]);
    const w = writeups.find(x => slugify(x.title) === slug);
    if (!w) { title.textContent = "404 — writeup introuvable"; body.innerHTML = "<p>Ce flag n'existe pas… </p>"; return; }

    document.title = `${w.title} — Writeup ${w.ctf} · ${profile.name}`;
    const color = CAT_COLORS[w.category] || CAT_COLORS.Misc;
    const date = w.date ? new Date(w.date).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "";
    const meta = document.getElementById("meta");
    meta.innerHTML = `
      <span class="writeup__cat" data-color="${esc(color)}">${esc(w.category)}</span>
      <span>${esc(w.ctf)}</span>
      <span>${esc(w.difficulty)}</span>
      ${date ? `<span>${esc(date)}</span>` : ""}`;
    paintCats(meta);
    title.textContent = w.title;
    body.innerHTML = md(w.body);
    if (window.hljs) body.querySelectorAll("pre code").forEach(el => hljs.highlightElement(el));
  } catch (e) {
    console.error(e);
    title.textContent = "Erreur de chargement";
    body.innerHTML = "<p>Ouvre le site via un serveur (serve.ps1) ou en ligne.</p>";
  }
})();
