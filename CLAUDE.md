# Portfolio d'Audrey — consignes pour Claude

- **Toujours répondre en français.**
- Au début de chaque séance, lancer le serveur local en arrière-plan pour que je voie les changements au fur et à mesure :
  - Windows : `powershell -ExecutionPolicy Bypass -File serve.ps1` → http://localhost:8080
  - Mac / Linux : `python3 -m http.server 8080`
  - Puis me dire de rafraîchir (F5) après chaque modification.

## Le projet
- Site statique (HTML / CSS / JS sans framework ni build), publié sur GitHub Pages : `audy04/audy04.github.io`, branche `main`.
- Politique CSP stricte : pas de script inline, pas d'import map inline (les imports de `vendor/three` sont patchés en chemins relatifs).
- Le contenu est dans `content/*.json` (modifiable aussi via l'admin Decap CMS dans `admin/`, qui fait des commits sur `main`).
- `vendor/` contient des bibliothèques tierces (Three.js, marked, DOMPurify) : ne pas les modifier.

## Direction du design
- Le portfolio est un **jeu 3D** (Three.js) : un QG avec une enquête de cybersécurité, des mini-jeux, et un **mode lecture** classique.
- Personnages **réalistes** (modèles humains type Mixamo, `assets/characters/*.glb` + animations `assets/animations/*.fbx`). Les PNJ doivent être des humains.
- Améliorer le réalisme via les assets (modèles, textures), pas en dessinant des humains en code.
- Mode jour / nuit = thème clair / sombre.

## Travailler depuis plusieurs machines
- Avant de commencer : `git pull`. En finissant : `git add -A`, `git commit`, `git push`.
- L'admin Decap CMS commite directement sur GitHub : toujours `git pull` avant de modifier `content/`.
