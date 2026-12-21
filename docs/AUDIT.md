# Audit complet d'Alfamous1 (déc. 2026)

Chantier `audit/complet`, ouvert le 13 déc. 2026. Cinq passes : (1) sécurité et droits, (2) parcours par niveau dans
les émulateurs, (3) code, (4) vitesse et coûts, (5) ergonomie. Ce document **constate** ; les corrections viendront
ensuite, par lots, chacun avec sa PR (section « Lots de correction proposés » à la fin).

Gravité : **G1** bloquant ou faille (données exposées, action impossible) · **G2** important (droit mal réglé, perte
possible, coût) · **G3** à améliorer · **G4** remarque.

---

## 0. Bug signalé : l'admin ne peut pas supprimer un témoignage anonyme — G1, cause confirmée

Boîte de dépôt, 13 déc. 2026, 20 h 14 : « Action refusée : vos droits ne le permettent pas ».

- **Cause** : la règle n'est pas en tort pour la suppression (l'admin, niveau 3, peut effacer le témoignage, ses
  `versions/` et ses `prive/`). C'est la **lecture préalable** qui échoue. Pour remplir son lot, le client liste toute la
  sous-collection `temoignages/{id}/prive` ([temoignages.js:191](../src/js/temoignages.js#L191)). La règle de lecture de
  `prive/{doc}` dépend du nom du document (`doc == 'auteur' …` / `doc == 'texte' …`, firestore.rules l. 682). Firestore
  ne peut pas la prouver pour une **requête de liste**, et il refuse toute la requête.
- **Portée** : ce n'est pas propre à l'anonymat. « Supprimer définitivement » échoue pour l'admin sur **tout**
  témoignage, signé ou anonyme, importé ou non : la liste est refusée même si `prive/` est vide. Le cas anonyme est
  simplement celui que l'auteur a rencontré. Le « Retirer mon témoignage » de l'auteur n'est pas touché : il désigne
  déjà `prive/auteur` par son nom.
- **Preuve** (émulateur, test jetable) : « admin : lister prive/ » → refusé ; « admin : lot qui désigne
  `prive/auteur`, `prive/texte` et le témoignage » → accepté.
- **Correction proposée** (lot A) : comme pour le retrait par l'auteur, désigner `prive/auteur` et `prive/texte` un
  par un (supprimer un document absent est permis), et ajouter le test de règles « l'admin supprime un témoignage
  anonyme comme le client ».
- **Leçon pour toute l'application** : les tests de règles écrivent leurs propres lots et ne rejouent pas les requêtes
  du client. J'ai donc comparé **toutes** les lectures en liste du client avec leurs règles (passe 1, § 1.1).

---

## Passe 1 — Sécurité et droits

Ce qui a été lu : `firestore.rules` (1 622 lignes, toutes les collections), `storage.rules`, `firebase.json`,
`stockage-cors.json`, Cloud Functions (`functions/index.js`, `suppression.js`, `clics-outils.js`,
`membres-outils.js`), 75 requêtes de liste du client, assainissement HTML (DOMPurify).

### 1.1 Requêtes de liste du client confrontées aux règles

| Requête | Règle | Verdict |
| --- | --- | --- |
| `temoignages/{id}/prive` (admin) | dépend de `doc` | **Refusée : bug § 0** |
| `commentaires/…/prive`, `interpretations/…/prive`, `notes/…/prive`, `messages/…/prive` | `niveau() >= 2` | OK |
| `articles/{id}/atelier` et `versions` (admin) | `proprioArticle` inclut niveau 3 | OK |
| `notes/{id}/versions`, `prive`, `signalements` (admin) | niveau ≥ 2 ; erreurs avalées par `.catch` | OK, mais voir 1.5 |
| `messages/{id}/auteurMessage` (admin) | `uid == moi() \|\| niveau() >= 3` | OK |
| `biblio` (`statut in`), `messages` (`a <= n`), `articles` (`auteurUid ==`) | filtres alignés sur la règle | OK |

Seule la règle des témoignages utilise un test sur le nom du document dans une lecture : le bug ne se répète pas
ailleurs.

### 1.2 Constats

| N° | Gravité | Constat | Où |
| --- | --- | --- | --- |
| S1 | G1 | Bug § 0 (suppression admin d'un témoignage). | temoignages.js:191 |
| S2 | G2 | **La suppression de compte oublie les livres de travail** : `livresTravail/{uid}_n` (chapitres, versions, remarques) et les fichiers Storage `livres/{uid}/…` restent après « Supprimer mon compte ». C'est contraire à la décision « tout ce qui est privé est effacé ». Personne ne peut plus les lire (la règle exige le titulaire), mais les données restent. | functions/suppression.js |
| S3 | G2 | **Aucun en-tête de sécurité** sur l'hébergement : ni `Content-Security-Policy`, ni `X-Frame-Options` / `frame-ancestors` (l'application peut être affichée dans un cadre d'un autre site : piège à clics), ni `X-Content-Type-Options: nosniff`, ni `Referrer-Policy`. | firebase.json |
| S4 | G3 | **Envois Storage sans lien avec un contenu** : un membre vérifié peut déposer autant d'images (5 Mo) et de pièces jointes (10 Mo) qu'il veut dans `notes/{son uid}/{n'importe quoi}/…`, et d'images dans `livres/{uid}/{livre}/images/`. Le nombre n'est pas limité : risque de coût, pas de fuite. | storage.rules |
| S5 | G3 | **Liste noire de types de pièces jointes contournable** : `contentType.matches('(text/html\|…)')` exige une correspondance totale ; `text/html; charset=utf-8` ou `application/xml` passent. Le domaine de Storage est distinct de l'application (pas d'accès à la session), le risque reste faible. Une liste blanche (pdf, docx, images, audio) est plus sûre. | storage.rules, notes fichiers |
| S6 | G3 | **Pas d'App Check** : `clics` et `palmares` sont ouverts aux visiteurs (décision de l'auteur). N'importe quel script peut gonfler les compteurs et créer des documents `compteurs/recherche-…` sans limite (limités par appel, pas dans le temps). | functions/index.js |
| S7 | G3 | **Images d'un article privé lisibles par tous** (`articles/{id}/images` : `read: if true`) : qui connaît l'adresse voit les images d'un brouillon. Les adresses sont difficiles à deviner. | storage.rules |
| S8 | G3 | **Export « Notes et articles » avant suppression du compte** : les témoignages **anonymes** du membre n'y figurent pas (requête `auteurUid == uid`, alors que l'auteur réel est dans `prive/auteur`). La suppression, elle, les trouve. | mes-donnees.js:77 |
| S9 | G4 | Documents privés aux champs non bornés : `historiques.recherches` (50 éléments, longueur libre, aussi pour un courriel non vérifié), `recitationsPerso.appareils` (20 entrées, contenu libre), `notifications/{uid}/appareils` (nombre libre). Coût seulement, pour son propre compte. | firestore.rules |
| S10 | G4 | `membres` (admins) : 4 requêtes de comptage par inscrit à chaque ouverture de l'onglet. Correct aujourd'hui, à surveiller (passe 4). | functions/index.js:38 |

