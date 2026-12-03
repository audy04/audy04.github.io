/* =========================================================
   PORTFOLIO — contenu + liaison avec le jeu (js/game.js)
   Le contenu vient des fichiers content/*.json (gérés depuis /admin).
   Chaque section est une "salle" : elle s'ouvre dans une fenêtre
   du jeu, ou s'affiche en page classique en mode lecture.
   ========================================================= */
(() => {
  "use strict";
  const { esc, safeUrl, slugify, md, highlight, loadJSON } = UI;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const PROJECT_LABELS = { tous: "Tout", offensif: "Offensif", defensif: "Défensif", infra: "Systèmes & réseaux", dev: "Développement" };
  const STATUS = [["obtenue", "OBTENUES"], ["en cours", "EN COURS"], ["prévue", "PRÉVUES"]];
  const ROOMS = ["about", "skills", "certifications", "projects", "ctf", "writeups", "contact"];
  const linkAttrs = url => /^https?:/i.test(url) ? 'target="_blank" rel="noopener"' : "";

  /* =========================================================
     RENDU DU CONTENU
     ========================================================= */
  function renderProfile(p) {
    document.title = `${p.name} — Cybersécurité & CTF`;
    $("#nav-name").innerHTML = `${esc(String(p.name).toUpperCase())}<span>.EXE</span>`;
    $("#hero-headline").innerHTML = highlight(p.headline);
    $("#read-headline").innerHTML = highlight(p.headline);
    $("#hero-intro").textContent = p.intro || "";
    $("#read-intro").textContent = p.intro || "";
    $("#about-text").innerHTML = md(p.about);
    $("#footer-name").textContent = p.name;
    $("#year").textContent = new Date().getFullYear();

    const photo = safeUrl(p.photo);
    if (photo) {
      $("#about-photo").innerHTML = `<img src="${esc(photo)}" alt="Photo de ${esc(p.name)}" loading="lazy" />`;
      $("#about-photo").hidden = false;
    }
    const stats = p.stats || {};
    const kpis = [
      ...(p.education || []).map(e => `<li class="stat"><p class="stat__value">${esc(e.title)}</p><p class="stat__label">${[e.icon, e.subtitle].filter(Boolean).map(esc).join(" ")}</p></li>`),
      `<li class="stat"><p class="stat__value">${+stats.ctfPlayed || 0}+</p><p class="stat__label">CTF joués</p></li>`,
      `<li class="stat"><p class="stat__value">${+stats.challengesSolved || 0}+</p><p class="stat__label">Challenges résolus</p></li>`,
    ].join("");
    $("#about-cards").innerHTML = kpis;

    // haut du mode lecture : photo, nom complet, chiffres clés, boutons d'action
    $("#read-name").textContent = p.fullName || p.name;
    if (photo) {
      $("#read-photo").innerHTML = `<img src="${esc(photo)}" alt="Photo de ${esc(p.fullName || p.name)}" />`;
      $("#read-photo").hidden = false;
    }
    $("#read-kpis").innerHTML = kpis;
    $$("#read-cta .rhero__extra").forEach(el => el.remove());
    const extra = [];
    const cvUrl = safeUrl(p.cv);
    if (cvUrl) extra.push(`<a class="px-btn rhero__extra" href="${esc(cvUrl)}" target="_blank" rel="noopener">Mon CV</a>`);
    (p.socials || []).filter(s => /linkedin|github/i.test(s.icon || s.name)).forEach(s => {
      const url = safeUrl(s.url);
      if (url) extra.push(`<a class="px-btn rhero__extra" href="${esc(url)}" ${linkAttrs(url)}>${esc(s.name)}</a>`);
    });
    $("#btn-back-game").insertAdjacentHTML("beforebegin", extra.join(""));

    const mail = $("#contact-mail");
    if (p.email) { mail.href = `mailto:${p.email}`; mail.textContent = p.email; } else mail.hidden = true;
    $("#socials").innerHTML = (p.socials || []).filter(s => s.icon !== "mail").map(s => {
      const url = safeUrl(s.url);
      return url ? `<a class="tlink" href="${esc(url)}" ${linkAttrs(url)}>${esc(s.name)}</a>` : "";
    }).join("");
    const cv = safeUrl(p.cv);
    if (cv) $("#socials").insertAdjacentHTML("beforeend", `<a class="tlink" href="${esc(cv)}" target="_blank" rel="noopener">Mon CV</a>`);
    setupContactForm(p.email);
  }

  function renderSkills(skills) {
    $("#skills-grid").innerHTML = skills.map(s => `
      <div class="tool">
        <h3>${s.icon ? `<span aria-hidden="true">${esc(s.icon)}</span>` : ""}${esc(String(s.title).toUpperCase())}</h3>
        <ul>${(s.items || []).map(i => `<li>${esc(i)}</li>`).join("")}</ul>
      </div>`).join("");
  }

  function renderCerts(certs) {
    const groups = STATUS.map(([key, label]) => [label, certs.filter(c => (c.status || "obtenue") === key)]).filter(([, l]) => l.length);
    // une carte par certification : image du certificat (ou monogramme de l'organisme) + infos
    const mono = s => String(s || "?").replace(/[^A-Za-zÀ-ÿ0-9 ]/g, " ").split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();
    $("#certs-grid").innerHTML = groups.map(([label, list]) => `
      <div class="certs__group">
        <h3>${esc(label)}</h3>
        <div class="cert-grid">${list.map(c => {
          const verify = safeUrl(c.url), file = safeUrl(c.file), img = safeUrl(c.image);
          const visual = img
            ? `<a class="cert__img" href="${esc(img)}" target="_blank" rel="noopener" aria-label="Voir le certificat en grand : ${esc(c.name)}"><img src="${esc(img)}" alt="Certificat : ${esc(c.name)}" loading="lazy" /></a>`
            : `<div class="cert__img cert__img--none" aria-hidden="true"><span>${esc(mono(c.issuer))}</span></div>`;
          return `<article class="cert${(c.status || "obtenue") !== "obtenue" ? " cert--pending" : ""}">
            ${visual}
            <div class="cert__body">
              <h4 class="cert__title">${esc(c.name)}</h4>
              <p class="cert__meta">${esc(c.issuer)} · ${esc(c.date)}</p>
              ${file || verify ? `<p class="card__links">
                ${file ? `<a class="tlink" href="${esc(file)}" target="_blank" rel="noopener">Attestation</a>` : ""}
                ${verify ? `<a class="tlink" href="${esc(verify)}" target="_blank" rel="noopener">Vérifier</a>` : ""}
              </p>` : ""}
            </div>
          </article>`;
        }).join("")}</div>
      </div>`).join("") || '<p class="empty">Aucune certification pour le moment.</p>';
  }

  function setupFilters(container, items, allKey, label) {
    const keys = [allKey, ...new Set(items.map(i => i.dataset.cat))];
    container.innerHTML = keys.map((k, i) =>
      `<button type="button" class="filter${i === 0 ? " active" : ""}" data-filter="${esc(k)}" role="tab">${esc(label(k).toUpperCase())}</button>`).join("");
    container.addEventListener("click", e => {
      const btn = e.target.closest(".filter");
      if (!btn) return;
      $$(".filter", container).forEach(b => b.classList.toggle("active", b === btn));
      items.forEach(card => card.classList.toggle("is-hidden", !(btn.dataset.filter === allKey || card.dataset.cat === btn.dataset.filter)));
    });
  }

  function renderProjects(projects) {
    $("#projects-grid").innerHTML = projects.map(p => {
      const gh = safeUrl(p.github), demo = safeUrl(p.demo), img = safeUrl(p.image);
      return `
      <article class="card" data-cat="${esc(p.category)}">
        ${img ? `<div class="card__img"><img src="${esc(img)}" alt="" loading="lazy" /></div>` : ""}
        <p class="card__cat">// ${esc((PROJECT_LABELS[p.category] || p.category || "").toUpperCase())}</p>
        <h3 class="card__title">${esc(p.title)}</h3>
        <p class="card__text">${esc(p.description)}</p>
        <p class="card__tags">${(p.tags || []).map(esc).join(" · ")}</p>
        <p class="card__links">
          ${gh ? `<a class="tlink" href="${esc(gh)}" ${linkAttrs(gh)}>Code source</a>` : ""}
          ${demo ? `<a class="tlink" href="${esc(demo)}" ${linkAttrs(demo)}>Démo</a>` : ""}
        </p>
      </article>`;
    }).join("");
    setupFilters($("#project-filters"), $$("#projects-grid .card"), "tous", k => PROJECT_LABELS[k] || k);
  }

  function renderCTF(ctf) {
    $("#platforms").innerHTML = (ctf.platforms || []).map(p => {
      const url = safeUrl(p.url);
      return `<li>
        <div>${url ? `<a class="tlink" href="${esc(url)}" ${linkAttrs(url)}>${esc(p.name)}</a>` : `<span class="row__title">${esc(p.name)}</span>`}
        <p class="row__meta">${esc(p.detail)}</p></div>
        <p class="row__value">${esc(p.stat)}</p>
      </li>`;
    }).join("");
    $("#competitions").innerHTML = (ctf.competitions || []).map(c => `<li>
        <div><p class="row__title">${esc(c.name)}</p><p class="row__meta">${esc(c.date)} · ${esc(c.team)}</p></div>
        <p class="row__value">${esc(c.rank)}</p>
      </li>`).join("");
    // photo(s) de compétition mise(s) en avant au-dessus de la liste
    // galerie : la 1re photo en grand, les suivantes côte à côte
    $$(".ctf-photos").forEach(el => el.remove());
    const pics = (ctf.competitions || []).filter(c => safeUrl(c.image));
    if (pics.length) $("#competitions").insertAdjacentHTML("beforebegin", `<div class="ctf-photos">${pics.map(c => `
      <figure class="ctf-photo">
        <a class="ctf-photo__link" href="${esc(safeUrl(c.image))}" target="_blank" rel="noopener" aria-label="Voir la photo en grand : ${esc(c.name)}"><img src="${esc(safeUrl(c.image))}" alt="${esc(c.caption || c.name)}" loading="lazy" /></a>
        <figcaption><b>${esc(c.rank)} · ${esc(c.name)}</b>${c.caption ? `<span>${esc(c.caption)}</span>` : ""}</figcaption>
      </figure>`).join("")}</div>`);
  }

  function renderWriteups(writeups) {
    // une seule carte vers le recueil de writeups (1re entrée du fichier),
    // plus les writeups rédigés directement sur le site (champ « body »)
    const hasBody = w => w.body && w.body.trim();
    const hub = writeups.find(w => !hasBody(w) && safeUrl(w.url));
    $$("#writeups .wcard").forEach(el => el.remove());
    if (hub) {
      const url = safeUrl(hub.url);
      $("#writeups-list").insertAdjacentHTML("beforebegin", `
        <a class="wcard" href="${esc(url)}" ${linkAttrs(url)}>
          <span class="wcard__kicker">// WRITEUPS CTF</span>
          <span class="wcard__title">${esc(hub.title)}</span>
          <span class="wcard__meta">${[hub.ctf, hub.category, hub.difficulty].filter(Boolean).map(esc).join(" · ")}</span>
          <span class="wcard__cta">Lire les writeups →</span>
        </a>`);
    }
    const sorted = writeups.filter(hasBody).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    $("#writeups-list").hidden = !sorted.length;
    if (!hub && !sorted.length) { $("#writeups-list").hidden = false; $("#writeups-list").innerHTML = '<li><p class="empty">Aucun writeup pour le moment.</p></li>'; return; }
    $("#writeups-list").innerHTML = sorted.map(w => {
      const href = w.body && w.body.trim() ? `writeup.html?w=${encodeURIComponent(slugify(w.title))}` : safeUrl(w.url) || "#";
      return `<li>
        <div><a class="tlink" href="${esc(href)}" ${linkAttrs(href)}>${esc(w.title)}</a>
        <p class="row__meta">${esc(w.ctf)} · ${esc(w.category)} · ${esc(w.difficulty)}</p></div>
        <p class="row__value">LIRE →</p>
      </li>`;
    }).join("") || '<li><p class="empty">Aucun writeup pour le moment.</p></li>';
  }

  function setupContactForm(email) {
    $("#contact-form").addEventListener("submit", e => {
      e.preventDefault();
      const f = e.target, status = $("#form-status");
      const name = f.name.value.trim(), from = f.email.value.trim(), msg = f.message.value.trim();
      const fail = t => { status.textContent = "erreur : " + t; status.className = "form-status error"; };
      if (!name || !from || !msg) return fail("tous les champs sont requis");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from)) return fail("adresse email invalide");
      const subject = encodeURIComponent(`Contact portfolio — ${name}`);
      const body = encodeURIComponent(`${msg}\n\n— ${name} (${from})`);
      window.location.href = `mailto:${email}?subject=${subject}&body=${body}`;
      status.textContent = "message prêt ✓ ouverture de ton client mail…";
      status.className = "form-status ok";
    });
  }

  /* =========================================================
     FLAGS (un par salle visitée, mémorisés dans le navigateur)
     ========================================================= */
  let found = new Set();
  try { found = new Set(JSON.parse(localStorage.getItem("flags") || "[]").filter(x => ROOMS.includes(x))); } catch { /* ignore */ }
  function saveFlags() {
    try { localStorage.setItem("flags", JSON.stringify([...found])); } catch { /* ignore */ }
    $("#flags-count").textContent = `${found.size}/${ROOMS.length}`;
    if (window.Game) Game.setFound(found);
  }

  /* =========================================================
     FENÊTRES (dialogue d'une salle, carte)
     ========================================================= */
  const dialog = $("#dialog"), body = $("#dialog-body"), menu = $("#menu");
  let borrowed = null, placeholder = null, gameActive = false;

  function welcomeContent() {
    const el = document.createElement("div");
    el.innerHTML = `
      <p class="room__lead">${$("#hero-headline").innerHTML}</p>
      <p>${esc($("#hero-intro").textContent)}</p>
      <h3 class="sub px">COMMENT JOUER</h3>
      <ul class="rows">
        <li><span>Marcher</span><span class="row__meta">Flèches, ZQSD / WASD, ou clic / toucher sur la carte</span></li>
        <li><span>Interagir</span><span class="row__meta">Touche E, Entrée ou Espace face à un objet (ou clique dessus)</span></li>
        <li><span>L'enquête</span><span class="row__meta">Le QG est piraté ! Suis l'objectif affiché en haut à gauche : chaque indice déverrouille une nouvelle salle</span></li>
      </ul>`;
    return el;
  }

  function openRoom(act) {
    closeDialog(true);
    let title;
    if (act === "welcome") {
      title = "PANNEAU D'ACCUEIL";
      body.replaceChildren(welcomeContent());
    } else {
      const sec = document.getElementById(act);
      if (!sec) return;
      title = `${sec.dataset.room.toUpperCase()} · ${sec.dataset.label.toUpperCase()}`;
      placeholder = document.createComment("salle");
      sec.replaceWith(placeholder);
      body.replaceChildren(sec);
      borrowed = sec;
      if (!found.has(act)) {
        found.add(act); saveFlags();
        if (window.Game) Game.celebrate();
        const done = found.size === ROOMS.length;
        if (window.Game) Game.toast(done ? "<b>7/7 FLAGS !</b> FLAG{p0rtf0l10_c0mpl3t3}" : `<b>+1 FLAG</b> ${found.size}/${ROOMS.length}`, done ? 4500 : 2200);
      }
    }
    if (window.Game && Game.storyAct) Game.storyAct(act);   // l'enquête avance si c'était l'objectif
    dialog.hidden = false;
    if (window.Game) Game.pause(true);
    body.scrollTop = 0;
    body.focus();
  }

  function closeDialog(silent) {
    if (borrowed && placeholder) { placeholder.replaceWith(borrowed); }
    borrowed = null; placeholder = null;
    dialog.hidden = true;
    if (!silent) resumeGame();
  }

  function openMenu() {
    if (!window.Game) return;
    Game.pause(true);
    const items = [["welcome", "Le panneau d'accueil", "Comment jouer"]].concat(ROOMS.map(id => {
      const s = document.getElementById(id);
      return [id, s ? s.dataset.room : id, s ? s.dataset.label : ""];
    }));
    $("#menu-list").innerHTML = items.map(([id, room, label]) => `
      <li><button type="button" data-go="${id}">
        <span>${esc(room.toUpperCase())}</span>
        <small>${esc(label)} ${found.has(id) ? '<span class="done">✓ flag</span>' : ""}</small>
      </button></li>`).join("") + `<li><button type="button" data-reset><span>↺ RECOMMENCER L'ENQUÊTE</span><small>Opération ZERO-DAY</small></button></li>`;
    menu.hidden = false;
    $("#menu-list button").focus();
  }
  function closeMenu(silent) { menu.hidden = true; if (!silent) resumeGame(); }

  function resumeGame() {
    if (gameActive && window.Game && dialog.hidden && menu.hidden) { Game.pause(false); $("#game-canvas").focus({ preventScroll: true }); }
  }

  $("#dialog-close").addEventListener("click", () => closeDialog());
  $("#menu-close").addEventListener("click", () => closeMenu());
  dialog.addEventListener("click", e => { if (e.target === dialog) closeDialog(); });
  menu.addEventListener("click", e => {
    if (e.target === menu) return closeMenu();
    if (e.target.closest("[data-reset]")) { closeMenu(true); Game.resetStory(); resumeGame(); return; }
    const b = e.target.closest("[data-go]");
    if (!b) return;
    closeMenu(true);
    Game.teleport(b.dataset.go);
    openRoom(b.dataset.go);
  });
  $("#btn-menu").addEventListener("click", openMenu);
  window.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (!dialog.hidden) closeDialog();
    else if (!menu.hidden) closeMenu();
  });

  /* =========================================================
     MODES : accueil (choix) · jeu · lecture
     L'adresse suit le mode : #jeu, #lecture (liens partageables)
     ========================================================= */
  let mode = "landing";
  function setMode(next) {
    mode = next;
    closeDialog(true); closeMenu(true); hideVictory();
    document.body.dataset.mode = next;
    $("#landing").hidden = next !== "landing";
    $("#game").hidden = next !== "game";
    $("#reading").hidden = next !== "read";
    document.body.classList.toggle("is-playing", next === "game");
    gameActive = next === "game";
    $("#btn-read").textContent = next === "read" ? "Mode jeu" : "Mode lecture";
    const hash = next === "game" ? "#jeu" : next === "read" ? "#lecture" : "";
    if (location.hash !== hash) history.replaceState(null, "", hash || location.pathname + location.search);
    if (next !== "game" && window.Game) { Game.pause(true); Game.stop(); }
    if (window.Landing) { if (next === "landing") Landing.start(); else Landing.stop(); }
    window.scrollTo(0, 0);
    if (next === "read") $("#reading").focus({ preventScroll: true });
    if (next === "landing") $("#choose-game").focus({ preventScroll: true });
  }

  /* =========================================================
     FIN DE L'ENQUÊTE : carte de victoire (recommencer / mode lecture)
     ========================================================= */
  const victory = $("#victory");
  function showVictory(st = {}) {
    if (!gameActive) return;
    if (window.Game) Game.pause(true);
    const s = st.seconds || 0, time = s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "—";
    $("#victory-stats").innerHTML = [
      [time, "Temps"], [st.grade || "A", "Rang"], [`${st.clues || 0}`, "Indices"], [`${found.size}/${ROOMS.length}`, "Flags"],
    ].map(([v, l]) => `<li><b>${esc(v)}</b><span>${esc(l)}</span></li>`).join("");
    // pluie de confettis en CSS par-dessus le jeu
    const cols = ["#22d3ee", "#fb923c", "#3ddc84", "#f2c14e", "#e88aa0", "#ffffff"];
    // (CSP : pas d'attribut style inline, on passe par le CSSOM)
    const rain = $(".victory__rain"); rain.replaceChildren();
    for (let i = 0; i < 70; i++) {
      const c = document.createElement("i"), r = Math.random;
      c.style.left = `${(r() * 100).toFixed(1)}%`; c.style.background = cols[i % cols.length];
      c.style.animationDelay = `${(r() * 2.4).toFixed(2)}s`; c.style.animationDuration = `${(2.6 + r() * 2.2).toFixed(2)}s`;
      c.style.setProperty("--r", `${Math.round(r() * 720 - 360)}deg`); c.style.setProperty("--x", `${Math.round(r() * 120 - 60)}px`);
      rain.appendChild(c);
    }
    victory.hidden = false;
    $("#victory-read").focus({ preventScroll: true });
  }
  function hideVictory() { victory.hidden = true; $(".victory__rain").innerHTML = ""; }
  $("#victory-restart").addEventListener("click", () => {
    hideVictory();
    if (window.Game) { Game.resetStory(); Game.pause(false); }
    $("#game-canvas").focus({ preventScroll: true });
  });
  $("#victory-read").addEventListener("click", () => { hideVictory(); setMode("read"); });
  // le moteur 3D (≈ 1 Mo + personnages) n'est téléchargé que si on choisit de jouer
  let gameLoading = null;
  function loadGame() {
    if (gameLoading) return gameLoading;
    gameLoading = (async () => {
      $("#load-status").textContent = "CHARGEMENT DU JEU…";
      try {
        await import(new URL("js/game3d.js", document.baseURI).href);
      } catch (err) { console.error(err); }
      const G = window.Game;
      if (!G) { $("#load-status").textContent = "Ton navigateur ne peut pas afficher la 3D : voici la version lecture."; return null; }
      try {
        G.init({
          canvas: $("#game-canvas"), prompt: $("#prompt"), toast: $("#toast"), bubbles: $("#bubbles"), mission: $("#mission"), clue: $("#clue"), onInteract: openRoom, onVictory: showVictory,
          onProgress: p => { if (p < 100) G.toast(`CHARGEMENT DES PERSONNAGES… ${p}%`, 1500); },
          onLoaded: n => console.info(n ? `${n} personnage(s) 3D réaliste(s) chargé(s).` : "Personnages provisoires : ajoute tes modèles Mixamo (voir assets/LISEZMOI-PERSONNAGES.md)."),
        });
        G.setFound(found);
        setSound(soundOn);
      } catch (err) { console.error(err); return null; }
      $("#load-status").textContent = "";
      return G;
    })();
    return gameLoading;
  }

  async function chooseGame() {
    const G = await loadGame();
    if (!G) { setTimeout(() => setMode("read"), 1400); return; }
    setMode("game");
    G.resume();
    G.pause(false);
    setTimeout(() => G.intro && G.intro(), 500);   // briefing de l'enquête (ou reprise)
    $("#game-canvas").focus({ preventScroll: true });
  }
  const chooseRead = () => setMode("read");

  $("#choose-game").addEventListener("click", chooseGame);
  $("#choose-read").addEventListener("click", chooseRead);
  $("#btn-read").addEventListener("click", () => mode === "read" ? chooseGame() : chooseRead());
  $("#btn-back-game").addEventListener("click", chooseGame);
  // « Me contacter » : défile jusqu'au contact sans changer l'adresse (#lecture reste partageable)
  $("#cta-contact").addEventListener("click", e => {
    e.preventDefault();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("#contact").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  });
  $("#skip-read").addEventListener("click", e => { e.preventDefault(); chooseRead(); });
  $("#nav-name").addEventListener("click", e => { e.preventDefault(); setMode("landing"); });
  window.addEventListener("hashchange", () => {
    if (location.hash === "#jeu" && mode !== "game") chooseGame();
    else if ((location.hash === "#lecture" || location.hash === "#reading") && mode !== "read") chooseRead();
  });

  /* =========================================================
     SON (8-bit, coupable ; le choix est mémorisé)
     ========================================================= */
  let soundOn = true;
  try { soundOn = localStorage.getItem("sound") !== "off"; } catch { /* ignore */ }
  function setSound(on) {
    soundOn = on;
    try { localStorage.setItem("sound", on ? "on" : "off"); } catch { /* ignore */ }
    const b = $("#btn-sound");
    b.setAttribute("aria-pressed", String(on));
    b.setAttribute("aria-label", on ? "Couper le son" : "Activer le son");
    if (window.Game) Game.setSound(on);
  }
  $("#btn-sound").addEventListener("click", () => setSound(!soundOn));

  /* =========================================================
     DÉMARRAGE
     ========================================================= */
  async function init() {
    $("#game-canvas").tabIndex = 0;
    saveFlags();
    // lien direct vers un mode (#jeu / #lecture), sinon l'écran de choix
    if (location.hash === "#jeu") chooseGame();
    else if (location.hash === "#lecture" || location.hash === "#reading") chooseRead();
    else setMode("landing");
    try {
      const [profile, skills, certs, projects, ctf, writeups] = await Promise.all([
        "profile", "skills", "certifications", "projects", "ctf", "writeups",
      ].map(n => loadJSON(`content/${n}.json`)));
      renderProfile(profile);
      renderSkills(skills.skills || []);
      renderCerts(certs.certifications || []);
      renderProjects(projects.projects || []);
      renderCTF(ctf || {});
      renderWriteups(writeups.writeups || []);
    } catch (err) {
      console.error(err);
      const msg = location.protocol === "file:"
        ? "Le site doit être ouvert via un serveur : lance <code>serve.ps1</code> puis va sur <code>http://localhost:8080</code>."
        : "Impossible de charger le contenu du site.";
      $("#main").insertAdjacentHTML("afterbegin", `<div class="load-error">${msg}</div>`);
    }
  }

  /* =========================================================
     EASTER EGG : KONAMI CODE ↑↑↓↓←→←→BA
     ========================================================= */
  const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];
  let kIdx = 0;
  window.addEventListener("keydown", e => {
    kIdx = (e.key === KONAMI[kIdx] || e.key.toLowerCase() === KONAMI[kIdx]) ? kIdx + 1 : 0;
    if (kIdx === KONAMI.length) {
      kIdx = 0;
      if (window.Game) Game.party();
      console.log("%cFLAG{k0n4m1_c0d3_unl0ck3d}", "color:#3ddc84;font-size:16px;font-family:monospace");
    }
  });
  console.log("%c> Tu inspectes le code ? Bonne idée.\n> Un flag est caché quelque part sur ce site…", "color:#3ddc84;font-family:monospace;font-size:13px");

  init();
})();
