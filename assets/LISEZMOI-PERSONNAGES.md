# Personnages 3D réalistes (Mixamo)

Le jeu affiche des **mannequins provisoires** tant que les vrais personnages ne sont pas là.
Dès qu'un fichier ci-dessous est présent, il remplace automatiquement le mannequin (rien à coder).

Mixamo est gratuit (compte Adobe gratuit) et ses personnages/animations peuvent être utilisés
dans tes projets, y compris ce site : https://www.mixamo.com

---

## 1. Les personnages → dossier `assets/characters/`

Onglet **Characters** de Mixamo : choisis un personnage réaliste pour chaque rôle
(tape par exemple « casual », « business » ou « security » dans la recherche).

| Rôle dans le jeu            | Nom du fichier à enregistrer | Idée de personnage                    |
|-----------------------------|------------------------------|---------------------------------------|
| **Toi** (le personnage joué) | `audrey.fbx`                 | une jeune femme en tenue décontractée |
| Agent de sécurité (le hall)  | `garde.fbx`                  | un homme en uniforme / tenue sombre   |
| Collègue (assis au Labo)     | `collegue.fbx`               | une personne en sweat / tenue casual  |
| Orga du CTF (l'Arène)        | `orga.fbx`                   | une personne en t-shirt               |
| Jardinier (le jardin)        | `jardinier.fbx`              | un homme plus âgé, tenue de travail   |
| Visiteuse (le hall)          | `recruteuse.fbx`             | une femme en tenue de bureau          |

**Réglages de téléchargement** (bouton *Download*, sans choisir d'animation) :
- Format : **FBX Binary (.fbx)**
- Pose : **T-pose**

---

## 2. Les animations → dossier `assets/animations/`

Onglet **Animations**. Avec n'importe quel personnage sélectionné, cherche l'animation puis télécharge-la.
Elles sont partagées par tous les personnages.

| Animation Mixamo (recherche) | Nom du fichier à enregistrer | Utilisée pour                    |
|------------------------------|------------------------------|----------------------------------|
| « Breathing Idle »           | `idle.fbx`                   | quand on ne bouge pas            |
| « Walking »                  | `walk.fbx`                   | la marche                        |
| « Typing »                   | `typing.fbx`                 | le collègue assis au clavier     |
| « Talking »                  | `talk.fbx`                   | quand un personnage parle        |
| « Waving »                   | `wave.fbx`                   | ta célébration quand tu gagnes un flag |

**Réglages de téléchargement des animations** :
- Format : **FBX Binary (.fbx)**
- Skin : **Without Skin** (fichier beaucoup plus léger)
- Frames per second : **30**
- Pour « Walking » : coche **In Place** avant de télécharger (sinon le personnage « glisse »)

---

## 3. Vérifier

Relance la page (Ctrl+F5). Dans la console du navigateur (F12), un message indique combien
de personnages réalistes ont été chargés.

Conseils :
- Chaque personnage pèse en général 5 à 20 Mo : avec 6 personnages le site devient lourd.
  Tu peux n'en mettre que quelques-uns (par exemple seulement `audrey.fbx`) : les autres restent des mannequins.
- Tu peux aussi importer ton propre modèle 3D dans Mixamo (bouton *Upload character*) pour
  qu'il soit « riggé » automatiquement, puis le télécharger de la même façon.
