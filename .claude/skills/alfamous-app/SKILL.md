---
name: alfamous-app
description: Standards de conception d'Alfamous1 (interface, code, méthode). À appliquer dans chaque conversation qui touche l'application - nouvel écran, champ, fenêtre, liste, bouton, correction, règle générale de l'auteur. Déjà chargé par CLAUDE.md.
---

# Alfamous1 : travailler en concepteur d'application

L'auteur n'a pas à répéter une règle déjà approuvée. Une décision prise pour un écran vaut pour toute l'application.
Git, publication, tests longs : `CLAUDE.md`. Quel composant réutiliser : [references/composants.md](references/composants.md),
**à lire avant de créer ou de modifier un élément d'interface**.

## 1. Avant de coder
0. **Vérifier que la demande concerne le chantier en cours.** Sinon, le dire **avant** de la traiter : « Cette demande sort du
   chantier « … » : ouvre une nouvelle conversation », avec un titre et un prompt court prêts à coller. Je ne la commence pas ici,
   sauf si l'auteur le demande quand même. Une précision, une correction ou une suite du chantier n'est pas un nouveau sujet ;
   en cas de doute, une seule question.
1. **Dire ce que j'ai compris**, en 2 à 5 lignes : le but, ce qui change à l'écran, ce qui ne change pas, la durée estimée.
   - Correction précise et réversible : je l'écris, puis je continue.
   - Nouvel écran, nouvelle fonction, suppression, données ou droits, demande à deux sens : **j'attends le « oui »**.
2. **Chercher ce qui est déjà décidé** : `grep` du sujet dans `docs/DECISIONS.md` et `docs/maquettes/`, sans tout lire. Si la
   demande contredit une décision, le dire et demander laquelle garder.
3. **Chercher ce qui existe déjà** dans le code, et nommer le composant réutilisé. En créer un nouveau se justifie en une phrase.
4. **Maquette d'abord** (`docs/maquettes/`, cliquable, téléphone et ordinateur, deux thèmes) pour un nouvel écran, un parcours
   de plusieurs étapes ou une page réorganisée. Pas pour un libellé, une couleur ou un bogue.
5. Une question à la fois, avec une recommandation. Ce qui se vérifie dans le code ne se demande pas.

## 2. Ne jamais appauvrir
- Un nouvel élément offre **au moins** ce qu'offre le meilleur élément du même genre dans l'application. La liste minimale
  par genre (recueil de texte, liste, fenêtre…) est dans `composants.md`.
- Si une capacité doit manquer (délai, technique), je le dis **avant** de coder. « Plus tard » dans une ampoule ne suffit pas.
- Une fonction qui marche n'est ni retirée ni réduite sans l'accord de l'auteur.

## 3. Règle générale de l'auteur : une fois pour toutes
Quand l'auteur dit « les popups », « les listes », « partout », ou corrige un défaut qui peut exister ailleurs :
1. **Inventaire** : chercher tous les cas dans le code, pas seulement celui qu'il a vu.
2. **Un seul point de vérité** : une classe commune, une variable ou un module. Jamais une liste de cas à compléter à la main.
3. **Tous les cas dans le même chantier**. Si c'est trop gros, donner la liste de ce qui reste et le faire accepter.
4. **Un test qui garde la règle** et échoue si un nouvel élément l'oublie (modèle : `tests/champs-16px.test.mjs`).
5. **L'inscrire** : `docs/DECISIONS.md`, et ici si elle vaut pour les écrans à venir.
6. **Rendre compte** : la liste des cas traités, et les exceptions avec leur raison.

## 4. Interface : la même partout
- **Page** : `<div class="titre">` avec `<h1>`, ampoule, résumé ; puis filtre, liste ou contenu. Inscrite dans `services.js`.
- **Toujours une sortie** : × en haut à droite de toute fenêtre, tout formulaire et toute surface temporaire, plus « Annuler »
  en bas d'un formulaire. Échap ferme. On retrouve l'écran précédent **dans son état** : position, filtre, saisie. S'il y a du
  texte non enregistré : brouillon gardé, ou confirmation.
- **Ampoule 💡** à côté de chaque objet que l'on découvre (page, section, champ, filtre, liste, groupe de boutons) : à quoi il
  sert, comment s'en servir, ce qui se passe après. Toujours l'ampoule commune, jamais un long texte à l'écran ni un `<details>`
  maison. Un bouton sans texte a en plus `title` et `aria-label`.
- **Thème inverse** pour **toute** surface temporaire (fenêtre, bulle, menu, suggestions, clavier, sélecteur) : sombre sur page
  claire, claire sur page sombre, y compris ses liens, messages et boutons. Une exception est décidée par l'auteur.
- **Boutons** : `btn`, `btn principal` (un seul par écran ou fenêtre), `danger-plein`, `lien-bouton`. Même action, même mot,
  même icône, même place. L'action destructive est à l'écart et confirmée.
