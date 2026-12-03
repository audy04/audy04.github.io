/* =========================================================
   ACCUEIL — interface "HUD" futuriste
   - fond : anneaux de visée qui tournent, balayage radar, cibles détectées,
     coins de cadrage et petites lectures de données, réticule qui suit la souris
   - message de bienvenue : lettres qui apparaissent, nom qui se "décode",
     prénom qui se dessine, puis le message s'efface
   - les deux cartes arrivent de la gauche, se croisent… et un éclair frappe
   ========================================================= */
window.Landing = (() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const TAU = Math.PI * 2;
  let cv, ctx, W = 0, H = 0, dpr = 1;
  let rings = [], sparks = [], blips = [];
  let running = false, raf = 0, last = 0, blipT = 600, t0 = performance.now();
  const mouse = { x: -1e4, y: -1e4 };

  // cyan principal + orange d'alerte (comme une interface de vaisseau)
  const palette = () => document.documentElement.dataset.theme === "light"
    ? { c: "8,112,140", hi: "2,132,199", o: "234,88,12", txt: "rgba(8,80,105,.75)", spark: "2,132,199" }
    : { c: "34,211,238", hi: "125,233,255", o: "251,146,60", txt: "rgba(125,233,255,.6)", spark: "160,240,255" };

  function build() {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    rings = []; sparks = []; blips = [];
  }

  /* ---------- petits outils de dessin ---------- */
  const arc = (x, y, r, a0, a1, col, lw) => { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, a0, a1); ctx.stroke(); };
  function ticks(x, y, r, n, len, rot, col, every, longLen) {
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * TAU, l = every && i % every === 0 ? longLen : len;
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a) * (r - l), y + Math.sin(a) * (r - l));
    }
    ctx.stroke();
  }
  function bracket(x, y, s, col, lw = 1.5) {   // coins de visée autour d'un point
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    const k = s * 0.45;
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      ctx.moveTo(x + sx * s, y + sy * (s - k)); ctx.lineTo(x + sx * s, y + sy * s); ctx.lineTo(x + sx * (s - k), y + sy * s);
    }
    ctx.stroke();
  }
  const pad = n => String(n).padStart(2, "0");

  /* ---------- une image ---------- */
  function draw(dt, t) {
    const P = palette(), C = a => `rgba(${P.c},${a})`, O = a => `rgba(${P.o},${a})`;
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.47, small = W < 700;

    // lignes de visée (avec un trou au centre)
    ctx.strokeStyle = C(0.07); ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(0, cy); ctx.lineTo(cx - R * 0.5, cy); ctx.moveTo(cx + R * 0.5, cy); ctx.lineTo(W, cy);
    ctx.moveTo(cx, 0); ctx.lineTo(cx, cy - R * 0.5); ctx.moveTo(cx, cy + R * 0.5); ctx.lineTo(cx, H);
    ctx.stroke();

    // anneau extérieur gradué
    arc(cx, cy, R, 0, TAU, C(0.1), 1);
    ticks(cx, cy, R, 144, 4, t * 0.02, C(0.22), 12, 11);
    // anneau de segments épais (tourne dans l'autre sens)
    const r2 = R * 0.88, a2 = -t * 0.09;
    for (let k = 0; k < 3; k++) arc(cx, cy, r2, a2 + k * TAU / 3, a2 + k * TAU / 3 + 1.1, C(0.32), 2.5);
    arc(cx, cy, r2 + 7, a2 + 1.5, a2 + 1.75, O(0.6), 2);
    // anneau pointillé
    ctx.setLineDash([2, 7]); arc(cx, cy, R * 0.76, t * 0.05, t * 0.05 + TAU, C(0.25), 1); ctx.setLineDash([]);
    // anneau intérieur : petits arcs rapides + repère orange
    const r4 = R * 0.64, a4 = t * 0.22;
    arc(cx, cy, r4, a4, a4 + 0.5, C(0.45), 1.5); arc(cx, cy, r4, a4 + Math.PI, a4 + Math.PI + 0.5, C(0.45), 1.5);
    arc(cx, cy, r4 - 6, -a4 * 0.6, -a4 * 0.6 + 0.25, O(0.55), 2);
    ticks(cx, cy, R * 0.55, 60, 3, -t * 0.04, C(0.14));

    // balayage radar
    const sweep = (t * 0.6) % TAU;
    if (ctx.createConicGradient) {
      const g = ctx.createConicGradient(sweep - 0.9, cx, cy);
      g.addColorStop(0, C(0)); g.addColorStop(0.143, C(0.10)); g.addColorStop(0.1432, C(0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R * 0.88, sweep - 0.9, sweep); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = C(0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R * 0.88, cy + Math.sin(sweep) * R * 0.88); ctx.stroke();

    // cibles détectées par le radar
    blipT -= dt * 1000;
    if (blipT <= 0 && blips.length < 5) {
      blipT = rand(900, 1800);
      const a = sweep - 0.05, d = rand(0.3, 0.85) * R;
      blips.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, life: 1, id: (Math.random() * 0xffff | 0).toString(16).toUpperCase().padStart(4, "0"), warn: Math.random() < 0.25 });
    }
    ctx.font = "500 10px 'JetBrains Mono', monospace"; ctx.textAlign = "left";
    for (let i = blips.length - 1; i >= 0; i--) {
      const b = blips[i]; b.life -= dt * 0.28;
      if (b.life <= 0) { blips.splice(i, 1); continue; }
      const col = b.warn ? O(b.life * 0.9) : C(b.life * 0.8);
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b.x, b.y, 2.2, 0, TAU); ctx.fill();
      bracket(b.x, b.y, 8 + (1 - b.life) * 4, col, 1.2);
      if (!small) { ctx.fillStyle = col; ctx.fillText(`${b.warn ? "BLOQUÉ" : "OK"} · 0x${b.id}`, b.x + 14, b.y + 3); }
    }

    // coins de cadrage de l'écran + lectures de données
    const m = small ? 12 : 22, L = small ? 26 : 46;
    ctx.strokeStyle = C(0.55); ctx.lineWidth = 2; ctx.beginPath();
    for (const [x, y, sx, sy] of [[m, m, 1, 1], [W - m, m, -1, 1], [W - m, H - m, -1, -1], [m, H - m, 1, -1]]) {
      ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y);
    }
    ctx.stroke();
    if (!small) {
      const up = Math.floor((performance.now() - t0) / 1000);
      ctx.fillStyle = P.txt; ctx.font = "500 11px 'JetBrains Mono', monospace";
      ctx.textAlign = "left";
      ctx.fillText("SYS://PORTFOLIO  v3.0", m + 14, m + 22);
      ctx.fillText(`UPTIME ${pad(Math.floor(up / 3600))}:${pad(Math.floor(up / 60) % 60)}:${pad(up % 60)}`, m + 14, m + 38);
      const pct = Math.floor((t * 23) % 101);
      ctx.fillText(`SCAN ${String(pct).padStart(3, " ")}%`, m + 14, H - m - 30);
      ctx.fillStyle = C(0.15); ctx.fillRect(m + 14, H - m - 22, 120, 3);
      ctx.fillStyle = C(0.7); ctx.fillRect(m + 14, H - m - 22, 1.2 * pct, 3);
      ctx.textAlign = "right"; ctx.fillStyle = P.txt;
      ctx.fillText("PARE-FEU : ACTIF", W - m - 14, H - m - 30);
      ctx.fillStyle = O(0.8); ctx.fillText(`MENACES BLOQUÉES : ${String(1240 + Math.floor(t * 0.7)).padStart(5, "0")}`, W - m - 14, H - m - 14);
    }

    // réticule qui suit la souris
    if (mouse.x > -1000) {
      const mx = mouse.x, my = mouse.y;
      ctx.save(); ctx.translate(mx, my); ctx.rotate(t * 1.2); bracket(0, 0, 14, C(0.75), 1.5); ctx.restore();
      ctx.fillStyle = C(0.9); ctx.fillRect(mx - 1, my - 1, 2, 2);
      ctx.strokeStyle = C(0.2); ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(mx - 40, my); ctx.lineTo(mx - 20, my); ctx.moveTo(mx + 20, my); ctx.lineTo(mx + 40, my); ctx.stroke();
      if (!small) { ctx.font = "500 10px 'JetBrains Mono', monospace"; ctx.textAlign = "left"; ctx.fillStyle = P.txt; ctx.fillText(`X ${Math.round(mx)} · Y ${Math.round(my)}`, mx + 22, my - 18); }
    }

    // ondes de choc + étincelles (éclair)
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i]; r.life -= dt * 0.9; r.r += dt * (r.fast ? 420 : 160);
      if (r.life <= 0) { rings.splice(i, 1); continue; }
      arc(r.x, r.y, r.r, 0, TAU, `rgba(${P.hi},${r.life * 0.7})`, 2);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt * 1.5; s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= 0.94; s.vy *= 0.94;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(${s.col || P.spark},${s.life})`; ctx.fillRect(s.x, s.y, s.size || 2, s.size || 2);
    }
  }

  function loop(now) {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    draw(dt, now / 1000);
  }

  /* ---------- l'éclair frappe : onde de choc + étincelles ---------- */
  function zap(x, y) {
    rings.push({ x, y, r: 10, life: 1, fast: true }, { x, y, r: 2, life: 0.8 });
    for (let s = 0; s < 40; s++) {
      const an = Math.random() * TAU, v = rand(80, 320);
      sparks.push({ x, y, vx: Math.cos(an) * v, vy: Math.sin(an) * v, life: 1, col: Math.random() < 0.5 ? "255,255,255" : null, size: Math.random() < 0.3 ? 3 : 2 });
    }
  }
  // tracé d'éclair aléatoire (zigzag + petites branches)
  function boltPath() {
    let x = rand(-10, 10), y = -160, d = `M${x.toFixed(1)} ${y}`, branches = "";
    while (y < 160) {
      y += rand(16, 30); x = clamp(x + rand(-22, 22), -55, 55);
      d += ` L${x.toFixed(1)} ${Math.min(160, y).toFixed(1)}`;
      if (Math.random() < 0.28 && y < 120) {
        let bx = x, by = y, bd = `M${bx.toFixed(1)} ${by.toFixed(1)}`;
        const side = Math.random() < 0.5 ? -1 : 1;
        for (let k = 0; k < 3; k++) { bx += side * rand(10, 24); by += rand(8, 20); bd += ` L${bx.toFixed(1)} ${by.toFixed(1)}`; }
        branches += " " + bd;
      }
    }
    return d + branches;
  }

  /* ---------- entrée des cartes : depuis la gauche, croisement au centre, éclair ---------- */
  function entrance(landing) {
    landing.classList.add("is-ready");
    if (reduce || !Element.prototype.animate) return;
    const box = document.getElementById("choices");
    const cards = [document.getElementById("choose-game"), document.getElementById("choose-read")];
    const B = box.getBoundingClientRect(), cx = B.left + B.width / 2, cy = B.top + B.height / 2;
    const D = 1600, HIT = 0.55;
    const moves = cards.map((card, i) => {
      const r = card.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
      const startX = -r.right - 140 - i * 320;          // "Lire" part de plus loin : il rattrape "Jouer"
      // au croisement, les cartes sont réduites et passent l'une AU-DESSUS de l'autre : aucune ne cache l'autre
      const sep = r.height * 0.31 + 14;
      const mid = `translate(${dx + (i ? 34 : -34)}px, ${dy + (i ? -sep : sep)}px) skewX(${i ? -8 : 4}deg) scale(.62)`;
      // après l'éclair, chaque carte est repoussée un peu au-delà de sa place (elles s'écartent), puis s'y pose
      const push = `translate(${(-dx * 0.12).toFixed(1)}px, ${(-dy * 0.12).toFixed(1)}px) scale(1.02)`;
      // phase 1 : la carte fonce depuis la gauche jusqu'au centre
      const a1 = card.animate([
        { transform: `translate(${startX}px, ${dy + (i ? -sep : sep)}px) skewX(-20deg) scale(.55)`, filter: "blur(10px)", opacity: 0 },
        { offset: 0.33, opacity: 1 },
        { transform: mid, filter: "blur(0px)", opacity: 1 },
      ], { duration: D * HIT, easing: "cubic-bezier(.55,0,.8,.3)", fill: "both" });
      return { card, a1, mid, push };
    });
    const bolt = document.getElementById("bolt"), flash = document.getElementById("flash");
    const setPaths = () => { const d = boltPath(); bolt.querySelectorAll("path").forEach(p => p.setAttribute("d", d)); };

    let phase2 = false;
    const strikeAndSettle = () => {
      if (phase2) return;
      phase2 = true;
      try {   // effets de l'éclair (un souci ici ne doit jamais bloquer les cartes)
        setPaths();
        [bolt, flash].forEach(el => { el.classList.remove("strike"); void el.offsetWidth; el.classList.add("strike"); });
        const inner = landing.querySelector(".landing__inner");
        inner.classList.remove("shake"); void inner.offsetWidth; inner.classList.add("shake");
        const L = cv.getBoundingClientRect();
        zap(cx - L.left, cy - L.top);
        setTimeout(setPaths, 140);   // second éclair, une fraction de seconde après
      } catch (e) {}
      moves.forEach(({ card, a1, mid, push }) => {
        try {
          card.animate([
            { transform: mid, filter: "blur(0px)" },
            { offset: 0.55, transform: push, filter: "blur(0px)" },
            { transform: "none", filter: "blur(0px)" },
          ], { duration: D * (1 - HIT) + 150, easing: "cubic-bezier(.2,.8,.25,1)" });
        } catch (e) {}
        a1.cancel();
      });
    };
    // les deux cartes se croisent au centre → l'éclair frappe, puis chacune file à sa place
    Promise.all(moves.map(m => m.a1.finished)).then(strikeAndSettle, strikeAndSettle);
    // filets de sécurité : on ne laisse JAMAIS les cartes figées au centre
    setTimeout(strikeAndSettle, D * HIT + 600);
    setTimeout(() => cards.forEach(c => c.getAnimations().forEach(a => a.cancel())), D + 1800);
  }
  /* ---------- textes animés ---------- */
  const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEFX$%&";
  function decode(el, text, dur = 1100) {
    if (!el) return;
    if (reduce) { el.textContent = text; return; }
    const t0 = performance.now();
    let done = false;
    setTimeout(() => { done = true; el.textContent = text; }, dur + 400);   // filet de sécurité (onglet en arrière-plan…)
    const step = now => {
      if (done) return;
      const p = clamp((now - t0) / dur, 0, 1), n = Math.floor(p * text.length);
      let out = text.slice(0, n);
      for (let i = n; i < text.length; i++) out += text[i] === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
      el.textContent = out;
      if (p < 1) requestAnimationFrame(step); else el.textContent = text;
    };
    requestAnimationFrame(step);
  }

  /* ---------- séquence de bienvenue, puis les cartes ---------- */
  let seqToken = 0;
  async function welcome(landing) {
    const token = ++seqToken;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const hi = document.getElementById("welcome-hi"), last = document.getElementById("welcome-last");
    if (reduce) { entrance(landing); return; }
    // découpe "Bienvenue sur le portfolio de" en lettres qui apparaissent une à une
    if (!hi.querySelector(".ch")) {
      const txt = hi.textContent;
      hi.setAttribute("aria-label", txt);
      hi.textContent = "";
      [...txt].forEach((ch, i) => {
        const s = document.createElement("span");
        s.className = "ch"; s.textContent = ch; s.setAttribute("aria-hidden", "true");
        s.style.animationDelay = `${i * 28}ms`;
        hi.appendChild(s);
      });
    }
    landing.classList.add("js-anim");
    await sleep(250); if (token !== seqToken) return;
    landing.classList.add("s-hi");
    await sleep(1100); if (token !== seqToken) return;
    landing.classList.add("s-name");               // "Mlle" glisse + le nom se décode
    decode(last, last.dataset.text, 1000);
    await sleep(1050); if (token !== seqToken) return;
    landing.classList.add("s-first");              // le prénom se dessine de gauche à droite
    await sleep(800); if (token !== seqToken) return;
    landing.classList.add("s-tag");
    await sleep(1700); if (token !== seqToken) return;
    landing.classList.add("s-out");                // le message s'efface pour laisser la place…
    await sleep(1150); if (token !== seqToken) return;
    entrance(landing);                              // les deux cartes arrivent… et l'éclair
  }
  /* ---------- API ---------- */
  let inited = false;
  function init() {
    if (inited) return;
    inited = true;
    cv = document.getElementById("net-canvas");
    ctx = cv.getContext("2d");
    build();
    window.addEventListener("resize", () => { if (running) build(); });
    const land = document.getElementById("landing");
    land.addEventListener("pointermove", e => { const r = cv.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    land.addEventListener("pointerleave", () => { mouse.x = mouse.y = -1e4; });
    // raccourcis clavier 1 / 2
    window.addEventListener("keydown", e => {
      if (land.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "1") document.getElementById("choose-game").click();
      if (e.key === "2") document.getElementById("choose-read").click();
    });
  }

  return {
    start() {
      init();
      if (running) return;
      build();
      running = true; last = 0;
      if (reduce) { running = false; draw(0, 0); }
      else raf = requestAnimationFrame(loop);
      const land = document.getElementById("landing");
      if (!land.classList.contains("is-ready")) welcome(land);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
  };
})();