### 1.3 Ce qui est sain (vérifié)

- Fermeture par défaut (`/{document=**}` et `/{allPaths=**}` à `false`) ; chaque collection est ouverte de façon explicite.
- Le niveau et le nom viennent du **jeton** (revendications posées par le serveur), jamais du formulaire ; un
  courriel non vérifié = niveau 0 ; un compte bloqué = niveau 0, sessions révoquées.
- Anonymat des témoignages et messages : le document public ne porte ni compte ni nom ; `prive/auteur` lu par le seul
  auteur et l'admin ; les modérateurs ne voient pas qui se cache derrière « Anonyme ».
- Historique (`versions/{n}`) écrit dans le même lot que la modification, avec vérification `existsAfter`.
- Limite de fréquence (20 publications par heure) imposée par les règles, pas par le client.
- Fonctions admin (`membres`, `changerNiveau`, `changerEveryayah`) : niveau 3 et courriel vérifié exigés, pas de
  changement de son propre niveau ; `supprimerCompte` exige une connexion de moins de 10 minutes et refuse un admin.
- HTML riche (articles, notes) passé par DOMPurify (`articles-assainir.js`, testé) ; textes simples échappés.
- Livres de travail strictement privés (identifiant `uid_1..3`, admins compris).
- CORS Storage limité aux cinq origines de l'application, en lecture seule.

