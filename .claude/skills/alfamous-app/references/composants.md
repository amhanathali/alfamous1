# Composants communs d'Alfamous1

À lire avant de créer ou de modifier un élément d'interface. Relevé du code le 23 déc. 2026 : en cas d'écart, le code fait foi,
et on corrige cette page dans la même PR.

## Quel composant pour quel besoin

| Besoin | À utiliser | Où (`src/js/` sauf mention) |
| --- | --- | --- |
| Fenêtre, formulaire, confirmation | `ouvrirFenetre(html)` (pose le ×), `fermerFenetre()` ; boutons dans `.fenetre-bas`, `data-fermer` | `compte.js` |
| Confirmer avant de détruire ; demander un texte court | `confirmer({ titre, texte, action })`, `demanderTexte({ titre, libelle })` | `confirmer.js` |
| Message dans une fenêtre | `direDans(conteneur, message)` et une zone `.form-msg` | `avis.js` |
| Avis en bas de l'écran | `avis(message)` | `avis.js` |
| Bulle, menu, suggestions au premier plan | `premierPlan(bulle, reference)` ; pas de `z-index` fixe | `superposition.js` |
| Liste de suggestions sous un champ de texte (récentes, clés du lexique, racines, thèmes) | `creerListeChamp({ champ, zone, fournir, surChoix })` : flèches, Entrée, Échap, Suppr, ×, thème inverse ; toucher une ligne REMPLIT le champ, ne lance rien. Données : `suggestions-outils.js` (purs), `themes-index.js` (clés de la carte) | `liste-champ.js` |
| Ampoule d'un titre ou d'une section | `ampouleTitre(titre, html)` | `aides-outils.js` |
| Ampoule d'un champ | attribut `data-aide="<clé>"` et texte dans `AIDES` | `aides-outils.js`, `aides.js` |
| Compteur « affichés / total » | `compteFiltre(champ, affiches, total)` | `aides.js` |
| Texte simple à écrire | `<textarea name="texte" data-aide="…">` : l'éditeur commun se pose seul | `champs.js`, `editeur.js` |
| Texte mis en forme | `creerEditeurRiche(o)`, `barreRiche(reglage)` | `editeur-riche.js` |
| Dictée | `brancherDictee` (posée par l'éditeur commun) | `dictee-champ.js` |
| Brouillon local de 7 jours | `brancherBrouillon` (posé par l'éditeur commun) | `brouillon-champ.js` |
| Hauteur des champs d'écriture | automatique (`tailleEditeur`) ; ne pas fixer `rows` à la main | `taille-editeur.js` |
| Mention « @ », clavier arabe | automatiques | `mentions.js`, `clavier.js` |
| Dépôt de fichier | `htmlDepot(options)` puis `brancherDepot(zone, surChange)` : glisser-déposer, « Choisir un fichier », « Retirer » | `depot-fichier.js` |
| Texte d'un fichier déposé (contrôles, lecture) | `verifierFichier`, `lireFichier`, `verifierTexte` | `atelier-fichier.js` |
| Lire pour un dossier IA (lexique, interprétations de versets, articles liés, commentaires, notes liées) | `lexiqueDe`, `interpretationsDe`, `articlesLies`, `commentairesDe`, `notesLiees` | `dossier-briques.js` (articles et atelier) |
| Mots de liaison (classer les amis d'une racine) | `estLiaison`, `separerLiaison` | `mots-liaison.js` |
| Titre, auteur, année, résumé d'un fichier | `extraireDuFichier(fichier)` (ne rend pas le texte complet) | `biblio-extraction.js` |
| Texte complet d'un Word ou d'un PDF | `versDocx(arrayBuffer, …)` (Word) ; `lirePdf(fichier)` (PDF) | `articles-import.js`, `livres-pdf.js` |
| Choix de la langue | `selecteurLangue(options)` | `langues-choix.js` |
| Liste de versets en cartes compactes, la barre commune et « Afficher la suite » | `listeVersets(zone, refs, options)` | `themes-liste.js` |
| Table des matières à déplier (flèche = déplie, texte = ouvre, 44 px chacun, niveaux chargés à l'ouverture, état gardé) | `vueParcourir(ctx, code)`, calculs `themes-table-outils.js` | `themes-table.js` |
| Choisir un thème de la carte (filtre, × et Échap, volet en thème inverse, puces groupées sous l'intertitre de leur grand thème, liste qui défile) | `htmlSelecteur()`, `brancherSelecteur(racine, c, { surChoix })` ; calculs `groupesThemes`, `filtrerGroupes` (et `themesAlphabetiques`, `filtrerThemes`) | `themes-selecteur.js`, `themes-selecteur-outils.js` |
| Ampoule d'un thème, d'un grand thème, d'une sourate, d'un passage ou d'une ligne (description + rappel « le découpage ne prouve pas le sens d'un mot ») | `ampouleTheme`, `ampouleGrand`, `ampouleSourate`, `ampoulePassage`, `ampouleThemes` | `themes-ampoules.js` |
| Formulaire dont l'envoi ne remplace ni le formulaire ni ses champs : adresse sans routeur, champ avec « Effacer », résultat amené sous les yeux | `pousserAdresse`, `champEffacable`, `brancherEffacer`, `amener` | `themes-nav.js` |
| Lire la carte des thèmes hors de sa page (ligne sous un verset, onglet d'une racine, bloc d'un dossier, passage d'un verset) ; suivre la session sans redessiner | `carteLisible()`, `surRetourDeSession(f)`, `themesDuDossier(...)`, `refsDuPassage(ref)` | `themes-lecture.js` |
| Ligne d’une liste (titre, détail, état, action) | classes `ligne`, `ligne-titre`, `ligne-detail`, `ligne-etat` ; cadre `liste-fils`, `liste-lex` ou `ligne-boite` | `src/css/ligne.css` |
| Liste longue | classes de « Listes longues » (`--liste-max`, `--liste-max-2`) ; position retrouvée par `initListes` | `src/css/app.css`, `listes.js` |
| Terme trouvé surligné | `surlignerDans(racine, terme)` | `surligner.js` |
| Barre du bas (projet en cours, « Aperçu · n », loupe), volet en thème inverse ; pages de la loupe : `pagesLoupe(hash, niveau)` (cinq au plus, jamais la page ouverte) | `initBarreProjet()`, calculs `barre-projet-outils.js` ; listes `LOUPE_RECHERCHE`, `LOUPE_ECRITURE` | `barre-projet.js`, `services.js` |
| Page, menu, tuile, fil d'Ariane | une ligne dans `SERVICES` | `services.js` |
| Chargement à la demande d'une page | `pageDifferee` | `app.js` |
| Texte saisi affiché, erreur lisible | `echapper(t)`, `messageErreur(e)` | `commentaires-format.js` |
| HTML riche | `assainisseur()` | `articles-assainir.js` |
| Lecture du serveur avec délai | `avecDelai`, `lireDoc`, `lireDocs`, `avecRelance` | `firebase.js` |
| Suppression avec sous-collections | `supprimerEnLots` | `suppression-lots.js` |

## Minimum par genre d'élément

**Recueil de texte** (l'exemple à ne pas refaire : un `<textarea>` nu avec « colle ton texte »)
- écrire, coller, dicter ; clavier arabe, mention, verset ; annuler, rétablir, tout effacer, copier ;
- pour un texte source : déposer ou choisir un fichier (Word, PDF, texte), dont le texte remplit le champ et reste modifiable ;
- demander avant de remplacer un texte déjà saisi ;
- brouillon gardé, repris au retour, **effacé après un envoi réussi** ;
- limite visible, jamais de texte coupé en silence ; ampoule ; hauteur qui suit le texte puis défilement.
- Piège : l'éditeur commun ne se pose que sur les noms de `CHAMPS_SIMPLES` (`texte`, `resume`, `utilite`), et le brouillon que sur
  `texte`. Un champ sans `name` n'a ni barre, ni dictée, ni brouillon.

**Fenêtre ou formulaire** : ×, « Annuler », Échap ; titre ; ampoule ; un bouton principal ; message d'erreur dans la fenêtre ; premier
champ actif ; bouton désactivé pendant l'envoi ; retour à l'écran d'avant dans son état.

**Liste** : filtre avec ampoule et compteur ; défilement dans le cadre ; état vide utile ; position et filtre retrouvés ; tri
annoncé ; chargement par tranches si elle grandit.

**Surface temporaire** : `premierPlan`, ×, Échap, clic ailleurs ; thème inverse ; reste dans l'écran avec le clavier ouvert ; focus
rendu au bouton d'origine.

**Page** : titre et ampoule ; ligne dans `SERVICES` ; quatre états ; droits par niveau, avec un message qui dit pourquoi et quoi faire ;
rubrique d'Aide à jour.

**Parcours par étapes** : étapes visibles sur une ligne ; retour sans perte ; brouillon ; le bouton « Suivant » dit ce qui manque.

## Dette connue (23 déc. 2026)
Ne pas copier ces cas comme modèles. À corriger quand on touche à la zone, ou dans un chantier à part accepté par l'auteur.
Retirer la ligne quand c'est réglé.

- **Thème inverse** : `app.css` énumère les surfaces (`.fiche-mot, .fenetre, .infobulle, .historique, .mention-liste, .modes-menu,
  .clavier-ar`) dans plusieurs règles. Un oubli par nouvelle surface : `.clavier-ar` manque encore aux règles de lisibilité ;
  `.tiroir` (menus ☰ et loupe) et `.avis` n'y sont pas. Cible : une classe commune `.surface-inverse` et un test.
- **Listes longues** : même défaut, liste de classes énumérées. Cible : une classe commune.
- **`ouvrirFenetre`** vit dans `compte.js`, importée de partout. Cible : `fenetre.js`.
- **`confirm` / `alert` / `prompt`** : plus aucun appel (lot F) ; gardé par `tests/lot-f-confirmations.test.mjs`.
- **Vouvoiement** encore présent dans beaucoup de textes (`contact.js`, `aides-outils.js`, `compte.js`, `biblio.js`…).
- **`.atelier`** est la grille commune des éditeurs (Notes, Articles, Livres) : ne pas s'en servir pour un autre écran.

## Carte d’un verset et onglets (31 déc. 2026)

`src/js/resultats.js` : `piedVerset` (la ligne de boutons ; une seule ligne : ce qui ouvre un bloc sous le verset y a son bouton, avec un signe et un nom dans `ICONES` / `NOMS` ; une action va dans « ••• » ; `annoncerAuPied` montre le bouton d’un bloc arrivé après la carte), `ongletsHtml`, `brancherOnglets`, `teteOnglet`. Ne pas refaire une carte ni des onglets à côté.

La carte elle-même est dans `src/js/carte-verset.js` : `carteVerset` (complète), `carteCompacte` / `cartesCompactes` / `remplirCompactes` (listes : « Détails » et « Réduire » sur place). Toute nouvelle liste de versets passe par là.
