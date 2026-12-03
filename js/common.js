/* =========================================================
   Fonctions partagées (accueil + page writeup)
   ========================================================= */
const UI = (() => {
  // Anti-clickjacking : le site refuse d'être affiché dans une iframe d'un autre site
  // (GitHub Pages ne permet pas d'envoyer l'en-tête X-Frame-Options / frame-ancestors)
  if (window.top !== window.self) {
    try { window.top.location.replace(window.self.location.href); }
    catch { document.documentElement.replaceChildren(); }
  }

  const esc = (s = "") => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // N'autorise que les liens sûrs (http, https, mailto, relatifs)
  const safeUrl = (u = "") => {
    u = String(u).trim();
    if (!u) return "";
    if (/^(https?:|mailto:)/i.test(u)) return u;
    if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return ""; // javascript:, data:, etc.
    return u.replace(/^\/+/, ""); // "/assets/uploads/x.png" -> "assets/uploads/x.png"
  };

  const slugify = (s = "") => String(s).toLowerCase()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

  // Markdown -> HTML nettoyé ; les images relatives sont corrigées
  // Échec sécurisé : sans DOMPurify, on n'injecte JAMAIS de HTML, seulement du texte échappé
  const PURIFY_CFG = { FORBID_TAGS: ["style", "form", "input", "button", "textarea", "select"], FORBID_ATTR: ["style"] };
  const md = (src = "") => {
    if (!window.DOMPurify || !window.marked) return esc(src).replace(/\n/g, "<br>");
    const clean = DOMPurify.sanitize(marked.parse(String(src)), PURIFY_CFG);
    return clean.replace(/(src|href)="\/(?!\/)/g, '$1="');
  };

  // Applique la couleur de catégorie via CSSOM (compatible avec une CSP sans 'unsafe-inline')
  const paintCats = (root = document) => {
    root.querySelectorAll("[data-color]").forEach(el => el.style.setProperty("--cat", el.dataset.color));
  };

  // "*mot*" -> mot en dégradé
  const highlight = (s = "") => esc(s).replace(/\*(.+?)\*/g, '<span class="grad">$1</span>');

  const loadJSON = async path => {
    const res = await fetch(path, { cache: "no-cache" });
    if (!res.ok) throw new Error(`${path} : ${res.status}`);
    return res.json();
  };

  const ICONS = {
    github: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 0-.8.4-1.3.7-1.6-2.7-.3-5.5-1.3-5.5-6 0-1.2.5-2.3 1.3-3.1-.2-.4-.6-1.6 0-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0C17.3 4.7 18.3 5 18.3 5c.7 1.6.2 2.8.1 3.2.8.8 1.3 1.9 1.3 3.1 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .5Z"/></svg>',
    linkedin: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.4 20.5h-3.6v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.4V9h3.4v1.6h.1c.5-.9 1.6-1.8 3.4-1.8 3.6 0 4.3 2.4 4.3 5.5v6.2ZM5.3 7.4a2.1 2.1 0 1 1 0-4.2 2.1 2.1 0 0 1 0 4.2ZM7.1 20.5H3.6V9h3.5v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z"/></svg>',
    mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/></svg>',
    flag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 22V4a1 1 0 0 1 .4-.8C5.3 2.6 6.6 2 8.5 2c3 0 4.5 2 7.5 2 1.4 0 2.5-.3 3.4-.7A.5.5 0 0 1 20 4v11a1 1 0 0 1-.4.8c-.9.6-2.2 1.2-3.6 1.2-3 0-4.5-2-7.5-2-1.9 0-3.2.6-4.1 1.2"/></svg>',
    external: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
    file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M9 15l2 2 4-4"/></svg>',
  };

  const CAT_COLORS = { Web: "#00c8ff", Forensics: "#ffb347", Crypto: "#b26bff", OSINT: "#00ffa3", Reverse: "#ff5f7a", Pwn: "#ff7ae0", Misc: "#8b98a8" };

  return { esc, safeUrl, slugify, md, highlight, loadJSON, paintCats, ICONS, CAT_COLORS };
})();
