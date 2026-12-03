/* =========================================================
   MINI-JEUX DE L'ENQUÊTE « OPÉRATION ZERO-DAY »
   MiniGames.run("logs" | "pcap" | "cipher" | "firewall") -> Promise<boolean>
   (true = réussi, false = abandonné). Interface HTML accessible au clavier.
   ========================================================= */
window.MiniGames = (() => {
  "use strict";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ---------- cadre commun ---------- */
  function frame({ tag, title, brief }) {
    const root = el("div", "mg");
    root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "mg-title");
    const box = el("div", "mg__box");
    const head = el("header", "mg__head");
    const titles = el("div");
    titles.append(el("p", "mg__tag", tag));
    const h = el("h2", "mg__title", title); h.id = "mg-title"; titles.append(h);
    const close = el("button", "mg__close", "✕"); close.type = "button"; close.setAttribute("aria-label", "Abandonner l'analyse (Échap)");
    head.append(titles, close);
    const body = el("div", "mg__body");
    const status = el("p", "mg__status"); status.setAttribute("aria-live", "polite");
    box.append(head, el("p", "mg__brief", brief), body, status);
    root.append(box);
    (document.getElementById("game") || document.body).append(root);
    requestAnimationFrame(() => root.classList.add("is-open"));
    return { root, box, body, status, close };
  }
  function shake(box) { box.classList.remove("is-wrong"); void box.offsetWidth; box.classList.add("is-wrong"); }
  async function win(f, text) {
    f.status.textContent = "";
    const stamp = el("div", "mg__stamp");
    stamp.append(el("span", "mg__stamp-ico", "✓"), el("strong", null, text));
    f.box.append(stamp);
    f.box.classList.add("is-won");
    await sleep(1300);
  }
  function teardown(f) {
    f.root.classList.remove("is-open");
    setTimeout(() => f.root.remove(), 260);
  }

  /* ---------- 1 & 2 : trouver la ligne suspecte (journaux, capture réseau) ---------- */
  const TABLES = {
    logs: {
      tag: "Analyse · Journal d'authentification", title: "Qui s'est connecté avec ton compte ?",
      brief: "Une seule de ces connexions n'est pas de toi. Repère-la (heure, adresse, lieu…) et clique dessus.",
      cols: ["Heure", "Compte", "Adresse IP", "Poste", "Résultat"],
      good: ["03:12", "audrey", "10.66.6.6", "Atelier · WS-07", "SUCCÈS"],
      rows: [
        ["08:47", "audrey", "10.0.1.24", "Bureau · PC-01", "SUCCÈS"], ["09:02", "audrey", "10.0.1.24", "Bureau · PC-01", "SUCCÈS"],
        ["12:30", "audrey", "10.0.1.24", "Bureau · PC-01", "SUCCÈS"], ["13:55", "audrey", "10.0.4.11", "Labo · LAB-02", "SUCCÈS"],
        ["17:20", "audrey", "10.0.1.24", "Bureau · PC-01", "DÉCONNEXION"], ["18:04", "audrey", "10.0.1.24", "Bureau · PC-01", "ÉCHEC (mdp)"],
        ["18:05", "audrey", "10.0.1.24", "Bureau · PC-01", "SUCCÈS"],
      ],
      wrong: ["Connexion normale, en journée, depuis ton poste habituel.", "Rien d'anormal ici. Cherche une heure… inhabituelle.", "Légitime. Regarde l'adresse IP et le poste utilisé."],
      done: "Connexion pirate identifiée",
    },
    pcap: {
      tag: "Analyse · Capture réseau (Wireshark)", title: "Où partent les données volées ?",
      brief: "Le poste piraté envoie un flux chiffré vers une machine du QG. Trouve le paquet suspect parmi le trafic.",
      cols: ["N°", "Source", "Destination", "Port", "Info"],
      good: ["1337", "10.66.6.6", "10.0.4.12 (Labo)", "4444", "TLS · données chiffrées · 48 Ko"],
      rows: [
        ["1331", "10.0.1.24", "1.1.1.1", "53", "DNS · requête audrey-hq.fr"], ["1332", "10.0.1.24", "142.250.75.14", "443", "HTTPS · navigation"],
        ["1333", "10.0.4.11", "10.0.0.2", "22", "SSH · session d'admin"], ["1334", "10.0.1.24", "10.0.0.5", "631", "IPP · impression"],
        ["1335", "10.0.4.12", "10.0.0.3", "123", "NTP · synchro horloge"], ["1336", "10.0.1.24", "140.82.121.4", "443", "HTTPS · GitHub"],
      ],
      wrong: ["Trafic web classique, rien à signaler.", "Service interne normal. Un port inhabituel ?", "Légitime. Le port 4444 est souvent utilisé par les reverse shells…"],
      done: "Flux malveillant repéré",
    },
  };
  function pickTable(id) {
    const d = TABLES[id];
    return new Promise(resolve => {
      const f = frame(d);
      const table = el("table", "mg__table");
      const thead = el("thead"), tr = el("tr");
      d.cols.forEach(c => tr.append(el("th", null, c)));
      thead.append(tr); table.append(thead);
      const tbody = el("tbody");
      const rows = shuffle([...d.rows.map(r => [r, false]), [d.good, true]]);
      // le tri par heure / numéro garde une lecture naturelle
      rows.sort((a, b) => String(a[0][0]).localeCompare(String(b[0][0]), "fr", { numeric: true }));
      let tries = 0, done = false;
      rows.forEach(([cells, ok]) => {
        const r = el("tr");
        cells.forEach((c, i) => { const td = el("td", null, c); if (i === 0) td.className = "mg__mono"; r.append(td); });
        r.tabIndex = 0; r.setAttribute("role", "button");
        const choose = async () => {
          if (done) return;
          if (ok) {
            done = true; r.classList.add("is-right");
            await win(f, d.done); teardown(f); resolve(true);
          } else {
            r.classList.add("is-bad"); shake(f.box);
            f.status.textContent = "✗ " + d.wrong[tries++ % d.wrong.length];
          }
        };
        r.addEventListener("click", choose);
        r.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(); } });
        tbody.append(r);
      });
      table.append(tbody);
      const wrap = el("div", "mg__scroll"); wrap.append(table);
      f.body.append(wrap);
      const quit = () => { if (done) return; done = true; teardown(f); resolve(false); };
      f.close.addEventListener("click", quit);
      f.root.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); quit(); } });
      setTimeout(() => tbody.querySelector("tr").focus(), 80);
    });
  }

  /* ---------- 3 : déchiffrer le message de SHADOW (code César) ---------- */
  function cipher() {
    const PLAIN = "MA TECHNIQUE EST DECRITE DANS VOTRE BIBLIOTHEQUE";
    const KEY = 7;
    const rot = (s, k) => s.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 65 + k + 26) % 26 + 65));
    const CIPHER = rot(PLAIN, KEY);
    return new Promise(resolve => {
      const f = frame({ tag: "Défi · Cryptographie", title: "Déchiffre le message de SHADOW",
        brief: "SHADOW a chiffré son message en décalant chaque lettre de l'alphabet (code César). Tourne la molette jusqu'à ce que le texte devienne lisible." });
      const cbox = el("div", "mg__cipher");
      cbox.append(el("p", "mg__label", "Message intercepté"), el("p", "mg__cipher-in", CIPHER));
      const dial = el("div", "mg__dial");
      const minus = el("button", "mg__dial-btn", "−"); minus.type = "button"; minus.setAttribute("aria-label", "Décalage −1");
      const plus = el("button", "mg__dial-btn", "+"); plus.type = "button"; plus.setAttribute("aria-label", "Décalage +1");
      const range = el("input", "mg__range"); range.type = "range"; range.min = "0"; range.max = "25"; range.value = "0";
      range.setAttribute("aria-label", "Décalage du code César");
      const shiftLbl = el("span", "mg__shift", "Décalage : 0");
      dial.append(minus, range, plus, shiftLbl);
      const out = el("p", "mg__cipher-out");
      const ok = el("button", "mg__cta", "Valider le déchiffrement"); ok.type = "button";
      cbox.append(dial, el("p", "mg__label", "Texte déchiffré"), out, ok);
      f.body.append(cbox);
      let done = false;
      const update = () => {
        const k = +range.value;
        shiftLbl.textContent = `Décalage : −${k}`;
        const txt = rot(CIPHER, -k);
        out.textContent = txt;
        out.classList.toggle("is-readable", txt === PLAIN);
      };
      const step = d => { range.value = String((+range.value + d + 26) % 26); update(); };
      minus.addEventListener("click", () => step(-1)); plus.addEventListener("click", () => step(1));
      range.addEventListener("input", update);
      ok.addEventListener("click", async () => {
        if (done) return;
        if (+range.value === KEY) { done = true; await win(f, "Message déchiffré"); teardown(f); resolve(true); }
        else { shake(f.box); f.status.textContent = "✗ Ce n'est pas encore lisible : continue à tourner la molette."; }
      });
      const quit = () => { if (done) return; done = true; teardown(f); resolve(false); };
      f.close.addEventListener("click", quit);
      f.root.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); quit(); } });
      update();
      setTimeout(() => range.focus(), 80);
    });
  }

  /* ---------- 4 : isoler le serveur (commande pare-feu, contre la montre) ---------- */
  function firewall() {
    return new Promise(resolve => {
      const f = frame({ tag: "Réponse à incident · Terminal root", title: "Isole le serveur compromis",
        brief: "SHADOW est toujours connecté. Choisis la commande qui bloque son adresse IP… avant qu'il n'efface les preuves !" });
      let done = false, timer = 0, ip = "10.66.6.6";
      const term = el("div", "mg__term");
      const bar = el("div", "mg__timer"); const fill = el("i"); bar.append(fill);
      const choices = el("div", "mg__choices");
      f.body.append(bar, term, choices);
      const line = (txt, cls) => { const p = el("p", cls || null, txt); term.append(p); term.scrollTop = term.scrollHeight; return p; };
      const round = () => {
        term.textContent = ""; choices.textContent = "";
        line("root@qg-srv-01:~# netstat -tn | grep ESTABLISHED", "mg__cmd");
        line("tcp   10.0.4.12:22     10.0.0.2:51122    ESTABLISHED  (admin)");
        line(`tcp   10.0.4.12:4444   ${ip}:31337   ESTABLISHED  inconnu`, "mg__alert");
        line("tcp   10.0.4.12:443    10.0.1.24:50433   ESTABLISHED  (audrey)");
        const opts = shuffle([
          { cmd: `iptables -A INPUT -s ${ip} -j DROP`, ok: true, out: `Règle ajoutée : tout le trafic de ${ip} est bloqué. Connexion coupée ✓` },
          { cmd: "rm -rf / --no-preserve-root", ok: false, out: "STOP ! Tu allais effacer tout le serveur… et les preuves avec." },
          { cmd: `ping -c 4 ${ip}`, ok: false, out: "64 bytes from " + ip + " … Le ping ne bloque rien : SHADOW est toujours là." },
          { cmd: "shutdown -h now", ok: false, out: "Éteindre le serveur détruirait la mémoire vive (et les traces de l'attaque)." },
        ]);
        opts.forEach(o => {
          const b = el("button", "mg__opt"); b.type = "button";
          b.append(el("span", "mg__prompt", "#"), el("code", null, o.cmd));
          b.addEventListener("click", async () => {
            if (done) return;
            line("root@qg-srv-01:~# " + o.cmd, "mg__cmd");
            if (o.ok) {
              done = true; clearInterval(timer); line(o.out, "mg__ok");
              await win(f, "Serveur isolé"); teardown(f); resolve(true);
            } else { shake(f.box); line(o.out, "mg__err"); f.status.textContent = "✗ Mauvaise commande. Il reste du temps !"; }
          });
          choices.append(b);
        });
        // compte à rebours : si le temps est écoulé, SHADOW change d'adresse et on recommence
        let left = 25;
        fill.style.transform = "scaleX(1)";
        clearInterval(timer);
        timer = setInterval(() => {
          left -= 0.1;
          fill.style.transform = `scaleX(${Math.max(0, left / 25)})`;
          bar.classList.toggle("is-low", left < 8);
          if (left <= 0 && !done) {
            clearInterval(timer);
            ip = `10.66.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 200) + 10}`;
            f.status.textContent = `Trop lent ! SHADOW a changé d'adresse (${ip}). Recommence.`;
            shake(f.box); setTimeout(round, 900);
          }
        }, 100);
        setTimeout(() => choices.querySelector("button").focus(), 60);
      };
      const quit = () => { if (done) return; done = true; clearInterval(timer); teardown(f); resolve(false); };
      f.close.addEventListener("click", quit);
      f.root.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); quit(); } });
      round();
    });
  }

  const GAMES = { logs: () => pickTable("logs"), pcap: () => pickTable("pcap"), cipher, firewall };
  let busy = false;
  return {
    async run(id) {
      if (busy || !GAMES[id]) return false;
      busy = true;
      try { return await GAMES[id](); } finally { busy = false; }
    },
  };
})();