### Point d'étape — passe 1

- Tests de base au départ de l'audit (13 déc., `main` f3655bb) : `npm test` 454/454, `npm run test:regles` 174/174.
- Bilan : **1 G1** (bug § 0), **2 G2** (livres oubliés à la suppression du compte, en-têtes de sécurité absents),
  5 G3, 2 G4. Pas de fuite de données trouvée dans les règles Firestore. Le défaut de fond vient des tests : ils ne
  rejouent pas les requêtes exactes du client. La passe 2 comble ce manque par un parcours réel.

---

## Passe 2 — Parcours par niveau dans les émulateurs

Ce qui a été fait : six scénarios ajoutés aux essais de bout en bout (Chrome sans fenêtre, 420 px, émulateurs neufs
peuplés par `npm run emulateurs:peupler`, vraies Cloud Functions) :

- `audit-pages-visiteur`, `-non-verifie`, `-membre`, `-modo`, `-admin` : chaque compte ouvre **30 pages**
  (recherche, Tafsir, Lexique, Sons, Apprendre, Notes, Forum, deux fils, Articles, un article publié, un brouillon,
  Témoignages, les deux témoignages, Biblio, À valider, Contact, Notifications, Membres, Mon compte, Mes données,
  À propos, Aide, FAQ, Statistiques). Les messages d'erreur affichés sont relevés, avec une capture par page.
- `audit-actions` : le modérateur masque puis démasque un témoignage ; l'admin supprime, par la voie de
  l'application, deux témoignages (anonyme et signé), un fil avec réponses, une note privée d'un membre, un article
  publié et un brouillon d'un autre, deux fiches Biblio. Les données d'essai sont remises en place à la fin.
- Lancement : `npm run test:e2e -- audit-` (exclus de la suite complète, environ 5 min) ; constats dans `.e2e-captures/audit-constats.txt`. Les refus connus sont
  relevés comme constats sans faire échouer la suite : ces scénarios restent utiles après les corrections.

