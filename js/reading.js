/* =========================================================
   MODE LECTURE — effets HUD
   - les sections apparaissent au défilement
   - navigation latérale numérotée (section en cours surlignée)
   - barre de progression de lecture sous la barre du haut
   ========================================================= */
(() => {
  "use strict";
  const reading = document.getElementById("reading");
  if (!reading) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const body = document.body;

  const nav = document.createElement("nav");
  nav.className = "rnav";
  nav.setAttribute("aria-label", "Sections du portfolio");
  const prog = document.createElement("div");
  prog.className = "rprog";
  prog.setAttribute("aria-hidden", "true");
  body.append(nav, prog);

  // les sections sont parfois déplacées dans les fenêtres du jeu : on les relit à chaque fois
  const rooms = () => [...reading.querySelectorAll(":scope > .room")];

  function buildNav() {
    nav.textContent = "";
    rooms().forEach((room, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.id = room.id;
      const num = document.createElement("span");
      num.textContent = String(i + 1).padStart(2, "0");
      const label = document.createElement("em");
      label.textContent = room.dataset.label || room.id;
      b.append(label, num);
      b.addEventListener("click", () => room.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" }));
      nav.appendChild(b);
    });
  }

  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => entries.forEach(e => {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      }), { rootMargin: "0px 0px -12% 0px", threshold: 0.05 })
    : null;

  function setupReveal() {
    rooms().forEach(room => {
      if (reduce || !io || room.classList.contains("in")) return;
      room.classList.add("rv");
      // petites cascades : chaque élément arrive un peu après le précédent
      room.querySelectorAll(".stat, .tool, .card, .certs > div, .rows > li, .bars > li").forEach((el, i) => {
        el.style.transitionDelay = `${Math.min(i, 8) * 70}ms`;
      });
      io.observe(room);
    });
    // filet de sécurité : rien ne doit rester invisible
    setTimeout(() => rooms().forEach(r => r.classList.add("in")), 6000);
  }

  function onScroll() {
    if (body.dataset.mode !== "read") return;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    prog.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    const line = window.innerHeight * 0.35;
    let current = null;
    for (const r of rooms()) if (r.getBoundingClientRect().top < line) current = r.id;
    nav.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.id === current));
  }

  let active = false;
  function sync() {
    const isRead = body.dataset.mode === "read";
    if (isRead && !active) {
      active = true;
      buildNav();
      setupReveal();
      onScroll();
    } else if (!isRead) active = false;
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ["data-mode"] });
  // le contenu arrive après le chargement des JSON : on rafraîchit les cascades
  new MutationObserver(() => { if (active) { setupReveal(); onScroll(); } }).observe(reading, { childList: true, subtree: true });
  sync();
})();
