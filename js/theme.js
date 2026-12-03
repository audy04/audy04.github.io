/* =========================================================
   THÈME CLAIR / SOMBRE
   Chargé dans le <head> pour appliquer le bon thème avant l'affichage
   (évite un "flash" de la mauvaise couleur).
   ========================================================= */
(() => {
  "use strict";
  const KEY = "theme";
  const root = document.documentElement;
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* navigation privée */ }
  const system = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  root.dataset.theme = saved === "light" || saved === "dark" ? saved : system;

  // Animations : "on" sauf si le système demande moins de mouvement ou si le bouton pause a été utilisé
  let motion = null;
  try { motion = sessionStorage.getItem("motion"); } catch { /* ignore */ }
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.dataset.motion = motion === "on" || motion === "off" ? motion : (reduced ? "off" : "on");

  function apply(theme) {
    root.dataset.theme = theme;
    try { localStorage.setItem(KEY, theme); } catch { /* ignore */ }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === "light" ? "#e9f3e4" : "#15141f";
    window.dispatchEvent(new CustomEvent("themechange", { detail: theme }));
  }

  function toggle(e) {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    const reduce = root.dataset.motion === "off";
    // Transition circulaire qui part du bouton (si le navigateur la supporte)
    if (!document.startViewTransition || reduce) { apply(next); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 700, easing: "cubic-bezier(.77,0,.18,1)", pseudoElement: "::view-transition-new(root)" }
      );
    }).catch(() => {});
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".theme-toggle").forEach(b => b.addEventListener("click", toggle));
  });
})();