Résultats (150 pages ouvertes, 5 niveaux) : **aucune erreur JS** sur les pages ; aucun refus de droits inattendu
en lecture ; chaque page réservée dit pourquoi (« Réservé aux admins », « Vous n'êtes pas connecté » + bouton).

| N° | Gravité | Constat | Où |
| --- | --- | --- | --- |
| P1 | G1 | **Bug § 0 reproduit par l'interface** : « Supprimer définitivement » d'un témoignage par l'admin → « Action refusée : vos droits ne le permettent pas », pour le témoignage **anonyme et pour le signé**. | temoignages.js:191 |
| P2 | G2 | **La fenêtre commune (`#fenetre`) reste ouverte quand on change de page.** Chez le membre, la fenêtre « Enregistrer ma voix » ouverte depuis `#/voix` est encore affichée sur les pages suivantes, jusqu'à Statistiques. Le routeur ne la ferme pas, alors que les aides (`aides.js`) et le clavier se ferment au changement d'adresse. Sur téléphone, avec ← ou le geste retour, on garde une fenêtre d'une autre page. | app.js (router), compte.js (`ouvrirFenetre`) |
| P3 | G2 | **Erreur JS dans la fenêtre de confirmation** (1er passage de `audit-actions`) : `TypeError: Cannot set properties of null (setting 'textContent')`. Le message d'échec n'avait plus où s'afficher, et l'admin est resté sur la page sans explication. Cause probable : le contenu de `#fenetre` a changé entre le clic et la réponse du serveur (voir P2) ; `f.querySelector('.form-msg')` ne trouve plus rien. Ce gabarit (`f.querySelector('.form-msg').textContent = …` dans un `catch`) se répète dans plusieurs modules. | temoignages.js:196 ; même gabarit 26 fois dans 11 modules |
| P4 | G3 | **Fils sans `attente` invisibles des visiteurs** (C3) : dans les données d'essai, le visiteur et le compte non vérifié voient « Fil introuvable » et « 0 fil » au Forum. Vérifier en production que `migrer:attente` a bien été lancé (essai et prod) ; corriger `peupler-emulateurs.mjs`. | firestore.rules l. 1369 |
| P5 | G4 | Suppressions par l'admin réussies : fil avec réponses, note privée d'un membre, article publié et brouillon d'un autre, fiches Biblio publiée et refusée. Le panneau Contexte d'une note (`atelier/`) n'est pas lisible par l'admin, mais il est bien désigné par son nom et effacé. | — |

Non couvert par ce parcours (à ajouter si utile) : suppression d'un message Contact par l'admin, d'un commentaire
du lexique et d'une interprétation (fonctions non exportées) ; retrait par l'auteur (déjà couvert par les tests de
règles et `contributions.e2e.mjs`) ; Livres (scénarios `livres-*` existants).

### Point d'étape — passe 2

1 G1 (le bug, reproduit), 2 G2 (fenêtre qui survit au changement de page, erreur JS dans la fenêtre de confirmation),
1 G3, 1 G4. Lecture : rien d'anormal à aucun niveau.

---

## Passe 3 — Code

Ce qui a été mesuré : 110 modules (`src/js`, 23 611 lignes), 10 fichiers de Cloud Functions (1 327 lignes),
65 fichiers de tests unitaires, 20 de règles, 60 scénarios de bout en bout ; `npm audit` (application et fonctions).

| N° | Gravité | Constat | Où |
| --- | --- | --- | --- |
| C1 | G2 | **Suppressions en cascade écrites six fois côté navigateur** (témoignages, commentaires, interprétations, notes, articles, Biblio, messages), chacune à sa façon. Trois risques : (a) une lecture de sous-collection refusée fait tout échouer (bug § 0) ou est avalée par `.catch` et laisse des orphelins (notes) ; (b) un lot Firestore est limité à **500 écritures** : un fil avec beaucoup de réponses (chacune avec versions, `prive`, signalements) peut dépasser la limite et ne plus pouvoir être supprimé ; (c) chaque nouvelle sous-collection doit être ajoutée à la main partout. Proposition : une seule fonction serveur « supprimer un contenu » réservée aux admins (`recursiveDelete`, comme `suppression.js`), ou au minimum une fonction commune côté client qui découpe en lots de 500. | temoignages.js, notes.js, articles.js, biblio.js, commentaires.js, interpretations.js, contact.js |
| C2 | G2 | **Les tests ne rejouent pas les requêtes du client** : les tests de règles écrivent leurs propres lots ; les scénarios e2e de suppression ne couvraient pas l'admin sur un témoignage. C'est ce qui a laissé passer le bug § 0. Proposition : pour chaque action d'admin ou de modérateur, un test de règles qui fait **exactement** les lectures et écritures du client (fonction partagée entre le module et le test quand c'est possible). | tests/regles |
| C3 | G3 | **Règle des fils incohérente sur `attente`** : la lecture d'un fil exige `resource.data.attente == false`, sans valeur par défaut, alors que son historique et ses réponses utilisent `get('attente', false)`. Un fil publié sans le champ `attente` disparaît pour les visiteurs. C'est le cas des fils des données d'essai (`peupler-emulateurs.mjs` n'a pas été mis à jour au chantier #117), et ce serait le cas en production si `migrer:attente` n'avait pas été lancé (à vérifier). | firestore.rules l. 1369, scripts/peupler-emulateurs.mjs |
| C4 | G3 | **158 erreurs avalées** (`catch {}`, `.catch(() => null)`…). Beaucoup sont voulues (au mieux, hors ligne) ; certaines cachent des échecs réels : sous-collections des notes (orphelins), fichiers d'articles. À revoir au cas par cas : garder le silence pour l'accessoire, avertir pour les suppressions. | src/js |
| C5 | G3 | **Modules longs et lignes très longues** : `livres.js` 1 228 lignes, `app.js` 1 206, `notes.js` 986 ; 426 lignes de plus de 200 caractères (gabarits HTML sur une ligne). Lecture et relecture des diffs plus difficiles. À découper au fil des chantiers, pas en un grand ménage. | src/js |
| C6 | G3 | **Modules sans test unitaire** dont la logique le mériterait : `contact.js` (626 lignes : messagerie, file « À valider », suppression admin), `compte.js`, `listes.js`, `validation.js`, `traductions.js`. Les parties pures pourraient passer dans des `*-outils.js` testés, comme ailleurs. | src/js |
| C7 | G4 | Les Cloud Functions déclarent `node 22` ; l'émulateur tourne avec node 24 (avertissement à chaque lancement). Sans effet en production, à aligner un jour. | functions/package.json |