- **Listes longues** : hauteur limitée et défilement dans le cadre, compteur « affichés / total », filtre, position retrouvée au retour.
- **Interface allégée** (décision de l'auteur, 29 déc. 2026) : **pas de phrase d'explication à l'écran** (elle va dans l'ampoule qui suit le titre), **titres courts**, **pas de compteur ni de bouton qui n'apporte rien** ; les nombres d'une ligne vont dans son ampoule. Vaut pour tout écran. ⚠ Elle contredit la ligne « Listes longues » ci-dessus (compteur « affichés / total ») : à trancher par l'auteur ; en attendant, un compteur n'est gardé que s'il aide vraiment (une liste qu'on filtre), jamais sur une table que l'on déplie.
- **Quatre états** pour tout ce qui charge : chargement, vide (avec quoi faire), erreur (avec « Réessayer »), succès. Jamais
  d'échec silencieux. Bouton désactivé pendant l'envoi. Une saisie n'est jamais perdue, même hors connexion.
- **Jamais** `alert`, `confirm` ni `prompt` du navigateur : `ouvrirFenetre`, `avis`, `direDans`.
- **Téléphone d'abord** : cibles de 44 px, champs de 16 px au moins, rien d'utile au seul survol, bouton principal visible avec
  le clavier ouvert. Vérifier à 390, 1024 et 1440 px.
- **Accessibilité** : contraste de 4,5 au moins, tout au clavier, focus visible, libellé sur chaque champ, `prefers-reduced-motion`.
- **Textes** : tutoiement, mots simples, pas de jargon ni de nom d'outil. Un message d'erreur dit quoi faire.
- **Arabe dans une ligne française** : une translittération est suivie du mot arabe entre parenthèses (« Ṣalāt (صلاة) ») ; l'arabe est isolé
  (`arabe-isole.js` ; pour un nom de thème, `themes-noms.js`). Dans un élément en flex, tout le libellé tient dans un seul `<span>` : un `<bdi>` enfant direct
  casse la ligne en colonnes. Attribut, `<option>`, ampoule : `isolerArabe`, jamais de balise. Le texte enregistré reste brut.
- **Tailles** : uniquement les variables de `src/css/echelle.css`, jamais de px : titres `--t1 --t2 --t3` (Amiri), textes `--x1` (lecture) `--x2` (boutons, listes, commentaires, ampoules) `--x3` (références, dates), `--champ`, arabe `--ar` (versets) `--mot` (titre) `--ar-phrase` ; signes `--ico`. Test : `tests/echelle.test.mjs`.
- **Versets** : arabe d'abord, français ensuite, dans un seul bloc. L'arabe est copié des données, jamais tapé.

## 5. Code modulaire
- **Un module, un rôle** : `x.js` (écran) et `x-outils.js` (calculs purs, testés sans navigateur). Viser 400 lignes au plus.
- **Deuxième usage = module commun** : on extrait, puis on fait utiliser le module par les deux écrans. Pas de copier-coller.
- **Fichiers déjà trop gros** (`app.css`, `livres.js`, `app.js`) : ne pas les grossir ; sortir la partie touchée si c'est sans risque,
  sinon le proposer à part.
- **CSS** : couleurs par variables seulement ; classes préfixées par l'écran ; **`grep` du nom avant de créer une classe**, et
  vérifier qu'une classe employée a bien une règle. Pas de nouveau `!important`.
- **Données** : tout texte saisi passe par `echapper` ou l'assainisseur ; écritures liées dans un même lot ; lectures bornées ;
  tout changement de structure va dans `docs/MODELE-DONNEES.md` et `docs/DROITS.md`.
- **Pas de nouvelle dépendance, ni de service payant,** sans accord. Chargement à la demande pour une nouvelle page.
- Corriger la **cause**, avec un test qui aurait attrapé le défaut. Hors du chantier : signaler, ne pas modifier.

## 6. Avant de dire « c'est fait »
- [ ] La demande, relue point par point, est couverte.
- [ ] Chaque nouvel élément suit `composants.md` ; aucune capacité perdue.
- [ ] × et retour, ampoule, thème inverse, liste qui défile, quatre états.
- [ ] Vu à l'écran : thèmes clair et sombre ; 390, 1024 et 1440 px. Sinon, dire ce qui n'a pas été vu.
- [ ] Les écrans qui partagent le code ou le CSS touché n'ont pas bougé.
- [ ] Tests ciblés passés. Pas d'essai de bout en bout sans accord.

Compte rendu court : ce qui a changé, ce qui a été réutilisé, ce qui n'est pas fait ou pas vérifié, où regarder.
Ne jamais écrire « vérifié » pour ce qui ne l'a pas été.

## 7. Économie
L'auteur paie à l'usage : `grep` ciblé plutôt que fichiers entiers, pas d'archives, navigateur seulement pour contrôler un écran,
pas de deuxième solution non demandée. L'économie ne justifie jamais de sauter les sections 1, 2 ou 6.
