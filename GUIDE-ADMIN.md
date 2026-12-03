# 🛠️ Mettre en ligne le portfolio + l'admin

L'admin (`/admin`) fonctionne **en ligne** : tu te connectes avec ton compte GitHub,
tu modifies ou ajoutes du contenu (projets, certifications, writeups, images, PDF, CV),
tu cliques sur **Publier**, et le site se met à jour tout seul en ~30 secondes.

Tout est gratuit. Compte ~20 minutes la première fois.

---

## Étape 1 — Mettre le code sur GitHub

1. Crée un compte sur <https://github.com> (si ce n'est pas déjà fait).
2. Clique sur **+ → New repository**, nomme-le `portfolio`, laisse **Public** (ou Private), puis **Create repository**.
3. Sur la page du dépôt vide, clique sur **uploading an existing file**.
4. Glisse **tout le contenu** du dossier `PORTFOLIO` (les dossiers `admin`, `assets`, `content`, `css`, `js` et les fichiers) puis **Commit changes**.

> 💡 Le dossier vide `assets/uploads` ne sera pas envoyé, ce n'est pas grave : l'admin le crée au premier fichier chargé.

## Étape 2 — Indiquer ton dépôt à l'admin

Sur GitHub, ouvre `admin/config.yml`, clique sur le crayon ✏️ et remplace :

```yaml
repo: TON-PSEUDO-GITHUB/portfolio
```

par ton vrai pseudo GitHub (ex : `repo: audrey-sec/portfolio`). **Commit changes**.

## Étape 3 — Héberger sur Netlify

1. Va sur <https://app.netlify.com> → **Sign up with GitHub**.
2. **Add new site → Import an existing project → GitHub** → choisis `portfolio`.
3. Laisse **Build command vide**, **Publish directory** = `.` (ou vide) → **Deploy**.
4. Ton site est en ligne sur une adresse du type `https://xxxx.netlify.app`.
   Tu peux la renommer dans **Site configuration → Change site name** (ex : `audrey-cyber.netlify.app`).

## Étape 4 — Autoriser la connexion GitHub à l'admin

1. Sur GitHub : photo de profil → **Settings → Developer settings → OAuth Apps → New OAuth App**
   - **Application name** : `Portfolio admin`
   - **Homepage URL** : l'adresse de ton site Netlify
   - **Authorization callback URL** : `https://api.netlify.com/auth/done`
2. Clique sur **Register application**, puis **Generate a new client secret**.
   Garde la page ouverte (Client ID + Client secret).
3. Sur Netlify : ton site → **Site configuration → Access & security → OAuth → Install provider**
   → choisis **GitHub** et colle le *Client ID* et le *Client secret*.

## Étape 5 — Utiliser l'admin 🎉

Va sur **`https://ton-site.netlify.app/admin`** → **Se connecter avec GitHub**.

| Rubrique | Ce que tu peux faire |
|---|---|
| 👤 Profil, À propos & CV | Nom, accroche, texte, **photo**, **CV en PDF**, réseaux, stats, terminal |
| 🧠 Compétences | Ajouter / retirer des catégories et compétences |
| 🏅 Certifications | Ajouter une certif, son statut, **charger l'attestation (PDF/image)** |
| 🛠️ Projets | Ajouter un projet avec **capture d'écran**, liens GitHub / démo |
| 🚩 CTF | Plateformes, compétitions, niveaux par catégorie |
| 📝 Writeups | **Rédiger un writeup complet** (code, images) → il a sa propre page |

Chaque **Publier** = une sauvegarde sur GitHub → Netlify remet le site à jour automatiquement.

---

## 🔒 Sécurité

- Seuls les comptes GitHub qui ont **le droit d'écrire sur ton dépôt** peuvent modifier le site
  (donc toi uniquement). Un visiteur qui va sur `/admin` ne peut rien faire.
- Active la **double authentification (2FA)** sur ton compte GitHub : c'est la clé de ton admin.
- Ne partage jamais le *Client secret* OAuth.

## 💻 Prévisualiser sur ton PC

Le site lit ses contenus dans `content/*.json`, il ne s'ouvre donc plus en double-cliquant sur `index.html`.
Clic droit sur **`serve.ps1` → Exécuter avec PowerShell**, puis va sur <http://localhost:8080>.

Si Windows bloque le script, ouvre PowerShell dans le dossier et tape :

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

> L'admin, lui, ne fonctionne qu'en ligne (étapes 1 à 4).