Sain : `npm audit` sans vulnérabilité (application et fonctions) ; HTML riche assaini par un seul module testé ;
séparation `*-outils.js` (fonctions pures testées) / module d'interface bien suivie ; commentaires en français
précis et datés ; secrets absents du dépôt (`src/config` exclu de `dist/`).

### Point d'étape — passe 3

2 G2 (cascades de suppression, tests qui ne rejouent pas le client), 4 G3, 1 G4. Le code est soigné et
cohérent ; le risque principal est structurel (suppressions côté navigateur), pas de qualité ligne à ligne.

---

## Passe 4 — Vitesse et coûts

Ce qui a été mesuré : graphe des modules au démarrage, contenu de `dist/` et du précache du service worker,
lectures de collections entières (navigateur et Cloud Functions). Les volumes réels de production n'ont pas été lus
(pas d'accès aux données de production pendant l'audit) : les coûts sont donnés en ordre de grandeur.

| N° | Gravité | Constat | Où |
| --- | --- | --- | --- |
| V1 | G2 | **97 des 110 modules chargés au démarrage** (1,18 Mo de JavaScript non minifié, ~300 Ko compressé), alors que seules la lecture et la recherche sont utiles à l'ouverture. Livres, éditeur riche, Contact, Biblio, Membres, Apprendre… sont importés statiquement par `app.js` (3 `import()` dynamiques seulement). Sur iPhone (chantier #85), c'est le premier poste de lenteur au premier lancement et après chaque mise en ligne (nouvelle version = tout retélécharger). Proposition : `import()` à la demande par onglet, et minification à la construction. | app.js, scripts/construire.mjs |
| V2 | G3 | **Collections lues en entier dans le navigateur** : `interpretations` (toutes, une fois par session, pour la recherche dans les interprétations), `commentaires` du lexique (toutes), `profils` (tous, pour les mentions « @ »), `interpretes`. Chaque lecture coûte un document lu par document. Avec 1 000 interprétations et 100 visites par jour, cela fait 100 000 lectures par jour, au-delà du palier gratuit (50 000). Aujourd'hui petit ; à surveiller avec la croissance. Proposition : document résumé tenu par une Cloud Function (un seul document lu), ou cache local avec `getDocsFromCache` puis mise à jour. | interpretations.js:285, lexique.js:42, mentions.js:26, app.js:1079 |
| V3 | G3 | **59 lectures forcées au serveur** (`getDocsFromServer` / `getDocFromServer`) : la copie locale Firestore (`persistentLocalCache`) ne sert qu'en panne. Chaque visite d'une page relit tout. Choix délibéré (fraîcheur, chantier Robustesse) ; on peut le garder pour les pages vivantes (Contact, À valider) et lire le cache d'abord pour les contenus stables (articles, témoignages, Biblio). | src/js |
| V4 | G3 | **Cloud Functions de notification** : à chaque écriture dans commentaires, interprétations, notes, messages, témoignages, articles et profils, la fonction relit **tous les profils** (gardés 5 min par instance, perdus à chaque démarrage à froid). Le coût croît comme membres × écritures. `nomsMembres` (déjà tenu à jour) ou un document « annuaire » unique ferait la même chose en une lecture. | functions/notifs.js:32 |
| V5 | G3 | **Onglet Membres** (`membres`) : 4 requêtes de comptage par inscrit à chaque ouverture ; **suppression de compte** : lecture intégrale de 9 collections et une lecture de `prive/auteur` par témoignage. Acceptable à l'échelle actuelle (dit dans le code) ; seuil à surveiller vers quelques milliers de documents. | functions/index.js:38, functions/suppression.js |
| V6 | G4 | Icônes : `icone-512.png` 460 Ko et `icone-maskable-512.png` 290 Ko dans le précache (3,7 Mo au total, dont 1 Mo de SDK Firebase). Une compression PNG les ramène à ~50 Ko chacune. | src/img |
| V7 | G4 | Polices Google (Amiri, Source Sans 3, Noto Sans Tifinagh) chargées depuis `fonts.googleapis.com` : une requête vers Google à chaque premier chargement (vie privée, loi 25) et une dépendance externe. Amiri est déjà dans `src/polices` pour l'export ; les trois pourraient y être servies. | index.html |

Sain : données coraniques servies en fichiers statiques avec cache d'un jour et adresses versionnées
(`?d=…`) ; précache du service worker limité à l'application (pas aux 25 Mo de données) ; `maxInstances: 2` sur les
fonctions (plafonne les coûts) ; ménage quotidien des notifications et annonces.

### Point d'étape — passe 4

1 G2 (chargement initial), 4 G3, 2 G4. Pas de dérive de coût aujourd'hui ; trois lectures intégrales (V2, V4)
deviendront les premiers postes de coût quand la communauté grandira.

---

## Passe 5 — Ergonomie

Ce qui a été regardé : les 60 captures des parcours visiteur et membre (420 px, thème sombre), `index.html`, le menu
et les règles déjà décidées (mémoire du projet : toujours une sortie, flèches ← → générales, ampoule plutôt que
descriptif). Ce sont des constats d'usage, à trancher par l'auteur : plusieurs touchent des choix déjà faits.

| N° | Gravité | Constat | Où |
| --- | --- | --- | --- |
| E1 | G2 | **Fenêtre qui survit au changement de page** (P2) : c'est d'abord un défaut d'usage. On croit être sur la page Statistiques, alors qu'on voit l'enregistreur de voix. | app.js |
| E2 | G3 | **Forum et Contact rangés sous « Aide »**, Témoignages, Articles et Notes sous « Biblio » : un nouveau venu cherche le Forum ou Contact dans un onglet à eux. La pastille de messages non lus (« 3 ») est sur « Aide », ce qui ne dit pas qu'il s'agit de messages. Choix du chantier #100, à reconsidérer à la lumière des contributions des membres (#117), qui rendent Forum et Contact plus vivants. | menu (app.js, notes.js) |
| E3 | G3 | **« ME » et « MC »** sous le champ de recherche : sur téléphone, le `title` (survol) n'existe pas ; rien ne dit ce que veulent dire ces deux lettres. Une ampoule (règle du 6 déc.) ou les libellés « Mot entier » / « Contigus » lèveraient le doute. | index.html l. 69-70 |
| E4 | G3 | **« No Comment »** : première valeur du choix d'interprétation, en anglais, dans une interface française. « Aucune » ou « Sans interprétation » serait plus clair. | index.html |
| E5 | G3 | **`<main aria-live="polite">`** : un lecteur d'écran relit toute la page à chaque changement d'onglet et à chaque mise à jour partielle. Une annonce courte du titre de la page (région dédiée) est l'usage habituel. | index.html |
| E6 | G3 | **Pages réservées vides** : « Réservé aux admins. » (Membres) et « Vous n'êtes pas connecté » (Mon compte) laissent un grand vide. Le message est juste et a sa sortie (bouton, flèches). Un mot d'explication ou un lien utile (vers l'accueil, vers Créer un compte) remplirait mieux la page. | membres.js, moi.js |
| E7 | G4 | **Accueil sur téléphone** : le bandeau « Installer Alfamous » et les exemples passent avant les statistiques ; les 30 lettres de filtre occupent un écran entier avant le tableau. Rien de bloquant. | accueil |
| E8 | G4 | Le compteur de vues (👁 2) d'un témoignage d'essai compte les passages des scénarios : normal, mais les compteurs de l'essai mêlent essais et vraies visites. | — |

Sain : chaque page a sa sortie (flèches ← → en en-tête et en pied de page, bouton Se connecter), chaque refus dit
pourquoi, la lecture d'un verset est nette (arabe en grand, actions groupées sur une ligne), le thème sombre est
lisible et contrasté, les champs gardent 16 px (pas de zoom forcé sur iPhone, test `champs-16px`).

### Point d'étape — passe 5

1 G2 (fenêtre persistante, déjà comptée en P2), 5 G3, 2 G4. L'application est cohérente et sobre ; les gains
viennent surtout du rangement du menu (E2) et de libellés plus explicites (E3, E4).

---

## Synthèse

| Gravité | Nombre | Constats |
| --- | --- | --- |
| G1 | 1 | § 0 = S1 = P1 (suppression d'un témoignage par l'admin) |
| G2 | 7 | S2 livres oubliés à la suppression du compte · S3 en-têtes de sécurité · C1 cascades de suppression · C2 tests qui ne rejouent pas le client · P2/E1 fenêtre persistante · P3 message d'erreur perdu · V1 chargement initial |
| G3 | 18 | S4-S8, C3-C6 (C3 = P4), V2-V5, E2-E6 |
| G4 | 8 | S9, S10, C7, P5, V6, V7, E7, E8 |

## Lots de correction proposés

Un lot = une branche, une PR, essai puis production (règles du dépôt). Ordre conseillé : du plus urgent au plus long.

| Lot | Contenu | Constats | Durée estimée |
| --- | --- | --- | --- |
| A | **Suppressions sûres** : témoignage par l'admin (désigner `prive/auteur` et `prive/texte`) ; tests de règles qui rejouent les lots du client pour chaque suppression d'admin ; `f.querySelector('.form-msg')` protégé (message dans un avis si la fenêtre a changé). | S1, C2, P3 | 1 h 30 |
| B | **Fenêtre fermée au changement de page** (routeur), sauf fenêtre qui le demande. | P2, E1 | 45 min |
| C | **Fils et `attente`** : règle avec `get('attente', false)` comme l'historique ; `peupler-emulateurs.mjs` à jour ; vérifier que `migrer:attente` a été lancé sur l'essai et la production. | C3, P4 | 45 min |
| D | **Suppression du compte complète** : livres de travail (et sous-collections) et dossier Storage `livres/{uid}/` ; export qui inclut les témoignages anonymes. | S2, S8 | 1 h |
| E | **En-têtes de sécurité** (`firebase.json`) : `X-Frame-Options`/`frame-ancestors`, `nosniff`, `Referrer-Policy`, puis une CSP d'abord en mode « rapport seulement » sur l'essai. | S3 | 1 h 30 (CSP comprise) |
| F | **Storage** : liste blanche des types de pièces jointes, envoi rattaché à une note existante de son auteur. | S4, S5 | 1 h |
| G | **Suppression en cascade côté serveur** : fonction admin unique (`recursiveDelete`), utilisée par les sept modules. | C1, C4 (partie suppressions) | 3 h |
| H | **Démarrage plus léger** : `import()` à la demande par onglet, minification à la construction, icônes compressées, polices servies par l'application. | V1, V6, V7 | 3 à 4 h |
| I | **Lectures intégrales** : annuaire et interprétations en document résumé tenu par une Cloud Function ; notifications sans relecture de tous les profils. | V2, V4 | 2 h 30 |
| J | **Ergonomie** (après décision de l'auteur) : menu Forum / Contact, libellés ME / MC et « No Comment », annonce de page pour lecteur d'écran. | E2-E5 | 1 à 2 h |

Laissés de côté sauf demande : S6 (App Check), S7, S9, S10, V3, V5, C5, C6, C7, E6-E8.

## Suivi des lots

| Lot | État | PR |
| --- | --- | --- |
| A | En production (14 déc. 2026) : S1, C2 (suppressions d'admin), P3 | #120 |
| B | En production (14 déc. 2026) : P2, E1 | #121 |
| C | En production (14 déc. 2026) : C3, P4 — production déjà migrée ; règle gardée stricte (raison dans firestore.rules) | #122 |
| D | En production (14 déc. 2026) : S2, S8 (+ articles non publiés d'un membre absents de l'export) | #123 |
| E | En production : S3 — en-têtes (14 déc. 2026) ; CSP bloquante (21 déc. 2026) | #124, #161 |
| F | En production (14 déc. 2026) : S5 liste blanche ; S4 ménage nocturne des dossiers orphelins (les règles ne comptent pas) | #125 |
| G | En production (21 déc. 2026) : C1 — fonction commune côté client, paquets de 450 écritures (pas de fonction serveur) | #160 |
| H | En production (21 déc. 2026) : V6, V7, V1 (pages chargées à la demande) ; minification à la construction | #158, #159 |
| I | En production (21 déc. 2026) : annuaire des noms (V2 en partie, V4) ; interprétations et commentaires encore lus en entier | #160 |
| J | En production (14 déc. 2026) : ergonomie | #126 à #129 |
