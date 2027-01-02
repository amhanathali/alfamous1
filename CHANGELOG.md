# Journal des changements

## [Non publié]
- **Clavier à l’écran : ordre alphabétique et appui long** (2 janv. 2027 ; `src/js/clavier.js`, `src/css/app.css`). Les lettres arabes sont rangées de ا à ي, de droite à gauche. Un toucher écrit la touche ; un appui long (ou le clic droit) ouvre ses variantes, marquées par un coin coloré : hamzas et alif, ة, ى ئ, ؤ, لا لأ لإ لآ, voyelles et signes sous la fatha. Latin : th, dh, ddh, kh, ch, gh, hh, ss, zz et tt par appui long ; la ligne de rappel sous les touches disparaît. La page des voyelles (◌َ) disparaît ; la page 123 reçoit sa ponctuation et ses symboles (cinq rangées, aucun caractère perdu). Effacer (rouge pâle) et Entrée (accent) sont plus larges. Les signes sont portés par un trait (ـَ), plus par le cercle ◌.
- **FAQ et Aide mieux présentées** (2 janv. 2027 ; `src/js/volets.js`, `src/css/volets.css`). Les liens de sommaire en tête sont retirés (et « ↑ Sommaire ») ; le contenu est en retrait sous sa rubrique ; un seul volet ouvert par niveau, sans saut de l’écran ; le « ? » ne passe plus seul à la ligne. Aucun texte changé.
- **Créer depuis le projet** (2 janv. 2027 ; `src/js/projets-joindre.js`). Dans « Aller vers », « + Nouvelle note » et « + Nouvelle ressource » sous « Mon projet » : l’élément rejoint ce projet à l’enregistrement, avec « Annuler ». Abandon sans enregistrer : rien. Les créations faites ailleurs ne changent pas.
- **« Aller vers » : mon projet et icônes** (2 janv. 2027). Dans un projet, « Mon projet : titre » en tête du volet mène à sa page. Icônes : Atelier d'interprétation 🔬 (la loupe reste à la recherche), Les sourates 📗.
- **« Aller vers » par rubriques** (2 janv. 2027 ; `src/js/barre-projet.js`, `src/js/services.js`). Le volet de la barre du bas reprend les rubriques du menu ☰ utiles à un projet (Chercher et lire, Interpréter, Écrire et créer), sur deux colonnes, la même liste partout ; la page ouverte garde sa place, surlignée.
- **Menu ☰ calé sur l'accueil** (2 janv. 2027 ; `src/js/services.js`). Rubriques : Chercher et lire, Interpréter, Écrire et créer, Partager, Apprendre l'arabe, puis Mon compte et réglages, Comprendre, Modération. Chaque page figure dans une seule rubrique ; aucune n'est retirée, droits, cadenas et compteurs inchangés. La page Aide et le fil d'Ariane suivent le même classement.
- **Accueil « Je peux aussi… »** (2 janv. 2027 ; `src/js/accueil.js`, `src/js/services.js`, `src/css/accueil.css`). Sous le champ, une seule ligne : « Mots : entiers, contigus » (« se suivent » devient « contigus »), l'ampoule, la roue. Hors de la carte, « Écouter ma récitation » ▶ avec sa référence (plus de « Réciter » ; sur les résultats, chaque verset garde son bouton). Deux cartes (Apprendre l'arabe, Lire le Coran), puis trois blocs : Interpréter, Écrire et créer, Partager. Les lignes réservées aux membres ont un cadenas pour le visiteur. Les tuiles, leurs compteurs et le repli d'« Apprendre à lire » sont retirés ; la modération reste dans le menu ☰ (pastille comprise). Chaque carte et chaque ligne a son icône. Bas de page : une seule ligne, « À propos · Aide · FAQ · Contact », puis « Partager cette page » ; les autres liens sont dans le menu ☰. ← → ⟳ sont aussi au bas de chaque page, sur une ligne, à la place des boutons « Page précédente / suivante ».
- **Résultats : le même champ de recherche que sur l'accueil** (2 janv. 2027 ; `src/js/resultats.js`, `src/css/resultats.css`, test `tests/resultats.test.mjs`). La carte montre la loupe, l'ampoule, le clavier arabe, les deux cases, « Réciter » et la roue des réglages ; le bouton à réglettes et son panneau disparaissent. La carte, toujours collée en haut, est plus haute d'environ 70 px. Les cases s'écrivent « Mots : ☐ entiers ☐ se suivent », sur une ligne à 375 px, avec une seule ampoule, sur l'accueil comme sur les résultats. Sur ces deux écrans, le trait sous les cases disparaît ; « Réciter » et la roue des réglages font 36 px de haut (44 px au toucher).
- **Recherche : racine ou mot, terme par terme** (1er janv. 2027 ; `src/js/recherche.js`, test `tests/recherche-mixte.test.mjs`). En arabe, sans préfixe, chaque terme est jugé à part : racine connue tapée sans voyelle ni shadda, recherche par racine ; sinon, recherche par mot ; le verset doit les contenir tous (« قول الكتاب »). Auparavant, un seul mot qui n'était pas une racine faisait tout chercher comme mots. « Mots entiers » et les interprétations : inchangés (tout en mots). Sur la page de résultats, les racines du titre sont des liens, le résumé dit ce qui est racine et ce qui est mot, avec « chercher comme mots ».
- **Chercher depuis le menu d'un terme** (1er janv. 2027 ; `src/js/arabe.js`, test `tests/mot-entier.test.mjs`). La recherche lancée depuis le menu, ou depuis un mot d'une fiche de son, retirait la shadda et la hamza suscrite : le mot choisi ne se retrouvait plus. Seules les voyelles et les signes partent maintenant. De même, deux recherches qui ne diffèrent que par la shadda ne comptent plus comme la même dans un projet.
- **Recherche : « mots entiers » et « mots qui se suivent »** (1er janv. 2027 ; `src/js/mot-entier.js`, test `tests/mot-entier.test.mjs`). Les cases ne touchent plus au champ : sur les résultats la saisie est relancée, ailleurs la case est seulement cochée. Sur les résultats, elles sont sous le champ. En mots entiers arabes, toutes les lettres et les voyelles tapées comptent (sauf le soukoun final), و et ف sont acceptés devant le mot : « قُل » donne 332 mots au lieu de 1 314. Sans la case, le terme reste une partie du mot, mais les voyelles tapées comptent aussi : « قُل » donne 772 mots au lieu de 2 057 (يَقُولُ reste, قَالَ et قِيلَ disparaissent). Corrections du 1er janv., 22 h : une lettre tapée sans voyelle accepte toutes les voyelles (« كَتب » trouve كَتَبَ) ; la shadda double la lettre (« الليل » trouve ٱلَّيْلِ, « إن » ne trouve plus le mot entier إِنَّ), sauf en tête de mot, après le lām de l’article et dans la famille de الذي.
- **Menu « Aller vers »** (1er janv. 2027) : « Idées de projets » sur toutes les pages et « Mes notes » (membres) ; huit pages au plus, aucune retirée.
- **Archiver les notes** (1er janv. 2027 ; tests `tests/notes-archives.test.mjs`, `tests/e2e/notes-archives.e2e.mjs`). « Archiver » / « Désarchiver » dans « Mes notes » et dans la note, sans confirmation, avec « Annuler ». Filtre « Archivées », ligne « N dans les archives ». La date et l’ordre ne changent pas ; une note publiée reste visible des autres. Règles Firestore : champ `archivee`.
- **Consignes aux IA harmonisées** (1er janv. 2027). Verset cité : l'arabe seul sur sa ligne, puis le sens dans la langue du membre ; références « 2:3 » dans les consignes et les dossiers (les réponses en « 2.3 » sont toujours lues) ; une seule règle d'or, celle des « Règles communes », reprise par les notes, articles et chapitres ; chaque règle écrite une fois. Textes à installer avec `npm run installer:consignes`. La consigne « verset » dit aussi « à la place de 2:178 ».
- **Page « Consignes » pour tous les boutons « pour mon IA »** (1er janv. 2027 ; `#/consignes`). Atelier, note, article, chapitre de livre et Biblio prennent leur texte dans la collection `consignes` (textes recopiés mot pour mot du code ; à installer avec `npm run installer:consignes`). L'admin modifie dans la page (avant/après, raison, version) ; les notes `Skill_` n'existent plus.
- **Clavier arabe dans les fenêtres sur iPhone** (1er janv. 2027 ; `src/js/superposition.js`). Dans une fenêtre, le clavier, les ampoules, la liste des mentions et le menu d'un terme passent dans la couche supérieure du navigateur : Safari ne peut plus les couper au bord de la fenêtre. Hors fenêtre, rien ne change.
- **« Idées de projets » plus simple** (1er janv. 2027). « Comment t'y prendre » et « Pourquoi c'est possible » quittent la page : l'introduction et les étapes sont dans l'ampoule du titre, qui mène à la nouvelle question de la FAQ « Pourquoi tout le monde peut-il interpréter ? » (39:28, 11:1, 41:3, 54:17 copiés des données). La fiche des idées ne change pas.
- **Idées des membres** (1er janv. 2027 ; tests `tests/regles/idees-membres.test.mjs`, `tests/e2e/idees-membres.e2e.mjs`). Sur « Idées de projets », une rubrique « Idées des membres » : idée privée par défaut, publiée avec le nom de son auteur, masquable par l'admin, reprenable dans le fichier ; 50 par membre. Elles partent avec le compte et sont dans « Mes données ». Le bouton de l'admin pour le fichier devient « Ajouter au fichier ».
- FAQ : les trois rubriques sont repliées à l'ouverture (le sommaire ou l'adresse ouvre la sienne) ; « Je veux… » se déplie besoin par besoin ; nouvelle question « Traduction, interprétation, ta’wil » (versets 12:100 et 3:7 copiés des données) ; « Et les textes de Tanzil ? » remplace l'ancienne question.
- Dans l'interface et l'aide, le sens d'un verset s'appelle « interprétation » (dont « interprétations Tanzil »), plus « traduction ».
- **Améliorations après la revue d’usage** (1er janv. 2027 ; test `tests/revue-usage.test.mjs`). Barre du bas sans projet : « Ajouts vers : aucun projet ». Le bouton « Aller vers » porte une icône de menu et offre « Mes projets » à un membre. Une recherche récente « r:سلم » se lit « Racine سلم ». Page d’un projet : plus de cadre qui défile, dix versets puis « Afficher la suite ». « 2.87 » d’un titre s’affiche « 2:87 » (rien n’est modifié dans les données). Menu ☰ : trois « Récents » au plus. Lexique et « Mes projets » : plus de « Page précédente / suivante » en bas ; « Mes projets » masque les types à 0. Sous sa propre interprétation, « Supprimer définitivement » est dans « ••• ». Champ de recherche : « Mot, verset… ».
- **Essais de bout en bout remis à jour après les lots** (1er janv. 2027, tests seulement, lancés avec l’accord de l’auteur). Anciens libellés, cartes compactes de la table des thèmes, fenêtre de confirmation, volet de recherche, bouton « Thèmes » d’une carte et choix « Un texte » de l’Atelier : les scénarios suivent les gestes actuels.
- **« + Ajouter à mon projet » depuis une note, un article, une ressource ou une entrée du lexique** (1er janv. 2027, lot final ; `src/js/projets-joindre.js`, test `tests/lot-final.test.mjs`). Avec un projet en cours, l’ajout est direct et l’avis le nomme, avec « Annuler » ; sinon on choisit un projet ou « + Nouveau projet ». Une note privée reste hors du dossier de l’IA, avec « Mettre dans le dossier ». Déjà joint : « ✓ Dans « nom » » et « Retirer ».
- **Retouches du lot final** : « Tout désélectionner » agit aussi sur des versets cochés un à un (les choix automatiques d’abord, puis ceux à la main ; « Annuler » offert) ; « Interpréter » sans verset n’a qu’un bouton principal ; l’avis prend toute la largeur sur téléphone ; le filtre de versets d’un projet accepte « 68:35 » sur iPhone. L’aperçu de la barre du bas et la fenêtre d’une idée ne changent pas.
- **La même ligne dans les listes** (1er janv. 2027, lot 4 « vues » ; `src/css/ligne.css`, test `tests/ligne-commune.test.mjs`). Articles, discussions, lexique, versets, Mes projets et les listes voisines (notes, messages, Biblio, témoignages) montrent titre, détail, état et action avec le même style : même marge, mêmes tailles, même couleur de titre. Mes projets a le même cadre que les autres listes. Aucun geste ni texte ne change.
- **La même chose s’écrit pareil partout** (1er janv. 2027, lot 3 « vues » ; test `tests/lot-vues-3-libelles.test.mjs`). Références et passages à l’écran en « 2:152 » (« 2.152 » reste accepté à la saisie) ; « Afficher la suite » ; compteurs « n affichés / total » ; « Ouvrir les n versets dans la recherche » (au singulier, « Ouvrir le verset dans la recherche ») ; champs « Filtrer … ». Le dossier pour l’IA, les textes copiés pour elle et les données enregistrées ne changent pas.
- **La même carte de verset dans le croisement, la page d’un projet et les idées** (1er janv. 2027, lot 2 « vues » ; test `tests/carte-verset.test.mjs`). Carte compacte, « Détails » pour la complète. « Écarter », « Remettre », les puces et les versets de contexte restent à côté de la carte ; sur la page d’un projet et dans les idées, pas de case « Choisir ». L’aperçu de la barre du bas et la fenêtre d’une idée ne changent pas.
- **Les demandes sont celles de l’application, et le menu dit ce qui demande un compte** (1er janv. 2027, lot F ; `src/js/confirmer.js`, test `tests/lot-f-confirmations.test.mjs`). Les six confirmations et la demande d’adresse d’un lien de l’éditeur ne sont plus des boîtes du navigateur : fenêtre de l’application, avec ×, « Annuler » et Échap. Dans le menu, « Atelier d’interprétation » porte un cadenas sans compte (la tuile de l’accueil ne change pas) ; « Mes projets » ouvert sans compte parle des projets. Maquette `docs/maquettes/ajouter-au-projet.html` (« Ajouter à mon projet »), non codée.
- **Un seul nom par chose, et le tutoiement partout** (1er janv. 2027, lot E ; test `tests/tutoiement.test.mjs`). « Préparer pour mon IA » remplace « Dossier pour IA », « Préparer le dossier dans l’Atelier » et « Interpréter avec une IA » ; « Quitter le projet » remplace « Sans projet » et « Travailler sans projet » ; « Discussions » remplace « forum ». Environ 350 textes passés au tutoiement, messages du serveur compris. Aide à jour (articles ouverts aux membres vérifiés, loupe de la barre du bas) ; « Les versets » dit qu’il liste des interprétations.
- **Un seul formulaire « Nouveau projet », et « Mes projets » retrouvé** (1er janv. 2027, lot D ; `src/js/projet-nouveau.js`, test `tests/lot-d-nouveau-projet.test.mjs`). La barre du bas et « Mes projets » ont les mêmes champs (titre, type, recherche récente). « Tous mes projets » reste offert avec un projet en cours ; « Projets archivés » est aussi sous la liste ; après une suppression, on arrive sur « Mes projets ». Corrigé au passage (défaut ancien) : un projet créé pendant que la liste se relisait disparaissait de l'appareil et la barre affichait « Aucun projet ».
- **La page du projet montre l’étape suivante** (31 déc. 2026, lot C ; maquette `docs/maquettes/page-projet.html` ; test `tests/lot-c-page-projet.test.mjs`). Un seul bouton principal selon le type et l’état. Projet Mot ou Verset sans verset : « Interpréter » le dit en haut et offre de chercher les versets. « Rattacher une interprétation déjà publiée » sur la page du projet. « Archiver » et « Supprimer » offerts en lecture ; archiver demande confirmation.
- **Le projet en cours, visible et voulu** (31 déc. 2026, lot A ; maquette `docs/maquettes/projet-en-cours.html` ; test `tests/lot-a-projet-voulu.test.mjs`). Ouvrir la page d’un projet le montre en lecture ; on y entre par « Travailler sur ce projet » (ou en le choisissant dans la barre, « Interpréter », « Ajouter à un projet », « Nouveau projet »), et c’est dit. Chaque ajout nomme le projet et se défait par « Annuler ». Dans un projet, la barre est teintée, dit « Tu travailles dans » et offre « Quitter » ; « Vider » devient « Retirer du projet… », avec « Quitter sans rien retirer ».
- **« Ajouter à un projet » sur la ligne de résumé d’une recherche** (31 déc. 2026, lot B ; test `tests/lot-b-projet-visible.test.mjs`). Après une recherche (mot, racine, plusieurs racines), le bouton (« Ajouter à « nom » », « ✓ Dans « nom » », « Autre projet ») est visible sans ouvrir « Choisir… ». L’onglet garde le reste ; listes sans onglets et visiteurs inchangés.
- **La même carte de verset dans la recherche et la Carte des thèmes** (31 déc. 2026, lot 1 « vues et parcours » ; `src/js/carte-verset.js`, test `tests/carte-verset.test.mjs`). Les listes de versets d’un thème, d’un croisement et de la table par catégories montrent une carte compacte : « Choisir », « 2:152 », sourate et page, arabe, ▶, « Détails ». « Détails » ouvre sur place la carte de la recherche ; « Réduire » revient. Dans la table, ouvrir un passage montre directement ses versets (40 à la fois) : plus de flèche par verset. Interprétations, mots et compteurs ne sont lus qu’à « Détails ». Dans ces listes, ▶ suit l’ordre de la liste (pas celui de la sourate), encadre la carte en cours et fait défiler jusqu’à elle, en dépliant le passage ou en chargeant la suite au besoin ; à la fin, « Fin de la liste ». Une récitation gardée en un seul fichier par sourate lit toujours la sourate entière.
- **Page « Mes projets » avec sous-page « Interpréter »** (31 déc. 2026 ; maquette validée sur claude.ai ; tests `tests/atelier-projets.test.mjs`). `#/atelier?projets` : liste compacte, filtres par type avec leur nombre, recherche, « + Nouveau » (titre et type ; « Partir d’une recherche récente » reste offert), ↗ vers la page du projet. Fiche d’un projet compactée : fil jusqu’au titre, ✎ pour renommer, « Que veux-tu produire ? » (Exploration) ou « Résultat attendu », puis des lignes repliables. `#/atelier` : puces Racine, Mot, Verset, Un texte, puis « 1. Que veux-tu étudier ? », « 2. Dossier pour ton IA », « 3. Ta IA a répondu ? ». Chaque puce garde sa saisie. La source « Mes recherches » est remplacée par la sous-page « Mes projets » ; le texte de l’ampoule « Croiser » ne cite plus un bouton disparu.
- **Menu ☰, page Aide et pied de page par rubriques** (31 déc. 2026 ; maquette validée sur claude.ai ; tests `tests/services.test.mjs`, `tests/aide-textes.test.mjs`). Huit rubriques repliables, une seule ouverte (celle d’où la page a été ouverte) ; « Recherche », « Les articles », « Mes projets » et « Nouvelle ressource » au menu ; visiteur : commandes de membre avec cadenas. Aide : une section par rubrique, chaque commande expliquée une fois, les textes repliés sous « En détail », la carte du menu repliée. Pied : Comprendre, Apprendre l’arabe, Mes travaux, Mon compte, puis « Partager cette page ». L’accueil ne change pas.
- **Essai d’usage : clavier, « @ » et en-tête** (31 déc. 2026 ; tests `clavier`, `mentions`, `resultats`). Le clavier à l’écran se ferme avec la fenêtre qui portait son champ (la barre du bas revient). La liste des membres « @ » reste ouverte quand on tape au clavier à l’écran, et ne se rouvre plus après le choix d’un nom. ←, → et ⟳ sont de nouveau groupés dans l’en-tête à toutes les largeurs (sous 900 px, → et ⟳ étaient passés dans le menu ☰).
- **Fenêtre « Nouveau projet » et clavier à l’écran** (31 déc. 2026 ; test `tests/barre-projet.test.mjs`). La fenêtre remonte au-dessus du clavier et une touche ne la ferme plus ; la première lettre n’est plus perdue (même défaut corrigé sur le filtre des projets). « Nouveau projet » ne se ferme plus au clic à l’extérieur : ×, Annuler, Échap, Créer ou changement de page.
- **Carte d’un verset, retouches** (31 déc. 2026, essai de l’auteur) : la translittération est alignée à droite partout ; toutes les cartes d’une page ont la même ligne de boutons, réglée sur la plus chargée.
- **Carte d’un verset : toutes les commandes sur une ligne** (31 déc. 2026, essai de claude.ai à 390 px ; tests `tests/resultats.test.mjs`, `tests/liste-champ.test.mjs`). « Mots » (interprétation mot à mot), « Articles » et « Thèmes » rejoignent la ligne ; les thèmes sont offerts sur tous les versets qui en ont. Quand la place manque, les boutons montrent leur signe (expliqué dans l’ampoule de « ••• ») ; à huit boutons sur téléphone, la carte prend toute la largeur. Le lien « Mot à mot » de « ••• » devient « Apprendre à le lire ».
- **Suggestions : la liste ne reste plus ouverte sur les résultats** (défaut vu aussi en production : saisie puis Entrée).
- **Page de résultats allégée** (31 déc. 2026, lot 2 ; `src/js/resultats.js`, test `tests/resultats.test.mjs`). Sous chaque verset, une ligne : Écouter, Translit., Alfamous, Tanzil, « ••• » (mot à mot, écrire, verset précédent et suivant, choisir, partager) ; un ✓ marque un verset choisi ; la même carte partout. Résultats : onglets sur une ligne (Répartition et « Choisir… » y passent), options de recherche dans un volet à gauche du champ, qui reste collé en haut. « Réciter » est dans ce volet. Sur téléphone, → et ⟳ sont dans le menu ☰. Les boutons sont en 15 px.
- **Une seule échelle de tailles dans toute l’application** (31 déc. 2026, lot 1 ; test `tests/echelle.test.mjs`). Les tailles sont des variables de `src/css/echelle.css` ; titres en Amiri 700 ; arabe des versets à 22 px sur téléphone (28 sur ordinateur), interligne 1,85 ; texte latin 1,5 ; rien sous 13 px ; commentaires et boutons en 15, lecture et interprétations en 17 ; citations en italique avec filet.
- **Consignes : où vont les fichiers remis à l’auteur** (31 déc. 2026, documentation seulement).
- **Idées de projets : deux corrections après l’essai** (31 déc. 2026). La recherche d’un verset compare la référence entière (« 2.61 » ne trouve plus 22.61) et trouve les plages qui le contiennent. Les fenêtres où l’on dépose un fichier ne défilent plus de côté.
- **Page « Idées de projets » (`#/idees`), ouverte à tous** (31 déc. 2026 ; maquette `docs/maquettes/idees-projets.html` validée ; tests dans `tests/idees.test.mjs` et `tests/regles/idees.test.mjs`). Des pistes par rubriques, recherche, versets à toucher ; « Commencer ce projet » crée un projet Exploration avec la recherche et la question, que le membre reformule. « Ton projet est en cours » et « En cours chez N membres », sans nom (fonction `compteIdees`). L’admin installe les idées depuis un fichier, puis ajoute, modifie, supprime (annulable). Nouveau champ `idee` des projets, règles Firestore `ideesProjets`.
- **Racines : مهن réunie dans هون, deux mots de هو vers وهن** (30 déc. 2026, décision de l’auteur : le m initial est un préfixe). Les 20 mots de مهن passent sous هون (30 mots), 19.4 et 31.14 sous وهن (9 mots) ; le texte arabe, la translittération et les sens ne changent pas. `#/lexique/مهن` mène à هون tant qu’aucune interprétation n’est enregistrée sous مهن.
- **Carte des thèmes : noms doublés en arabe** (30 déc. 2026 ; tests dans `tests/themes-noms.test.mjs`). Prépare l’import de la mise à jour 4 (« Ṣalāt (صلاة) ») : l’arabe est isolé partout où un nom s’affiche ;
  un thème se reconnaît avec ou sans son arabe (champs, étiquettes, filtre, suggestions) ; le champ reçoit et la bascule cherche le nom sans l’arabe. Enregistrement, adresses et export gardent le nom brut.
  Le filtre passe aussi par-dessus « ʿ » (« Ad » trouve « ʿĀd »). **En production : le site d’abord, l’import ensuite.**
- **Essais de bout en bout : trois attentes périmées** (30 déc. 2026, tests seulement). `aide` attend 16 lignes dans « Je veux… », `champs` 13 exemples de recherche,
  `mesure-vitesse` la copie « un » (réglage par défaut).
  `mot-a-mot` suit les trois lectures (Normal, Mots, Syllabes) ; `termes` centre le mot avant de cliquer ; `apprendre-suite` est retiré
  (l’option « à la suite » n’existe plus depuis le 21 déc.). Le lanceur s’arrête si le port est déjà pris. Défaut trouvé, non corrigé : sur une page fraîche, le mot touché n’est pas le départ de « Mots ».
- **Lire un verset : la lecture part du mot touché** (30 déc. 2026 ; test dans `tests/apprendre.test.mjs`). Sur un verset fraîchement ouvert, toucher un mot puis « Normal », « Mots » ou
  « Syllabes » repartait du premier mot. Après une pause, une autre lecture part toujours du premier mot.
- **Consignes 5.8, après l’essai d’usage** (30 déc. 2026) : page témoin ouverte aux robots sur l’essai ; repérage fait avant la fenêtre « Aucun verset croisé » ; une preuve non demandée ne rend plus le dossier incomplet ; en phase 1, ce qui manque s’écrit dans la fiche ; « Et maintenant ? » dans l’ordre des gestes.
- **Consignes 5.8 : ce qu’une IA peut vraiment lire** (30 déc. 2026 ; tests dans `tests/acces-ia.test.mjs`). Page témoin `/acces-ia.txt` ; la fiche [CONTRÔLE] dit si l’IA a vraiment ouvert une page, et Alfamous le vérifie. Avant la copie, l’Atelier dit qu’un verset n’a aucun croisement ; le dossier joint le lexique des racines des versets ; le bloc « CONTENU À PRÉPARER » ne part plus qu’avec sa tâche ; « Joindre le texte des articles » est proposé partout, avec sa taille. Limite d’une consigne portée à 10 000 caractères (règles Firestore). Retour à la 5.7 : `npm run installer:consignes -- --projet essai --version 5.7 --ecrire`.
- **Sélection dans un champ : les « s » ne disparaissent plus** (30 déc. 2026). Dans le menu ouvert sur un texte sélectionné, chaque « s » devenait une espace ; et « Copier » garde maintenant la sélection telle quelle, retours à la ligne compris. Le test de règles sur la date d’archivage, instable, est corrigé (le test, pas la règle).
- **Projets, lot C : Mot, Verset, Livre, Contenu et éléments joints** (29 et 30 déc. 2026, branche `types/lot-c` ; tests dans `tests/projets-lotc.test.mjs`, `tests/regles/projets.test.mjs` et `livres.test.mjs`). Une interprétation publiée depuis un projet Mot ou Verset devient son résultat ; « + Nouveau livre » crée le projet du même nom ; un projet Contenu (carrousel, image, audio, vidéo) garde un format et un script, et le fichier déposé dans la Biblio devient son résultat ; notes, ressources, articles et entrées du lexique se joignent à un projet. Après l'essai d'usage : « Déposer le fichier » ouvre « Un fichier » ; nouvelle tâche « Préparer un contenu » (format et script dans le dossier, possible sans verset avec un élément coché ou un script) ; le **carrousel** est un PDF de type Image ; « Script enregistré. » s'affiche et le curseur reste dans le script ; un résultat supprimé peut être remplacé ; un projet Livre prend le titre de son livre ; « Préparer un contenu à partir de ce projet » reprend les éléments joints. Règles Firestore : `contenu.format` accepte `carrousel`, `resultat` une date `t`. Après le deuxième essai : compteur « N / 5 000 caractères » et message quand la fin d'un collage n'est pas gardée ; consigne avec limites par format (verset arabe non compté, 3 minutes d'audio, 90 secondes de vidéo, 4 500 caractères) ; « Et maintenant ? » renvoie au champ « Script » ; accords et phrases corrigés. **Consigne à installer** sur l'essai puis la production : `npm run installer:consignes`.
- **Projets, lot B : le type Article** (29 déc. 2026, branche `types/lot-b` ; tests dans `tests/projets-article.test.mjs` et `tests/regles/articles.test.mjs`). Un nouvel article crée le projet du même nom à son premier enregistrement ; un article existant, à sa première modification par son auteur. Renommer l'un renomme l'autre. L'éditeur montre le projet et propose d'y entrer. Dans un projet Article, l'aperçu et une entrée du lexique offrent « Ajouter au contexte de l'article » (rien n'est cité, la saisie en cours reste). Depuis un autre projet, « Écrire un article à partir de ce projet » crée un projet Article relié, avec une liste à cocher. Après la publication, le projet est proposé à l'archivage. Supprimer un projet ne supprime pas son article ; supprimer un article ne supprime son projet que si la case est cochée. Règles Firestore : un champ `projet` sur le brouillon de l'article. Après l'essai d'usage : « Renommer » part du titre de l'article (200 caractères) et n'écrit rien sans changement ; les boutons de l'éditeur (« Rendre public ») restent au-dessus de la barre du bas ; la case « Tout » suit ses lignes ; un projet Article propose « Écrire un article » à l'IA.
- **Projets, lot A : le type, et 10 projets actifs** (29 déc. 2026, branche `types/lot-a` ; tests dans `tests/projets-types.test.mjs` et `tests/regles/projets.test.mjs`). Un projet a un type (Exploration, Mot ou Verset), montré en toutes lettres dans la liste, la barre et la page ; on le change sur la page. Les anciens projets le reçoivent à la lecture. 10 projets actifs au plus par membre ; « Archiver » range les autres, « Projets archivés » les montre par 20. La suppression d'un compte efface désormais aussi ses projets (ils étaient oubliés). Après l'essai d'usage : la page d'un projet montre toujours le projet de son adresse (avec « Travailler sur ce projet » s'il n'est pas en cours), l'ampoule de « Versets gardés » suit son titre, l'espace devant un mot arabe reste dans les fenêtres, leur liste est plus haute, et « Type » n'est plus écrit deux fois. Puis : plus de balise dans le libellé du bouton « Retirer » d’un titre arabe ; choisir un projet dans la barre depuis une page de projet ouvre sa page ; au passage en lecture seule, la page remonte en haut.
- **Barre du bas, lot 1 : « Projet », et plus d’ajout au contexte d’un article** (29 déc. 2026, branche `correctif/entete-reprendre` ; tests dans `tests/barre-projet.test.mjs`). Libellé « Projet » devant le sélecteur. Dans un projet, l’aperçu dit « n versets du projet » et offre « Ouvrir le projet » ; sans projet, « Ajouter à un projet… » (nouveau titre ou projet existant), même pour des versets cochés à la main, sans recherche. « × » écarte le verset du projet et le dit ; « Vider » annonce qu’il retire les versets du projet. Les boutons « Ajouter au contexte d’un article » (aperçu et lexique) sont retirés : la fonction d’écriture est gardée pour les projets de type Article ; en attendant, l’ajout se fait dans le panneau Contexte de l’éditeur.
- **En-tête d’un membre et « Reprendre » : trois défauts** (29 déc. 2026, branche `correctif/entete-reprendre` ; tests dans `tests/entete-reprendre.test.mjs`). La cloche et le compte restent côte à côte et la page ne défile plus de côté, de 320 à 1440 px (en dessous de 355 px, le logo seul ; sur le site d’essai, le badge « ESSAI » se pose sur le logo jusqu’à 600 px). « Reprendre » se met à jour quand l’historique change, par exemple à l’arrivée d’une recherche faite sur un autre appareil. « toutes vos machines » devient « tous tes appareils » (liste des recherches et aide).
- **Accueil : « Reprendre » sur une ligne** (29 déc. 2026, branche `recherche/sans-doublons` ; tests dans `tests/accueil-reprendre.test.mjs`). Seule la dernière recherche s'affiche, coupée par « … » ; la toucher ouvre les recherches récentes sous le champ, sans lancer de recherche ni écrire dans le champ. Dans la liste, une longue série tient sur une ligne. Une recherche reprise dans un champ vide revient telle quelle, mots répétés compris.
- **Champs de recherche : pas deux fois le même terme** (29 déc. 2026, branche `recherche/sans-doublons` ; tests dans `tests/sans-doublons.test.mjs`). Dans le champ principal et celui de la carte, une suggestion déjà présente n'est pas ajoutée et un texte collé perd ses répétitions (Ctrl+Z rend le texte collé). Un court message le dit. La frappe à la main n'est jamais touchée ; rien n'est retiré quand « mots qui se suivent » est coché. Un avis s'affiche désormais en haut de l'écran quand un clavier est ouvert.
- **Ampoules des thèmes : trois retouches** (29 déc. 2026, même branche). Le nombre de passages compte, comme le résultat, les thèmes posés verset par verset (fini « 0 passage »). Échap ferme la description sans vider le champ de recherche (valable pour toutes les ampoules). « Le découpage est proposé ; il ne prouve pas le sens d’un mot. » n’est plus répété dans les ampoules : il reste dans celle du titre « Carte des thèmes ».
- **« Rechercher par thèmes » : nombre de versets et ampoule** (29 déc. 2026, branche `themes/nombres-ampoules-volet` ; tests dans `tests/themes-selecteur.test.mjs`). Chaque puce a deux parties : le nom et son nombre de versets choisit le thème, l'ampoule ouvre la description sans fermer le volet. L'intertitre du grand thème a son nombre (versets distincts, jamais la somme) et son ampoule. Sans description, pas d'ampoule.
- **Essais de bout en bout mis à jour (barre du bas, carte allégée)** (30 déc. 2026, avec l'accord de l'auteur ; aucun fichier mis en ligne ne change). `selection-tout-choisir` suit la nouvelle barre (bouton « Aperçu · n », volet des versets, Vider) ; `themes-table` : plus de « Tout replier » ni de compteur, plus de loupe dans le champ, volet « Rechercher par thèmes » groupé, accordéon de la table ; `themes-lot2` : thèmes en puces ; `recherche-croisee` : la sourate 5 contient la racine جرم (5.2, 5.8), le cas « rien trouvé » prend la sourate 1. Lancés : ces cinq scénarios, 107 vérifications, tous réussis.
- **« Rechercher par thèmes » : les thèmes groupés par grand thème** (30 déc. 2026, branche `projet/barre-etape-1` ; tests dans `tests/themes-selecteur.test.mjs`). Les grands thèmes dans l'ordre de la table, sous chacun ses thèmes en puces alphabétiques ; intertitre court, sans compteur ni flèche, non cliquable ; le filtre garde les intertitres des thèmes trouvés, cache les groupes vides et montre tout le groupe quand on tape le nom d'un grand thème ; groupes reliés à leur intertitre (`role="group"`, `aria-labelledby`). Ampoule du titre de la page et `composants.md` à jour.
- **La barre du bas suit le thème inverse** (30 déc. 2026, branche `projet/barre-etape-1` ; test dans `tests/barre-projet.test.mjs`). Elle se confondait avec la page : `.barre-projet` remplace la classe morte `.barre-copie` dans les listes du thème inverse. « Aperçu », la loupe, le focus et le bouton ouvert prennent la couleur de lien du fond inverse (contraste d'au moins 4,5), et un trait la sépare du volet ouvert.
- **Carte des thèmes allégée : « Rechercher par thèmes » et interface sans phrases d'explication** (29 déc. 2026, branche `themes/carte-allegee` ; maquette `docs/maquettes/carte-themes-allegee.html` ; tests dans `tests/themes-selecteur.test.mjs`). Sous les boutons du champ, un volet en thème inverse liste tous les thèmes en puces, par ordre alphabétique, avec filtre, × et Échap ; toucher un thème l'ajoute au champ comme étiquette et lance la recherche. La table s'intitule « Rechercher par catégories de thèmes » (ampoule qui reprend « Touche la flèche… »), sans phrase d'aide, sans « Tout replier », sans « 59 affichés / 59 thèmes » et sans compte sur les lignes de grand thème, de thème et de sourate (ils sont dans les ampoules). La page perd « Par exemple : … » et le bandeau « Découpage proposé… » (dans l'ampoule du titre). Plus de « • » devant les puces de l'onglet Thèmes d'une racine. Règle générale « interface allégée » inscrite dans la skill et `docs/DECISIONS.md`.
- **Barre du bas : projet, aperçu des versets choisis et loupe, étape 1** (30 déc. 2026, branche `projet/barre-etape-1` ; maquette `docs/maquettes/barre-projet.html` ; tests dans `tests/barre-projet.test.mjs` et `tests/regles/projets.test.mjs`). Une barre toujours visible en bas (modules `barre-projet.js`, `barre-projet-outils.js`, feuille `barre-projet.css`) : le projet en cours (ou « Aucun projet ») avec son sélecteur (« + Nouveau projet » par un simple titre, les projets, « Aucun projet », la page du projet), « Aperçu · n » quand des versets sont choisis (versets exacts retirables, Copier, Ajouter au contexte, Vider confirmé), et la loupe « … ». La loupe est unique : retirée du champ principal et de celui de la carte, cinq pages au plus, jamais la page ouverte (listes dans `services.js`). Cachée au clavier ; fin de page, avis, bannières, fiche d'un mot et lecteur restent au-dessus d'elle. Un projet peut naître sans recherche (remplace la décision du 27 déc.). Données et règles Firestore inchangées.
- **Carte des thèmes : les thèmes en puces** (29 déc. 2026, branche `themes/boutons-carte-comparer` ; tests dans `tests/themes-puces.test.mjs`). Un thème est une puce à contour, un grand thème une puce pleine et en gras, le thème principal d'un passage un contour épais ; une puce est un lien de 44 px vers son thème (ou son grand thème), jamais dans un autre lien. Elles remplacent les noms séparés par « · » ou précédés de « avec » dans : les passages de la table, le résultat d'un thème (le grand thème cherché au-dessus du titre), les fiches verset et sourate, la ligne « Thème : … » sous un verset, l'onglet Thèmes d'une racine, la comparaison, la liste des thèmes qui contiennent une saisie, les étiquettes du champ et les suggestions « Thèmes de la carte » et « Grands thèmes ». Une ligne de passage dit maintenant « 11.84-95 · 12 versets », puces dessous. Module `themes-puces.js`, feuille `puces-themes.css` ; contraste d'au moins 4,5 en clair, en sombre et dans les listes en thème inverse. Retouches : la référence du test dans `themes-comparer-outils.js`, la phrase d'en-tête de `themes-nav.js`, et la maquette `carte-themes-boutons.html` qui lit les feuilles de style de l'application au lieu d'en copier 2 900 lignes.
- **Carte des thèmes : deux boutons, carte et balance, à la place des onglets** (29 déc. 2026, branche `themes/boutons-carte-comparer` ; tests dans `tests/themes-boutons.test.mjs`). Les onglets « Chercher » et « Comparer » sont retirés : la flèche du champ lance la recherche. Sous le champ, avant la loupe « … », une ampoule commune puis deux boutons ronds à icône (la carte, la balance), de 44 px, avec `title`, `aria-label` et `aria-pressed` sur la vue affichée. **La carte** montre la table des matières toute repliée, sans recherche, et garde la saisie et les étiquettes (adresse `vue=carte` avec les critères ; un retour depuis un verset garde ce qui était déplié). **La balance** compare les deux mots ou racines du champ (ex. « سلم صلاة ») ; avec un autre nombre de termes ou une étiquette de thème : « Pour comparer, écris deux racines ou deux mots dans le champ. » ; le formulaire à deux champs et la comparaison d'exemple disparaissent ; les anciennes adresses `?comparer=a,b` et `?vue=parcourir` restent lues. Une recherche sans résultat n'ouvre plus la table : le message renvoie aux boutons. Dans la table, déplier un grand thème ou un thème replie ses frères et la ligne touchée reste à la même place à l'écran (passages et sourates inchangés). Correction : la table ajoutait un écouteur de clic à chaque affichage (une flèche pouvait se déplier puis se replier aussitôt) ; l'écouteur et le suivi du défilement sont maintenant attachés à la table recréée à chaque fois. Retirés (plus utilisés) : `champEffacable`, `brancherEffacer`, `.themes-champ`, `.themes-effacer`.
- **Retouches de l'essai du lot 2 ter** (28 déc. 2026, même branche ; tests dans `tests/versets-auteur.test.mjs`). Le nom du grand thème s'affiche seul au-dessus du titre, sans « Grand thème : ». Le texte des boutons « Lexique → », « Versets → » et « Ouvrir les n versets dans la recherche » est centré verticalement. Une partie de nom qui propose des thèmes sans verset correspondant n'affiche plus d'échec : elle invite à choisir un thème. Versets : la liste « Auteur » commence par « Tous (Alfamous et mes Tanzil) », « Alfamous (tous les membres) », « Tanzil (mes choix) » et « Mes versets », puis chaque auteur ; le filtre cherche dans le groupe choisi, chaque résultat dit de quel auteur vient le texte trouvé, un verset n'apparaît qu'une fois, et sans traduction Tanzil choisie la page le dit et propose d'en choisir (les traductions ne sont chargées que si le groupe les demande). La barre des versets choisis passe en thème inverse de la page (contraste d'au moins 4,5, en clair et en sombre). Le bouton « loupe » a une cible de 44 px dans les deux champs. Pour un visiteur, la liste « Auteur » s'ouvre sur « Alfamous (tous les membres) » (« Tous » garde son sens : Alfamous et mes Tanzil) ; pour un membre connecté, le défaut reste « Mes versets ». L'essai `tafsir-liste` vérifie ce défaut et les groupes « Tous » et « Tanzil ».
- **Carte des thèmes : le résultat d'un thème en liste simple, Chercher et Parcourir réunis, « Les versets » et titres Versets / Lexique** (28 déc. 2026, lot 2 ter, branche `themes/liste-simple` ; tests dans `tests/themes-resultat.test.mjs`). Un thème ou un grand thème, seul ou croisé avec un verset, une sourate, une racine ou un mot, s'affiche en liste simple : en tête le grand thème, le thème, « n versets dans n passages » et « Ouvrir les n versets dans la recherche » ; puis les passages dans l'ordre du Coran sous leur sourate (une seule fois chacune), avec le nombre de versets et leurs autres thèmes (jamais celui qui est cherché) ; toucher une ligne montre ses versets en arabe, toucher la référence d'un verset ouvre la recherche principale ; un croisement ne montre et ne compte que les versets qui conviennent ; pour un grand thème, chaque ligne nomme le thème du passage ; l'admin garde « Corriger » sur chaque passage. La barre (choisir, copier, garder dans un projet) couvre tous les versets trouvés. Chercher et Parcourir ne font qu'une vue « Chercher » (Comparer garde son onglet) : champ vide, la structure à déplier ; une recherche, la liste simple ; effacer la recherche ramène la structure dans son état. Le filtre de Parcourir est retiré : une partie de nom lancée sans être choisie (« jour ») montre au-dessus du résultat les thèmes dont le nom ou la description la contient (noms d'abord). `?vue=parcourir` et `?theme=` fonctionnent encore (`?theme=` ouvre la liste simple). « Les interprétations » devient « Les versets » (menu, loupe, tuile, onglet) ; titres « Versets : Interprétations » et « Lexique : Interprétations et annotations », avec un renvoi direct « Lexique → » / « Versets → ». Le champ de la carte est le jumeau visuel du champ principal (point 6) : même carte `.recherche-ciel > .recherche`, loupe à gauche, ampoule et clavier en ronds, × et → dans le champ, trait puis menu « loupe … » en bas à droite ; plus de bouton « Chercher », ni « Réciter », « Mes réglages » ou cases « entiers » et « qui se suivent » ; les étiquettes de thèmes sont dans la carte au-dessus du champ, « Par exemple » dessous. Les styles ne sont pas copiés : les règles de `#requete` valent aussi pour `.requete-jumeau` (`input:is(#requete, .requete-jumeau)`, même spécificité), `clavier.js` et `aides.js` posent leurs boutons comme sur `#requete`. Rien n'est écrit dans les données ni les règles Firestore.
- **La recherche principale croise les termes : « 36 جرم », « p 50 جرم »** (28 déc. 2026, lot 2 bis ; tests dans `tests/recherche-croisee.test.mjs`, essai `tests/e2e/recherche-croisee.e2e.mjs`). Les références (verset, plage, série, sourate, page) forment un ensemble par réunion, croisé avec tous les mots ou racines du reste ; sans référence, ou avec des références seulement, rien ne change. Le séparateur « références / reste » est le même pour le champ principal, la carte (qui accepte aussi « p 50 جرم ») et l'Atelier (`recherche-croisee-outils.js`). Le type (racines ou mots) se déduit du reste, `r:` et `m:` sont respectés même après une référence. Titre « جرم dans la sourate 36 » ; rien trouvé : le dire et proposer « Chercher جرم dans tout le Coran » ; référence impossible (sourate 300, verset 2.999, page 700) : message clair. Mêmes limites partout (Coran, interprétations, mots entiers, mots qui se suivent, arabe et latin). La liste sous le champ ne masque plus le lexique, les racines et les récentes après une référence ; seul le préfixe `r:`/`m:` qui changerait le type reste écarté. **Recherches déjà gardées** : une saisie comme « 36 جرم », lue jusqu'ici comme deux mots (le numéro et جرم), est maintenant un croisement : l'Atelier, les récentes et les projets lui donnent un nouveau titre (« Racine جرم dans la sourate 36 ») et une nouvelle empreinte ; les récentes restent dans la liste, les projets déjà créés gardent leurs versets, mais ne sont plus reconnus comme « la même recherche » qu'une nouvelle saisie. Les compteurs de consultation ne comptent pas un croisement comme la recherche seule.
- **Carte des thèmes, champ unique : quatre corrections de l'essai** (28 déc. 2026, PR 208 ; tests dans `tests/themes-references.test.mjs`, `tests/themes-champ-unique.test.mjs`, e2e `themes-table`). 1) Une référence (verset, plage, série, sourate) écrite avec un mot ou une racine est séparée du reste : « 36 جرم » et « جرم 36 » donnent seulement les versets communs (36.59) ; plusieurs références s'additionnent puis se croisent avec le reste (`themes-resoudre.js`). 2) Un seul compteur pour toutes les vues de la carte, vérifié après chaque attente : une réponse tardive n'écrase plus une recherche plus récente (`themes-ordre.js`). 3) Téléphone (390 px) : le champ prend toute la largeur, « Chercher » et la loupe passent dessous. 4) Les recherches récentes apparaissent dans le champ de la carte, avec les mêmes règles que le champ principal ; une recherche lancée dans la carte n'est pas encore ajoutée à l'historique.
- **Carte des thèmes, champ unique : Chercher et Croiser réunis, carte ouverte à tous, liste commune, menu « loupe … » dans les deux sens** (28 déc. 2026, lot 2 du chantier « champ unique », branche `themes/champ-unique`, essai seulement ; tests dans `tests/themes-index.test.mjs`, `themes-champ-unique.test.mjs`, `suggestions-outils.test.mjs`, `tests/regles/themes.test.mjs`). (1) **Ouverte aux visiteurs** : `carteThemes/carte` se lit par `get` pour tous (jamais `list`) ; le journal et l'écriture restent à l'admin (règles testées à l'émulateur) ; plus de mur « Connecte-toi » ni de garde sur la lecture (`themes.js`, `themes-lecture.js`) ; l'entrée du menu est visible de tous ; les outils de l'admin ne se chargent que pour `niveau >= 3`. (2) **Un seul champ** (`themes-champ.js`) : un thème ou un grand thème choisi dans la liste devient une étiquette retirable d'un toucher ; un nom complet tapé (accents ignorés) le devient à l'envoi ; toucher une étiquette de thème d'un seul mot la change en mot, et inversement ; un critère = Chercher d'avant, un seul thème = Parcourir, deux critères ou plus = versets qui les réunissent (`croiserThemes`, qui accepte aussi des grands thèmes ; sourate + thème ne se refuse plus). L'onglet Croiser disparaît ; Parcourir et Comparer ne changent pas ; les anciennes adresses `?q=`, `?croiser=`, `?racine=` marchent, les nouvelles sont `?q=&t=&g=`. (3) **Liste commune** (`liste-champ.js`, extraite de `historique.js`) pour le champ principal et celui de la carte : clés du lexique, racines du Coran et thèmes (`themes-index.js`) ; toucher une ligne remplit le champ sans rien lancer. Après un verset, une série, une sourate ou une page : ni clé, ni racine, ni récente de mots (les thèmes restent proposés dans la carte). Une récente déjà écrite n'est pas reproposée. (4) **Menu « loupe … »** : « Carte des thèmes » dans le champ principal (saisie reportée, un nom de thème complet devient une étiquette) ; « Recherche principale » en première ligne dans le menu de la carte (les thèmes ne passent pas, un avis le dit) ; aucun renvoi automatique ; la saisie de départ revient avec Retour ; sans résultat, la carte et la recherche principale rappellent la commande. Essais e2e `themes-table`, `themes-lot2`, `historique` mis à jour, pas relancés.
- **Liste sous le champ principal : toucher une ligne remplit le champ, racines du Coran, récentes qui se combinent** (28 déc. 2026, retouches du lot 1, PR 207, essai seulement ; tests dans `tests/suggestions-outils.test.mjs`, `tests/lexique.test.mjs`, essai `historique`). (1) Toucher une ligne (récente, clé du lexique, racine) ou ↓ puis Entrée **remplit le champ** : aucune recherche lancée, aucune page ouverte, adresse inchangée, curseur après l'ajout, clavier ouvert ; elle prend la place du terme commencé (le reste est gardé), ou s'ajoute à la fin avec une espace (saisie finie par une espace ou un « + », ou champ rempli sans rien taper). Entrée sans ligne choisie, ou la flèche →, lance la recherche. (2) Les récentes sont filtrées par le terme en cours (3 au plus pendant la frappe ; toutes après une espace ou un « + »). Une récente à préfixe `r:` ou `m:`, de verset, de sourate ou de page n'est proposée, après d'autres termes, que si `analyserRequete` lui laisse le même type (`secombine`, `recentesPour` ; `analyserRequete` ne change pas) : « m:شكر » et « 2:255 » sont masquées après « صبر », « r:شكر » après « Ibrahim ». (3) `suggestionsCles` n'écarte plus que la clé identique : « اجر » propose « أجر », « Ibrahim » propose « Ibrāhīm » (clé égale seulement après pliage : en tête). (4) Les racines du Coran (`racines.json`) suivent les clés du lexique, sans doublon, avec une limite propre à chaque groupe ; étiquettes « lexique », « racine du Coran ». Ampoule du champ (`aide-textes.js`) mise à jour.
- **Suggestions du champ principal : la saisie est cherchée partout dans la clé, et sur le dernier terme** (28 déc. 2026, lot 1, branche `suggestions/lot-1`, essai seulement ; tests dans `tests/suggestions-outils.test.mjs`, essai `historique`). (1) Les clés du lexique proposées sous le champ contiennent la saisie (« سل » propose aussi « مسلم »), celles qui commencent par elle d'abord, sans accents ni voyelles : « sabr » propose « Épreuve et ṣabr » (même comparaison que la fiche du lexique, `suggestionsCles`). La limite de 8 passe à 40, la liste défile. (2) Les recherches récentes sont filtrées par la même comparaison. (3) Après une espace ou un « + », la liste porte sur le dernier terme : on essaie d'abord tout ce qui suit le dernier « + », puis des fins de plus en plus courtes (une clé peut avoir des espaces) ; juste après l'espace ou le « + », aucun filtre ; le préfixe `r:` / `m:` est écarté ; une série de versets n'ouvre rien. Un seul terme : toucher une suggestion ouvre l'entrée du lexique comme avant ; dès le 2ᵉ terme, elle remplace seulement le terme en cours, le reste est gardé et le clavier reste ouvert. Nouveau module `src/js/suggestions-outils.js` (fonctions pures).
- **Carte des thèmes : la mise à jour 2 (descriptions) est essayée de bout en bout** (28 déc. 2026, tests seulement). Le fichier `carte-themes-mise-a-jour-2.txt` (6 grands thèmes, 59 thèmes) est rangé dans `tests/fixtures/` ; `tests/themes-descriptions.test.mjs` l'importe sur la carte départ + mise à jour 1 (0 erreur, 6 grands thèmes et 59 thèmes changent, noms, passages et versets intacts) et `tests/regles/themes-ecriture.test.mjs` (étape h) l'écrit avec la vraie `ecrireCorrection` sur l'émulateur, relit la fiche, puis l'annule (la fiche revient exactement comme avant). Essais de bout en bout des champs relancés après le changement du sens des champs : `champs-sens`, `clavier-fenetre`, `clavier-outils`, `ecriture-telephone`, `croiser-racine` au vert ; `champs` : un compte d'exemples périmé (12 et non 11) corrigé.
- **Carte des thèmes : résultat sous l'en-tête, et sens des champs (iPhone)** (28 déc. 2026, essai seulement ; tests dans `tests/champs-sens.test.mjs`, `tests/themes-table.test.mjs`, essais `themes-table` et `champs-sens`). (1) « Croiser », « Comparer » et « Chercher » amenaient le résultat à 72-85 px du haut alors que l'en-tête fixe en couvre ≈ 125 : `amener()` mesure maintenant le bas de l'en-tête (`.entete`) ; l'essai vérifie que le haut du résultat est dessous. (2) Champ bloqué sur iPhone : le curseur paraissait à droite de « 33.2 » mais la vraie position était 0 (`dir="auto"`). `equiperClavier` ne pose plus `dir="auto"` : le sens du champ est calculé d'après la première lettre (`sensDuTexte` : arabe → `rtl`, sinon `ltr`, champ vide `ltr`), recalculé à la frappe et quand la page remplit le champ, sans déplacer le curseur ; un `dir` fixé par la page est respecté. Au premier focus d'un champ rempli par la page, le curseur va à la fin (une sélection posée n'est jamais écrasée) ; ensuite l'endroit touché est respecté. Un seul endroit pour tous les champs, recherche principale comprise. **À confirmer par l'auteur sur son iPhone.**
- **Carte des thèmes : « Parcourir » en table des matières, descriptions et ampoules, « Croiser » qui ne remplace plus son champ** (28 déc. 2026, essai seulement, branche `themes/lot-2` ; tests dans `tests/themes-table.test.mjs`, `tests/themes-descriptions.test.mjs`, essai de bout en bout `tests/e2e/themes-table.e2e.mjs`, 40 vérifications à 390 et 1440 px). (1) Table à déplier : grand thème → thème (passages, versets) → passages → versets, avec un niveau « sourate » au-delà de 20 passages ; dans un thème, d'abord les passages où il est principal, puis « Aussi dans », puis « Versets seuls ». La flèche déplie, le texte ouvre (44 px chacun) : un passage ouvre la recherche de sa plage (`#/q/11.84-95`), un verset sa recherche, un thème ou une sourate « Tout envoyer à la recherche » (jusqu'à 400 versets ; au-delà, la liste de la page). La recherche principale acceptait déjà une plage seule et une série de plages : un test le garde. L'arabe d'un verset n'est lu qu'à son ouverture ; ce qui est déplié et la position sont gardés au retour ; « Tout replier », filtre par nom, `#/themes?theme=xxx` ouvre le thème ; « Corriger » reste pour l'admin. (2) Descriptions facultatives (300 caractères) d'un thème et d'un grand thème (`{nom, desc}`, lues par `nomGrand` / `descGrand`), fichier `G|A|Nom|Description` et `T|A|cre|Nom|Description` (une ligne sans description n'efface rien), aperçu, export, annulation, et « Décrire un thème » dans « Les thèmes » de l'admin ; l'aperçu d'import compare sans tenir compte de l'ordre des champs (Firestore les range par ordre alphabétique). Ampoules (une par ligne, rien sans description, avec le rappel que le découpage ne prouve pas le sens d'un mot) : grand thème, thème, sourate (versets, passages, trois thèmes dominants, état de lecture), titre d'un passage, ligne sous un verset, onglet d'une racine. (3) « Croiser », « Comparer » et « Chercher » : l'envoi ne redessine plus la page (elle remontait en haut, le résultat était à 913 px) ; le formulaire et ses champs restent les mêmes éléments, le résultat est amené sous les yeux et annoncé (`role="status"`), le clavier se ferme avant l'envoi, chaque champ a « Effacer » et chaque formulaire « Tout effacer ». Un verset, une plage ou une sourate dans le champ de « Croiser » ne croise pas : « Voir ce verset dans la carte ». Libellé : « et une racine ou un mot (facultatif) ». **Le champ bloqué sur iPhone n'a pas été reproduit : la correction (champ jamais remplacé) reste à confirmer par l'auteur sur son iPhone.**
- **Carte des thèmes, lot 2 : trois retouches de l'essai** (28 déc. 2026, essai seulement, branche `themes/lot-2` ; tests dans `tests/themes-lot2.test.mjs`, `tests/regles/themes-ecriture.test.mjs` étape g, `tests/e2e/themes-lot2.e2e.mjs`). (1) `themes-lecture.js` gardait la première carte lue : après une correction, un import ou une annulation, les pages montraient l'ancienne. Il garde maintenant le module et appelle `lireCarte()` à chaque fois (qui rend la mémoire à jour) ; deux appels en même temps au démarrage partagent une seule lecture. (2) Le bloc « Thèmes des passages » de l'Atelier finit par « … et N autres thèmes » quand il y en a plus de 8. (3) La ligne sous un verset : chaque thème est un lien vers le thème (le principal en gras), puis « Voir dans la carte » ouvre la carte à ce verset ; zones de 44 px espacées. Le plafond de 20 versets du passage est confirmé.
- **Carte des thèmes, lot 2 : verset, racine, Atelier, passage du verset** (28 déc. 2026, essai seulement, branche `themes/lot-2` ; tests dans `tests/themes-lot2.test.mjs`, `croiser-verset.test.mjs`, `atelier-dossier.test.mjs` et `tests/e2e/themes-lot2.e2e.mjs`). (H) Sous un verset seul (Lecture, fiche Tafsir) : « Thème : … », qui ouvre la carte à ce verset ; chargée après le verset, absente si la carte n'est pas lisible. (I) Fiche d'une racine : onglet « Thèmes » près des Amis (thèmes, nombre de versets, comparaison au hasard, lien vers la carte). (J) Atelier : case « Les thèmes des passages » (décochée au départ) pour les trois dossiers (texte libre et projet, racine croisée, verset croisé) ; bloc « Thèmes des passages » qui dit que les thèmes rangent les versets et ne prouvent pas le sens d'un mot ; premier retiré par l'allègement (et dit dans « Dossier allégé » seulement s'il était là) ; carte illisible : dit dans « Dossier incomplet ». (K) Verset croisé : choix « Le passage du verset » (20 versets au plus, les plus proches) à la place des versets d'avant et d'après ; gardé avec l'état du verset ; le dossier le dit. La carte se lit une fois par visite ; ces pages suivent la connexion et la déconnexion sans être redessinées (`themes-lecture.js`). Règles Firestore inchangées.
- **Carte des thèmes : les corrections s'enregistrent enfin** (27 déc. 2026, essai seulement ; tests dans `tests/regles/themes-ecriture.test.mjs` et `tests/e2e/themes-import.e2e.mjs`). Toute correction répondait « La carte a changé pendant que tu corrigeais (version 1, 0 élément) » : `ecrireCorrection` (`themes-donnees.js`) lisait `attendue.version`, alors que `carteEnMemoire()` rend `{ data, carte, horsLigne }` ; la version est dans `attendue.data.version` (trois endroits corrigés). Le nouvel essai fait tourner la vraie fonction sur les émulateurs, avec les vraies règles et un compte admin : installation (v1), import de la mise à jour 1 (v2 : 12 sourates, 130 versets, 111 états de lecture, ligne 2 du journal), relecture égale à l'attendu, annulation (v3 = contenu de la v1), correction d'un passage (v4), vrai conflit (refusé, saisie gardée, passe au second « Enregistrer »). Il échoue avec l'ancien code. Essai de bout en bout : import puis annulation dans la page (« Carte enregistrée (version 2) »). Le peuplement des émulateurs installe maintenant la carte de départ. Textes : « autres sourates ».
- **Carte des thèmes : jusqu'à six thèmes propres par verset, aperçu d'import contrôlé** (27 déc. 2026, essai seulement ; tests dans `tests/themes-corriger.test.mjs`, fichier `tests/fixtures/carte-themes-maj1.txt`). L'import de la mise à jour 1 était refusé à l'enregistrement (« Verset 2:177 : 3 thèmes au plus »). (1) Un verset peut avoir jusqu'à 6 thèmes propres (`MAX_PROPRES = 6`, dans `themes-outils.js`) ; un passage reste à 3 (`MAX_THEMES`). La fenêtre « Donner un thème propre au verset » montre 6 listes (3 pour un passage) et les préremplit : corriger un verset à 5 thèmes n'en efface aucun. (2) L'aperçu de l'import fait les mêmes contrôles que l'enregistrement (`verifierCarte` sur la fiche obtenue) ; au-delà de 3 erreurs, le nombre total est affiché. (3) Le cadre « Sourates validées par l'auteur » ne s'affiche plus vide (parenthèses du second ternaire, bloc sorti dans `htmlPlusImport`). (4) Tests : 5 thèmes propres acceptés, 7 refusés, 4 thèmes de passage refusés, cadre absent sans sourate validée, et le texte complet de « Carte des thèmes : mise à jour 1 » importé sur la carte de départ (12 sourates, 130 versets, 0 erreur). Règles Firestore inchangées.
- **Carte des thèmes : quatre corrections de l'essai de la PR 205** (27 déc. 2026, essai seulement ; tests dans `tests/themes-page.test.mjs`, `themes-corriger.test.mjs`). (1) `#/themes` ouvert ou rechargé restait sur « Chargement… » : la route manquait à `vueDuLien` et à l'expression qui relance le routeur quand la session est prête (`app.js`) ; un test lit les deux expressions et échoue sans la correction. (2) Les ampoules de la page suivent leur titre ou leur étiquette (`position: static`), elles ne s'empilent plus. (3) Import : ligne facultative `R|<sourates>|lu` ou `debut` (`1-114`, `2,5-7`) ; elle change seulement l'état de lecture, jamais celui d'une sourate « validée », et « valide » ne peut pas s'écrire ; l'aperçu la montre, l'export l'écrit (sourates voisines réunies), l'annulation la défait ; un fichier sans ligne R ne change rien. (4) « 4 autres passages » et plus d'espace avant la virgule dans « 65 versets, rangés dans… ». Non vu à l'écran.
- **Carte des thèmes, lot 1 : la table et la page** (27 déc. 2026, essai seulement ; tests dans `tests/themes-outils.test.mjs`, `themes-corriger.test.mjs`, `themes-installer.test.mjs`, `themes-page.test.mjs`, `tests/regles/themes.test.mjs`). (1) Table : une seule fiche Firestore `carteThemes/carte` (grands thèmes, 59 thèmes, 114 sourates, thèmes propres à un verset, état de lecture, version) et `carteThemes/carte/journal/{version}` ; règles fermées (lecture niveau 1, écriture admin, version + 1 et ligne du journal dans le même lot, journal jamais modifié, aucune suppression) ; index exemptés. (2) `npm run installer:themes` (émulateurs par défaut, `--projet essai|prod`, `--ecrire`, confirmation en production) : relançable, une sourate déjà corrigée est montrée, jamais écrasée ; sourates 2, 11 et 36 « lues en entier », les autres « début de chaque verset ». (3) Page `#/themes` « Carte des thèmes » (membres, près de l'Atelier, chargée à la demande) : un champ de recherche et quatre vues. **Chercher** : un verset (thème principal, autres thèmes, thèmes propres, passage avec l'arabe, passages d'avant et d'après, même thème ailleurs), une sourate (bande des passages, thèmes, liste), une racine ou un mot (thèmes avec nombre de versets et comparaison au hasard en mots simples ; « Voir ces versets »). **Parcourir** : six grands thèmes, leurs thèmes, puis les passages (filtre par sourate). **Croiser** : deux thèmes, ou un thème et une racine ; résultat vide dit et « Enlever … » proposé. **Comparer** : deux racines, thèmes communs et propres (exemple à l'ouverture : سلم et جرم). Chaque liste de versets a la barre commune (choisir, copier, garder dans un projet quand la recherche peut être rejouée). Adresses partageables : `?q=`, `?theme=`, `?croiser=`, `?comparer=`. (4) Admin seulement (chargé à part) : corriger un passage (couper, faire commencer ici, réunir, changer les thèmes, thème propre à un verset) avec avant / après, raison courte, journal et « Annuler » ; état de lecture d'une sourate ; thèmes (renommer, créer, réunir, supprimer un thème inutilisé) ; journal avec annulation ; exporter la carte ; importer une mise à jour (aperçu, une erreur bloque tout, une sourate validée ne change que si on la coche). Deux onglets : la transaction refuse, la page relit, dit ce qui a changé et garde la saisie. Non vu à l'écran (390, 1024, 1440 px, deux thèmes) ; pas d'essai de bout en bout.
- **PR 204, deuxième essai : la tâche et les commentaires suivent le projet** (28 déc. 2026, essai seulement ; tests dans `tests/projets-essai2.test.mjs`). (1) Changer de source ou de projet remet la tâche proposée et vide le repérage de l'ancien texte (`reinitialiserChoix`) ; un choix fait à la main reste tant que la source ne change pas (avant : « Interpréter un verset » partait avec « Racine سلم »). (2) « Mes commentaires » suit toujours le projet en cours (`suivreProjet`) ; ce qui est tapé est gardé AVANT tout changement de projet (`avantChangerProjet`), jamais dans un autre projet ; un projet supprimé n'est pas réécrit ; hors projet, un texte par compte. (3) Une seule fonction, `tacheProposee` (`consignes-outils.js`), pour la liste « Ce que ton IA fera » et la consigne envoyée. (4) Le message d'erreur suit le thème (`--msg-erreur` : #b42318 sur page claire, #ff8a80 sur page sombre ; contraste testé). (5) Textes : « note du membre », « Racine سلم » et « Verset 1.1 » sans « croisé avec . », « venus des recherches du projet ». (6) Les anciens titres « Recherche « 1:1 » » deviennent « Verset 1.1 » (`titreMigre`, une fois par visite, seulement s'ils n'ont jamais été renommés). (7) Un contrôle qui arrête la copie ne laisse plus « Uncaught (in promise) Error: arret » dans la console. Règles Firestore inchangées. Non vu à l'écran ; pas d'essai de bout en bout.
- **Atelier : le dossier est toujours complet, « Mes commentaires » avec le projet, corrections de l'essai** (27 déc. 2026, essai seulement ; tests dans `tests/atelier-dossier.test.mjs`, `tests/projets-depart.test.mjs`, `tests/regles/projets.test.mjs`). **Le dossier** : plus de choix Court / Complet, plus de coupe à 40 versets (un projet de 83 versets les garde tous). « Mes commentaires » est tout en haut du dossier, avant les données, dans le dossier d'un texte, d'une racine croisée et d'un verset croisé : jamais coupé ni allégé. Un seul geste, « Copier pour mon IA » : le dossier est préparé avec l'état du moment (source, tâche, commentaires, cases) puis copié ; la copie part dans le clic (`ClipboardItem` avec une promesse, pour Safari iPhone) et, si le navigateur la refuse, le dossier prêt s'affiche avec un bouton « Copier ». « Voir le dossier » (replié, modifiable) et « Télécharger (.md) » restent ; un dossier corrigé à la main n'est refait qu'après confirmation. 40 000 caractères (consignes comprises) sont un objectif : au-delà, `assemblerAllege` (dossier d'un texte) et `allegerDepot` (dépôts de projet) retirent seuls, dans l'ordre, les résumés et textes des articles, les commentaires des articles, les amis les plus faibles, les interprétations les plus anciennes, et le disent dans la page et dans le dossier ; jamais les consignes, « Mes commentaires » ni les versets gardés. Encore trop long : « Dossier long : N caractères. Certaines IA peuvent le refuser ; envoie-le alors en fichier. » **Mes commentaires** gardés avec le projet (champs `mesCommentaires`, 5 000 caractères, et `commentairesT` dans `projets/{id}` ; règles Firestore étendues, titulaire seul ; le plus récemment écrit l'emporte d'un appareil à l'autre) ; hors projet, gardés sur l'appareil ; la phrase d'un ancien projet est reprise une seule fois et ne part plus en double dans le texte à étudier. **Corrections** : (7) l'arabe est isolé (`bdi` ou FSI…PDI, `src/js/arabe-isole.js`) dans les suggestions, « Ajouter à un projet », les avis, la barre du bas et la page du projet ; (8) l'ampoule d'un titre de fenêtre reste collée au titre (une règle pour toutes les fenêtres) ; (9) la page du projet écrit « Racine ظلل » et « Mot « مسلمين » », jamais « r:ظلل » ; (10) retirer la recherche de départ ne donne qu'un seul avis ; (11) un titre automatique suit la recherche de départ, un titre choisi reste ; (12) « Dans N projets » compte aussi un projet lu dans Firebase sans copie sur cet appareil (une lecture de la liste par visite). Non vu à l'écran (390, 1024, 1440 px, deux thèmes) ; pas d'essai de bout en bout.
- **Projets de recherche : un projet part d'une recherche** (27 déc. 2026, essai seulement ; tests dans `tests/projets-depart.test.mjs` et `tests/champs-masques.test.mjs`). (1) « Nouveau projet » (Atelier) : un seul champ, « Recherche de départ », avec les recherches récentes du champ principal en suggestions (verset, versets, racine, mot, expression, sourate ; titre lisible et nombre de versets) ; sans suggestion, « Ouvrir la recherche ». Les versets viennent des mêmes règles que la page des résultats (`recherche-refs.js`). (2) « Ajouter à un projet » : un bouton « Nouveau projet « titre » » puis la liste des projets (✓ devant ceux qui contiennent déjà la recherche) ; plus de formulaire. (3) Titre automatique (« Verset 68.35 », « Racines سلم et جرم », « Sourate 36 »…), modifiable par « Renommer ». (4) Plus de « Ta question », de cible ni de phrase ; le champ `question` du document reste rempli seul (règles Firestore et anciens projets inchangés ; la phrase d'un ancien projet part encore dans le dossier). (5) La première recherche du projet décide : un verset -> interpréter, une racine -> étudier, un mot ou une expression -> étudier un mot ou une racine ; plusieurs versets, plusieurs racines, une sourate -> le membre choisit (phrase adaptée) ; si on la retire, la suivante prend sa place et la question automatique la suit. Carte « Recherche de départ » avec « Ton IA fera : … ». (6) Un projet qui part déjà de la même recherche (« 68.35 » = « 68:35 », voyelles ignorées) montre sa fiche : « Ouvrir le projet » ou « En créer un autre » ; depuis les résultats, une recherche déjà dans le projet n'y est pas ajoutée deux fois. (7) Sourate de plus de 144 versets : avertissement avant la création. (8) Ampoules « Nouveau projet » et « Ajouter à un projet ». (9) Cause du double d'ampoules d'un champ masqué : le clavier et l'ampoule se posaient sur un champ dont l'enveloppe était masquée (`champs.js`, `clavier.js`, `aides.js` : un champ masqué n'a ni clavier ni ampoule, il les reçoit quand il apparaît). (10) Ampoules Livres « Statut et type » et Atelier « Source du texte ». (12) Une recherche reste libre, ou va dans un ou plusieurs projets, chacun avec ses propres choix : « Dans N projets » au-dessus des résultats (lu dans les copies locales) et dans les suggestions ; effacer une recherche de l'historique ne touche à aucun projet, supprimer un projet ne retire rien de l'historique.
- **Ampoules et guidage des projets de recherche** (26 déc. 2026, essai seulement ; tests dans `tests/ampoules.test.mjs`). Règle générale : une ampoule au plus par ligne ou par bloc de choix, là où un choix a une conséquence, sans répéter l'étiquette. (1) La barre des listes de versets n'a plus qu'une ampoule, « Choisir et classer » (celle de « Projets de recherche » ne s'ajoute plus à côté). (2) Page du projet : les cinq ampoules suivent chacune leur titre (elles étaient en position absolue, superposées). (3) Texte de « Recherches du projet » corrigé (le retrait demande pour les versets). (4) Ampoule à côté de « Ta question », dans le formulaire et dans la fenêtre de modification (un seul champ commun, `champQuestionHtml`). (5) Atelier, « Mes recherches » : ampoule à côté de « Nouveau projet ». (6) Projet libre à plusieurs racines : la phrase « Ce projet réunit plusieurs racines : choisis ce que ton IA doit faire. » s'écrit sous la liste des tâches, et « Rassembler le dossier » prévient avant de partir sans consigne. (7) `ampoulesEnDouble` (aides-outils.js) et un test qui échoue si une ligne de code ou un bloc rendu porte deux ampoules ; inventaire des autres écrans : aucun autre cas (chaque ampoule est dans un titre distinct).
- **Projets de recherche : question libre et petites corrections** (26 déc. 2026, essai seulement ; tests dans `tests/projets-corrections.test.mjs`). (1) Une recherche « r:ظلل » (une seule racine) propose « Étudier une racine » avec cette racine, au lieu de « Question libre ». (2) Un projet sans croisement (recherches de texte seulement) ne reçoit plus « interpréter un verset par croisement » avec ses 31 références : avec une seule racine, la tâche est « étudier un mot ou une racine » ; sinon l'Atelier le dit et le membre choisit la tâche. (3) Échec des règles « on ne crée pas un projet au nom d'un autre » : cause trouvée, ce n'est pas la règle. Lancés sans `--test-concurrency=1` (que le script `test:regles` met), deux fichiers de règles partageaient la base de l'émulateur et chacun la vidait sous les pieds de l'autre. Le fichier des projets a maintenant sa propre base ; un test garde `--test-concurrency=1`. (4) « r:سلم + r:جرم » est lu comme deux racines (le préfixe `r:` ou `m:` peut précéder chaque terme).
- **Projets de recherche : trois dernières corrections** (26 déc. 2026, essai seulement ; tests dans `tests/projets-corrections.test.mjs`). (1) Modifier la question d'un projet ne perd plus le verset ou la racine (`renommerProjet` passe par `normaliserQuestion`). (2) Un onglet resté ouvert pendant une mise en ligne ne montre plus « The requested module … does not provide an export » : il affiche « Nouvelle version d'Alfamous » avec « Recharger » (`module-perime-outils.js`) ; les champs à brouillon sont gardés. (3) Supprimer un projet : bouton à l'écart sur la page du projet, avec confirmation ; règle `delete` (titulaire seul, un projet jamais envoyé se supprime sans erreur) testée à l'émulateur ; un autre appareil qui avait déjà vu le projet dans Firebase l'oublie au lieu de le recréer (drapeau « envoyé » par appareil ; la suppression l'emporte sur des changements non envoyés).
- **Projets de recherche : corrections des essais des lots 1 et 2** (26 déc. 2026, essai seulement ; page Notion « Atelier : projets de recherche… », points 1 à 9, un test par point : `tests/projets-corrections.test.mjs`). (1) **Bloquant** : la règle Firestore refusait de lire un projet qui n'existe pas encore, donc la transaction de création échouait et aucun projet n'arrivait dans Firebase ; `get` est permis à un membre connecté pour un projet absent (un projet qui existe reste lu par son titulaire seul) ; test à l'émulateur avec la vraie transaction. (2) Un refus de Firebase n'est plus présenté comme « hors ligne » : il est dit, avec « Réessayer » (nouvelle option `action` de `avis`). (3) La question garde sa cible : le verset à interpréter (`question.ref`) ou la racine à étudier (`question.racine`), demandé dans le formulaire (proposé quand la recherche ne donne qu'un verset) et modifiable sur la page ; le dossier part de cette cible. (4) Dossier de projet : « via » est écrit sur tous les versets joints, les chiffres de l'inventaire sont comptés sur tous, et il dit combien sont croisés et combien viennent des autres recherches. (5) Un verset écarté n'apparaît nulle part (sauf le verset étudié) ; un endroit qui perd un verset n'est plus annoncé. (6) Plus de texte répété entre versets joints, contexte et « à proximité » ; la phrase des proches est corrigée. (7) Retirer une recherche demande si l'on retire aussi les versets que seule elle a apportés ; les versets cochés à la main restent. (8) La page du projet montre la liste d'articles du dossier (même calcul), pas tous ceux qui citent un verset gardé. (9) Consigne « verset » 5.7 : MOTS DÉCISIFS donne le nombre total de versets joints et 3 à 6 références parlantes (tous si 6 ou moins) ; le contrôle du retour s'adapte ; la 5.6 est gardée dans `consignes-depart-v56.mjs` ; la réserve des consignes passe à 11 000.
- **Atelier : projets de recherche, lot 2** (26 déc. 2026, essai seulement). (1) Page du projet `#/projet/<id>` (`src/js/projet-page.js`) : question (modifiable), recherches (retirer), versets gardés et écartés (écarter, remettre ; liste qui défile, compteur, filtre), articles liés (écarter, remettre) et taille estimée du dossier, avec avertissement avant 40 000 caractères. (2) « Mes recherches » de l'Atelier liste maintenant les projets (« Nouveau projet » si la liste est vide) ; choisir un projet en fait le projet en cours. (3) Le dossier réunit les versets gardés de **toutes** les recherches du projet, sans verset en double, sans les versets ni les articles écartés ; la recherche qui porte le dossier est choisie par la question du projet (verset, racine, libre). (4) Le contrôle de la réponse (code et preuves du dossier) est gardé dans le projet : « Lire la réponse » marche aussi depuis un autre appareil. L'ancienne liste de croisements de session et de recherches récentes ne figure plus dans « Mes recherches » (l'historique des recherches reste sous le champ de recherche).
- **Atelier : projets de recherche, lot 1** (26 déc. 2026, essai seulement). Un bouton « Ajouter à un projet » apparaît après chaque recherche aboutie (résultats, croisement de racines, croisement d'un verset, même pour un seul verset) : on choisit un projet ou on en crée un (titre, question verset / racine / libre). Le projet en cours s'affiche dans la barre du bas, la sélection est gardée par projet (un verset écarté reste écarté) et synchronisée entre appareils verset par verset ; au-delà de 50 versets l'ajout demande. Sans projet, tout marche comme avant. Nouveau : `src/js/projets.js`, `src/js/projets-outils.js`, collection Firestore privée `projets/{id}` (règles + tests), crochets facultatifs dans `selection.js`.
- **Atelier : dossier allégé et consignes version 5.6** (26 déc. 2026, d'après les essais réels du jour avec DeepSeek ; essai seulement). (A) Dans un dépôt de croisement (racine et verset), le texte des articles n'est plus joint : titre et adresse, avec « (texte non joint, non exigé : ouvre l'adresse si tu as accès au web ; sinon, continue sans) », et l'inventaire dit « tous avec titre et adresse seulement, non exigés ». Case facultative « Joindre le texte des articles », décochée, visible seulement pour un croisement ; « réviser » et « écrire » gardent leurs articles. Les versets, le lexique et les interprétations restent dans le texte (l'essai avec versets en liens a échoué : deux fausses preuves sur trois). (B) Consigne « verset » 5.6 : la LECTURE est en français, sans mot arabe ni translittération, avec le sens de travail à la place de chaque mot ; l'INTERPRÉTATION est dans les mots des sens de travail, sans traduction courante ; relecture de chaque verset cité avant de rendre le bloc. (C) Règles communes, « emploi unique » : si le verset ne donne que la place du mot, dire cela et rien de plus ; un sens pris au lexique ou à une interprétation est nommé comme tel, avec son auteur. La 5.5 est gardée dans `consignes-depart-v55.mjs`. La réserve des consignes passe à 10 500. (D) Corrections : « Cite toujours la référence » donne le verset étudié ; 6.124-125 n'est plus compté en plus de 6.123-125 (six endroits) ; la ligne « versets choisis par ailleurs » n'est plus dans le texte pour l'IA (elle était recopiée dans DONNÉES MANQUANTES) ; un seul verset joint : « le seul verset joint est le verset étudié, n° 1 » ; « Mes recherches » est relue à chaque ouverture et à chaque clic. (E) Retour : une LECTURE qui garde de l'arabe ou une translittération (muslimīn, mujrimūn) est signalée, sans bloquer. Tests : `tests/essai6.test.mjs`. La racine بكم n'est pas touchée (chantier à part).
- **Atelier : consignes version 5.5 (interpréter, paire unique, emploi unique)** (26 déc. 2026, essai seulement). L'IA de l'auteur rendait un inventaire d'emplois et non une interprétation, parce que les consignes l'arrêtaient ou lui interdisaient de donner un sens. (1) Six consignes changent (`commune`, `etudier`, `etudier-mot`, `verset`, `reviser`, `ecrire` ; `eprouver` et `publier` restent) : un sens déduit des versets n'est pas une supposition ; l'IA s'arrête seulement pour une donnée exigée par la tâche (un lexique, des commentaires ou des versets non joints se notent dans MANQUE) ; règle « mot rare, paire unique, emploi unique » ; que faire quand le membre demande plus fin ; un mot étudié reçoit toujours un sens ; le bloc VERSET a une rubrique INTERPRÉTATION (trois à six phrases) et un sens de travail par mot ; « nuancer » ou « réviser » demande un texte de remplacement. La version 5.4 est gardée dans `scripts/lib/consignes-depart-v54.mjs` et reconnue par `installer:consignes` (une consigne que l'admin a modifiée n'est jamais écrasée). (2) Le contrôle du retour lit INTERPRÉTATION (après LECTURE) et CONTEXTE (après APPUIS) comme des rubriques à part, au lieu de les prendre pour la suite de la rubrique d'avant ; un ancien bloc sans INTERPRÉTATION reste publiable, avec un avertissement. (3) Pour un bloc VERSET, chaque ligne de MOTS DÉCISIFS est comparée aux versets joints qui contiennent la racine : un verset joint non cité est signalé (cas réel : 6.125 pour سلم), sans bloquer ; un mot dans plus de 200 versets n'est pas vérifié. (4) La réserve des consignes dans la limite de 40 000 caractères passe de 7 500 à 9 900 (règles communes + consigne du verset : 9 781 caractères) ; le dossier d'un verset joint un article de moins quand il le faut. Tests : `tests/essai5.test.mjs` (et trois tests de la 5.3 et 5.4 qui lisent désormais la version 5.4 gardée). (5) Paire unique : quand deux mots décisifs ne se rencontrent que dans le verset étudié, le dossier joint les endroits où ils se suivent à deux versets au plus dans une même sourate (pour 68.35 : 5.2-3, 6.54-55, 6.123-125, 10.82-84, 30.53-55, 36.58-59), huit au plus (les plus proches d'abord), marqués « à proximité », non numérotés et jamais comptés parmi les emplois ; l'inventaire les liste. Emploi unique : un mot décisif présent dans un seul verset (رمض, 2.185) est signalé « emploi unique » dans l'inventaire et le contexte passe de 2 à 4 versets de chaque côté. Ces versets comptent dans les 40 000 caractères avant les articles (un article de moins si nécessaire). Décisions de l'auteur du 26 déc. 2026.
- **Firestore bloqué, étape 2 : une seule copie locale par onglet, par défaut** (26 déc. 2026). Le réglage de copie locale par défaut devient « un seul onglet » (`persistentSingleTabManager`, l'onglet qui démarre prend la main) sur ordinateur aussi, comme dans l'application installée : un onglet gelé ne retient plus les autres (6,7 s mesurées avant, 0,12 s après). Mesuré sur l'essai avec deux onglets : l'ancien onglet continue de lire sans erreur quand un nouveau lui prend la copie, et sa copie reste lisible. Les écritures de l'ancien onglet n'ont pas pu être testées (il faut un compte sur l'essai). Choix de l'auteur toujours possible dans À propos › Mesurer la vitesse (« partagée entre onglets », « aucune »).
- **Règle 1 de CLAUDE.md : accord explicite avant toute fusion ou mise en production** (décision de l'auteur du 25 déc. 2026, textes seulement). Remplace « Fusion et mise en production sans confirmation (accord permanent) ». Un prompt collé par l'auteur qui le demande vaut accord, pour ce qu'il nomme seulement ; jamais une PR de code qui n'a pas été essayée sur l'essai. Ajout d'un renvoi à la règle 1 dans « Ce que l'auteur demande » ; décision ajoutée à `docs/DECISIONS.md` (l'entrée du 30 nov. n'est pas réécrite). Les permissions de `.claude/settings.json` (`gh pr merge`, `firebase deploy`) ne sont pas touchées : liste soumise à l'auteur.
- **Firestore bloqué : un message au lieu d'une page vide (étape 1)** (26 déc. 2026). Deux lectures de suite sans réponse alors que l'appareil est en ligne (cause reproduite : un autre onglet Alfamous gelé retient la copie locale partagée, jusqu'à 6,7 s) ouvrent une fenêtre « Alfamous ne répond pas » avec « Réessayer » (relance le canal et relit la page) et « Recharger sans copie locale » (réglage « aucune »). Le message dit que la lecture et l'écriture hors connexion sont coupées sur l'appareil tant que ce réglage reste ; après le rechargement, un bandeau propose « Remettre le réglage normal ». Ce que tu écris dans les champs de la page est gardé (jamais un mot de passe) et remis après le rechargement, avec un avis. L'étape 2 (copie réservée à un onglet par défaut sur ordinateur) n'est pas faite. Suite (26 déc., contrôle de claude.ai) : (1) toutes les lectures par `avecDelai(F.get…)` sont maintenant comptées, par `lireDelai` (hypothèses, consignes, dossier de l'Atelier, livres, propositions…), jamais les écritures ; une règle testée refuse tout nouvel `avecDelai(F.get…)`. (2) Au retour, la saisie gardée lors du rechargement l'emporte sur un brouillon plus ancien (sauf si tu as déjà retapé dans le champ) ; Alfamous ne dit « remis » que si tout l'est, sinon une fenêtre montre le texte non remis avec « Copier ». (3) Le bandeau « Copie locale coupée » se place au-dessus de la barre Aperçu / Copier / Vider. (4) Chapitre de livre : copie locale à chaque frappe (1,5 s) et à la sortie ; au retour, « La reprendre » ou « L'ignorer » ; effacée après un enregistrement réussi (`livres-copie-locale.js`). Les articles avaient déjà leur copie locale. (5) Deux retouches : l'écriture différée (400 ms) d'un champ retiré de la page n'écrit plus rien ; deux lectures lancées ensemble qui échouent ne comptent que pour un échec « de suite » (une vague). Fichiers : `connexion-bloquee-outils.js` (calculs), `connexion-bloquee.js` (fenêtre, bandeau), `firebase.js` (`avecRelance` compte les échecs), `app.js`. Test : `tests/connexion-bloquee.test.mjs`.
- **Atelier : le texte tapé n'est plus perdu au rechargement** (26 déc. 2026). Cause (reproduite en vrai rechargement, sur `main`) : après un passage par le lexique et un retour à l'Atelier, le champ « Le texte à étudier » est redessiné avec le texte déjà tapé ; il n'était plus suivi par le brouillon (seuls les champs vides l'étaient), et l'ancien champ, retiré de la page, gardait ses écouteurs de sortie, qui réécrivaient son ancien texte au rechargement. Maintenant : le champ de l'Atelier est suivi même rempli (`data-brouillon="oui"`), et un champ retiré de la page n'écrit plus rien et retire ses écouteurs (vaut pour tous les champs à brouillon : commentaires, réponses, témoignages). Test : `tests/brouillon-champ.test.mjs` ; essayé avec de vrais rechargements (premier affichage, ajout, après « Mes recherches », après le lexique).
- **Ménage de l'ancienne application, étapes 1 et 2** (26 déc. 2026). `CLAUDE.md` règle 6 : le texte arabe (`donnees/texte`, `donnees/mots`) et les définitions des membres (Firestore) ne se modifient pas sans l'accord de l'auteur (plus de nom de fichier de l'ancienne application). `.claude/settings.json` : retrait des deux interdictions `fTabVersets1.js` / `fTabLexique1.js` et de l'autorisation `git rebase`, contraire à la règle 2. `docs/LECTURE-AUDIO.md` : mention `fTab` corrigée. **Étape 3, avec l'accord de l'auteur (26 déc. 2026)** : retrait des 9 scripts à usage unique (`importer`, `importer-articles`, `importer-interpretations`, `reunir-commentaires`, `donnees-biblio`, `migrer-attente`, `migrer-contact`, `migrer-fiches-articles`, `migrer-hors-texte`), de leurs modules (`scripts/lib/import.mjs`, `import-articles.mjs`, `import-interpretations.mjs`, `reunir-commentaires.mjs`, `commentaires.mjs`, `csv.mjs`), de leurs 4 tests, des 8 commandes npm correspondantes, des 2 autorisations `importer` de `.claude/settings.json` et de la section « Importer les commentaires de l'ancienne application » du README ; mentions des docs et commentaires mises au passé. Chaque script avait servi en production (vérifié à blanc le 25 déc. : rien à migrer) ; ils restent dans l'historique Git. Gardés : `migrer-noms`, `tanzil`, `corriger-racines`, les consignes de départ. `docs/LECTURE-AUDIO.md` : « les versets affichés viennent de `donnees/texte/*.json`, en lecture seule ».
- **Atelier : trois corrections du dossier d'un verset, détail du statut, consigne « verset » version 5.4** (26 déc. 2026). (1) La limite de 40 000 caractères porte sur le dossier entier (consignes comprises) et non sur les articles seuls : les articles qui citent le verset étudié passent d'abord, puis ceux qui étudient un mot décisif ; trois textes entiers au plus, dans le budget restant ; les autres gardent titre et adresse (« non exigés »). Un dépôt de croisement avertit dès 40 000 caractères sous le champ. (2) L'inventaire donne les comptes par mot : « جرم : dans 5 des 12 versets joints (65 dans le Coran) ». (3) Quand on change de source, de tâche ou de texte, un bandeau dit « Dossier d'avant : rassemble de nouveau » au-dessus de l'ancien dossier. Fenêtre du statut : « 65 versets classés sur 65 » quand tout est classé. Consigne « verset » 5.4 : les articles joints ont une place (étape 1) et une lecture qui contredit un article se dit en « autre lecture ». Tests : `tests/essai4.test.mjs`.
- **Atelier : huit corrections du lot G, consigne « éprouver » version 5.4** (26 déc. 2026). (1) La fenêtre « Noter le statut » montre côte à côte l'interprétation publiée et le sens éprouvé lu dans le bloc ; le statut n'est écrit que si le membre coche « C'est bien le sens que j'ai éprouvé », et le sens (400 caractères au plus) est gardé dans `epreuve.sens` et affiché sous l'interprétation. (2) Nouveau statut « mis à l'épreuve par NOM · 35 versets sur 127 résistent » quand des versets résistent ou restent indécis : « éprouvé » seulement si aucun ne résiste et aucun n'est indécis (règles Firestore comprises). (3) Les vrais nombres sont gardés (`nbResistent`, `nbNeSaisPas`) en plus de la liste coupée à 60. (4) Lecture des hypothèses en échec : message et « Réessayer » sous « Tes mots croisés ». (5) Marque pas encore partagée : « Pas encore partagée » et « Réessayer », sans doublon (le document est demandé au serveur avant d'écrire). (6) Retirer une marque jamais partagée n'envoie plus rien. (7) La liste des mots ne saute plus quand « Tes mots croisés » apparaît. (8) Phrase du mot très fréquent : « les versets rapprochés seulement par ce mot ne prouvent presque rien ». Consigne « éprouver » 5.4 : une raison de résistance n'est jamais la traduction courante du mot (archive `consignes-depart-v53.mjs`). (9) Trouvé au test à deux comptes : un panneau ouvert avant que la session soit prête ne lisait jamais les hypothèses des autres membres ; elles sont relues dès que la session change. Tests : `tests/epreuve-statut.test.mjs`, `tests/hypotheses.test.mjs`, `tests/regles/hypotheses.test.mjs`.
- **Atelier : lot G, hypothèses partagées et statut de l'épreuve** (25 déc. 2026). (1) Hypothèses : sous chaque mot croisé d'une racine, le membre voit l'avis des autres (« 3 proche, 1 opposé · dernier : proche, NOM, le DATE ») et peut le reprendre d'un geste (« Reprendre ») ; rien n'est coché à sa place. Chaque choix du membre est partagé avec les membres seulement, signé de son nom (une hypothèse par membre et par paire de racines, `hypotheses/{uid}_{a}_{b}` ; création comptée dans la limite de fréquence, changement de marque non) ; `src/js/hypotheses.js`, `hypotheses-outils.js`, `croiser.js`. Le dépôt pour l'IA ne contient que la marque du membre. (2) Statut de l'épreuve : champ facultatif `epreuve` sur l'interprétation du lexique ; « Noter le statut sur mon interprétation » sous un bloc ÉPREUVE (`retour-ia-statut.js`, `epreuve-statut-outils.js`) ; « éprouvé par NOM » seulement quand tous les versets sont classés, sinon « provisoire · 47 versets étudiés sur 127 » (aussi écrit quand on publie au lexique sans épreuve) ; un texte modifié retire « éprouvé ». (3) Suppression de compte : hypothèses prises en compte (`functions/suppression.js`). Règles : `firestore.rules`, tests `tests/regles/hypotheses.test.mjs`, `tests/hypotheses.test.mjs`, `tests/epreuve-statut.test.mjs`. Coût Firestore : une lecture bornée (≤ 400) à l'ouverture du panneau d'une racine, une écriture par choix ; négligeable.
- **Atelier : sept corrections après l'essai du verset 68.35 et de « mon propre sens », consignes version 5.3, racines des articles en production** (25 déc. 2026). (1) L'épreuve est rangée en blocs de 32 versets au plus (« ### Bloc 2 sur 4 (n° 33 à 64) »), un seul dépôt ; jusqu'à 40 versets, un seul bloc ; (2) la limite d'un bloc [ÉPREUVE] passe de 4 000 à 12 000 caractères (non publié ; les autres blocs gardent 4 000) ; (3) le panneau du verset et l'inventaire disent combien de versets réunissent chaque paire de mots (« سلم + جرم : seulement le verset étudié ; سلم + جعل : 7 autres ») et préviennent qu'un mot dans plus de 300 versets « rapproche peu » ; (4) le dossier du verset joint le texte entier des articles qui étudient un des mots décisifs (jusqu'à 40 000 caractères), compte les autres, et l'inventaire le dit (code partagé avec la racine croisée) ; (5) un seul mot coché : « Coche un deuxième mot pour croiser » (sauf un mot rare) ; (6) « Il y a déjà du texte » depuis Mes recherches : « Remplacer » est le bouton principal ; (7) le contrôle du bloc [VERSET] signale, sans bloquer, un mot moitié latin moitié arabe et les références absentes du dossier (versets joints et contexte exceptés), avec le message à renvoyer. Consignes **version 5.3** (« Interpréter un verset » par croisement, « Éprouver un sens » par blocs) ; la 5.2 est gardée dans `consignes-depart-v52.mjs`. Les racines des 88 articles de la liste validée ont été écrites en production par `npm run remplir:racines` (champ `racines` seulement, vérifié sur les 210 articles). Tests : `essai3.test.mjs`.
- **Atelier : lot D, croiser les mots d'un verset** (25 déc. 2026). Sous la fiche d'un verset (`#/tafsir/68:35`), un panneau « Croiser les mots du verset » : on coche les mots décisifs (les plus rares d'abord ; trois au plus conseillés), seuls les versets où ils se croisent sont gardés (un mot rare, 50 versets ou moins, apporte tous les siens ; case pour le décocher). **Le verset étudié est toujours dans le résultat, en tête** (68.35 n'arrive plus en 12e position) ; les deux versets avant et après (même sourate) sont joints au dépôt, marqués « contexte » et jamais comptés. Le résultat se choisit comme les autres listes (cases, barre du bas, choix à la main gardés quand un mot change). Le croisement apparaît dans Atelier › Mes recherches ; le dépôt (`assemblerVerset`) porte l'inventaire, les versets numérotés n° 1…, les preuves demandées, les interprétations du verset (avis signés : le mot à mot qu'elles contiennent n'est pas une donnée établie), le lexique des mots décisifs et le code de fin ; la tâche conseillée est « Interpréter un verset ». Même si le membre décoche 68.35, il reste joint en n° 1. Modules `croiser-verset-outils.js` (pur) et `croiser-verset.js` (écran, chargé à la demande), tests `croiser-verset.test.mjs`. Pas encore fait : le sens du lexique à côté de chaque mot (une lecture par mot), les hypothèses partagées et le statut de l'épreuve (lot G).
- **Atelier : cinq corrections après le deuxième essai réel, consignes version 5.2, racines des articles** (25 déc. 2026). (1) Le message à renvoyer à l'IA cite aussi les versets inventés ou hors dossier (« Retire 64.73, 71.79… ») et les versets classés deux fois, en un seul message ; (2) l'épreuve ne compte que les versets du dossier (un verset inventé ne « tient » plus) : le total est juste ; (3) le dossier d'une racine croisée joint le **texte entier** des seuls articles qui étudient la racine (tant que le total reste sous 40 000 caractères), les autres articles ne sont que comptés (« non joints, non exigés ») : plus de résumés qui donnent des conclusions à l'IA ; (4) « Éprouver mon propre sens » : choisir la tâche « Éprouver un sens » sans étude ouvre une fenêtre (racine en arabe, sens en une phrase) et prépare l'épreuve sur tous les versets de la racine ; (5) si une nouvelle version d'Alfamous attend (page restée ouverte), « Rassembler le dossier » le dit et propose de recharger. Consignes **version 5.2** (commune, étudier, éprouver) : décision INCOMPLET limitée à deux cas, négation 6.125 / 3.64, articles sans texte non exigés, sens sans étiquette « F1 », épreuve ligne par ligne sans liste de sens ; installées sur l'essai par `npm run installer:consignes` (une consigne ou une note `Skill_` modifiée n'est jamais écrasée ; version 5.1 gardée dans `consignes-depart-v51.mjs`). Nouveau script `npm run remplir:racines` : pose les racines de la liste validée (88 articles) sur le seul champ `racines`, essai à blanc par défaut, sauvegarde des valeurs actuelles dans `%USERPROFILE%\sauvegardes\`, confirmation en production. Tests : `essai2.test.mjs`.
- **Atelier : lot F, « Éprouver un sens » sur les versets restants** (25 déc. 2026). Après une étude (LEXIQUE avec un SENS), le retour de l'IA propose « Éprouver ce sens sur les versets restants » (79 pour سلم) : Alfamous prépare un dossier d'épreuve (SENS À ÉPROUVER, inventaire compté, versets numérotés n° 1…, preuves demandées, code de fin) avec seulement les versets non encore étudiés, déduits des dépôts gardés. Si tous les versets ont déjà servi, une fenêtre propose « Éprouver sur tous les versets de la racine » (conversation neuve). La réponse ÉPROUVE est contrôlée contre le total (« confronté aux 127 versets »). Le statut n'est pas encore enregistré (champ Firestore `epreuve` = lot G). Module `epreuve.js`, tests `epreuve.test.mjs`.
- **Atelier : corrections après l'essai réel avec DeepSeek (سلم croisé) et consigne « étudier » 5.1** (25 déc. 2026). (1) Les versets du dépôt sont numérotés « #### n° 17 — 5.111 » et les preuves « versets n° 9, n° 25 et n° 45 » : `[17/48]` se lisait 17.48, un vrai verset. (2) Le contrôle survit au rechargement : le code, les preuves et les versets du dépôt sont gardés dans le stockage local (dix dépôts au plus, sans fonction) ; la réponse est comparée au dépôt de son code, sinon au plus récent ; s'il n'y en a plus : « Dossier d'origine introuvable : code et versets non comparés ». (3) CROISEMENTS : chaque mot doit citer tous ses versets communs ; l'oubli est nommé avec la phrase à renvoyer (3.102 et 4.92 pour أمن). (4) Un verset classé deux fois (deux familles, ou une famille et NON CLASSÉS) est signalé. (5) Articles : l'inventaire dit « aucun article relié à ces racines, et aucun ne cite ces versets » et le dépôt joint aussi les articles qui citent les versets choisis. (6) Le contrôle dit ce qu'il a vérifié : « 12 références de versets existent ; 3 versets cités en entier se trouvent dans le Coran » (ou « rien à vérifier »). (7) « Et maintenant ? » : un long collage devenu fichier joint est normal ; coller toute la réponse, fiche comprise. (8) Deux tâches : « Étudier une racine par croisement » (conseillée pour un croisement) et « Étudier un mot ou une racine » (dossier complet, texte collé). Consigne « étudier » version 5.1 (négation, une seule famille, sens non convenu, « pas de sens unique trouvé », référence jamais numéro). `npm run installer:consignes` met aussi à jour titre, description et ordre quand ils sont encore ceux d'une version de départ.
- **Atelier d'interprétation : dépôt version 4, « Mes recherches » (lot E) et consignes version 5** (25 déc. 2026). (1) Nouvelle source « Mes recherches » dans « D'où vient le texte ? » : tes croisements de mots en cours (racine, mots, versets au croisement, versets choisis) puis tes recherches récentes, 50 au plus. Si tu n'as pas tout choisi, une fenêtre le dit : « Choisir les 37 » ou « Continuer avec 3 » (le dépôt ne contient que les versets choisis). (2) Le dépôt d'un croisement (`depot-croise-outils.js`, `depot-croise.js`) : inventaire compté par Alfamous en tête (racine, versets annoncés et joints, non joints, voisins, mots croisés avec leur marque, lexique « vide » ou « non lu », articles, commentaires), « PREUVES DEMANDÉES » (trois numéros au hasard : début, milieu, fin), versets numérotés `#### [12/48] 2.208` avec l'arabe seul, voisins marqués « pour le contexte, non compté », et la dernière ligne `FIN DU DOSSIER. Code : XXX-0000` (code tiré au hasard à chaque dossier). Le dossier ordinaire reçoit aussi le code de fin. (3) Retour de l'IA (`retour-controle-outils.js`) : les blocs `[ÉPREUVE racine]` et `[CONTRÔLE]` sont reconnus (jamais publiés) ; la fiche est comparée au dépôt (code, preuves, nombre de versets) ; les rubriques manquantes ou dans le désordre sont nommées avec la phrase à renvoyer à l'IA ; la couverture (« 53 versets classés sur 127 », absents, versets sans la racine) est comptée par Alfamous ; « STATUT : établi » devient « à valider ». Rien de cela ne bloque : seuls un verset ou un arabe faux bloquent, comme avant. (4) Consignes version 5 (`scripts/lib/consignes-depart.mjs`) : protocole strict en quatre phases, « Étudier une racine par croisement », nouvelle tâche « Éprouver un sens » (`eprouver`), interpréter un verset, réviser, écrire, publier. `npm run installer:consignes` les passe de la version 1 ou 2 à la version 5 seulement si l'admin n'y a pas touché (consigne et note `Skill_` modifiées : jamais écrasées). Pas encore fait : l'épreuve dans l'application (lot F), les voisins du verset et le verset étudié en tête (lot D), le partage des hypothèses (lot G), le découpage d'un dossier trop long en parties, le texte entier des articles (titre, résumé et adresse seulement).
- **Croiser les mots, lot C : corrections de l'auteur** (25 déc. 2026). (1) « Remplacer » donne aux versets gardés l'origine de la nouvelle liste : changer un mot ne laisse plus de choix automatiques orphelins (test avec le parcours r:سلم → أمن → كفر : 31 puis 7 versets). (2) L'ajout à la main accepte un mot (مجرم, إسلام) : sa racine est proposée avec un bouton, jamais la racine étudiée ; deux mots (شرك ظلم) sont ajoutés séparément. (3) Bouton « Croiser les mots ↓ » en haut de l'onglet Amis. (4) Racine de 50 versets ou moins : « Cette racine n'a que N versets : tu peux tous les prendre », avec un bouton ; le croisement reste possible. (5) Textes : « sans devoir lire ses 127 versets » ; pour un mot très fréquent : « très fréquent, il réduira peu la liste ».
- **Croiser les mots, lot C : le panneau « Croiser » d'une racine** (25 déc. 2026, maquette `docs/maquettes/croiser-les-mots.html`). Sur la page d'une racine, dans l'onglet « Amis », sous le tableau : « Croiser les mots ». On choisit quelques mots qui accompagnent la racine (deux listes : les plus fréquents, les plus liés ; ou un mot ajouté à la main, voyelles tolérées) ; seuls les versets où la racine et ces mots se trouvent ensemble sont gardés. « Aussi dans les versets voisins » (0 au départ, jusqu'à 5, même sourate) : le verset voisin qui contient le mot est joint, marqué « voisin, pour le contexte » et jamais compté. Pour chaque mot choisi, ton hypothèse (proche, opposé, à voir ; les boutons n'apparaissent que pour un mot choisi). Sous le curseur, le nombre de versets, de caractères et l'avertissement de taille (à 40 000 caractères, consignes comprises : « réduis les versets voisins »). « Voir les versets croisés » ouvre la liste : case « Choisir », pastille (à la main, automatique, écarté, hors du croisement), mots d'appui, voisins ; « Tout choisir » sous la liste (lot B). Changer un mot ou les voisins ne recalcule que les choix automatiques : ce que tu as coché à la main ou décoché ne bouge pas. **La racine étudiée est refusée** parmi ses propres mots (« C'est la racine que tu étudies : … elle garderait ses 127 versets, donc tout »), à la saisie et dans le calcul. Les choix du panneau sont gardés le temps de la session. Nouveaux : `src/js/croiser.js` (écran), `src/css/croiser.css`, `verifierAjout`, `normaliserEtat` et `nettoyerRacine` dans `croiser-outils.js`, scénario `tests/e2e/croiser-racine.e2e.mjs` (écrit, non lancé). Les hypothèses ne sont pas encore partagées (lot G) ni envoyées à l'atelier (lot E).
- **Croiser les mots, lot B : une sélection avec statuts et « Tout choisir »** (25 déc. 2026, maquette `docs/maquettes/croiser-les-mots.html`). Chaque verset de la sélection a un statut : « à la main » (coché par toi, il prime toujours), « automatique » (choisi par « Tout choisir ») ou « écarté » (décoché à la main : « Tout choisir » ne le reprend pas). Sous toute liste de résultats d'au moins 2 versets (recherche, racine…), une barre « Tout choisir (N) · Tout désélectionner » avec ampoule et compteur (« 2 choisis sur 127 · 1 écarté à la main ») : elle choisit tous les versets de la liste, même ceux qui ne sont pas encore affichés. Si la sélection contient déjà des versets, une fenêtre propose **Compléter** (on garde tout) ou **Remplacer** (on retire les choix automatiques qui ne sont pas dans cette liste ; les choix à la main restent) et annonce le total de chacun. « Tout désélectionner » ne retire que les choix automatiques **de la liste affichée** (jamais ceux d'une autre recherche) et se désactive quand il n'y en a aucun ; « Oublier les écartés » rend à « Tout choisir » les versets décochés de la liste (utile quand il ne reste que des écartés, la barre du bas étant alors cachée). « Vider » (barre du bas) demande maintenant confirmation, avec une phrase claire (« Les 2 versets que tu as cochés sont retirés » ou « 127 versets sont retirés, dont 2 que tu as cochés toi-même »). Sur téléphone, la barre du bas ne garde que « N versets choisis » avec Copier et Vider, et l'avis ne la recouvre plus. Une sélection gardée avant la mise à jour est reprise sans perte (tous ses versets deviennent « à la main ») ; la liste `selection` de la session garde son ancien format (lue par « Ajouter au contexte »), les statuts sont dans `selection:statuts`. Nouveaux : `src/js/selection-etat.js` (état pur), `src/css/selection.css`, tests `tests/selection-etat.test.mjs` (12) et scénario `tests/e2e/selection-tout-choisir.e2e.mjs` (écrit, non lancé). Corrigé en essayant : le compteur ne se réécrit que s'il change, sinon l'observateur de la page bouclait et figeait l'écran.
- **Croiser les mots avant de soumettre, lot A : le calcul** (25 déc. 2026, chantier « Atelier d'interprétation » ; maquette `docs/maquettes/croiser-les-mots.html`, PR n° 187). Nouveau module `src/js/croiser-outils.js`, sans écran encore : candidats d'une racine en deux tris (les plus fréquents ; les plus liés, 4 versets en commun au moins, noms propres gardés), croisement d'une racine avec des mots (réunion sans doublon, versets voisins de la même sourate jusqu'à ±5, le voisin qui contient le mot est joint et jamais compté), croisement des mots d'un verset (paires, mot rare = 50 versets au plus, case pour ne pas tout prendre), versets autour d'un verset, taille (avertissement à 40 000 caractères), références `2:178` / `2.178`, clé de paire et résumé des avis pour les hypothèses partagées (« 3 proche, 1 opposé · dernier : … »). Vérifié sur les vraies données : سلم 127 versets, 433 amis dont 399 significatifs ; 48 versets réunis ; 68.35 : 12 versets ; 3.14 : 669 versets, ou 55 avec زين شهو حبب au seuil de 50. Tests : `tests/croiser.test.mjs` (16). Rien ne change à l'écran.
- **Proposer une modification d'un article** (25 déc. 2026, lot 5b du chantier « Atelier élargi » ; maquette `docs/maquettes/proposer-modification.html`). Sous l'article publié d'un autre membre, « ✎ Proposer une modification » (avec ampoule) : titre et texte corrigés dans l'éditeur commun (sans images ni fichiers), « Pourquoi ce changement ? » obligatoire (500 caractères au plus), brouillon gardé sur l'appareil. Une seule proposition par membre et par article, retirable tant qu'elle attend. L'auteur (ou l'admin en rattrapage, pas les modérateurs) la voit sous son article, compare l'avant et l'après ligne à ligne (avertissement si l'article a changé entre-temps), puis accepte ou refuse avec un motif. Accepter met l'article à jour, garde l'ancienne version dans l'historique, suit le brouillon de travail de l'auteur et ajoute un crédit « Amélioré avec la proposition de X » sous l'article, le tout dans un même lot. Nouvelle page « Mes propositions » (menu, `#/propositions`). Notifications (nouveau type « proposition », coché par défaut) : à l'auteur quand une proposition arrive, au proposeur quand elle est acceptée ou refusée. Nouvelles collections `propositions` et `articles/{id}/credits`, règles testées sur l'émulateur ; nouvelle fonction `notifProposition`. L'article d'origine ne change jamais sans son auteur.
- **Bas d'un article : racines, lexique et « À voir, à écouter »** (25 déc. 2026, lot 6 du chantier « Atelier élargi »). Sous le texte d'un article, deux lignes de liens : « Racines étudiées » (recherche de la racine) et « Lexique » (page de l'entrée), tirées du panneau Contexte. Puis « À voir, à écouter » : les fiches de la Biblio publiées qui sont liées à l'article. Les liens d'une fiche acceptent un nouveau type, `a:adresse-de-l-article` (ou `article:…`), saisi à la main dans « Lié à » ; la fiche l'affiche comme « article ». Une fiche privée, proposée, refusée ou masquée n'est jamais montrée ; sans fiche, le bloc n'apparaît pas ; en cas d'échec, « Réessayer ». Nouvel index Firestore (`biblio` : liens + statut) ; règles inchangées, testées. Les pages publiques `/articles/<slug>/` ne changent pas.
- **Atelier d'interprétation, lot 5a : le retour de l'IA** (25 déc. 2026, chantier « Atelier élargi »). Sous le dossier, « Ta IA a répondu ? » : le membre colle la réponse, Alfamous repère les blocs `[LEXIQUE racine]`, `[VERSET 2.178]`, `[COMMENTAIRE]`, `[ARTICLE]` (fermés par `[FIN]`, repères en gras ou en bloc de code tolérés), vérifie chaque bloc (racine et verset existants, 4 000 caractères au plus, références citées existantes, tout arabe d'une ligne entière retrouvé dans le Coran) et propose « Au lexique », « Interprétation d'un verset », « En commentaire » ou « Nouvel article ». Rien n'est publié seul : le lexique et le verset ouvrent la page avec le texte prérempli (si le membre a déjà interprété l'entrée, une fenêtre montre l'ancien et le nouveau avant de remplacer, ancienne version gardée), le commentaire se prépare sous l'article source, l'article devient un brouillon privé qui commence par « D'après l'article … de … ».
- **Atelier d'interprétation : note d'une consigne supprimée** (25 déc. 2026, signalé par l'auteur). Quand la note `Skill_` d'une consigne avait été supprimée, « Ouvrir la note » répondait « Action refusée : vos droits ne le permettent pas » (une note absente ne se lit pas). Ce refus est maintenant compris comme « la note n'existe plus » : elle est recréée avec le texte de la consigne en service et liée de nouveau. La note s'ouvre dans le même onglet (dans un second onglet, l'app à cache « un onglet » répondait « Failed to obtain exclusive access to the persistence layer »).
- **Atelier d'interprétation : consignes, version 2** (25 déc. 2026, textes de claude.ai). Les six consignes sont utilisables sans Claude ni Notion : elles disent où lire les articles, les sourates et le lexique sur alfamous.ca, et de ne demander aucun abonnement. Le champ s'appelle maintenant « Texte à copier-coller dans ton IA ». `npm run installer:consignes` passe en version 2 les consignes jamais modifiées (ancien texte gardé, raison « Utilisable sans Claude ni Notion, adresses d'Alfamous », note Skill_ mise au même texte) ; une consigne ou une note modifiée par l'admin n'est jamais écrasée, le script la montre.
- **Atelier d'interprétation : un dossier qui se suffit à lui-même** (25 déc. 2026, remarques de l'auteur après essai). (5) Le dossier écrit les adresses en entier, toujours celles de la production même sur l'essai : `https://alfamous.ca/articles/<slug>/` pour chaque article lié (« pas de page publique » s'il n'en a pas), `…/#/lexique/<racine>` pour chaque entrée du lexique et `…/#/tafsir/<s:v>` pour chaque verset. (6) Dans la consigne « M'aider à publier », `{pages}` donne les pages exactes (`#/lexique/<racine>`, `#/tafsir/<s:v>`) avec l'adresse du site en cours. (7) Après « Copier » ou « Télécharger », un bloc « Et maintenant ? » en cinq étapes (ouvre l'IA de ton choix, colle, joins le fichier si c'est trop long, discute puis écris « rédige », reviens publier), sans abonnement imposé. (8) « Comment ça marche », étape 3 : « Tu copies le texte », qui contient déjà les consignes.
- **Atelier d'interprétation : consignes visibles et chargement corrigé** (25 déc. 2026, remarques de l'auteur après essai). (1) Ouvrir directement « #/atelier » ne laisse plus « Chargement des consignes… » sans fin : la page est dessinée deux fois au démarrage, la lecture est gardée dans l'état et la liste s'affiche dans la zone qui est à l'écran. (2) « Rassembler le dossier » attend la lecture des consignes ; si elle échoue, il propose « Réessayer » ou « Continuer sans consigne » au lieu de partir sans consigne. (3) Un seul champ, « Texte à copier-coller dans ton IA » : les consignes, la ligne `=== DOSSIER ===`, puis le dossier. Changer de tâche ou d'ajout ne remplace que la partie du haut ; si tu l'as modifiée, la question est posée d'abord. La taille compte tout le champ. (4) Un seul « Copier » (celui sous le champ), qui copie tout ; « Télécharger (.md) » donne le même texte.
- **Atelier d'interprétation, lot 3b : l'admin met à jour les consignes** (24 déc. 2026). Une note privée dont le titre commence par « Skill_ » montre, sous le formulaire, l'état de la consigne dans l'atelier (en service, identique ou différente) et les boutons « Mettre à jour l'atelier » (avant/après, raison obligatoire, nouvelle version, ancienne gardée), « Retirer de l'atelier », « Remettre » et « Versions précédentes » (retour à une version). Une consigne nouvelle demande son genre et sa description. Dans « Lire les consignes », l'admin voit « Modifier les consignes » : chaque consigne a sa note, créée au premier clic avec le texte actuel. Les paragraphes, lignes vides et numéros passent de la note à la consigne sans perte. Règle Firestore : le lien `noteId` se pose sans nouvelle version.
- **Atelier d'interprétation, lot 3a : « Que doit faire ton IA ? »** (24 déc. 2026, chantier « Atelier élargi »). Sous le repérage, une liste déroulante choisit la tâche (étudier un mot ou une racine, interpréter un verset, réviser un article, écrire un texte, ou « Aucune consigne »), conseillée d'après ce qui est repéré, avec des cases d'ajout (« M'aider à publier »…) et « Lire les consignes ». « Copier » et « Télécharger » donnent les consignes puis le dossier ; réviser garde le texte en entier ; « Complet » est conseillé pour étudier et réviser. Les consignes viennent de la nouvelle collection Firestore `consignes` (règles et test `tests/regles/consignes.test.mjs`), installée par `npm run installer:consignes` (textes de départ de claude.ai, version 1). Reste le lot 3b : mise à jour des consignes par l'admin depuis des notes `Skill_`.
- **Atelier d'interprétation : plus de racines écartées à tort** (24 déc. 2026, signalé par l'auteur) : le plafond de 40 racines est supprimé (au-delà de la quarantième, les racines étaient barrées d'office, même قول ou كون) ; آمنوا, أمنوا et امنوا retrouvent أمن (hamza et alef tolérés) ; la liste des pastilles défile dans son cadre avec le compte « N repérés, dont M dans le dossier » ; beaucoup de racines : le format Court résume chacune. Contrôle sur tout le Coran : la bonne racine ressort pour 99,83 % des mots (91 homographes ambigus sur 53 404).
- **Atelier d'interprétation : plus de champ « Titre »** (24 déc. 2026, demande de l'auteur) : le titre d'un document (fichier, article, note, page web) ouvre toujours son texte, sans doublon s'il y est déjà ; le titre du dossier est la première ligne du texte. La fenêtre « Ajouter à la suite / Remplacer » ne parle plus que du texte.
- **Atelier d'interprétation : ajouter à la suite, et mes commentaires** (24 déc. 2026, demande de l'auteur). « D'où vient le texte ? » : quand le champ contient déjà du texte, une fenêtre propose d'**ajouter à la suite** (plusieurs articles, notes, pages web ou fichiers peuvent être réunis ; le titre du document ouvre son texte) ou de **remplacer** ; trop long : rien n'est coupé, un message le dit. Dans le dossier, la case « notes privées liées » est remplacée par un champ **« Mes commentaires »** (note supplémentaire pour l'IA, 5 000 caractères), ajouté après le texte à étudier ; la lecture des notes liées est retirée. `ajouterAuTexte` testé.
- **Atelier d'interprétation : la racine de chaque mot arabe** (24 déc. 2026, demande de l'auteur) : un mot arabe écrit dans le texte (يَعْبُدُونَ, الصابرين, ربنا) est ramené à sa racine grâce aux formes du Coran (voyelles, préfixes et alef long tolérés) ; seules les racines significatives entrent dans le dossier (au moins 3 lettres, hors mots de liaison : ces derniers sont marqués et retirés d'office, on peut les remettre) ; un mot absent du Coran est dit « racine introuvable », jamais deviné. 40 racines au plus par texte. L'ampoule explique à quoi sert le repérage. `mots-racines.js`.
- **Atelier d'interprétation, lot 2 : le dossier** (24 déc. 2026, chantier « Atelier élargi »). Sous la saisie : « Repérer » montre sous forme de pastilles les versets, racines et #mots-clés du texte (clic = retirer du dossier ; une référence inexistante est marquée) ; format Court (conseillé) ou Complet ; cases lexique et interprétations, articles liés, commentaires visibles, notes privées (décochée) ; « Rassembler le dossier » construit, sans IA, un texte modifiable à copier ou à télécharger (.md) : versets copiés (arabe et translittération), occurrences, formes, amis et amis contigus, lexique et interprétations avec auteur et date, articles liés, commentaires. Les mots de liaison (racines de 1 ou 2 lettres, la chedda comptant pour une lettre, plus une courte liste : `mots-liaison.js`) sont classés dans un bloc à part, jamais retirés ; ربب reste significative. Une lecture qui échoue est signalée en tête du dossier ; un dossier très long (plus de 120 000 caractères) est signalé. Jamais de Tanzil. Briques de lecture communes `dossier-briques.js` (le dossier d'un article lit maintenant le lexique par la même fonction). Les ampoules des titres de l'atelier ne flottent plus au bord de l'écran.
- **Recherche : une série de versets** (24 déc. 2026, lot 1 de l'Atelier élargi). Le champ de recherche accepte plusieurs versets d'un coup, par exemple « 2.87 5.46 57.27 1.2-5 3:14 » (ou avec « + ») : ils s'affichent dans l'ordre saisi, sans doublon, avec les mêmes cartes que les autres listes. Un verset qui n'existe pas (2.300) est nommé, jamais omis en silence. Dès qu'un morceau n'est pas une référence (un mot, « ; », une virgule entre deux références), la recherche reste celle d'avant. Même lecture des références pour le repérage de l'Atelier d'interprétation (références simples et plages, racines, mots-clés « # », sans « 3.14 % » ni dates), dans le nouveau module references.js. L'adresse de la recherche redonne la même série. Exemple ajouté dans l'aide de la recherche.
- **Atelier d'interprétation : le titre suit le document choisi** (24 déc. 2026, demande de l'auteur) : fichier, article, note ou page web, le titre prend celui du document, comme le texte. S'il y avait déjà un autre titre ou un autre texte, une fenêtre prévient de ce qui sera écrasé (le titre, le texte ou les deux) ; « Annuler » garde tout. Une seule fonction (`reprendreDocument`) pour les quatre sources.
- **Atelier d'interprétation : une place de choix** (24 déc. 2026, demande de l'auteur) : invite « Toi aussi, tu peux interpréter le Coran » (avec ampoule : le Coran s'adresse à tous) sous le champ de recherche de l'accueil ; tuile et entrée du menu dans la famille « Apprendre », à côté d'« Apprendre à lire », visibles aussi des visiteurs (ils y trouvent « Connecte-toi ») ; bouton « Interpréter avec une IA » (avec ampoule) au-dessus des commentaires d'un article publié : il ouvre `#/atelier?article=<id>`, l'article devient le texte de départ.
- **Atelier d'interprétation, lot 0 : la saisie** (24 déc. 2026, chantier « Atelier élargi », maquette dans docs/maquettes/atelier-interpretation.html). Nouvelle page #/atelier, **ouverte à tous les membres connectés** (chacun enrichit les sens des mots et des versets), un seul écran : la devise, un bloc « Comment ça marche » replié, puis le texte à étudier, qui peut être collé, **déposé en fichier** (Word, PDF, texte, Markdown), pris dans **un article** du site (publié, ou ses propres brouillons), **une note** ou, pour les admins seulement pour l'instant, **une page web**. Le texte reste 7 jours sur l'appareil. Le repérage des versets, la collecte et le prompt viennent aux lots suivants. La zone de dépôt de fichier devient un composant commun (depot-fichier.js) utilisé aussi par la Biblio. L'Atelier de posts (carrousels, images, vidéo, traitement automatique) n'est pas repris : son code est gardé dans les étiquettes Git archive/atelier-biblio-carrousel et archive/atelier-video-heygen. Aucun changement de règles Firestore ni Storage.
- **Suggestions « @ » : position mesurée** (22 déc. 2026) : la liste mesure sa place réelle après l’avoir posée et rattrape l’écart (fenêtre qui défile sur iPhone : la liste restait en haut, hors de vue) ; sa hauteur est mesurée une fois la largeur fixée.
- **Suggestions « @ » collées au « @ »** (22 déc. 2026) : la liste se place sous le « @ » (sinon au-dessus), dans la zone réellement visible, et se replace quand la page défile ou que l’écran change (l’iPhone remonte le champ après la frappe, la liste restait en arrière) ; au-delà de quatre suggestions, la liste défile.
- **Clavier arabe en thème inverse** (22 déc. 2026) : comme les autres popups, il est sombre sur une page claire et clair sur une page sombre.
- **Recherche principale : plus de suggestions quand le champ est vide** (22 déc. 2026) : la liste des recherches récentes ne s’ouvre qu’à partir du premier caractère (une espace suffit, et montre toutes les récentes) ; l’essai `historique` et l’aide suivent.
- **Skill « alfamous-app » : un chantier par conversation** (23 déc. 2026, demande de l’auteur) : Claude Code avertit quand une demande sort du chantier en cours et propose d’ouvrir une nouvelle conversation, avec un prompt prêt à coller.
- **Skill « alfamous-app »** (23 déc. 2026, demande de l’auteur) : standards d’interface, de code et de méthode, avec le catalogue des composants communs, chargés à chaque conversation de Claude Code par `CLAUDE.md`. Aucun changement dans l’application.
- **Clavier arabe fixe** (22 déc. 2026, demande de l’auteur) : il ne se déplace plus. La poignée de déplacement, le bouton « ancrer / détacher » et les préférences `clavierAncre` et `clavierPosition` sont supprimés ; il est toujours ancré en bas de l’écran.
- **Lire un verset, trois lectures** (21 déc. 2026, demande de l’auteur) : « Lire » suivi de trois boutons audio, **Normal** (sans pause entre les mots), **Mots** (pause entre les mots) et **Syllabes**. Plus de réglage de pause, de « Laisser le temps de répéter » ni de « Continuer au verset suivant » (pause fixée à 0,3 s). Les boutons n’ont pas d’autre texte que leur nom (l’explication est dans l’ampoule). « Ma récitation » affiche la récitation choisie (mise à jour dès que le compte et le réglage sont chargés), avec un lien « Choisir une autre récitation ».
- **Apprendre › Lire un verset, plus simple** (21 déc. 2026, demande de l’auteur) : la lecture « Normale » enchaîne les sons de Quran Foundation (voix de l’appareil en secours, depuis le mot où le son manque). Plus de bouton ⚙ : les réglages sont toujours visibles (la case « Continuer au verset suivant » reste) ; « Ouvrir le verset » devient la puce de référence en haut à gauche du cadre du verset ; « Récitateur » devient « Ma récitation ».
- **Voix des mots** (21 déc. 2026) : dans Tafsir › Mes données › Ma récitation, choix entre Quran Foundation (d’office) et la voix de l’appareil, pour le mot à mot, la fiche d’un mot et Apprendre ; il suit le membre sur tous ses appareils (champ `voixMots`, règles Firestore).
- **« Interprétation mot à mot »** (21 déc. 2026, demande de l’auteur) : nouveau titre de la section, avec la source de la voix (Quran Foundation) pour les membres ; Amghar Azemni est nommé dans l’ampoule, avec la précision qu’il s’agit d’une interprétation et non d’une traduction.
- **La voix humaine pour les mots** (21 déc. 2026, demande de l’auteur) : pour un membre, la fiche d’un mot, le menu d’un mot sélectionné et Apprendre › Lire un verset (« Mot à mot », mot touché) font entendre le son de Quran Foundation. La voix de l’appareil ne sert plus qu’en secours (son injoignable, hors connexion), aussi dans l’aide mot à mot, et pour les visiteurs.
- **Aide mot à mot d’un verset long** (21 déc. 2026, demande de l’auteur) : la liste des mots défile dans son cadre au lieu d’allonger la page ; pendant l’écoute, elle suit le mot en cours.
- **Écouter ce mot** (21 déc. 2026) : dans l’aide mot à mot d’un verset, les membres connectés ont un bouton 🔊 par mot et « ▶ Écouter le verset mot à mot » (mot en cours surligné, pause, reprise, arrêt). Sons de Quran Foundation, avec son autorisation écrite, lus directement chez elle, sans copie. Quand deux mots n’en font qu’un chez elle (2:181, 8:6, 13:37, 37:130), un seul son les couvre. Les fichiers sont lus dans l’ordre des mots (les liens de leur API, décalés après un signe de pause, ne sont pas utilisés).
- **Liste sous le champ de recherche plus courte** (21 déc. 2026, demande de l’auteur) : cinq suggestions environ puis défilement (au lieu de 60 % de l’écran, ce qui la faisait passer sous le clavier du téléphone), et un × en haut à droite pour la fermer. Toucher le champ ou taper la rouvre.
- **Fichiers minifiés** (21 déc. 2026, fin du lot H) : le JavaScript et le CSS de l’application sont compactés à la construction (`esbuild`), sans regroupement ; l’aperçu local sert toujours les sources.
- **Correctif : coller une image** (21 déc. 2026) : la politique de sécurité appliquée le matin même interdisait à l’application de lire les images `data:` et `blob:` ; les deux sont permises.
- **Politique de sécurité du contenu appliquée** (21 déc. 2026, suite du lot E) : elle bloque désormais au lieu de seulement signaler ; `'wasm-unsafe-eval'` ajouté pour le décodage des images des PDF scannés.
- **Annuaire des noms en un document** (21 déc. 2026, lot I de l’audit) : les suggestions « @ » et les notifications lisent un résumé tenu par la fonction `annuaireProfils` au lieu de tous les profils.
- **Suppressions par paquets** (21 déc. 2026, lot G de l’audit) : supprimer une discussion, un article, un commentaire, une interprétation, une fiche ou un message ne se heurte plus à la limite de 500 écritures de Firestore.
- **Démarrage plus léger, étape 3** (21 déc. 2026, lot H) : Articles, La bibliothèque, Témoignages, Interprétations, Mes données, Membres, Profil, Contact et l’Aide ne sont chargés qu’à leur première visite (code lu au démarrage : environ 1 315 Ko → 1 009 Ko). La lecture hors connexion ne change pas.
- **Démarrage plus léger, étape 2** (21 déc. 2026, lot H) : les polices (Amiri, Source Sans 3, Noto Sans Tifinagh) sont servies par l’application. Plus aucune requête à Google au chargement, et elles sont gardées sur l’appareil pour la lecture hors connexion, comme avant.
- **Démarrage plus léger, étape 1** (21 déc. 2026, lot H de l’audit) : icônes et logo compressés (environ 860 Ko → 250 Ko), même apparence. L’ancien fond « ciel » de la recherche (image d’aperçu filigranée d’une banque d’images, plus affichée depuis le fond bois) est retiré.
- **« En faire un article »** (21 déc. 2026) : dans « Nouvelle ressource », un Word (.docx) peut maintenant devenir un article. Un brouillon privé s’ouvre dans l’éditeur avec le titre, le texte et les images, et le fichier d’origine est rangé dans le contexte.
- **Fichiers audio MP3 : titre, auteur et année préremplis** (21 déc. 2026) : « Nouvelle ressource » lit les étiquettes ID3 du fichier, comme les propriétés d’un PDF ou d’un Word.
- **Fenêtres et bulles lisibles dans les deux thèmes** (21 déc. 2026) : les liens, les messages d’erreur et de réussite et le bouton principal y étaient presque illisibles (contraste de 1,7 à 2,5) ; leurs couleurs suivent maintenant le fond du popup (au moins 4,5).
- **Racines autour de صلو reclassées** (21 déc. 2026, boîte de dépôt du 20 déc., 29 mots décidés par l’auteur) : صلي → وصل (22), صلو → وصل (3), صلو → فصل (2), وصل → صلو (2). Résultat : صلو 99 mots / 90 versets, فصل 43 / 42, وصل 35 / 33, صلي 2 / 2. Les sens du mot à mot sont inchangés.
- **Structure des pages revue** (21 déc. 2026, maquette `docs/maquettes/structure-pages.html`) : le champ de recherche cherche dans le Coran puis, sans résultat, dans les interprétations (plus de choix « Le Coran / Les interprétations / Le lexique » ; un bandeau le dit et propose le lexique) ; « Réciter » est toujours visible et dit d'où il part (saisie, sinon dernier verset lu, sinon 1:1) ; 🔍… ne liste que les pages qui ont un champ ou un filtre ; la page « Les interprétations » (ex-Versets) propose aussi les 3 traductions Tanzil choisies ; menu ☰ et accueil en deux familles (Lire, Écrire et échanger ; « Mon atelier » et « Mes livres » supprimés : La bibliothèque les contient) ; sections du menu fermées sauf celle de la page ouverte ; « Réglages » et « Info+ » (À propos, Aide, FAQ, Contact) séparés ; « Mes audios, vidéos, sites » supprimés : La bibliothèque les contient (filtre « Les miens », tuile « N à moi ») ; La bibliothèque : un seul bouton « Les miens » (mes ressources, publiques comprises) au lieu de « Tout · Les miens · Publics », et les types (Articles, Livres…) sont ses sous-pages, boutons toujours visibles ; l'entrée « Articles » quitte le menu et l'accueil : la sous-page La bibliothèque › Articles contient aussi les brouillons et « + Nouvel article » ; sous-page Livres : « + Nouveau livre » et « + Lien de livre » en haut ; « + Lien d’article » et « + Lien de livre » ouvrent l’onglet « Un lien » et gardent le type ; la page « Nouvelle ressource » a un bouton × en haut à droite (en plus d’Annuler) ; « Partager une ressource » devient « + Nouvelle ressource » (et « + Nouveau livre », « + Nouvel audio »… selon la sous-page) ; page Aide : la carte passe après le sommaire, rubriques fermées jusqu'au choix ; « Partager une ressource » quitte le menu et l'accueil (bouton dans La bibliothèque).
- Champs d'écriture moins hauts (demande de l'auteur, 20 déc. 2026) : `taille-editeur.js` (hauteur qui suit le texte) a de nouvelles bornes. Champs courts (commentaires, réponses, interprétations, présentation) : de 4 à 8 lignes, au plus 35 % de l'écran (avant : 500 à 1 000 caractères, jusqu'à la moitié de l'écran). Éditeurs longs (zone de texte des notes, articles, témoignage, message) : de 6 lignes à 45 % de l'écran (avant : 70 %). Au-delà, le texte défile dans le champ ; le bouton Publier reste à l'écran avec le clavier ouvert.
- Supprimer un article (admin) efface aussi ses signalements (laissés orphelins depuis la modération simple ; trouvé par l'essai `contributions`).
- **Essais de bout en bout remis à jour** (20 déc. 2026 ; lancés avec l'accord de l'auteur : `contributions` 35/35, `menu` 42/42, `champs-sens` 28/28) : `contributions` réécrit pour la modération simple (fil publié tout de suite, masquer / démasquer, signaler et masquer un article, bloquer / débloquer un membre, suppression par l'admin ; le chemin « À valider » est gardé pour les anciens ajouts en attente) ; `menu` tient compte de la section « Récents » en tête du tiroir ☰ et du nom « Interprétations Tanzil ». Contrôlés sans être lancés et déjà à jour : `aide`, `apprendre-suite`, `mot-a-mot`, `editeur-simple`, `biblio-prive`, `livres-ouvrir` ; `champs-sens` passe tel quel.
- Dictée : quand la reconnaissance vocale s'arrête aussitôt trois fois de suite sans rien entendre (cas de l'app installée sur l'écran d'accueil de l'iPhone, où Safari n'offre en général pas la dictée d'un site), elle cesse de se relancer en boucle et le dit sous la barre : ouvrir Alfamous dans Safari, ou utiliser le micro du clavier de l'iPhone ; le message d'une erreur de micro reste affiché après l'arrêt. Vaut aussi pour Mes notes (`dicterParMorceaux`). Ampoule corrigée.
- **Écrire sans peine sur téléphone** (boîte de dépôt Notion du 20 déc. 2026, maquette `docs/maquettes/ecrire-telephone.html`) : la barre de l'éditeur commun (commentaires d'articles, interprétations, réponses de Discussions, témoignages, Contact, résumé de la Biblio) a un bouton **🎤 Dicter** (même composant que Mes notes : `dicterParMorceaux`), un choix de langue parlée retenu sur l'appareil (français, arabe, anglais, kabyle écouté en français) et une ampoule 💡 qui dit les limites d'iOS ; le texte dicté s'écrit phrase par phrase au bout du champ (↶ le retire), la phrase en cours s'affiche sous la barre, la langue est verrouillée pendant l'écoute. L'ancien bouton 🎤 propre au résumé de la Biblio est retiré (un seul composant). Sur téléphone (≤ 640 px ou appareil tactile) : boutons de la barre, langue, ampoule et boutons Publier / Répondre de 44 px, champs d'environ 6 lignes (la police était déjà de 16 px : aucun zoom d'iOS) ; `autocapitalize`, `autocorrect` et `spellcheck` posés sur ces champs (jamais sur la recherche). **Brouillon local** (`brouillon-local.js`, `brouillon-champ.js`) : ce qu'on écrit dans un champ neuf est gardé 7 jours sur l'appareil, repris au retour (bandeau « Brouillon repris… », « Effacer le brouillon »), effacé à la publication ; pas pour les modifications d'un texte publié, ni Contact et la Biblio (qui gardent leurs brouillons). Tests : `tests/brouillon-local.test.mjs`, `tests/dictee-champ.test.mjs`, essai `ecriture-telephone` (non lancé).
- **Choisir sa récitation** (boîte de dépôt Notion du 20 déc. 2026, maquette `docs/maquettes/recitation.html`) : tout membre connecté choisit son récitateur dans Tafsir › Mes données › Ma récitation (liste à choix unique avec ▶ d'essai : Muhammad Ayyoub par défaut, al-Hudhaify, al-Muaiqly, al-Husary, al-Minshawi, Abdul Basit, Alafasy, al-Ghamadi, puis « Ma propre récitation »). Le choix est appliqué tout de suite (verset suivant compris), gardé sur l'appareil et dans le compte (champ `recitateur` de `recitationsPerso/{uid}`, règle limitée à une chaîne de 40 caractères). Catalogue dans `src/js/recitateurs.js` (chaque entrée porte sa source ; 6 236 fichiers contrôlés par dossier) ; retrait rapide d'un récitateur (supprimer l'entrée) ou de tout EveryAyah (`EVERYAYAH_ACTIF`). Ordre d'écoute : récitateur choisi si le réseau est là, sinon récitation de l'appareil, puis lien personnel ; « Ma propre récitation » et les visiteurs n'envoient aucune requête à everyayah.com. La fenêtre de lecture affiche le nom du récitateur et un lien « Changer ». **Retirés** : la case, la colonne, le filtre et le compteur EveryAyah de la page Membres, la fonction `changerEveryayah`, `session.everyayah` (les anciennes revendications deviennent sans effet ; l'ancien journal reste affiché). Textes (tutoiement) : plus de mention d'une autorisation attendue ; À propos › Sources : « diffusées verset par verset par EveryAyah, lues sur place et sans modification, pour un usage gratuit et non commercial… » ; Aide, services et docs mis à jour (`docs/LECTURE-AUDIO.md` § 7 bis). Aucune copie de fichier dans Storage ni dans le dépôt. Essais : `tests/recitation.test.mjs`, `tests/membres.test.mjs`, `tests/regles/recitations.test.mjs` ; scénarios e2e adaptés (recitation, apropos, apprendre-suite, mot-a-mot, son-robuste), **non relancés**.
- **Fiches automatiques des articles dans la Biblio** : à la publication d’un article de l’appli (ou à sa republication), une fonction (`ficheArticle`) crée une fiche légère `biblio/art_<id>` (titre, auteur, année, résumé, liens vers les versets, racines et lexique de l’article, origine `auto`) ; elle suit l’article (mise à jour) et disparaît s’il est masqué, retiré ou supprimé. « Tous les types » est ainsi complet sans fusionner les collections ; la ligne de la fiche ouvre l’article lui-même (« article d’Alfamous »). Une fiche automatique n’est modifiable par personne (règle Firestore `origine != auto`), n’est pas proposée dans « Mes propositions » et ne produit pas d’annonce Contact. Les manuscrits « Mes livres » restent privés : pas de fiche. Script de rattrapage relançable : `npm run migrer:fiches-articles` (`-- --projet essai|prod --ecrire`). Essais : `tests/biblio-articles.test.mjs`, `tests/regles/biblio.test.mjs`.
- Biblio : la puce « Notes » est retirée des types (les notes ne sont pas des ressources de la bibliothèque) et devient une ligne sous le titre, « Pour une note écrite ou dictée : Mes notes », comme dans « Partager une ressource ». La première puce « Tout » devient « Tous les types », pour ne plus ressembler au « Tout » des filtres Les miens / Publics. Renvoi vers « La bibliothèque » sous le titre de Mes notes (liste et éditeur), des Articles et des pages de type (Livres, Audio, Vidéos, Images, Sites).
- Mes notes : la mention « (facultatif tant que la note est privée) » du titre est retirée (le titre est toujours rempli d'avance).
- Mes notes : le titre d'une nouvelle note est rempli d'avance, selon le bouton : « + Nouvelle note » → `Note_aaaa_mm_jj_HHhMM`, « 🎤 Dicter » → `Audio_aaaa_mm_jj_HHhMM` (modifiable ; la note n'est enregistrée que si on y écrit quelque chose).
- Biblio : puce « Notes » parmi les types (après Articles) ; elle ouvre Mes notes (membres connectés seulement).
- Notes et enregistreurs : le doublon « nouvelle note » de l'en-tête est retiré ; le sélecteur de langue est étroit, sans étiquette, sur la même ligne que « Dicter » et que « Enregistrer » / caméra avant-arrière.
- **Sélecteurs (menus déroulants) en thème inverse** : page claire → sélecteur et liste sombres ; page sombre → clairs. Dans une popup (déjà inverse de la page), le sélecteur reprend le thème de la page. Une seule règle en fin de `app.css` (variables `--sel-*`), pour tous les menus de l'application.
- Mes notes : comme « Partager une ressource », l'éditeur de note a un titre de page (Nouvelle note / Ma note / Ma discussion) avec une ampoule 💡 explicative, et une ligne « Pour partager un fichier, un lien, un audio, une vidéo ou une photo : Partager une ressource » (aussi sous le titre de la liste Mes notes) ; elle remplace les boutons posés auparavant.
- **Un seul sélecteur de langue** (`src/js/langues-choix.js`) pour toute l'application : langue parlée des enregistrements et de la dictée des notes (même choix retenu sur l'appareil, langue du système au départ), langue d'une fiche de la Biblio, filtre « Toutes langues » de la Biblio et langue de la banque de voix (« Enregistrer ma voix »). Mêmes noms partout (Français, العربية, English, Kabyle (tamazight), Autre langue) ; le code enregistré ne change pas.
- **Mes notes, ergonomie** : « Dicter » devient un bandeau bien visible au-dessus de la barre d'écriture (gros bouton orange avec micro, qui passe au rouge pendant l'écoute ; langue parlée et message « Je vous écoute… » à côté). « Porte sur » (rien / verset / racine / lexique) est remplacé par la simple coche « En relation avec l'analyse coranique », comme dans la Biblio : cochée, un seul champ apparaît dans le même formulaire et le type (verset, racine ou lexique) est reconnu d'après la saisie. Un bouton « Partager une ressource » (fichier, lien, audio, vidéo, photo) dans la liste et dans l'éditeur de notes.
- **Copier une note** : le bouton Copier de l'éditeur de note copie maintenant tout : le texte mis en forme, les tableaux, les **images** (intégrées à la copie, donc collées aussi dans Word, Gmail ou un autre éditeur ; l'adresse est gardée si l'image ne peut pas être lue) et les **liens des pièces jointes** (ajoutés à la fin, en texte comme en HTML). Navigateur sans copie riche : copie de la sélection du contenu. Même base pour les articles et les livres (sans pièces jointes).
- **Icône Copier** : l'ancien 📋 est remplacé partout par l'icône standard « deux feuilles » (barre de l'éditeur des notes, articles et livres ; barre des champs simples ; « Copier la fiche » des livres ; menu de sélection d'un mot). Textes d'aide mis à jour. (Correctif : le décorateur d'icônes de `champs.js` retirait l'icône Copier des boutons qui la portaient ; il ne gère plus que ses propres icônes.)
- Partager une ressource : le texte explicatif passe dans une ampoule 💡 en face du titre de la page (le sous-titre « Votre ressource » est retiré ; fichier, lien, enregistrement, privé jusqu'à la publication, résumé de 200 caractères) et une note renvoie vers Mes notes pour un simple texte écrit ou dicté. Ampoule de la Biblio mise à jour (la publication n'est plus validée d'avance ; un modérateur peut masquer).
- Caméra : le bouton « 🔄 Caméra avant / arrière » disparaît une fois la caméra ouverte quand l'appareil n'en a qu'une (cas de la plupart des ordinateurs), au lieu de ne rien faire.
- Caméra (photo, vidéo) : le message d'erreur dit la vraie cause et la marche à suivre (refusée : cadenas du navigateur et réglage Windows ; absente ; utilisée par une autre application…), y compris quand la vidéo se replie sur le son seul.
- Partager une ressource : les onglets deviennent « 📎 Un fichier · 🔗 Un lien · 🎙 Audio · 🎬 Vidéo · 📷 Image » (plus d'onglet « Enregistrer » intermédiaire). **Image** : la caméra en direct, « Prendre la photo » (JPEG de 1920 px au plus), caméra avant ou arrière, « Recommencer » ; titre « Image_aaaa_mm_jj_HHhMM », « C'est ma création » coché, pas d'attestation. Vidéo sans caméra : le son seul est relu dans un lecteur bas (plus de grand cadre noir).
- **Partager une ressource** en trois onglets : « 📎 Un fichier » (zone de dépôt), « 🔗 Un lien », « 🎙 Enregistrer » (choix Audio ou Vidéo sur la page générale ; directement l'enregistreur sur Mes audios et Mes vidéos, qui s'y ouvrent). Un seul à la fois : changer d'onglet retire ce que l'autre avait produit et coupe une prise en cours (micro et caméra libérés). Page « Sites » : un lien seulement, inchangé.
- **Dictée dans Mes notes** : un bouton « 🎤 Dicter » dans l'éditeur d'une note (et dans la liste : « 🎤 Dicter » ouvre une nouvelle note et commence aussitôt). Chaque phrase reconnue s'écrit dans le texte, à l'endroit du curseur ; langue parlée au choix (français, arabe, anglais, kabyle en français ; celle du système par défaut, retenue sur l'appareil), partagée avec les notes audio et vidéo. Gratuit (reconnaissance vocale du navigateur : Chrome, Edge, Safari) ; aucun son n'est gardé ; absent de Firefox. Garder aussi l'enregistrement : à venir.
- Notes audio et vidéo, langue parlée : par défaut la première langue du système (celle du clavier, `navigator.languages`) quand aucun choix n'a été fait sur l'appareil ; nouvelle option « Kabyle (texte approximatif en français) » : la reconnaissance écoute en français, aucun navigateur ne connaissant le kabyle ; la fiche prend la langue « tamazight ». Remplace l'ancienne option « Tamazight (sans texte automatique) ».
- Notes audio et vidéo : choix de la **langue parlée** (français, arabe, anglais, tamazight) au-dessus du bouton, retenue sur l'appareil ; elle règle la reconnaissance vocale (le navigateur ne devine pas la langue) et devient la langue de la fiche ; tamazight : pas de texte automatique. Vidéo : bouton « 🔄 Caméra arrière / avant » avant la prise ; si la caméra est absente, refusée ou occupée, le son seul est enregistré (titre « Audio_… ») avec un message. Détection automatique de la langue : réservée à la transcription par le serveur (à venir).
- **Note vidéo** (Mes vidéos › Partager une vidéo) : même parcours que la note audio, avec la caméra : aperçu pendant la prise, lecteur après, titre « Video_aaaa_mm_jj_HHhMM », « C'est ma création » coché, pas d'attestation, texte entendu proposé comme résumé. Image limitée à 720p et 1 Mb/s, durée 8 min au plus (≈ 65 Mo, sous la limite de 100 Mo).
- Note audio : pendant la prise, la reconnaissance vocale du navigateur écoute en même temps (gratuit, Chrome, Edge, Safari ; sans effet sur l'enregistrement si elle échoue) ; le texte entendu s'affiche sous le chrono, puis devient le résumé proposé de la fiche, à relire et corriger. Seulement pour un enregistrement : un fichier déposé n'est pas transcrit (transcription par le serveur : à venir).
- Biblio, note audio : « C'est ma création » est coché d'office pour un enregistrement (auteur = votre nom) et l'année de la prise est remplie. Formulaire de la fiche : bouton « 🎤 Dicter » sous le résumé (reconnaissance vocale du navigateur : Chrome, Edge, Safari ; langue = celle de la ressource ; absent de Firefox), pour remplir le résumé sans l'aide de l'IA.
- Menu ☰ : section « Récents » en tête (🕘) : les dernières commandes ouvertes sur l'appareil, la plus récente en premier, cinq au plus. Par défaut, et pour compléter jusqu'à trois : Mes notes, Mes audios, Partager une ressource (un visiteur reçoit des pages publiques à la place de Mes notes). Absente du menu central de l'ordinateur. Synchronisées sur toutes les machines du membre connecté (document privé `recents/{uid}`, comme l'historique des recherches ; la dernière ouverture de chaque page l'emporte) ; un visiteur les garde sur son appareil.
- **Modération simple** (19 déc. 2026, décision de l'auteur) : tout membre connecté écrit et publie tout de suite (notes, fils, articles, fiches Biblio, « C'est ma création » pour tous) ; plus de file « en attente » pour les nouveaux ajouts. Le modérateur masque et démasque (articles : nouveau statut « masque », réversible ; fiches Biblio et fils : déjà en place) et bloque ou débloque un membre depuis son profil (fonction `moderationMembre`, jamais un modérateur ni un admin) ; l'admin peut tout. Tout membre signale un article publié (une fois, pas le sien). Règles Firestore et tests mis à jour (193 essais de règles) ; `docs/DROITS.md` à jour. Les ajouts déjà en attente restent traitables par les modérateurs.
- GitHub : les essais de bout en bout ne se lancent plus à chaque pull request ; le job est manuel (onglet Actions > Tests > Run workflow). Décision de l'auteur : aucun essai de bout en bout sans son accord.
- Apprendre à lire (Lire un verset) : commandes plus compactes. Sous le cadre, seulement ▶ Lire, Normale / Mot à mot et un bouton pilule (roue dentée et « … ») qui ouvre les options (pause entre deux mots, laisser le temps de répéter, continuer au verset suivant, syllabe par syllabe, récitateur, ouvrir le verset, enregistrer les mots). Fermées par défaut.
- Apprendre à lire (Lire un verset) : le champ du verset ouvre le clavier à chiffres avec point et accepte 3:14, 3.14, 3,14, 3 14 ou 3/14 (idem « Enregistrer ma voix », mode Mots du Coran) ; le cadre du verset a une hauteur maximale avec défilement interne, et la lecture ne fait plus défiler la page : les boutons sous le cadre (pause, etc.) restent atteignables.
- Enregistrer ma voix : le message d'erreur du micro dit la vraie cause (refusé, absent, déjà utilisé, bloqué) avec le nom de l'erreur et la marche à suivre pour Safari et Chrome, au lieu d'un « refusé ou absent » unique. Safari « InvalidStateError » : cause trouvée, la session audio « playback » du lecteur (iOS 17+) interdisait la capture ; elle passe en « play-and-record » pendant l'enregistrement, puis revient. Les lectures en cours sont coupées avant d'ouvrir le micro, un flux terminé est écarté et l'ouverture est retentée deux fois.
- Aperçu en ligne par pull request retiré (`.github/workflows/apercu.yml`) : il échouait à chaque PR (secret GitHub `FIREBASE_SERVICE_ACCOUNT_ALFAMOUS_ESSAI` absent) et affichait un contrôle rouge. La version se teste sur l'essai. Pour le rétablir : rajouter le secret puis restaurer ce fichier depuis l'historique Git.
- Biblio, un seul formulaire « Partager une ressource » (18 déc. 2026, `src/js/biblio.js`, `services.js`, `accueil.js`, `autres-recherche.js`, `articles.js`) :
  - Le formulaire de « Proposer un lien » devient l'unique chemin pour partager un article, un livre, un audio, une vidéo, une image ou un site. Un bouton « Partager un livre / une vidéo… » par page, à la place de « Proposer un lien » et de « + Nouvel audio / vidéo / image ».
  - Entrées ajoutées : pastille « Une ressource à partager ? Partager » sur l'accueil (à côté d'« Apprendre à lire »), « Partager une ressource » dans le menu ☰ (avant la bibliothèque) et en bas du menu de la loupe, après un trait.
  - Deux temps : à l'ouverture, seulement le fichier ou le lien et « Envoyer » ; après l'envoi, la fiche s'ouvre avec le titre et le type proposés et le reste du formulaire. Page Sites : lien seulement, sans zone de dépôt.
  - Modérateurs : la case « C'est ma création » (origine `creee`, auteur = soi, résumé libre) remplace « + Nouvel audio / vidéo / image » ; l'adresse `#/biblio/nouveau` ouvre le même formulaire. Refusée pour un site (règles inchangées).
  - Livre : quand le fichier déposé est un Word ou un PDF, la question « Que voulez-vous en faire ? » apparaît : « Le partager dans la Biblio » (fiche, comme avant) ou « Le travailler comme manuscrit » (privé, découpé en chapitres : la fenêtre de `livres.js` s'ouvre avec le fichier déjà choisi). « + Nouveau livre » de Mes manuscrits ouvre ce même formulaire (`?type=livre&mode=manuscrit`, « manuscrit » déjà coché). `ouvrirManuscrit` refuse au-delà du nombre de livres permis.
  - Aide IA : le prompt donne le type déjà connu (« Type de la ressource, déjà choisi : Livre ») et ne le redemande plus ; sinon il propose Article, Livre, Audio, Vidéo, Image ou Site. Mis à jour comme le formulaire : langue, auteur et année, « en relation avec l'analyse coranique : oui ou non » (plus de « Autre »). Le prompt suit le changement de type.
  - Préremplissage à l'envoi : un **PDF** donne son titre (propriétés, sinon la plus grande ligne de la première page), son auteur, son année et son résumé s'il est annoncé par un intitulé (« Résumé », « Abstract »…) ; un **Word** donne titre, auteur et année (propriétés du document) ; un **lien web** est lu par la nouvelle Cloud Function `apercuLien` (titre, résumé, auteur, année, langue, type d'après les balises de la page). Seulement ce que la source dit ; le reste reste vide (l'aide IA complète). Fichiers : `src/js/biblio-extraction*.js`, `functions/apercu-lien*.js`, tests `apercu-lien` et `biblio-extraction`.
  - `apercuLien` (membre au courriel vérifié) : https et port 443 seulement, adresse IP vérifiée à la connexion (jamais privée, locale ni réservée), redirections revalidées (3 au plus), page HTML seulement, 2,5 Mo et 8 s au plus (les pages YouTube pèsent plus de 1 Mo), 20 lectures par heure et par membre (`limitesApercu/{uid}`, fermé aux navigateurs, effacé à la suppression du compte). Coût : dans le quota gratuit. À déployer avec les fonctions (`npm run publier`).
  - Préremplissage d'une **vidéo YouTube** : titre, résumé tiré de la description de la vidéo (premiers paragraphes, liens et mots-dièse écartés), chaîne comme auteur, année de publication, type vidéo — lus dans les données de la vidéo, car les balises de la page sont tronquées et arrivent trop loin dans la page.
  - **Lecteur YouTube intégré** dans la fiche d'une ressource dont le lien est une vidéo YouTube (youtube-nocookie) : on la regarde sans quitter l'application ; le lien « Ouvrir sur YouTube ↗ » reste. Les autres liens s'ouvrent toujours dans un nouvel onglet (la plupart des sites interdisent l'affichage intégré). Tests `idYoutube`, `apercuYoutube`.
  - Description des vidéos YouTube : vue d'un serveur, la page YouTube est dépouillée de la description (état `LOGIN_REQUIRED`). `apercuLien` interroge donc l'API officielle YouTube Data (`videos.list`, gratuite, 1 unité par vidéo sur 10 000 par jour) avec la clé du secret Firebase `YOUTUBE_API_KEY` (clé restreinte à cette seule API, créée dans `alfamous-essai` et `alfamous-atelier`). Repli : oEmbed (titre, chaîne) si l'API ne répond pas. Journal de diagnostic `apercuLien YouTube` (sans donnée de membre).
  - **Aide IA plus discrète** : sous le résumé, un petit lien « ✨ Compléter avec une IA (facultatif) » ; le texte à copier reste fermé jusqu'au clic, et le lien disparaît quand le titre et le résumé sont déjà remplis (préremplissage réussi).
  - `npm run publier` (et `PUBLIER_ESSAI.bat`) : trois options pour l'essai — `--rapide` (sans tests, seulement les fonctions modifiées), `--sans-tests`, `--complet` (les 4 composants et tous les tests). Refusées en production sauf `--complet`. Le ciblage des fonctions (`scripts/lib/fonctions-modifiees.mjs`) redéploie tout au moindre doute.
  - `PUBLIER_ESSAI.bat` et `PUBLIER_PROD.bat` : fusion automatique de la pull request dans main. Le lanceur attend lui-même la fin des contrôles GitHub, puis fusionne s'ils réussissent (sinon il le dit et ne fusionne pas). Production : automatique après la mise en ligne ; essai : question « Fusionner ? » (non au bout de 15 s).
  - Suggestions de membres (@) : texte lisible dans les deux thèmes, liste au-dessus du clavier à l'écran, et placée sous la ligne du curseur de l'éditeur (au-dessus s'il n'y a pas de place) au lieu de suivre le bas du champ.
  - Fenêtre « Nouveau livre » : quand le fichier vient du formulaire, plus de sélecteur de fichier (seulement son nom) ; plus de case « Garder le PDF » : un PDF est toujours gardé (Storage privé) et copié sur l'appareil (IndexedDB `alfamous-livres-pdf`, effacée à la déconnexion), la page source s'ouvre depuis cette copie, sinon depuis Storage (autre appareil). « Lié au Coran » est décoché par défaut.
  - Inchangé : l'éditeur « + Nouvel article » des rédacteurs (importer un Word en article : à faire plus tard). Aide mise à jour. Test `libelleBoutonPartager`.
  - Essais de bout en bout mis à jour, non relancés : `biblio-prive` (nouveau parcours Partager), `livres`, `livres-pdf`, `livres-edition`, `livres-douteux`, `livres-remarques` (aide `livres-ouvrir.mjs` : « + Nouveau livre » → formulaire unique → fenêtre ; « Lié au Coran » coché à la main là où le Dossier pour IA en a besoin) ; `champs-sens`.
- Nettoyage de l'ancienne application (18 déc. 2026) : projet `alfamous-amha` et ancien dépôt supprimés. Retirés : l'import des témoignages (`scripts/importer-temoignages.mjs`, `scripts/lib/import-temoignages.mjs`, son test, `npm run importer:temoignages`, son appel dans `emulateurs:peupler`) et les mentions de l'ancienne application dans `CLAUDE.md`, `README.md` et les docs. Les témoignages déjà importés restent en ligne (essai et production) ; la copie locale `import/temoignages/anciens.json` est gardée hors Git.
- Espace disque par membre (17 déc. 2026) : plafond de 1 Gio par défaut pour les dossiers personnels (notes, Biblio, livres), réglable par l'admin entre 0 et 50 Gio dans l'onglet Membres (colonne « Espace », réglage immédiat, comme EveryAyah).
  - Région : les deux déclencheurs Storage (`stockageMembreAjout`, `stockageMembreSuppression`) sont en `us-east1`, la région des buckets d'essai et de production (relevée avec `gcloud storage buckets describe`). Une fonction de Montréal ne peut pas écouter un bucket de us-east1 (erreur de déploiement du 18 déc.).
  - Compteur `stockage/{uid}.utilise` : mis à jour à chaque ajout ou suppression de fichier (`stockageMembreAjout`, `stockageMembreSuppression`), recalculé chaque nuit par `menageFichiers` (`functions/menage-stockage.js`). Plafond `stockage/{uid}.max` réglé par `fixerEspace` (admin).
  - Règles Storage : `quotaOk(uid)` sur la création de fichiers de notes, Biblio et livres ; défaut 1 Gio écrit dans `storage.rules` et `ESPACE_DEFAUT` (`functions/quota-outils.js`, vérifié par `tests/quota.test.mjs`). Règle Firestore `stockage/{uid}` : lecture de son propre compteur, écriture refusée.
  - Un membre atteint son plafond ne peut plus ajouter de fichier ; un plafond baissé sous l'utilisé ne retire rien.
  - Limite : deux envois simultanés peuvent passer ensemble avant que le compteur soit recalculé.
- Biblio, formulaire « Proposer un lien » simplifié (17 déc. 2026, `src/js/biblio.js`, `src/js/biblio-outils.js`) :
  - Résumé : 200 caractères au moins pour rendre public (avant : 300). Même seuil dans `firestore.rules` (`pretBib`, testé dans `tests/regles/biblio.test.mjs`) et dans `LIMITES_BIBLIO.resumeMin`.
  - « Ce document sert surtout à… » : « En relation avec l'analyse coranique » (par défaut pour une nouvelle fiche) ou « Autre ». Les versets, racines et « Pourquoi c'est utile » ne s'affichent que pour la première ; « Autre » les vide à l'enregistrement. Pas de champ enregistré : l'usage se déduit de la fiche (`usageDe`).
  - Attestation : deux textes selon le partage (lien https, ou fichier joint). Le texte « lien » garde « accessible gratuitement et légalement ».
  - Bouton « ✨ Se faire aider par une IA pour remplir le formulaire », grisé jusqu'à un lien https valide. Le prompt (`promptIa`) contient le lien, et le titre s'il est saisi ; il demande un résumé, l'intérêt coranique, des mots-clés, et des réponses pour Titre, Type, Résumé et Usage. Il se régénère à chaque changement du lien ou du titre ; bouton « Copier le texte ».
  - Fichier joint par tout membre vérifié (livre, audio, vidéo, 100 Mo au plus) : dans son dossier `biblio/{uid}/{fiche}/` (`storage.rules` : niveau ≥ 1, au lieu de ≥ 2 ; `fichierBibValide` ne réserve plus le fichier aux fiches « créées »). Un lien OU un fichier suffit pour proposer ; la publication reste au modérateur. Avant : seul un modérateur voyait le champ.
  - Éditeur, logique du brouillon (17 déc. 2026, `vueEditeur` dans `src/js/biblio.js`) :
    - Après un fichier ou un lien valide, le bouton « Envoyer » apparaît (nouvelle fiche seulement). Il ouvre la fenêtre d'attestation ; si on atteste, le fichier part dans Storage et le lien est obtenu. Le titre est proposé d'après le nom du fichier (sans extension) ou le domaine du lien, le type d'après le format (audio, vidéo, livre, ou article pour un lien). Le champ lien se remplit : fermé et tronqué pour un fichier.
    - Glisser-déposer : un fichier déposé dans la zone prend la place de « Choisir un fichier » (zone en survol surlignée).
    - Bouton « Se faire aider par une IA » : actif aussi pour un brouillon à fichier envoyé ; il résume le lien du fichier (lien Storage). Limite : ce lien n'est lisible que par son auteur connecté tant que la fiche n'est pas publiée.
    - IA avec fichier envoyé : le prompt ne contient plus le lien (inaccessible à une IA tant que la fiche est privée) ; il demande le document joint au message.
    - Usage simplifié (17 déc. 2026) : une seule case « En relation avec l'analyse coranique », décochée par défaut (fini le titre « Ce document sert surtout à… » et le choix « Autre »). Cochée, elle affiche « Pourquoi c'est utile » et les versets, racines ou entrées liés ; décochée, ces champs sont vidés à l'enregistrement.
    - Fiche à fichier PDF : le PDF se lit directement sur la page (visionneuse du navigateur, 75 % de la hauteur) ; le lien « Ouvrir dans un nouvel onglet » reste. Audio et vidéo inchangés. Si le navigateur propose encore un téléchargement, c'est que le fichier n'est pas enregistré en « application/pdf ».
    - Types de fichiers Biblio (17 déc. 2026) : quand le navigateur ne donne pas de type (fréquent pour .m4a, .epub, certaines vidéos), le type vient de l'extension (`typeDuFichier`, `src/js/biblio-outils.js`). Avant, ces fichiers étaient envoyés en « application/octet-stream » : ils se téléchargeaient au lieu de se lire. Images affichées sur la page (`<img>`) ; audio et vidéo lus sur la page comme avant. Les fichiers déjà envoyés gardent leur ancien type : à renvoyer.
    - Type « Image » (17 déc. 2026) : nouveau type de fiche, pour une image ou un manuscrit numérisé (`TYPES_BIBLIO.image`, onglet « Images »). Un fichier image le propose par défaut. Ajouté à la liste des types de `firestore.rules` (testée par `npm run test:regles` avant publication).
    - Type de ressource (17 déc. 2026) : un fichier déposé commande le type (image, audio, vidéo, livre). Un lien donne le type s'il le dit (YouTube/Vimeo, .mp3, .pdf… : `typeDuLien`), sinon le champ reste vide. Un brouillon peut être enregistré sans type ; la publication l'exige, comme le résumé (`verifierRessource` et `pretBib` dans `firestore.rules`).
    - Publication refusée : le message n'ajoute plus « Touchez « Modifier » » (le message dit déjà quoi corriger).
    - La fiche est créée en brouillon privé (`statut: 'privee'`). Plus de bouton « Garder privé » : privé par défaut.
    - Enregistrement automatique 30 s après la dernière modification, et à la sortie de la page (`enregistrerAvantDeQuitter`). Un brouillon sans lien ni fichier est supprimé.
    - Publier : bouton « Publier » du brouillon, avec les règles de publication habituelles. Une fiche publiée se retire par l'auteur : « Retirer de la Biblio » la remet en privé (règle `choixAuteurBib` ; testé dans `tests/regles/biblio.test.mjs`). Ensuite, « Supprimer » efface la fiche et son fichier dans Storage.
    - Historique : l'enregistrement automatique d'un brouillon ne crée pas de version ; la version est écrite à la publication (`versions/{n}`). Règle `modificationBib` : un brouillon privé peut être modifié sans nouvelle version (testé dans `tests/regles/biblio.test.mjs`).
  - Attestation cochée (remontée sous la zone de ressource) : le fichier part dans Storage tout de suite (`biblio/{uid}/{fiche}/`). Le champ lien reste vide et fermé : le lien public (`urlFichierPublic`, lecture selon `storage.rules`) n'est écrit dans la fiche qu'à la publication par un modérateur (`decider`; règle `decisionBib` : seulement ce lien-là, pour ce fichier). Décocher, « Retirer », « Annuler » ou un enregistrement raté effacent l'envoi de Storage ; l'enregistrement réutilise cet envoi. Limite : fermer l'onglet ou revenir en arrière sans annuler laisse le fichier dans Storage, jusqu'au ménage de la nuit (`menageFichiers`, dossiers sans fiche après 3 jours).
- Essais de bout en bout : sans les fichiers de traductions de tanzil.net (jamais dans Git, donc absents sur GitHub), `npm run test:e2e` écrit de petits fichiers fictifs « [Texte d'essai] » pour les traductions du catalogue, puis les retire. Une vraie traduction présente n'est jamais touchée. L'essai `mes-traductions` passe ainsi sur une copie sans fichiers Tanzil.
- **Essais de bout en bout remis d'aplomb** (18 déc. 2026) : 11 scénarios échouaient déjà sur `main` parce que l'interface avait changé depuis (aucun bogue de l'application). Mis à jour : `champs` et `page-verset` (exemples de recherche déplacés dans « Les mots en chiffres » ; sections pliables et classe `.sec-mam`), `champs-sens` et `termes` (ordre et libellés du menu des termes, menu au-dessus du champ), `ecouter-champ` (▶ dans la rangée du bas de la carte), `clavier-outils` (le champ d'accueil n'a plus de bord propre : retiré de la mesure de contraste, à revoir avec l'auteur), `interpretations` (la recherche couvre aussi Tanzil), `lexique-nouvelle`, `menu`, `sons`, `editeur-simple`. Données d'essai : le second membre n'interprète plus 112:1 (les essais y partent d'un membre sans interprétation).
- Popups de la loupe … et de la roue … (Mes réglages) : rangés à la fin de la page, fixés sous leur bouton, alignés sur son bord droit mais jamais hors de l'écran (avant : le popup réglages sortait à gauche sur téléphone, et passait sous la pastille et la bannière). `src/js/autres-recherche.js`.
- « Mots qui se suivent » sans résultat : le message propose aussi les autres modes (avant : seulement « décocher »). Vaut pour Le Coran, Les interprétations et la recherche de racines (`aideContigus` dans `src/js/app.js`).
- Aucun résultat : la proposition « Chercher dans … » apparaît dans les trois modes et pour un mot arabe aussi. Dans « Le lexique » (recherche principale), elle propose 📖 Le Coran ou 💬 Les interprétations ; le filtre interne de la page Lexique ne la montre pas. Helper partagé `boutonsAutresModes` dans `src/js/recherche-textes.js`.
- Cohérence de l'Aide, des bulles et de la FAQ avec l'interface actuelle (16 déc. 2026) : la carte du menu est tirée de la liste unique des services (`services.js`), donc elle suit le menu ; les noms de menu dans les textes sont ceux du menu (« Lire et explorer le Coran », « Mes réglages », « Apprendre › Ma voix »…) ; « Mes données » passe sous « Mes réglages et mon compte » ; Recherche principale : modes Le Coran / Les interprétations (avec tes traductions Tanzil) / Le lexique, flèche → dans le champ, loupe … (autres recherches), roue … (réglages), transmission vers Lexique et Sourates, bascule vers les deux autres modes si rien ne se trouve ; translittération sans bouton « Aa » ; « ? » du champ de recherche et flèches de l'en-tête remplacés dans l'aide. Bulles des ampoules « Comment chercher » et « Filtrer le lexique » / « Chercher une sourate » mises à jour. `aide-textes.js`, `aides-outils.js`, `tests/aide-textes.test.mjs`, `tests/e2e/aide.e2e.mjs` (35 liens de carte).
### Champ de recherche d'accueil : contraste (16 déc. 2026)
- En thème sombre, le cadre n'est plus gris clair : les vagues blanches du ciel et le reflet du verre sont atténués, et le champ est un peu plus sombre.
- Le sélecteur « Le Coran / Les interprétations / Le lexique » s'ouvre vers le bas, juste sous son bouton (il était coupé en haut de l'écran).
- Recherche principale : la flèche « Lancer la recherche » est dans le champ de saisie, à droite (flèche seule, apparaît après une saisie ; `.sr-seul` pour le texte). La loupe suivie de « … » est sur la dernière rangée, à droite, là où était la flèche ; elle ouvre un popup des seules pages qui ont un filtre de recherche (Sourates, Lexique, Articles, Discussions, Témoignages, Bibliothèque, Sons, Contact ; Notes et Membres selon le compte), repris du menu ☰ (`src/js/autres-recherche.js`, `#bouton-autres`, `#autres-recherche`). « Réciter » prend le style de puce, comme la flèche et la loupe.
- Le trait fin pleine largeur sous l'en-tête (au-dessus de « Que veux-tu faire ? ») est retiré sur toutes les pages, y compris les résultats ; il passait aussi au-dessus des popups de sélection (`.entete::after`).
- Transmission de la saisie : si on ouvre le Lexique ou les Sourates depuis le popup de la loupe, la saisie de la recherche principale est reportée dans le filtre de la page (`#filtre-lexique`, `.filtre-sourates`) ; les autres pages restent vides. Vérifié dans les trois sens (accueil → Lexique, Lexique → Sourates, Sourates → Lexique). Module `src/js/autres-recherche.js` (`PAGES_AVEC_SAISIE`, `reporterSaisie`).
- Recherche principale : une roue dentelée suivie de « … » est ajoutée juste avant la loupe, en bas à droite de la carte. Elle ouvre un popup « Mes réglages » avec les trois réglages de Tafsir du menu ☰ (Interprétations Tanzil, Ma récitation, Mes données). Même style de puce que la loupe. Ids `#bouton-reglages` et `#reglages-recherche` ; popups gérés par `src/js/autres-recherche.js`.
- Aucun résultat dans un mode : l'aide propose les deux autres modes, et plus seulement le Coran. Dans « Les interprétations » : 📖 Le Coran ou 🌳 Le lexique ; dans « Le Coran » : 💬 Les interprétations ou 🌳 Le lexique (`boutonsAutresModes` dans `src/js/app.js`).
- Résultats du Lexique (page avec son champ « Filtrer le lexique ») : la barre de recherche est rétablie et peut se replier (× en haut à droite) ; repliée, une puce « Nouvelle recherche » la rouvre. Module `src/js/recherche-repliable.js` ; les autres pages ne changent pas.
- Bouton ☰ : la puce (cercle ou pastille, bordure et fond) est retirée sur tous les appareils ; l'icône reste (règle finale de `#bouton-menu` dans `app.css`).
- Menu ☰ (et menu des pages sur ordinateur) : thème inverse de la page, comme les autres popups. Page claire → menu sombre ; page sombre → menu clair. L'accent du menu sombre est plus clair (« Se connecter » lisible).
- Bouton « Lancer la recherche » : plus jaune, il prend le style de la puce (`.ref`, comme « 2:85 ») : couleur d'accent sur fond d'accent doux, en clair comme en sombre. Les suggestions « Essaie » prennent le même style.
- L'ampoule de « Je recherche des mots dans » est placée après le sélecteur (Le Coran ▾), et non plus dans le menu qui s'ouvre dessous (`src/js/accueil.js`).
- En thème sombre, le cadre bois est atténué par un voile sombre (le contenu n'est pas assombri).
- Le bloc de recherche d'accueil a un seul rendu, celui du thème clair (cadre bois, champ crème, texte foncé), dans les deux modes. Le bloc final de `app.css` annule les règles sombres de ce bloc.
- Textes lisibles dans les deux thèmes : saisie, placeholder, loupe, « Filtrer », « Le Coran », « mots entiers », « mots qui se suivent » (les filtres désactivés gardent une couleur lisible au lieu d'une opacité de 0,45).
- Bloc final de `src/css/app.css` (fin du fichier) ; le reste des règles n'a pas été retiré.

### Nettoyage local du service worker (16 déc. 2026)
- Nouvelle page `src/nettoyer-local.html` (à ouvrir sur http://localhost:5050/nettoyer-local.html) : elle retire le service worker et vide les caches du navigateur, en local seulement. Elle n'est pas copiée dans `dist/` (`scripts/construire.mjs`), donc jamais en ligne.
- Sert quand un ancien CSS reste affiché sur localhost (listes de suggestions, menus) malgré une correction.

### Fenêtres à hauteur d'écran (16 déc. 2026)
- Toute fenêtre (`.fenetre`) tient dans l'écran : sa hauteur est limitée (32 px de marge, 46 rem au plus) et son contenu défile. Les boutons du bas restent visibles (`.fenetre-bas` collé en bas) ; sur iPhone, la marge de sécurité est respectée.
- Les pages de résultats ne changent pas : c'est la page qui défile.
- Le × des fenêtres reste visible en haut à droite pendant le défilement (cercle plus marqué).
- Le × du champ de recherche principal est plus visible (texte foncé, cercle de fond, taille 22 px).

### Lecture : la voix suit la langue du texte (16 déc. 2026)
- Écouter une sélection (ou un mot) reconnaît la langue du texte : arabe, français ou anglais (`src/js/langue-texte.js`, testé). La voix de l'appareil est prise dans son répertoire pour cette langue (le Clavier parlant garde le choix de voix par langue).
- Un texte mêlé (phrase française avec une citation arabe) est découpé par langue : chaque morceau est lu avec sa voix, dans l'ordre.
- Par défaut, un texte latin sans indice est lu en français. Les langues sans voix sur l'appareil restent muettes ou mal prononcées (le message « Aucune voix » s'affiche).

### Popups au thème inverse (16 déc. 2026)
- La fiche d'un mot, les fenêtres et les infobulles prennent le thème inverse de la page, comme le menu des termes : popup sombre sur page claire, clair sur page sombre.
- Les listes de sélection (`option`) prennent les mêmes couleurs que la fenêtre ou la bulle où elles se trouvent.
- Les listes de suggestions (sous le champ de recherche et le champ des clés du lexique), les suggestions de mentions et le menu « Je recherche des mots dans » prennent aussi le thème inverse.

### Menu des termes en barre sur téléphone (16 déc. 2026)
- Sur téléphone (écran tactile), le menu des termes s'affiche en barre horizontale au-dessus de la sélection, comme le menu natif. Le menu natif du système est écarté : la sélection est retirée quand le menu s'ouvre.
- Toutes les options sont sur une seule ligne qui défile horizontalement ; « ‹ » et « › » restent fixes aux deux bouts et font défiler d'un cran. Un toucher ailleurs ferme le menu.
- Sur ordinateur, le menu reste près de la sélection, avec la même barre défilable.
- Ordre des options pour un mot : 📋 Copier (le plus utilisé), 🔍 expression tronquée (12 caractères), 🔍 racine du mot (son texte arabe, lu dans les données), 🔊 Écouter, 📄 Fiche de « mot ». Viennent ensuite, quand ils s'appliquent, En arabe, Fiche du son et Enregistrer (membres).

### Local : interprétations visibles avec les émulateurs (16 déc. 2026)
- En local (émulateurs), Firestore garde sa copie en mémoire au lieu de la copie IndexedDB du navigateur, qui bloquait les lectures (les interprétations restaient « indisponibles »). La production ne change pas.

### Affichage des versets : sections pliables (16 déc. 2026)
- Translittération : une section « Translittération » sous le verset, fermée par défaut. Le bouton « Aa » et le réglage global (appareil et compte) sont retirés.
- Aide mot à mot : section pliable, fermée par défaut ; chaque mot occupe sa propre ligne.
- Rangées sous le verset : « Interprétations Alfamous » et « Interprétations Tanzil » sont pliables, fermées par défaut ; un clic ne déplie ou ne plie que sa section. Une trouvaille de recherche déplie la section concernée.
- « Interprétations Alfamous » affiche le nombre d'interprétations dans son titre (0 compris) ; « Interprétations Tanzil » affiche le nombre de traductions choisies.
- « Articles » sous le verset : section pliable fermée d'office, comme les interprétations ; son titre affiche le nombre d'articles, et chaque article est une pastille. Les pastilles Tanzil et Alfamous se comportent pareil : une pastille ouverte se referme en la retouchant.
- « Tout voir » retiré de l'interprétation affichée (les racines faisaient double emploi avec le mot à mot) ; « Modifier » reste pour sa propre interprétation.
- Libellés : « Traductions (pour comparer) » devient « Interprétations Tanzil » ; « Choisir mes traductions » devient « Choisir » ; « Mes traductions » devient « Interprétations Tanzil » dans Mes données, le menu Réglages et l'aide.
- Test de bout en bout `tests/e2e/page-verset.e2e.mjs` réécrit pour ces sections (non lancé).

### Menu ☰ partout, sans onglets (ordinateur comme téléphone)
- Sur ordinateur, le menu est le seul ☰ (rond, à gauche, avant le logo) ; il ouvre le même tiroir que sur téléphone, à gauche sous le bouton.
- Les familles en onglets au centre de l'en-tête sont masquées (`.menu-centre`). Le contenu du menu ne change pas.

### Tests en local en un double-clic (TESTS_LOCAUX.bat)
- `TESTS_LOCAUX.bat` lance les émulateurs Firebase (fenêtre à part), attend, crée les comptes et données d'essai (`emulateurs:peupler`), ouvre http://localhost:5050 et lance le serveur du site.

### Mise en ligne en un double-clic (PUBLIER.bat)
- `PUBLIER.bat` demande 1 (essai) ou 2 (PROD) ; PROD demande la confirmation « PROD ». Il lance `npm run publier`, qui choisit seul ce qui part (site, règles, fonctions).
- Recherche : « Lancer la recherche » n'apparaît que s'il y a une saisie ; la ligne de séparation est après les filtres.

### Zone de saisie en verre givré (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Dans la barre de recherche sur le ciel, la zone où l'on écrit est une vitre givrée (liquid glass) ; le ciel reste visible autour.
- Le bouton Chercher passe dans la vitre, tout à droite ; l'icône clavier est à sa gauche, puis l'ampoule.
- Fond de la barre : vagues lentes (60 s par cycle) qui montent de bas-droite vers haut-gauche, sous le verre givré.
- Boutons « Essaie » : verre givré plus fort, pour mieux les lire.
- Bouton Chercher : rond bleu avec une flèche blanche, à la place de la loupe noire.
- Barre de recherche : effet liquid glass (bord lumineux, reflet en biais, léger flou du fond) ; le ciel reste en fond.
- Icônes : loupe à gauche de la saisie ; curseurs de filtres noirs à gauche du choix d'espace.
- Réglages : « mots entiers » et « mots qui se suivent », avec leur ampoule explicative ; contour noir épais au survol ; case à cocher visible dans chaque bouton (noire quand le réglage est actif).
- Barre de recherche : verre flou façon « Blur » (référence) ; le ciel est mis dans une carte (`.recherche-ciel`) sous le formulaire, pour qu'il soit flouté.
- Accueil : titre « Bienvenue 👋 » en Georgia, centré ; sous-titre centré : « Libérez le texte des interprétations contradictoires : explorez la logique interne du Coran expliqué par le Coran. ».
- Filtres : rangée centrée en bas de la barre de recherche, avec le mot « Filtrer » à gauche de l'icône ; boutons en liquid glass.
- Carte de recherche : fond bois (texture fournie par l'auteur, `src/img/bois-recherche.png`) à la place du ciel bleu.
- Bouton Chercher : rond jaune, flèche noire (plus lisible sur le jaune).
- Thème clair ou sombre rétabli : bouton ◐ dans l'en-tête (ordinateur) et « Thème clair ou sombre » dans le menu ☰ (téléphone) ; le choix est gardé. Sans choix, le thème suit le système. Les nouveaux éléments (carte, filtres, essais) ont leur version sombre. Sur téléphone, le bouton ◐ est dans l'en-tête, à droite de « Se connecter » ; sur très petit écran (400 px et moins), « Se connecter » devient une icône de personne et la ligne « l'atelier du codex » est cachée pour gagner la place.
- Filtres : plus de bouton (ni fond, ni arrondi) : texte, case et ampoule ; au survol, seulement un contour noir carré.
- Recherche : le bouton ▶ Écouter ne capte plus les clics des autres boutons du champ (effacer, clavier, ampoule, chercher) ; sa zone de clic reste autour de lui.
- Affichage adapté aux écrans : en-tête sans débordement de 280 px à 1920 px (familles du menu sur une ligne centrée sous le logo sur ordinateur ; « Se connecter » en icône dès 480 px ; logo seul sous 340 px) ; le bouton Thème n'apparaît plus dans le menu central.
- Lexique : titre de page « Le lexique du Coran » au-dessus de la saisie de la clé ; suppression de la phrase d'aide « Indiquez d'abord la clé… ».
- En-tête opaque (fond de la page) au lieu de transparent, pour que le contenu ne passe plus dessous ; carte de recherche masquée sur toutes les pages hors Lecture (y compris son conteneur).
- Liste des recherches récentes : opaque, posée au-dessus des filtres et des exemples (ils ne passent plus par-dessus).
- Recherche : rangée « Essaie » supprimée ; ligne de séparation après la rangée des filtres, au-dessus de la rangée du bas ; en bas de la carte, « Réciter » (▶, seulement quand la saisie désigne un passage) à gauche et « Lancer la recherche » (flèche jaune, avec son libellé) à droite, seulement quand la saisie n'est pas vide ; la loupe de la saisie reste à gauche.
- Fond de page : retrait des deux halos orangés (pêche) ; la rangée « Essaie » descend dans la carte, texte foncé.

### Menu écrit au centre de l'en-tête (ordinateur, branche `ergonomie/mode-menu`, 15 déc. 2026)
- Les familles du menu sont dépliées au centre de l'en-tête, sans clic ; le bouton « Menu » est retiré sur ordinateur.
- La barre du haut prend toute la largeur : logo à gauche de l'écran, connexion ou profil à droite.
### En-tête ordinateur (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Logo en haut à gauche ; « Menu ▾ » au centre (ouvre le menu complet) ; à droite, « Se connecter » en orange fluo, ou l'icône de profil une fois connecté.
- Bouton de thème clair/sombre retiré (menu et en-tête) ; le thème suit le réglage de l'appareil.
### Fond clair en verre (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Fond derrière tout le site en thème clair : dégradés crème, pêche, bleu pâle et lavande, avec un grain léger (CSS seul). Absent en thème sombre.
### Barre de recherche en carte blanche (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Comme la référence : champ en haut ; en bas, le choix d'espace (📖 Le Coran ▾), les cases « entiers » et « qui se suivent » côte à côte (plus de menu Filtres), et le bouton Chercher à droite.
### Bouton « Se connecter » orange (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Visiteur : bouton orange « Se connecter » avec l'icône de profil, en haut à droite (remplace le lien).
### Choix de l'espace en menu (branche `ergonomie/mode-menu`, 15 déc. 2026)
- Sous la recherche, « Je recherche des mots ☐ entiers ☐ qui se suivent » reste sur une seule ligne ; à la suite, « dans »
  suivi d'un bouton « 📖 Le Coran ▾ » (le nom de l'espace choisi). Le menu s'ouvre au-dessus du bouton, comme celui des
  modèles de Claude : 📖 Le Coran, 💬 Les interprétations, 🌳 Le lexique, celui qui est choisi coché. Échap ou un clic
  ailleurs le ferme.
- Remplace les trois boutons en ligne (plus de place prise). Logique de recherche inchangée ; les cases restent grisées
  pour « Le lexique ».
### Processus simplifié (branche `processus/simple`, 15 déc. 2026)
- **`npm run publier`** : met en ligne la version validée sur l'essai, en ne déployant que les composants touchés
  (site, règles et index Firestore, Storage, fonctions). Dépendances réinstallées seulement si le verrou a changé ;
  site reconstruit seulement s'il a changé ; tests une seule fois par version.
- **`npm run publier -- prod`** : production, seulement une version déjà passée sur l'essai. Refusé si les pages
  d'articles ne peuvent pas être construites (elles disparaîtraient). **`--simuler`** montre ce qui partirait, sans rien faire.
- **Retour arrière** : chaque mise en ligne pose une étiquette `deploye-<cible>-<date>` ; `npm run publier -- prod --retour`
  remet une ancienne version (voir CLAUDE.md).
- **`npm run apercu`** : alias de l'aperçu local (`servir`), rechargé par F5.
- **Aperçu en ligne par pull request** (`.github/workflows/apercu.yml`) : seulement si le site change. Nécessite le secret
  `FIREBASE_SERVICE_ACCOUNT_ALFAMOUS_ESSAI`.
- **CLAUDE.md réécrit** : court ; Notion n'est plus obligatoire dans le déroulement.
- Tests : `tests/composants.test.mjs` (détection des composants).
### Libellés de la recherche et pied de page (branche `ergonomie/libelles-recherche-pied`, 15 déc. 2026)
- Réglages : « Je recherche des mots ☐ entiers ☐ qui se suivent ».
- **Troisième espace « 🌳 Le lexique »** : la recherche de l'accueil montre la liste de la page Lexique, filtrée par le
  terme, tous les auteurs (clé, texte ou auteur) ; les deux cases y sont grisées. La page Lexique garde ses réglages.
- Pied de page : lien « À propos » en double retiré (il reste dans la colonne Comprendre) ; dernière ligne :
  « Alfamous1 · Projet libre sous licence GPL v3 · Accéder au code source (GitHub) ».
### Recherche en deux espaces, réglages en phrase (branche `ergonomie/recherche-deux-espaces`, 15 déc. 2026)
- **Deux espaces au lieu de trois** : « 📖 Le Coran » et « 💬 Les interprétations ». Les interprétations réunissent
  celles des membres d'Alfamous et les traductions Tanzil choisies (3 au plus) ; l'ancien choix « 🌍 Traductions »
  gardé sur l'appareil devient « Les interprétations ». Sous chaque verset trouvé, le texte qui contient le mot
  (interprétation ou traduction) s'ouvre, surligné, dans sa rangée.
- **Réglages en phrase encadrée** : « Je recherche des ☐ Mots entiers ☐ Mots qui se suivent / dans (Le Coran)
  (Les interprétations) », avec une ampoule 💡 par réglage (nouvelle ampoule « Rechercher dans »).
- **Mot arabe qui est aussi une racine** (ex. أحد) : avec « Mots entiers » cochée, ou dans « Les interprétations », il
  est cherché comme mot (mêmes règles que « m: » : lettres faibles absentes de la recherche ignorées, mot entier, mots
  qui se suivent) et non plus comme racine ; « r: » force toujours la racine.
### Corrections après le lot J (branche `correctif/traductions-fenetre-rtl`, 14 déc. 2026, demandes de l'auteur)
- **« Choisir mes traductions »** sous un verset (et dans la recherche 🌍 sans traduction choisie) ouvre une **fenêtre**
  (× et « Fermer ») au lieu d'emmener sur la page Mes traductions : on reste sur le verset, la rangée se refait.
- **Traduction en arabe** (et tout texte écrit de droite à gauche) dans les rangées : sur sa propre ligne, alignée à
  droite, en police arabe.
- **Menu ☰ en sections dépliables** : une section par famille ; celle de la page ouverte est dépliée, les autres
  repliées (avec le total de leurs pastilles) ; une section ouverte par la personne le reste pendant la visite.
- **Menu ☰ sur l'accueil** : il s'ouvrait sous toute la zone de recherche, loin du bouton, parfois hors de l'écran ;
  il s'ouvre maintenant juste sous ☰ (l'en-tête de l'accueil reste le repère du tiroir).
- **Menu ☰ (15 déc.)** : une seule section ouverte à la fois ; titres de familles en bandeaux (capitales, fond teinté,
  flèche), commandes décalées vers la droite sous un filet ; à chaque nouvelle page, la section de cette page s'ouvre.
- **Aide mot à mot** : attribution corrigée par l'auteur (15 déc.) : « Aide mot à mot — établie par Amghar Azemni »
  (libellé et ampoule).
- Tests : `tests/services.test.mjs` (sections du menu) ; scénarios `menu`, `mes-traductions`, `apropos` complétés.

### Ergonomie — Lot J, étape 4 : Discussions (branche `ergonomie/lot-j-etape4`, 14 déc. 2026)
- **« Forum » devient « Discussions » partout** (décision 7) : titre, menu, aide, FAQ, Mes notes (« Publier dans les
  Discussions »), sous les versets (« Discussions : 2 discussions sur 112:1 »), profils (« Discussions »), Mon compte,
  Membres (colonne Discussions), Contact (À valider), notifications et annonces (« Nouvelle discussion », « à votre
  discussion »), contexte des articles. Un « fil » s'appelle désormais une « discussion ».
- **Nouvelles adresses** `#/discussions[?cle=…]` et `#/discussion/<id>` ; les anciennes `#/forum` et `#/fil/<id>`
  (liens partagés, notifications et annonces déjà enregistrées) y renvoient sans entrée de plus dans l'historique
  (`adresseDiscussions`, `services.js`) ; `forum.alfamous.ca` ouvre `#/discussions`.
- Fonctions : liens et phrases des notifications et des annonces (`functions/notifs.js`, `functions/annonces-outils.js`).
  Les données ne changent pas (collection `notes`, compteurs `fil:<id>`).
- Empreinte CSP du script de `index.html` mise à jour (`firebase.json`).
- Tests : `tests/services.test.mjs` (renvois), nouveau scénario e2e `discussions` ; tests et scénarios adaptés.

### Ergonomie — Lot J, étape 3 : pages « Mes… » au même modèle, plus de bandeaux (branche `ergonomie/lot-j-etape3`, 14 déc. 2026)
- **Bandeaux de sous-pages supprimés** (`#sous-menu`, `#sous-menu-2` : pages d'un groupe, pages d'Iqraʾ, pages de 👤),
  demande de l'auteur. À leur place, un **fil d'Ariane** commun sous l'en-tête : « Accueil › Famille › Page », tiré de la
  liste unique des services (`serviceOuvert`, `arianeHtml` dans `services.js`) ; une sous-page (une note, une fiche de
  la bibliothèque, une étape d'Apprendre) remonte à son service, qui devient un lien ; la famille ouvre le menu ☰.
  Rien sur l'accueil ni sur les résultats (la page d'un verset a son propre fil).
- **Même tête pour les pages** (maquette v3, vue 7) : icône + titre de la liste des services (+ 💡) — Mes notes, Mes
  livres, Le lexique, Les versets interprétés, Les sourates, Articles, Témoignages, Les sons, Clavier parlant, Contact,
  Mon compte, Notifications, Mes données, Membres, Les mots en chiffres, Aide, FAQ, À propos.
- **Mes notes** : 💡 (privée tant qu'elle n'est pas publiée ; publiée, elle devient une discussion), filtres « Les
  miennes · Privées · Publiées » et lien « Toutes les discussions ».
- **Mes livres** (membre) : deux onglets, « Mes manuscrits » (livres de travail, ouvert d'abord) et « À lire » (la
  bibliothèque des livres) ; « Mes audios / vidéos / sites » pour un membre. Filtres « Tout · Les miens · Publics ».
- Mon compte garde ses liens Qui suis-je et Membres (admin) ; Les sons, Clavier parlant et Ma voix sont dans ☰ (Apprendre).
- Tests : `tests/services.test.mjs` (fil d'Ariane, droits) ; nouveau scénario e2e `pages-mes` ; scénarios `menu`,
  `onglet-moi`, `aide`, `apprendre-onglet`, `apropos`, `champs-sens`, `clavier-parlant`, `enregistreur`,
  `notifications`, `recitation`, `sons`, `navigation-lente`, `contributions` adaptés.

### Ergonomie — Lot J, étape 2 : résultats et page d'un verset (branche `ergonomie/lot-j-accueil`, 14 déc. 2026)
- **Bascule sous le champ** : 📖 Le Coran (par défaut) · 💬 Interprétations · 🌍 Traductions. La recherche latine en
  mode Coran ne cherche plus que dans la translittération ; les deux autres modes cherchent dans les interprétations des
  membres ou dans ses traductions choisies (`src/js/recherche-textes.js`), et ouvrent sous le verset le texte qui
  contient le mot, surligné. Rien trouvé : boutons pour chercher dans les autres modes. Choix gardé sur l'appareil.
- **Plus de menu « No Comment »** ni de menu jumeau des interprétations : sous chaque verset, deux rangées
  (`src/js/rangees.js`, chargées quand le verset approche de l'écran) :
  « 💬 Interprétations Alfamous » (pastilles des membres ; la mienne ouverte d'office, sinon la plus récente ;
  « Tout voir » ou « Modifier · Tout voir » ouvre la section complète ; « ＋ la mienne » pour un membre) et
  « 🌍 Traductions (pour comparer) », en gris (ses traductions choisies ; un clic ouvre, un second referme).
  La copie des versets prend la dernière traduction lue.
- **Translittération affichée d'office** sous chaque verset ; le bouton **Aa** la masque pour tous les versets ; choix
  gardé sur l'appareil, et dans le compte d'un membre (nouvelle collection `preferences/{uid}`, privée).
- **Page d'un verset** (une seule référence, ex. 112:1) : fil d'Ariane Accueil › Sourate › verset, versets voisins,
  et **Aide mot à mot — établie par Amha NathAli** (un bouton par mot : arabe, translittération, glose, racine ; la
  fiche du mot au toucher ; l'explication dans l'ampoule 💡).
- Règles Firestore : `preferences/{uid}` (lecture et écriture par le titulaire seulement, forme fixe) ; effacée avec
  le compte (`functions/suppression.js`). Textes d'aide mis à jour (bascule, rangées, Aa).
- **Gloses du mot à mot nettoyées** (`donnees/mots`, 76 sourates, 1483 gloses, liste validée par l'auteur le 14 déc.) :
  guillemets isolés retirés (ex. « "Il est » de هُوَ en 112:1), « » et parenthèses déséquilibrés retirés, espaces.
- Correction : la classe des pastilles des rangées ne reprend plus celle des remarques des Livres (`.puce-r`).
- Tests : `tests/recherche-textes.test.mjs`, `tests/regles/preferences.test.mjs` ; nouveau scénario e2e `page-verset` ;
  scénarios `interpretations` et `mes-traductions` réécrits, `compte-supprimer` et `tafsir-liste` adaptés.

### Ergonomie — Lot J, étape 1 : accueil qui guide, menu ☰, pied de page (branche `ergonomie/lot-j-accueil`, 14 déc. 2026)
Maquette v3 validée par l'auteur le 14 déc. (`docs/maquettes/accueil-guide.html`, v1 et v2 gardées).
- **Une seule liste des services** (`src/js/services.js`) produit les tuiles de l'accueil, le menu ☰ et le pied de
  page, avec les droits actuels (visiteur, membre, modérateur, admin). Une page ajoutée à la liste apparaît partout.
- **Menu ☰** en tiroir à la place de la rangée d'onglets Recherche · Tafsir · Biblio · Aide : familles « Lire et
  explorer le Coran », « Lire ce que d'autres ont écrit », « Mon atelier », « Apprendre », « Modération », « Mes
  réglages », « Aide et contact » ; « Se connecter » en tête pour un visiteur ; l'entrée ouverte est marquée ; pastille
  des messages non lus de Contact (et, pour un modérateur, des ajouts à valider). Le thème clair / sombre y est aussi ;
  sur téléphone, le bouton ◐ de l'en-tête laisse la place à ☰. Le second bandeau des pages d'une famille reste (étape 3).
- **Accueil (#/)** : « Bienvenue » ou « Bonjour <nom> » (avec « Reprendre » : ses dernières recherches), la recherche
  principale au centre, « Mot entier » et « Mots qui se suivent » en clair (chacun avec 💡 ; plus de « ME » / « MC »),
  exemples, « Apprendre à lire », puis « Que veux-tu faire ? » en tuiles par famille ; « Créer mon compte » pour un
  visiteur. Réglages (traductions, récitation, mes données) dans ☰ et 👤 seulement.
- **Nombres toujours calculés** (correction C3) : définitions du lexique et interprétations de versets (« dont N à
  moi »), mes notes, mes livres, mes propositions Biblio par type, ajouts à valider ; requêtes de comptage Firestore,
  rien d'affiché tant que le nombre n'est pas connu. « Mes audios / vidéos / sites » : tuile cachée tant qu'elle est vide.
- « Apprendre à lire » terminé (toutes les étoiles) : la tuile se replie seule, avec « rouvrir » (décision 5).
- « Forum » s'appelle **Discussions** dans la tuile, le menu et le pied (une seule entrée, C2) ; le renommage complet
  (pages, adresse #/forum) est l'étape 4.
- **Les mots en chiffres** (#/stats, tuile) : l'ancien contenu de l'accueil (les plus consultés, statistiques des racines).
- Tuile **À valider** (modérateurs) : `#/contact?onglet=valider` ouvre Contact sur cet onglet.
- **Pied de page** en colonnes Comprendre · Apprendre · Parler ; « Partager cette page » dans la colonne Parler.
- Accueil : la salutation et les exemples s'affichent autour de la recherche de l'en-tête (qui ne reste pas collé en haut sur l'accueil) ; le formulaire n'est jamais déplacé dans la page (une page qui réécrivait le contenu l'emportait : erreur trouvée par le scénario `mesure-vitesse`).
- Tests : `tests/services.test.mjs` (droits, réglages hors tuiles, une seule Discussions, aucun nombre écrit en dur) ;
  scénario e2e `menu` réécrit (visiteur, membre, modérateur ; 390, 375 et 1000 px) ; scénarios `apropos`,
  `apprendre-onglet`, `champs-sens`, `sons`, `onglet-moi`, `plus-consultes` adaptés au menu ☰.

### Sécurité — Lot F de l'audit : fichiers dans Storage (branche `corrections/lot-f-storage`, 14 déc. 2026)
- Pièces jointes des notes et fichiers de la Biblio : **liste blanche** de types (PDF, Word, Excel, PowerPoint,
  LibreOffice, texte, images, audio, vidéo, zip, epub ; type inconnu du navigateur accepté comme fichier à télécharger),
  la même dans `storage.rules` et dans l'application (`TYPES_FICHIER`, vérifié par `tests/storage-types.test.mjs`).
  Avant : liste noire, contournable par `text/html; charset=utf-8` ou `application/xml` (constat S5). Message clair
  dans l'éditeur : « type non accepté (PDF, Word…) ».
- **Ménage nocturne de Storage** (fonction `menageFichiers`, 4 h 45) : les dossiers de fichiers (notes, Biblio, livres
  de travail, articles) dont le document n'existe pas, ou appartient à un autre, sont effacés quand leur fichier le
  plus récent a plus de 3 jours (constat S4 : les règles Storage ne savent pas compter les envois). Efface aussi les
  images d'une note abandonnée avant son premier enregistrement. Contrôle à la main, en lecture seule par défaut :
  `npm run menage:stockage -- --projet essai` ; au 14 déc., aucun dossier orphelin sur l'essai ni en production
  (208 fichiers en production, tous rattachés).
- Tests : règles (types détournés refusés, types courants acceptés), `tests/menage-stockage.test.mjs`, scénario
  `notes-coller` (un fichier XML est refusé).

### Sécurité — Lot E de l'audit : en-têtes de sécurité (branche `corrections/lot-e-entetes`, 14 déc. 2026)
- Toutes les réponses du site (`firebase.json`, et le serveur local `scripts/servir.mjs`) portent
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` et
  `Content-Security-Policy: frame-ancestors 'self' https://*.alfamous.ca` : le site ne peut plus être affiché dans un
  cadre ailleurs que sur alfamous.ca (constat S3 de l'audit).
- Politique de contenu complète (CSP) posée **en rapport seulement** (`Content-Security-Policy-Report-Only`) : rien
  n'est bloqué ; le navigateur signale ce qu'elle aurait bloqué. Les scripts en ligne autorisés le sont par empreinte
  (`scripts/lib/csp.mjs`, calculée sur le texte en fins de ligne LF, comme le navigateur). Passage en mode bloquant
  plus tard, après observation.
- Tests : `tests/csp.test.mjs` (empreintes de `firebase.json` à jour avec `index.html` et les pages d'articles) et
  scénario `csp` (en-têtes présents, aucune violation sur 30 pages, visiteur et membre).
### Corrigé — Lot D de l'audit : suppression du compte complète (branche `corrections/lot-d-compte`, 14 déc. 2026)
- « Supprimer mon compte » efface aussi les **livres de travail** (`livresTravail/<uid>_1..3`, chapitres, historique,
  remarques) et leurs fichiers (Storage `livres/<uid>/`), privés et jusqu'ici oubliés (constat S2 de l'audit).
- Export « Notes et articles » proposé avant la suppression : il comprend les **témoignages publiés en Anonyme**
  (auteur lu dans `prive/auteur`) et, pour un membre, **tous ses articles** (brouillons et en attente compris ; avant :
  publiés seulement, alors que les membres écrivent des articles depuis le 13 déc.) (constat S8).
- Scénario `compte-supprimer` : un livre de travail du compte jetable doit disparaître (échoue sans la correction, vérifié).

### Corrigé — Lot C de l'audit : fils et champ « attente » (branche `corrections/lot-c-attente`, 14 déc. 2026)
- Vérifié en lecture seule (`migrer:attente` sans `--ecrire`) : tous les fils publiés portent `attente`, essai (2) et
  production (7). Aucun fil n'était caché aux visiteurs en ligne.
- Données d'essai : les fils publiés de `peupler-emulateurs.mjs` et de deux scénarios portent `attente: false` (le
  visiteur des émulateurs voyait « Fil introuvable »). `importer-articles.mjs` aussi : relancé, il recréait le fil
  « Commentaires de l'ancienne page Zoom-Coran » sans `attente`, donc caché aux visiteurs.
- Règle de lecture des fils gardée stricte (`attente == false`), raison écrite dans `firestore.rules` : la liste du
  Forum des visiteurs filtre sur ce champ. Nouveau test `tests/fils-attente.test.mjs` : tout fil créé publié par un
  script ou un scénario doit porter `attente`.

### Corrigé — Lot B de l'audit : fenêtre fermée au changement de page (branche `corrections/lot-b-fenetre`, 14 déc. 2026)
- La fenêtre commune (`#fenetre`) se ferme quand l'adresse change (lien, ←, geste retour), comme les aides et le
  clavier. Avant, la fenêtre d'une page restait par-dessus les suivantes (constats P2 et E1 de l'audit : enregistreur
  de voix encore affiché sur Statistiques). Les appels du routeur sans changement d'adresse (connexion, case ME,
  interprétation choisie) ne la ferment pas : la fenêtre d'inscription reste ouverte à la connexion.
- Essai de bout en bout `fenetre-navigation` (échoue sans la correction, vérifié).

### Corrigé — Lot A de l'audit : suppressions sûres (branche `corrections/lot-a-suppressions`, 13 déc. 2026)
- **L'admin peut de nouveau supprimer un témoignage** (signé ou anonyme ; boîte de dépôt, 13 déc.). La page lisait
  `temoignages/{id}/prive` en liste, ce que la règle refuse ; les documents privés sont désormais désignés par leur
  nom (`cheminsSuppressionTemoignage`, `temoignages-outils.js`), comme pour le retrait par l'auteur. Règles inchangées.
- Tests de règles qui rejouent la page : `temoignages.test.mjs` (admin et auteur, avec la fonction de la page ;
  « prive/ ne se lit jamais en liste ») et `suppressions-admin.test.mjs` (commentaires, interprétations, fils et notes,
  articles, Biblio, messages Contact : mêmes lectures en liste et même lot que chaque module).
- Message d'une fenêtre jamais perdu : `direDans` (`avis.js`) l'écrit dans la fenêtre si elle est encore là, sinon en
  avis. Il remplace 32 écritures directes dans 13 modules, qui levaient `TypeError` quand la fenêtre avait changé
  pendant l'attente du serveur (constat P3 de l'audit).

### Ajouté — Audit complet de l'application (branche `audit/complet`, 13 déc. 2026)
- Boîte de dépôt : « Bug : l'admin ne peut pas supprimer un témoignage anonyme », à traiter dans l'audit complet.
  Rapport `docs/AUDIT.md` en cinq passes (sécurité et droits, parcours par niveau, code, vitesse et coûts,
  ergonomie), avec un point d'étape par passe, une synthèse et dix lots de correction proposés (A à J). Rien n'est
  corrigé dans cette branche.
- Bug du témoignage : cause trouvée. La page de l'admin lit en liste `temoignages/{id}/prive`, et Firestore refuse
  cette lecture (règle qui dépend du nom du document). Touche tous les témoignages, signés ou anonymes. Correction : lot A.
- Essais de bout en bout de l'audit : `audit-pages-visiteur`, `-non-verifie`, `-membre`, `-modo`, `-admin`
  (30 pages par niveau, messages d'erreur relevés, une capture par page) et `audit-actions` (masquage par le
  modérateur, suppressions par l'admin, données d'essai remises en place à la fin) ; outils communs dans
  `tests/e2e/audit/outils.mjs`. Les refus connus sont écrits dans `.e2e-captures/audit-constats.txt` sans faire
  échouer la suite. Ils ne font pas partie de la suite complète (environ 5 min de moins à chaque chantier) :
  `npm run test:e2e -- audit-` les lance.
- `CLAUDE.md` (accord de l'auteur, 13 déc.) : avant l'essai, seulement les scénarios e2e des onglets touchés ; la
  suite complète tourne en fond pendant que l'auteur essaie, et doit réussir avant la fusion et la production.

### Modifié — Vitesse et ancienne application (branche `menage/vitesse-ancienne-app`, 13 déc. 2026)
- Boîte de dépôt : « Vitesse et ancienne application ». `CLAUDE.md` allégé (règles gardées, historique retiré) et
  complété : début de chantier = boîte de dépôt seulement, reformulation + estimation de durée, voie rapide pour les
  petites corrections, journal Notion en une ligne courte, entrée close déplacée dans les archives de la boîte.
- Références à l'ancienne application marquées « historique » (README, `docs/LECTURE-AUDIO.md`, `docs/DROITS.md`,
  scripts d'import). Rien de supprimé : les mentions d'origine dans le code (règles de recherche, translittération)
  restent exactes ; `importer-temoignages.mjs` sert encore au peuplement des émulateurs.

### Ajouté — Contributions des membres vérifiés, validation, annonces dans Contact, Aide › FAQ (branche `membres/contributions`, 13 déc. 2026)
- Boîte de dépôt : « Droits des membres, notifications, modération, FAQ ». Décisions de l'auteur (13 déc.) : un ajout en
  attente est visible des membres connectés (caché aux seuls visiteurs) ; une modification d'un contenu accepté ne repasse
  pas par la validation ; les modifications font un message par contenu et par jour. Maquette
  `docs/maquettes/contributions-membres.html` validée (onglet À valider dans Contact ; propositions Biblio visibles des membres).
- **Articles ouverts aux membres vérifiés** (niveau 1 ; avant : niveau 2) : « + Nouvel article », éditeur, images,
  « Transformer en article » depuis une note. Article d'un membre publié : statut `attente` (mention « ⏳ En attente de
  validation », lu par les membres connectés, commentable) ; un article accepté le reste à la republication.
- **Fils du forum** : champ `attente` ; publié par un membre, le fil est caché aux visiteurs (forum, profil, compte sous les
  versets) jusqu'à l'acceptation. Fenêtre « Publier » qui dit qui le lit et quand (`src/js/validation.js`).
- **Biblio** : les propositions en attente sont lues par les membres connectés (mention « En attente de validation »).
- **Modérateurs** : onglet **À valider** dans Contact (fils, articles, propositions Biblio, du plus ancien au plus récent),
  et boutons sur la page d'un fil ou d'un article : ✓ Accepter (Publier pour Biblio) ou Refuser avec motif (le contenu
  redevient privé ; son auteur voit le motif et peut republier).
- **Annonces « Alfamous » dans Contact** (`functions/annonces.js`, `annonces-outils.js`) : nouvel ajout → un message à tous
  les membres (« Nouvel article : « … », par … ») qui mène au contenu ; modifications : un message par contenu et par jour
  (« 3 fois aujourd'hui »), remis en non lu ; contenu retiré, refusé ou masqué → message effacé ; ménage après 60 jours.
- **Notification « moderation »** à l'auteur : accepté, ou refusé avec le motif (case dans Mon compte › Notifications,
  cochée par défaut).
- **Aide › FAQ** : la page Méthode de Tafsir quitte le sous-menu Tafsir et devient « FAQ » dans Aide (`#/aide/faq`), avec son
  sommaire Méthode de Tafsir · Je veux… · Questions fréquentes ; l'ancienne adresse `#/tafsir/methode` y mène ; carte du
  menu et liens de l'Aide à jour.
- **Suppression par l'admin** (demande de l'auteur, 13 déc.) : « Supprimer… » à côté d'Accepter et Refuser (Contact ›
  À valider, page d'un fil ou d'un article), réservé à l'admin, sans motif envoyé ; « Supprimer définitivement » sur la page
  de tout article (il n'existait pas) : fichiers Storage, commentaires et leur historique, versions, atelier, adresse
  réservée et article ; l'annonce de Contact s'efface d'elle-même ; les fils liés à l'article restent à leurs auteurs.
  Suppression des fiches Biblio regroupée dans `supprimerFiche` ; e2e contributions : 7 vérifications de plus.
- Règles Firestore et Storage (`attente`, `validation`, `refus`, statut `attente`, images d'articles au niveau 1, fichiers des
  notes en attente cachés aux visiteurs) ; index (notes publie + attente ; messages auteurNom + activiteLe).
- **Migration** : `npm run migrer:attente` marque les fils publiés avant ce chantier comme acceptés (sinon les visiteurs ne
  les verraient plus). À lancer juste après la mise en ligne, sur l'essai puis en production.
- `docs/DROITS.md`, `docs/MODELE-DONNEES.md` à jour. Tests : `tests/regles/contributions.test.mjs` (12), règles des notes,
  articles et Biblio adaptées, `tests/annonces.test.mjs` (8), e2e `contributions` (20 vérifications), `menu` et `aide`
  (FAQ).

### Ajouté — Livres : texte d'un autre auteur, titre, sections ajoutées ou coupées (branche `livres/autre-auteur`, 13 déc. 2026)
- Boîte de dépôt : « Discours de la méthode : titre, note sur l'édition, avertissement » et « Import des PDF scannés »,
  point 6 (texte d'un autre auteur).
- **✎ Titre et auteur** (page du livre) : titre, sous-titre (`sousTitre`) et, case « Texte d'un autre auteur », l'auteur
  du texte, l'édition source et le domaine public (`oeuvre { auteur, edition, domainePublic }`), aussi dans « Nouveau
  livre ». En-tête : « Texte de … · édition source : … · domaine public ». Export Word : page de titre (titre, sous-titre,
  auteur, saut de page) quand le fichier d'origine n'en a pas (livre importé d'un PDF).
- **+ Section** (à la place choisie ; modèle « Note sur cette édition » pour un texte d'un autre auteur, section
  liminaire exportée), **✂ Couper** (la nouvelle section prend le début, placée avant, ou la suite ; l'Origine et les
  pages source sont coupées au même paragraphe quand il y est retrouvé, sinon l'Origine reste entière dans la section
  gardée ; les remarques suivent leur passage), **🗑 Retirer** (section créée dans l'atelier, sans Origine seulement).
  Fonctions pures : `src/js/livres-edition-outils.js`.
- Règles Firestore : champs `sousTitre` et `oeuvre` du livre ; l'Origine d'un chapitre peut seulement raccourcir (coupe).
- **📝 Notes** : de qui est chaque note (`<li data-source="auteur|source|edition">`) ; « (N.d.É.) » affiché après la note
  et écrit dans la note de fin Word. Livre sans notes de fin dans son fichier d'origine (PDF) : la partie `endnotes.xml`
  est créée (les notes ne sont plus mises entre parenthèses dans le texte). Une note dont l'origine change est réécrite.
- **Vis-à-vis** (onglet du chapitre, texte d'un autre auteur) : texte d'origine et version d'aujourd'hui, paragraphe par
  paragraphe (recalés sur un début identique, case vide pour un paragraphe ajouté ou retiré). Export Word **Vis-à-vis** :
  un tableau de deux colonnes par section.
- Dossier pour IA d'un texte d'un autre auteur : consignes « en français d'aujourd'hui sans en changer le sens » (phrase par
  phrase, rien d'ajouté ni retranché, mots vieillis expliqués en note `data-source="edition"`), texte d'origine joint quand
  le Travail en diffère.
- Correctifs après l'essai de claude.ai (boîte de dépôt, 13 déc. 2026, 15 h) :
  - **✂ Couper refusé** (« vos droits ne le permettent pas ») alors que le paragraphe avait déjà quitté la section : le
    déplacement des remarques était une 2e écriture, refusée parce qu'une remarque déplacée garde sa date de création.
    La coupe (sections, ordres, remarques, compteurs) et le retrait d'une section se font désormais **en une seule
    écriture groupée** : refusée, elle ne change rien. Règle : une remarque peut être créée avec une date passée.
  - **Notes de bas de page** : chaque note a sa place dans le livre exporté (`data-genre="bas|fin"`, sur la note et ses
    appels), réglée dans 📝 Notes (proposé pour tous les livres) ; **bas de page par défaut** ; la partie `footnotes.xml`
    est créée quand le fichier d'origine n'en a pas.
  - **Vis-à-vis Word** : le titre de la section ouvre son tableau (ligne sur deux colonnes, style Titre, répétée en haut de
    chaque page avec l'en-tête des colonnes).
  - **🔗 Reprendre une Origine** (onglet Origine d'une section créée dans l'atelier) : paragraphes choisis de l'Origine
    d'une autre section (avec notes et pages source), retirés de celle-ci ou non, en une écriture. Règle : une Origine vide
    peut être remplie une fois.
- Correctif après le 2e essai de claude.ai (13 déc. 2026, 15 h 35) : **les remarques ne suivaient pas leur paragraphe**
  à la coupe quand le mot ancré revenait aussi dans l'autre moitié (une remarque ne partait que si son passage était
  introuvable dans la section gardée). Chaque remarque est maintenant retrouvée dans le texte d'avant la coupe et suit son
  paragraphe (`repartirRemarques`, `src/js/livres-remarques-outils.js`) ; une orpheline reste dans la section gardée ; le
  numéro de bloc des remarques est recalé des deux côtés. « Reprendre une Origine » ne touche que l'Origine (les remarques
  sont ancrées dans le Travail) ; « Retirer » efface la section avec ses remarques, comme annoncé.
- Tests : `tests/livres-remarques.test.mjs` (coupe : mot présent dans les deux moitiés, début et suite, orpheline),
  `tests/livres-edition.test.mjs` (coupe, ordres, vis-à-vis, modèle, export : page de titre, N.d.É., tableau,
  bas de page / fin, reprendre une Origine), règles (origine qui raccourcit ou se remplit, coupe avec remarques en une
  écriture, `sousTitre`, `oeuvre`), e2e `livres-edition` (27 vérifications : coupe début et suite avec remarques, mot répété).

### Ajouté — Livres : page source d'un PDF (branche `livres/page-source`, 12 déc. 2026)
- Suite de « Import des PDF scannés », maquette `docs/maquettes/livres-pdf-suite.html` (vues 1 et 3) validée.
- Nouveau livre : case **« Garder le PDF pour voir la page source »** (PDF seulement, cochée d'office) ; le PDF est rangé
  dans l'espace privé (`livres/{uid}/{livre}/source.pdf`, 60 Mo au plus, règles Storage) ; champ `pdf` du livre
  (chemin, taille, pages) ; supprimé avec le livre.
- Import : chaque paragraphe et titre garde sa page (`data-page`) et sa place dans la page (`data-cadre`, fractions).
- Chapitre (Travail et Origine) : pastille **« p. N »** au bord gauche de chaque paragraphe (pseudo-élément : rien dans le
  texte). Un clic ouvre l'onglet **🖼 Page N** de la colonne : page rendue à la demande par pdf.js, paragraphe encadré,
  ← → pages voisines, 🔍 Agrandir, × Fermer (retour à l'onglet précédent). Téléphone : la page en plein écran.
  « 🖼 Page » aussi dans À vérifier et dans la bulle d'un mot douteux (`src/js/livres-page-source.js`).
- **Origine en vis-à-vis** (alerte de la boîte de dépôt, 13 déc. 2026 : « le point 5 n'est pas livré ») : le texte OCR à
  gauche, la page scannée à droite (collante), qui suit le paragraphe touché, encadré des deux côtés ; téléphone : plein écran.
- **📎 Joindre le PDF source** (livre importé d'un PDF sans l'avoir gardé) : la page et le cadre de chaque paragraphe sont
  retrouvés en cherchant son texte dans le PDF (`src/js/livres-page-source-outils.js`, `localiser` ; Descartes : 113 sur 113,
  dont 2 rattachés à la page où ils continuent), rangés dans le champ `sources` du chapitre : l'Origine reste figée.
  Travail et À vérifier s'en servent aussi (paragraphe au même début de texte).
- **Pages scannées dessinées** (essai du 13 déc.) : les pages du Discours restaient sur « Chargement de la page… ». Leurs
  images sont en JBIG2 et JPEG 2000, que pdf.js 6 ne décode qu'avec ses modules WebAssembly. Ils sont maintenant servis
  (`vendor/pdfjs/wasm/`, avec leurs licences et le repli JavaScript) et passés au lecteur (`wasmUrl`) ; un délai affiche
  une erreur au lieu d'un chargement sans fin. Le serveur local sert les `.wasm` en `application/wasm`.
- **Règle CORS du stockage** : sur l'essai, le PDF gardé ne se téléchargeait pas dans le navigateur (« Service
  injoignable » après un long délai ; avec le vrai PDF du Discours dans les émulateurs, la page s'affiche en 1,3 s).
  Lire un fichier Storage dans la page (getBytes) demande une règle CORS sur le compartiment : `stockage-cors.json`
  (GET, HEAD ; sites de l'essai et de la production), appliquée par `npm run cors:stockage -- essai|prod`
  (`--voir` pour l'afficher seulement ; clé de service hors du dépôt). Le message dit maintenant quelle étape échoue
  (téléchargement ou dessin de la page).
- Tests : page et cadre dans `tests/livres-pdf.test.mjs`, `tests/livres-page-source.test.mjs` ; règles (Storage `source.pdf`,
  champs `pdf` et `sources`) ; e2e `livres-pdf` (téléphone, plein écran) et `livres-douteux` (colonne, Agrandir, Fermer,
  Origine côte à côte, rattrapage d'un livre sans PDF).

### Ajouté — Livres : mots douteux (branche `livres/mots-douteux`, 12 déc. 2026)
- Suite de « Import des PDF scannés » (boîte de dépôt), maquette `docs/maquettes/livres-pdf-suite.html` (vue 2) validée.
- Onglet **🔍 À vérifier** dans la colonne du chapitre, avec compteur (aussi dans le sommaire, champ `douteux` du
  chapitre, compté dès l'import d'un PDF). Mots soulignés d'une **vague orange par-dessus le texte** (CSS Custom Highlight
  API) : rien n'est écrit dans le chapitre ni exporté.
- Quatre causes (`src/js/livres-douteux-outils.js`) : **mot coupé** resté en deux (« voya ger »), **mots collés**
  (« delesavoir » → « de le savoir », « peutêtre » → « peut-être »), **lettres suspectes** (confusions de l'OCR : ii, rn/m,
  l/t, chiffres, accents ; « m’êlre » → « m’être »), **hors dictionnaire** (proposition à une lettre près). Un mot présent
  3 fois dans le livre, un nom propre intact ou un mot **gardé** (champ `motsGardes` du livre) n'est pas signalé.
- Corrections au clic seulement : → proposition, Autre…, Garder, **Tout corriger** (aperçu à cases) ; chaque correction
  est une étape de l'historique (↶). Bulle sur un mot touché dans le texte (ordinateur et téléphone).
- Dictionnaire : Grammalecte / Dicollecte (`dictionary-fr`, MPL 2.0), affixes Hunspell développés par
  `scripts/lib/dico-fr.mjs` en 449 000 formes, servi comme `vendor/dico-fr/mots.txt` (≈ 1,1 Mo compressé) avec sa licence.
- Import PDF : une phrase non finie suivie d'une minuscule continue le paragraphe, même au changement de page (scan :
  marges paires / impaires différentes). *Discours de la méthode* : 113 paragraphes au lieu de 542 morceaux.
- Règles : `douteux` (chapitre) et `motsGardes` (livre, 3 000 au plus). Tests : `tests/livres-douteux.test.mjs`,
  règles, e2e `livres-douteux`.

### Ajouté — Livres : sections hors texte et fiche de publication (branche `livres/hors-texte`, 12 déc. 2026)
- Boîte de dépôt, « Sections hors texte » ; maquette `docs/maquettes/livres-hors-texte.html` validée par l'auteur.
- Nouveau type de section **Hors texte** (`horstexte`) : visible et modifiable comme un chapitre, mais **absent de l'export
  Word**, de la **numérotation** (« Chapitre N sur total ») et des **voisins** (Précédent / Suivant ; Dossier pour IA, avec une
  case « compter aussi les sections hors texte »). Dans le sommaire : à sa place, en italique, sans numéro, pastille « Hors
  texte ». Bandeau en tête de la section ; type modifiable dans le chapitre (sommaire et numéros redessinés).
- Import : Mots clés, Résumé, Quatrième de couverture, À propos de l'auteur proposés **hors texte** (Remerciements reste
  liminaire) ; bouton « Créer N sections + M hors texte ». Export : la page de garde s'arrête toujours à la 1re section du
  livre, même hors texte (`exporterLivre({ premier })`) ; la fenêtre d'export nomme les sections non exportées.
- **🏷 Fiche de publication** (champ `fiche` du livre, privé) : mots clés (7 cases × 50 caractères), présentation (4 000),
  3 catégories, ISBN broché / relié / numérique ; remplie à la 1re ouverture par les sections « Mots clés » et « Résumé »
  (« Reprendre de la section ») ; limites KDP réglables, dépassement en rouge sans rien couper ; « 📋 Copier la fiche ».
- Règles Firestore : type `horstexte` ; `fiche` contrôlée (clés, tailles). Tests des règles.
- `scripts/migrer-hors-texte.mjs` (`npm run migrer:hors-texte`) : livres déjà importés → Mots clés et Résumé hors texte ;
  ligne d'essai « juste pour tester la fonction ajouter remarque » retirée de Mots clés (état précédent dans l'Historique).
- Tests : unitaires (types, numérotation, voisins, fiche, export sans hors texte) ; e2e `livres` (type, sommaire, fiche, export).

### Ajouté — Livres : import d'un PDF (branche `livres/import-pdf`, 12 déc. 2026)
- Demande de l'auteur : **Nouveau livre** accepte un **PDF** en plus du .docx (60 Mo au plus : le PDF n'est pas envoyé).
- `src/js/livres-pdf.js` : texte lu par **pdf.js** (Mozilla, Apache-2.0 ; `vendor/pdfjs`, chargé à la demande, avec son
  worker), remis en lignes (espaces d'après les écarts, arabe de droite à gauche), en-têtes et pieds de page répétés et
  numéros de page retirés, **titres reconnus à la taille** des lettres (la plus grande → Titre 1 ; page de titre ignorée),
  paragraphes recousus (césure retirée ; coupure sur un blanc, un retrait ou une ligne courte finie), table des matières
  (« titre ..... 12 ») marquée pour le contrôle. Le HTML passe ensuite par le même découpage que Word.
- Le fichier d'origine gardé pour l'export est un **modèle Word vierge** (styles Titre 1 à 3, Citation) : l'export réécrit
  tout le texte. Images, notes et italique d'un PDF ne sont pas repris ; un PDF scanné est refusé avec un message clair.
- Écran de découpage : bandeau « Importé d'un PDF » ; ampoule PDF dans la fenêtre Nouveau livre ; Aide › Mes livres.
- **PDF scannés** (boîte de dépôt, « Import des PDF scannés », cas du *Discours de la méthode*, Google Books 1856) : la couche
  OCR n'a pas de vraies tailles, les **titres sont alors reconnus par motif** (lignes en capitales : INTRODUCTION., PREMIÈRE
  PARTIE. … SIXIÈME PARTIE., CHAPITRE IV, LIVRE PREMIER…, ponctuation parasite tolérée : « TROISIÈME. PARTIE., »).
  Titres courants numérotés ou déformés par l'OCR retirés (« 4 DISCOURS DE LA MÉTHODE. », « MÉTHODÈ »). **Césures sans
  tiret** recollées avec le livre lui-même pour lexique (« mouve / ment », « cha / cun », « vrai / semblable »).
  **Notes de bas de page** (bloc en bas de page dont chaque note commence par une marque retrouvée comme appel dans la
  page) rattachées à leur appel, rangées en fin de chapitre. Caractères parasites (~ ■) retirés.
- **Aucun titre reconnu** : un seul chapitre (titre du livre) à couper avec ✂, au lieu de « Aucun chapitre à créer ».
- Tests : `tests/livres-pdf.test.mjs` (lignes, en-têtes, lecture réelle par pdf.js d'un PDF de synthèse
  `tests/livre-pdf-synthese.mjs`, découpage, modèle Word exporté) ; e2e `livres-pdf` (import, découpage, chapitres, export).

### Ajouté — Livres : remarques créées par Claude (branche `livres/remarques-claude`, 12 déc. 2026)
- Demande de la boîte de dépôt (12 déc.) « Remarques créées par Claude » : Claude corrige le chapitre dans l'application puis
  explique ses changements et pose ses questions en remarques ancrées, signées « Claude ».
- **Coller de Claude** (ancien « Coller les réponses de Claude », actif même sans remarque ouverte) lit deux blocs : « Réponses
  aux remarques » ([R1] …, inchangé) et **« Remarques de Claude »** (`[N1] [Question] « passage exact » : texte`, suite possible
  sur les lignes suivantes). Chaque [Nn] devient une remarque ouverte, numérotée à la suite (R…), signée Claude, ancrée sur la
  première occurrence du passage : forme exacte d'abord, puis forme normalisée (apostrophes et guillemets typographiques, espaces
  insécables, tirets, points de suspension, accents et casse). Passage introuvable : remarque **orpheline**. Aperçu avant ajout.
- **Types** facultatifs [Changé], [Question], [À vérifier] (avant les guillemets ou après les deux-points) : étiquette dans la
  bulle, menu **Type** pour filtrer, type repris dans le Dossier pour IA. Règles : champ `type` (change | question | verifier).
- **Dossier pour IA** : consigne du bloc « Remarques de Claude » ; les réponses de l'auteur aux remarques de Claude y repartent
  (remarques ouvertes, déjà prévu). « Signer comme Claude » existait déjà (menu Signé : du formulaire de remarque).
- Tests : `tests/livres-remarques.test.mjs` (lecture du bloc, types, passage normalisé, séparation des deux blocs), règles
  (type), e2e `livres-remarques` (collage de 3 remarques dont une orpheline, filtre Type, réponse de l'auteur dans le Dossier).

### Ajouté — Livres : blocs verset arabe + traduction (branche `livres/blocs-verset`, 12 déc. 2026)
- Demande de la boîte de dépôt (12 déc.) « Blocs verset dans les livres » : dans un livre, un verset cité est un seul bloc,
  arabe puis traduction — `<div class="verset-bloc" data-ref="s:v"><p class="ar" dir="rtl" lang="ar">…</p><p class="ws-Citation">… (s.v)</p></div>`,
  format adopté tel que claude.ai l'a posé dans l'Introduction de « Comment savoir Dieu » (l'assainisseur, l'Historique et l'Origine le gardent).
- **Style** propre aux livres (`app.css`, aperçu validé par l'auteur) : arabe 1,25 fois le texte (interligne 1,8), traduction 0,95 em
  sans le retrait des citations, bloc resserré (6 × 12 px). Les articles du blog gardent leur style.
- **+ Verset** dans un chapitre (`livres-versets.js`) : référence, aperçu de l'arabe des données, champ de traduction ; le bloc
  reprend la classe de citation du livre (même style Word à l'export). **ع+ Doubler** : repère les citations « … (s.v) » sans
  arabe, l'auteur coche, l'arabe des données est placé au-dessus dans un bloc (↶ annule) ; la traduction ne change pas.
- **Export Word** (`livres-docx.js`) : bloc réécrit en paragraphe arabe à droite (Amiri, 1,25 fois la taille du style Normal,
  gardé avec la ligne suivante) puis traduction en style Citation (0,95 fois, sans retrait). La police **Amiri** (licence OFL,
  `src/polices/`) est incorporée au .docx (obfuscation ECMA-376) dès qu'un bloc verset est réécrit.
- **Dossier pour IA** d'un chapitre : section « Versets » (arabe et translittération des versets cités : blocs et références
  « (s.v) » du texte) et « Lexique — entrées liées aux versets cités » (interprétations publiées des racines de ces versets) ;
  consigne « tout verset cité est rendu en bloc arabe puis français » ; plus de consigne « mise en forme du blog » pour un livre.
- Tests : `tests/livres-versets.test.mjs` (bloc, repérage, doublage, versets du chapitre, obfuscation, export Word) ; e2e `livres`
  (+ Verset, tailles calculées, Doubler, Dossier, export en Amiri).

### Corrigé — Plus de champ mot de passe dans la page après la connexion (branche `compte/fenetre-videe`, 12 déc. 2026)
- Demande de la boîte de dépôt (12 déc.) : la fenêtre partagée (`#fenetre`) était seulement fermée, son formulaire de
  connexion restait dans le DOM avec son `input type="password"` ; les navigateurs automatisés (dont celui de claude.ai)
  et les gestionnaires de mots de passe croyaient voir une page de connexion.
- `src/js/compte.js` : à la fermeture, la fenêtre est **vidée** (contenu retiré du DOM, plus seulement caché). Une fenêtre
  rouverte aussitôt fermée garde son nouveau contenu.
- `articles.js`, `articles-contexte.js` : le message d'erreur d'une publication garde sa référence au lieu de la rechercher
  dans la fenêtre.
- Test de bout en bout (`livres-remarques`) : connexion par la fenêtre « Se connecter », puis aucun champ mot de passe
  dans la page, ni sur la page du livre, ni sur celle du chapitre.

### Ajouté — Livres : remarques ancrées dans les chapitres (branche `livres/remarques`, 12 déc. 2026)
- Demande de la boîte de dépôt (12 déc.), maquette validée par l'auteur : `docs/maquettes/livres-remarques.html`. Décisions :
  colonne en onglets Remarques | Contexte, « Coller les réponses de Claude » dès maintenant, menu Signé, export à deux choix,
  commentaires Word repris à l'import.
- **Remarques** (`src/js/livres-remarques.js`) : sélectionner un passage › « 💬 Remarque » (barre de l'éditeur, colonne, petit
  bouton sur la sélection, Ctrl+Alt+M). Le passage est surligné **par-dessus** le texte (CSS Custom Highlight API) : rien n'est
  écrit dans le HTML du chapitre. Ordinateur : bulles alignées sur leur passage dans la colonne Remarques ; téléphone :
  pastille 💬 Rn au-dessus du passage, bulle ouverte sous le passage.
- **Fil** : réponses signées et datées (Signé : nom du membre / Claude), Résoudre, Rouvrir, Modifier, Supprimer ; filtres
  Ouvertes / Toutes / Aucune ; numéros R1, R2… fixes par chapitre. Passage disparu : remarque **orpheline**, à rattacher à
  une nouvelle sélection. Compteurs 💬 dans le sommaire et dans Mes livres ; avertissement avant de valider un chapitre
  qui a des remarques ouvertes.
- **Dossier pour IA** : section « Remarques ouvertes » (passage cité, paragraphe, fil) et format de réponse attendu ; case pour
  les retirer. « **Coller les réponses de Claude** » lit seulement le bloc « Réponses aux remarques » et ajoute chaque réponse
  au fil (« Claude · via Dossier pour IA »), sans toucher au texte.
- **Export** : fenêtre à deux choix, **Livre propre** (par défaut, aucun commentaire ; les commentaires du manuscrit d'origine
  sont retirés) ou **Version de relecture** (remarques en vrais commentaires Word, avec leurs réponses en fil et l'état
  résolu ; orphelines sur le titre du chapitre). **Import** : les commentaires Word du manuscrit (et leurs réponses)
  deviennent des remarques, case cochée par défaut dans l'écran de découpage.
- Données et règles : `livresTravail/{id}/chapitres/{cid}/remarques/{auto}`, compteurs `remarquesOuvertes` (livre, chapitre)
  et `remarquesN` ; propriétaire seul (`remarqueValide`, firestore.rules). La suppression d'un livre efface ses remarques.
- Essais : `tests/livres-remarques.test.mjs` (ancrage, Dossier, réponses de Claude, commentaires Word dans les deux sens),
  `tests/regles/livres.test.mjs` (2 essais de plus), `tests/e2e/livres-remarques.e2e.mjs` (35 vérifications, ordinateur et
  iPhone) ; `tests/e2e/livres.e2e.mjs` suit la nouvelle fenêtre d'export. Aide : rubrique « Mes livres » complétée.
### Ajouté — Biblio › Livres : livre de travail (branche `biblio/livres-import`, 12 déc. 2026)
- **Mes livres** (en tête de Biblio › Livres) : tout membre au courriel vérifié peut créer jusqu'à 3 livres de travail privés, à
  partir d'un manuscrit Word (.docx, 10 Mo au plus). Maquette validée : `docs/maquettes/livres.html`.
- **Import et découpage** (`src/js/livres-outils.js`) : mammoth avec les styles du document gardés (`p.ws-<style>`), découpage
  au niveau de titre choisi, contrôle contre la table des matières, notes déplacées dans leur chapitre, images reprises ;
  validation avant création (renommer, type, fusionner, couper, déplacer, retirer).
- **Chapitre** : origine figée, travail enregistré toutes les 30 s, statut (Brut, En révision, Validé), historique de 20 versions,
  Contexte, Dossier pour IA propre aux livres (voix de l'auteur, styles, notes et lignes arabes à garder).
- **Export .docx** (`src/js/livres-docx.js`) : repart du paquet Word d'origine (styles, page de titre, table des matières), reprend
  tel quel chaque paragraphe inchangé et réécrit les autres avec leur style.
- Règles Firestore (`livresTravail/{uid_1..3}`, chapitres, versions) et Storage (`livres/{uid}/{livre}/`) : propriétaire seul ;
  essais `tests/regles/livres.test.mjs`, `tests/livres-outils.test.mjs`, `tests/e2e/livres.e2e.mjs` (manuscrit synthétique,
  `tests/livre-synthese.mjs` ; aucun manuscrit dans le dépôt).
- Aide : rubrique « Mes livres » et « écrire un livre » dans « Je veux… ».
### Modifié — En-tête et menu (même branche, 12 déc. 2026, demande de l'auteur)
- Sur téléphone, le sous-titre « l'atelier du codex » reste affiché sous le logo (plus petit) au lieu d'être masqué.
- Boutons Page précédente, Page suivante et Actualiser de l'en-tête plus grands et en gras.
- Menu à 4 onglets : **Notes** devient la première page de Biblio (l'onglet Notes disparaît) ; le **Forum** passe de Biblio à
  Aide, juste avant Contact. Carte du menu et rubriques de l'Aide dans le nouvel ordre ; essais `menu`, `aide` et
  `tests/aide-textes.test.mjs` à jour.
### Ajouté — Écouter depuis le champ de recherche (branche `recherche/lecture-audio`, 11 déc. 2026)
- Recherche principale : quand la saisie désigne un verset (2:255), une suite de versets (2:1-5), une sourate (36) ou une page
  (p 3), un bouton ▶ apparaît dans le champ, à gauche de l'ampoule ; il lance la lecture à partir du premier verset (même
  fenêtre, même source et mêmes messages que le bouton écouter des versets). Absent pour un mot, une racine ou une référence
  inexistante. Rubrique « Écouter le Coran » de l'Aide complétée ; essai `tests/e2e/ecouter-champ.e2e.mjs`.
- Références : la virgule vaut le deux-points et le point (`2,5`, `2,1-5`), dans la recherche et dans « + Verset ».
- Mot de passe : œil « Afficher / masquer » au bout de chaque champ de mot de passe (Se connecter, Créer un compte,
  Mon compte), posé automatiquement (`src/js/mot-de-passe.js`) ; essai `tests/e2e/mot-de-passe.e2e.mjs`.
### Ajouté — Partager ; vrais onglets dans l'en-tête (branche `interface/partage-onglets`, 11 déc. 2026)
- **Partager** : articles publiés (lien vers leur page publique), témoignages, fils du forum, fiches publiques de la Biblio, entrées
  du lexique, fiches des versets, la page ouverte (« Partager cette page », en bas de chaque page) et l'application elle-même (À propos). Feuille de partage de l'appareil quand
  elle existe (téléphone) ; sinon fenêtre avec le lien à copier, WhatsApp, Facebook, X, Telegram et courriel.
- **Onglets de l'en-tête** : de vrais onglets à largeur égale, chacun avec une icône et son nom (Recherche, Tafsir, Notes, Biblio,
  Aide ; « ? » devient « Aide ») ; l'onglet ouvert se détache avec un trait d'accent. Sur téléphone, l'icône est au-dessus du nom.
### Modifié — DigneDeFoi devient Blog (branche `donnees/dignedefoi-blog`, 11 déc. 2026)
- Dans Firestore (articles et leurs versions, brouillons, interprétations, témoignages) : « DigneDeFoi.info » → « blog.alfamous.ca »,
  puis « DigneDeFoi » → « Blog » (hashtags, mots-clés). Adresses gardées : slug `dignedefoi`, adresse d'origine Blogger, classes CSS.
- Script `scripts/remplacer-texte.mjs` (relevé en lecture seule ; `--ecrire` sauvegarde chaque document dans `sauvegardes/`, hors Git).
### Ajouté — Méthode, FAQ, Aide selon le menu, carte du menu (branche `interface/methode-faq-aide`, 11 déc. 2026)
- Tafsir › Méthode : texte validé par l'auteur (six étapes), tableau « Je veux… » (marche à suivre pour chaque besoin) et
  questions fréquentes repliables. Textes rédigés sur claude.ai (boîte de dépôt Notion), au tutoiement.
- Aide : une rubrique par entrée du menu (Recherche, Tafsir, Notes, Biblio, ?, Moi, Outils communs), une sous-rubrique par
  page, au tutoiement ; nouvelles sous-rubriques Méthode, Mes traductions, À propos, Aide, Qui suis-je, Membres, Hors connexion,
  Installer l'application. Carte du menu en tête (arbre cliquable, défile dans son cadre sur téléphone).
- « Dossier pour Claude » devient « Dossier pour IA » (infobulle : Claude, GPT, Gemini, etc.), dans Notes, Articles, l'Aide et la documentation.
- Textes regroupés dans `src/js/aide-textes.js` (testé par `tests/aide-textes.test.mjs`).
### Ajouté — bouton Installer (branche `interface/bouton-installer`, 11 déc. 2026)
- Accueil : bandeau « Installer Alfamous » dans un navigateur qui le permet (Chrome, Edge, Android : invitation du navigateur ;
  iPhone, iPad : mode d'emploi illustré). « Plus tard » : caché un mois sur l'appareil. Jamais dans l'application installée.
  Même bouton dans À propos et dans les réglages des notifications sur iPhone.

### Modifié — « Les plus consultés » par rubrique (branche `accueil/plus-consultes`, 11 déc. 2026)
- Accueil : une rubrique à la fois (Versets, Recherches, Lexique et toutes les pages de la Biblio, même vides) ; la toucher de
  nouveau la replie. Les quatre pages d'Iqraʾ ont un compteur de visites. La fonction `palmares` donne aussi les témoignages et les ressources de la Biblio.

### Ajouté — Mes traductions ; menu Biblio (même branche, 11 déc. 2026)
- Tafsir › Mes données › **Mes traductions** : trois traductions de Tanzil au plus, parmi seize, remplissent le menu de l'en-tête
  (choix gardé sur l'appareil, visiteurs compris). Biblio › Sites : fiche Tanzil (`npm run donnees:biblio`).
- Biblio : le type (Livres, Audio…) reste marqué dans le menu en proposant, créant, lisant ou modifiant une ressource.

### Modifié — menu réorganisé autour de la recherche (branche `interface/menu-recherche`, 11 déc. 2026)
- Menu : loupe (Recherche principale, Recherche par sourate), Tafsir (Lexique, Versets, Mes données, Méthode), Notes, Biblio
  (Forum, Témoignages, Articles, Livres, Audio, Vidéo, Sites, Iqraʾ) et ? (À propos, Aide, Contact). Les adresses existantes
  restent ; nouvelles : `#/sourates`, `#/tafsir/methode`, `#/biblio?type=…`, `#/tafsir/donnees/recitation`. Iqraʾ : bandeau à lui.
- Accueil : le champ, des exemples, « Les plus consultés » et les statistiques des racines (l'icône de Statistiques disparaît) ;
  la liste des sourates est dans Recherche par sourate. Tableaux de racines : fenêtre qui défile, en-tête fixe.
- Iqraʾ : plus de champ de recherche principal. Mon compte : « Se déconnecter » sur la ligne du nom et du statut.
- Ma récitation : de Mon compte à Tafsir › Mes données, avec une ampoule qui renvoie à Biblio › Audio.
- Biblio : articles, livres, audio, vidéos et sites sont privés tant qu'ils ne sont pas rendus publics (filtre Tous, Publics,
  Privés). « Proposer un lien » (membres) ; « Nouveau livre », « Nouvel audio », « Nouvelle vidéo » avec un fichier de 100 Mo
  au plus (modérateurs). Un article privé n'est plus lu des autres modérateurs. Page Articles : les liens proposés aussi.
- Données (`npm run donnees:biblio`) : fiche EveryAyah ; articles « Identité amazighe & kabyle » signés Amghar Azemni.
- Méthode de Tafsir : texte provisoire, tiré d'À propos et de l'Aide.

### Corrigé — clavier, export, lecture (branche `correctifs/clavier-export-voix`, 10 déc. 2026)
- Clavier latin à l'écran : touche ⇧ (majuscule pour la lettre suivante ; deux appuis : verrouillée).
- Mes données : un membre n'exporte que ses propres interprétations (un admin choisit le membre) ; sans interprétation, il
  reçoit un fichier modèle, vide, prêt à remplir et à importer. Visiteur : plus d'export.
- Lecture : elle s'arrête quand on ferme, quitte ou recharge l'application (dans un simple onglet d'ordinateur, changer
  d'onglet n'arrête que la voix de l'appareil) et se met en pause sous une fenêtre ; le clavier à l'écran ne la cache plus ;
  écran gardé allumé pendant la lecture.
- Visiteur : il écoute les versets avec la voix de l'appareil ; Iqraʾ › Récitateur aussi, sans récitation réglée.

### Modifié — listes longues et champs de rédaction : une seule hauteur (branche `affichage/listes-editeurs`, 10 déc. 2026)
- Listes (sourates, articles, témoignages, forum, notes, messages, Biblio, Lexique, Versets, notifications, membres,
  commentaires…) : 62 % de l'écran et 600 px au plus, puis défilement ; dans un bloc ou une fenêtre : 50 % et 420 px.
  Versets, articles et fils de discussion se lisent toujours en pleine page. En revenant par ←, une liste reprend sa
  position (`src/js/listes.js`).
- Champs de rédaction : la hauteur suit le texte, de 500 à 1 000 caractères visibles ; Notes, Articles, témoignages et
  messages : de 1 000 caractères à 70 % de l'écran ; calcul selon la largeur et la police (`src/js/taille-editeur.js`).
- Clavier à l'écran : nouvelle rangée, flèches ← ↑ ↓ → et longue barre d'espace ; glisser dessus déplace le curseur.
- Supprimer son compte : les contenus publiés gardent le **nom** du membre (plus de « Ancien membre ») ; ou bien il choisit
  de les effacer aussi. La fenêtre propose d'abord de télécharger Versets, Lexique, Notes et articles. Le nom reste
  réservé (`nomsReserves`, serveur seulement), à reprendre avec le même courriel vérifié ; ses contenus lui reviennent alors (`functions/rattachement.js`).
- Écouter un verset : un membre sans récitation ni EveryAyah entend la **voix de l'appareil** (même bouton,
  `src/js/voix-systeme.js`), en attendant ; le mot en cours est encadré ; visiteurs : inchangé.
- Communauté : Forum avant Biblio ; l'onglet s'ouvre sur le Forum.
- Tafsir : onglet **Mes données** (`#/tafsir/donnees`, `src/js/mes-donnees.js`), après Lexique et Versets : export et import
  des deux genres ; les pages Lexique et Versets, la fiche et la section d'un verset n'en gardent qu'un lien.

### Ajouté — supprimer son compte (branche `compte/supprimer`, 10 déc. 2026)
- Mon compte › Supprimer mon compte : mot de passe et case à cocher. La Cloud Function `supprimerCompte` efface le compte et
  tout ce qui est privé (notes privées et leurs fichiers, brouillons, historique, notifications, profil…) ; les contenus
  publiés restent, signés « Ancien membre », sans lien de profil. Un admin ne peut pas supprimer son propre compte.
- « Ancien membre » : nom réservé.

### Modifié — plus de commentaires de versets, seulement des interprétations (branche `tafsir/interpretations-seules`, 10 déc. 2026)
- Lexique et Versets : la liste s'affiche dans une fenêtre à hauteur limitée, qui défile.
- Les commentaires de versets cessent d'exister (interface et règles). `npm run reunir:commentaires` ajoute ceux qui
  existent à l'interprétation de leur auteur (historique gardé, sauvegarde hors Git avant d'écrire) et réunit les
  interprétations du lexique en double ; option `--compte "<nom>"` : tout ce qui est signé de ce nom rejoint son compte.
- Section Interprétations d'un verset : menu jumeau de celui de l'en-tête (● = ce membre a interprété ce verset),
  interprétation choisie, la vôtre (Publier, ou Modifier si elle existe), racines dans une fenêtre qui défile, export
  et import.
- Fichiers : l'export porte le nom de l'auteur (« Amha Nathali - Versets.txt », « … - Lexique.txt ») ; l'import refuse un
  fichier qui ne porte pas le nom exact du compte, un fichier de l'autre genre, ou un nom dont les interprétations
  appartiennent à un autre compte (cause des doublons du 10 déc. 2026).
- Recherche en lettres latines : dans les interprétations des membres, au lieu des commentaires.

### Ajouté — éditeur unique, étapes 3 et 4 (branche `editeur/notes-articles`, 9 déc. 2026)
- Notes et Articles sur un même module, `src/js/editeur-riche.js` : même barre, même collage (images réduites, fichiers
  joints ; dans un article, un fichier va au contexte), même assainissement.
- ↶ ↷ (Ctrl+Z, Ctrl+Y) : un seul historique pour la barre et le clavier à l'écran ; il suit frappe, collage, verset,
  image, import, mode HTML. 🗑 et 📋 agissent sur ce qui est affiché. @ propose les membres dans ces éditeurs aussi.
- Articles : la barre Copier / Effacer posée sous le code HTML caché est retirée ; ampoule d'aide ajoutée.
- L'ampoule et le clavier ont leur propre ligne : jamais par-dessus le texte. Téléphone : barre sur une ligne qui défile ; éditeur à la largeur de l'écran.
- Des blocs collés ou insérés coupent le paragraphe au curseur (avant : après le paragraphe, ou imbriqués).
- Notes : copie de secours sur l'appareil ; panneau **Contexte** (versets, racines, lexique, sources, vérification,
  recherches) dans `notes/{id}/atelier/contexte`, lu par l'auteur seulement même si la note est publiée ;
  **Dossier pour Claude** ; **Transformer en article** (niveau 2 et plus ; images et pièces recopiées, note intacte).
- Essai de bout en bout `editeur-riche` ; règles testées.

### Modifié — champs de saisie plus visibles ; clavier à l'écran (branche `clavier/champs-contrastes`, 9 déc. 2026)
- Demande de l'auteur : les champs se distinguaient mal de la page. Tous (texte, listes déroulantes, éditeurs) ont
  maintenant un bord de 2 px contrasté (3:1 au moins, clair et sombre), un fond propre et un halo quand on écrit ; bord
  en pointillé si le champ est verrouillé. Une seule règle, à la fin de `app.css` (`--champ-fond`, `--champ-bord`).
- Clavier, barre du haut : ↶ annuler, ↷ rétablir, 🗑 effacer tout le champ (↶ le remet), dans tous les champs. Champ de
  l'éditeur commun : le même historique que sa barre ; Notes et Articles : celui du navigateur ; un filtre redessiné à
  chaque frappe garde son historique.
- « : » et « @ » dans la rangée du bas, donc dans toutes les pages du clavier.
- Chiffres arabes retirés du clavier (remplacés par $ ` – — ’ “ ” ° € § × ÷) ; tapés ou collés depuis ailleurs (٠-٩ et
  ۰-۹), ils deviennent 0-9 (`src/js/chiffres.js`), sauf dans les mots de passe, le code HTML et le dossier pour Claude.
- Aide à jour ; tests unitaires (clavier) et essai de bout en bout `clavier-outils`.

### Ajouté — Versets : interpréter un verset trouvé par le filtre (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Demande de l'auteur : un filtre qui désigne un seul verset (« 3:5 », « 3.5 ») absent de la liste affiche, au lieu de
  « Aucun verset ne correspond », « Le verset 3:5 n'est encore interprété par personne » (ou « Aucune interprétation de
  3:5 dans cette liste » pour un auteur choisi) et un lien vers sa fiche : « + Interpréter 3:5 » (membre) ou « Voir le
  verset 3:5 » (visiteur). Fonction pure `versetAInterpreter` (tests/tafsir-liste.test.mjs) ; essai tafsir-liste.

### Modifié — Lexique : une seule page pour la fiche et la nouvelle entrée (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Demandes de l'auteur (9 déc.) : ne rien écraser, voir les autres auteurs pour comparer, une seule page au lieu de la
  fenêtre « Nouvelle entrée » et de la fiche, et des suggestions sous la clé. La fenêtre est retirée.
- `#/lexique/<clé>` : pour un membre (courriel vérifié), la clé est un champ ; à chaque changement (voyelles retirées,
  courte pause), la fiche de cette clé s'affiche dessous : chiffres et liens, interprétations de tous les auteurs, la
  vôtre avec « Modifier la vôtre » ou le champ pour écrire, articles liés, racines proches. Pendant la frappe, l'ancienne
  fiche est grisée et inerte. Le brouillon de chaque clé est gardé quand on en change. Visiteur : la clé en titre.
- « + Nouvelle entrée » : `#/lexique/?saisir` (clé vide : rien ne s'écrit). L'adresse suit la clé (`#/lexique/<clé>`).
- Suggestions sous le champ (entrées de tous les auteurs, comme la liste Lexique de la recherche) : début de clé d'abord,
  puis contenu (30 au plus, liste à hauteur limitée qui défile) ; nombre d'interprétations et auteurs ; ↑ ↓ Entrée Échap
  ou clic (`suggestionsCles`, testée).
- Filtre de la liste : clé sans entrée → « + Nouvelle entrée « X » » ; clé interprétée seulement par d'autres auteurs
  (liste « Mes entrées ») → lien pour l'ouvrir, comparer et écrire la vôtre.
- Connexion ou déconnexion sur une fiche : la page est redessinée (clé saisissable ou non).
- Éditeur commun : événement `editeur:base` (texte remplacé par la page : ↶ n'y revient pas) et barre inactive quand le
  champ est verrouillé. Champs de contribution dans une fenêtre : même police que le reste. Essais `lexique-nouvelle`
  (nouveau) et `lexique-standard` (adapté).

### Ajouté — éditeur commun, réglage Simple (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Maquette `docs/maquettes/editeur-unique.html`, validée par l'auteur le 9 déc. : un seul éditeur de base (réglages
  Simple, Note, Article) ; texte simple dans les champs courts ; bouton ⇐ RTL retiré.
- `src/js/editeur.js` : barre au-dessus de chaque champ de contribution (commentaires, réponses, forum, interprétations
  du Lexique, des Versets et des racines, témoignages, Biblio, Contact, Profil) : ↶ annuler, ↷ rétablir (Ctrl+Z,
  Ctrl+Y, Ctrl+Maj+Z, ⌘Z, ⇧⌘Z), @ mention, + Verset (référence vérifiée : 2:255, 2:255-257), 🗑 tout effacer
  (annulable), 📋 copier. Remplace la barre Copier / Effacer de ces champs ; les motifs, le dossier pour Claude et le
  tableau du clavier parlant la gardent. Données, formulaires et règles inchangés.
- `src/js/historique-saisie.js` (fonctions pures, `tests/historique-saisie.test.mjs`) : frappe continue regroupée,
  collage et insertions en étapes à part, curseur rendu, point de départ remis si le texte change hors de l'éditeur.
- Un champ placé dans un `<label>` reste la cible du libellé (la barre est posée avant lui).
- Notes et Articles : bouton ⇐ RTL retiré (le sens ligne par ligne le remplace) ; Aide : rubrique « Écrire (barre des
  textes) ». Essai de bout en bout : `tests/e2e/editeur-simple.e2e.mjs`.

### Corrigé — sens d'écriture ligne par ligne dans les éditeurs (branche `editeur/sens-par-ligne`, 9 déc. 2026)
- Dans les éditeurs mis en forme (Notes, Articles), tout le texte suivait la première lettre du texte entier : la
  règle `unicode-bidi: plaintext` ne valait que pour la zone, pas pour ses paragraphes (elle ne s'hérite pas).
- Chaque paragraphe, élément de liste, titre, citation ou case de tableau suit maintenant sa propre première lettre
  (arabe à droite, latin à gauche), comme dans les champs depuis le 6 déc. ; une ligne mixte suit sa première lettre.
  Même règle pour les notes affichées. Un bloc au sens fixé (bouton ⇐, verset inséré) garde son sens.
- Essai de bout en bout : `tests/e2e/editeur-sens.e2e.mjs` (Notes, Articles, note affichée).
- Première étape du chantier « Éditeur unique » (boîte de dépôt, 9 déc.) ; l'affichage des articles publiés est inchangé.
### Corrigé — cases à cocher des réglages de notifications (branche `correctif/notif-cases`, 8 déc. 2026)
- Dans Mon compte › 🔔 Notifications, chaque case à cocher prenait toute la largeur (règle générale
  `.fenetre input { width: 100% }`) et le texte était écrasé dans une colonne étroite à droite.
- Les cases gardent maintenant 20 px, le texte occupe le reste de la ligne ; même chose pour « Tout couper ».
- Règle générale ajoutée : dans toutes les fenêtres, les cases à cocher et boutons radio ne prennent plus jamais
  toute la largeur (ex. « Vérifier avec 000_checksum.md5 » dans Mon compte › Ma récitation).

### Corrigé — test e2e file-attente stable (branche `tests/file-attente-stable`, 8 déc. 2026)
- Sur GitHub (machine plus lente), l'avis « envoi au retour du réseau » était lu une fraction de seconde trop tôt :
  il est maintenant attendu (8 s au plus).
- Au 2e essai du lanceur, l'interprétation du 1er essai occupait la racine كتب (une par membre et par entrée) et le
  scénario échouait toujours : il prend désormais la première racine libre (كتب, سمع, بصر, نور).
- Aucun changement de l'application.

### Modifié — lenteur de l'application installée sur iPhone, chantier D (branche `perf/app-installee-iphone`, 8 déc. 2026)
- Constat de l'auteur : pages lentes dans l'application installée, instantanées dans Chrome sur iPhone (où il n'y a pas
  de service worker). Mesures sur ordinateur (Chrome, processeur ralenti ×4, version construite) : ni le service worker
  ni le téléchargement du Coran ne ralentissent les pages ; la cause est propre à WebKit (iPhone), à mesurer sur l'appareil.
- **À propos › Mesurer la vitesse** : huit pages ouvertes deux fois et chronométrées, avec le contexte (application
  installée ou navigateur, service worker, Coran gardé ou en téléchargement, espace utilisé) ; bouton Copier.
- Service worker : données et polices cherchées dans leur seul cache (caches.match() sans cacheName parcourait tous les
  caches, images des articles comprises : coûteux avec WebKit).
- Coran gardé d'office (application installée) : 20 s après l'ouverture, au premier moment libre, 2 fichiers à la fois
  (au lieu de 8), sans repasser par les fichiers déjà gardés.
- **Garde de navigation** (retour de l'auteur sur iPhone, 8 déc.) : un article lent, puis l'onglet Lexique ; l'article
  finissait par s'afficher dans le Lexique (copie « Hors connexion » après 8 s), puis « Lexique indisponible : Service
  injoignable ». Chaque onglet a maintenant sa propre zone (`.vue-page`) : au changement d'onglet, l'ancienne page
  disparaît aussitôt (« Chargement… ») et ce qu'une requête en retard écrit ne se voit plus ; son erreur et son retour
  en haut de page sont ignorés. Les requêtes Firestore déjà parties ne s'annulent pas (le SDK ne le permet pas).
- Mesures de l'auteur (8 déc., 14 h 30) : dans l'application installée sur iPhone, les pages locales (Coran, racines,
  iqraʾ) s'ouvrent en 50 à 100 ms, mais Lexique, Versets et Articles dépassent 15 s ; Chrome sur le même iPhone et
  l'ordinateur (navigateur et application installée) restent rapides. Cause : le client Firestore ne répond pas dans
  l'application installée sur iPhone.
- **Diagnostic de la connexion** dans le rapport de mesure : ouverture d'IndexedDB, démarrage de Firebase, session prête,
  lecture Firestore par le SDK et la même lecture directe (REST), chacune chronométrée (8 s au plus).
- **Réglage de connexion** (À propos, sous la mesure ; gardé sur l'appareil, appliqué au rechargement) : copie locale
  Firestore partagée entre onglets, réservée à un onglet ou aucune ; canal continu ou interrogations successives
  (« long polling ») ; session dans IndexedDB ou le stockage local. Par défaut : le fonctionnement habituel.
- Mesures suivantes (8 déc., 15 h 30) : lecture directe 40-70 ms, lecture par le SDK tantôt 58 ms, tantôt > 8 s, avec
  les mêmes réglages : le **canal de Firestore reste coincé** par moments (connexion continue morte pendant la mise en
  veille d'iOS) jusqu'au prochain démarrage à neuf. Remède : **relance du canal** (disableNetwork / enableNetwork) quand
  une lecture serveur (lireDocs, lireDoc) dépasse 6 s alors que l'appareil est en ligne, puis second essai ; et
  d'office au retour dans l'application après plus de 20 s en arrière-plan ; Lexique et Versets lisent avec relance (avecRelance). Le diagnostic mesure aussi la lecture
  « après relance ». Jamais de relance sur une écriture en attente (avecDelai sert aussi aux écritures : e2e file-attente).
- Mesure suivante (8 déc., 16 h 17) : lecture SDK et lecture après relance toutes deux > 8 s, lecture directe 412 ms :
  la relance ne suffit pas. Le diagnostic essaie désormais, dans la même mesure, deux instances de Firebase à part
  **sans copie locale** (canal continu, puis interrogations successives) pour départager la copie IndexedDB et le canal.
- Essai de l'auteur (16 h 27) : application désinstallée puis réinstallée (stockage effacé) → tout répond (lecture
  SDK 87 ms, pages 50-550 ms). Cause : la **copie locale « partagée entre onglets »** de l'ancienne installation restait
  bloquée (instance mise en veille par iOS gardant le rôle principal). **Application installée : copie réservée à un
  seul onglet, qui en prend la propriété au démarrage** (persistentSingleTabManager({ forceOwnership: true })) ; la
  lecture hors connexion reste. Navigateur : inchangé (plusieurs onglets).
- Réglage de connexion : boutons simples avec confirmation (sur l'iPhone, le choix n'était pas enregistré).
- Sommaire d'À propos : la rubrique visée est recalée en fin de défilement si la page s'est allongée entre-temps.
- Tests : e2e canal-coince (canal sans réponse simulé : échoue sans la relance, passe avec), mesure-vitesse (diagnostic, réglage appliqué puis effacé), apropos-sommaire, navigation-lente (article retardé puis Lexique : échoue sur l'ancien routeur, passe avec
  la garde) ; hors-ligne, hors-ligne-communaute, recitation verts.

### Modifié — Articles : liste sans colonne Date (branche `articles/ligne-auteur-date`, 8 déc. 2026)
- Demande E de la boîte de dépôt (8 déc.), présentation tranchée par l'auteur : plus de colonne Date à droite ; chaque
  article de la liste se termine par une ligne discrète « Auteur · 8 déc. 2026 » (brouillon ou retiré :
  « Auteur · modifié le … »), sur ordinateur comme sur iPhone (390 px).
- Même ligne dans les articles liés d'un article, la liste « Articles qui citent cette entrée » (Lexique) et la liste
  publique `/articles/` (date courte française). Tri par date et filtre inchangés.
- Tests : `tests/articles-liste.test.mjs` ; e2e `articles-recherche` (ordinateur et 390 px).

### Ajouté — Notes : coller tout le presse-papiers (branche `notes/coller-tout`, 8 déc. 2026)
- Demande C de la boîte de dépôt (8 déc.), maquette `docs/maquettes/notes-coller.html` ; décisions de l'auteur : fichiers
  joints (pas refusés), réponses du forum en texte simple, fichier retiré = effacé.
- **Éditeur riche** des notes (zone mise en forme, barre G, I, listes, citation, lien, ⇐ RTL, 🖼 Image, 📎 Joindre) ;
  HTML collé assaini comme les articles (couleurs, polices, scripts retirés) ; renvois (2:255, r:…) en liens dans le fil.
- **Images** collées, déposées ou choisies : réduites à 1600 px (HEIC converti), rangées dans Storage
  `notes/{uid}/{id}/images/` ; images d'une page web recopiées si le site le permet, sinon un lien.
- **Pièces jointes** (PDF, Word, audio…) : `notes/{uid}/{id}/fichiers/`, 10 Mo, 10 par note ; HTML, SVG et scripts refusés.
- Privées comme la note, lisibles par tous quand elle est publiée (storage.rules) ; un fichier retiré est effacé à
  l'enregistrement ; note supprimée : ses fichiers aussi.
- Messages clairs pour ce qui ne passe pas (images de Word, fichier de l'app Fichiers sur iPhone, hors connexion,
  limites). Notes existantes inchangées (texte simple) ; filtres, mentions et notifications lisent le texte sans balises.
- Données : champs `html` et `pieces` des notes (aussi dans `versions/` et `prive/texte`) ; règles Firestore et Storage.
- Aide (Mes Notes, ampoule de la note) à jour. Boutons de l'éditeur inactifs tant qu'il n'est pas prêt.
- Tests : tests/notes-riches.test.mjs, tests/regles/notes-riches.test.mjs, e2e notes-coller ; e2e champs, champs-sens,
  file-attente adaptés.

### Corrigé — filtre du Lexique et des Versets pleine largeur (branche `tafsir/filtre-lexique`, 8 déc. 2026)
- Signalé par l'auteur : le filtre était limité à 520 px, et le clavier, l'ampoule et le compteur restaient hors du
  champ, au bout de la ligne. Il prend maintenant toute la largeur, comme les autres filtres.
- Tests : e2e lexique-standard (clavier, ampoule et compteur dans le champ, Lexique et Versets).

### Modifié — Tafsir : pages Lexique et Versets standardisées (branche `tafsir/pages-standard`, 8 déc. 2026)
- Demande B de la boîte de dépôt (8 déc.), maquette `docs/maquettes/tafsir-standard.html` ; décisions de l'auteur
  (8 déc.) : une interprétation par membre et par entrée, fichier `clé|texte`, « Plus récentes » = dernière
  publication ou modification.
- **Lexique** aligné sur Versets : ampoule du titre, menu **Auteur** (« Mes entrées » par défaut pour un membre
  connecté, tous les auteurs, ou un membre), ordre alphabétique ou **plus récentes**, noms des auteurs et date sur
  chaque ligne, filtre aussi par nom d'auteur, « Afficher plus » (100 à la fois). Filtres Racines, Expressions,
  À étudier, « + Nouvelle entrée », occurrences et consultations gardés.
- **Exporter** les interprétations d'un membre (`Lexique-Nom.txt`, une ligne `clé|texte`, vide = « à étudier ») et
  **Importer** les siennes (courriel vérifié) après un aperçu : nouvelles, remplacées (ancienne version dans
  l'historique), identiques, masquées, lignes en erreur, doublons ; rien n'est écrit avant « Importer ».
- **Une interprétation par membre et par entrée** : dans la fiche, « Modifier la vôtre » remplace le formulaire quand
  vous en avez déjà une, et vos interprétations viennent en premier ; « + Nouvelle entrée » sur une clé déjà
  interprétée renvoie à sa fiche. Les doubles qui existaient restent tels quels (l'import remplace la plus récente).
  Aucune donnée modifiée, aucune règle changée.
- Imports (lexique et versets) : délai de 30 s par lot au lieu de 8 s (un premier lot lent se disait interrompu à tort).
- Aide (Tafsir) et ampoule de Versets à jour.
- Tests : tests/lexique-standard.test.mjs, e2e lexique-standard ; e2e champs (fiche sur أرض).

### Ajouté — notifications : mentions, réponses, cloche (branche `notifications/mentions`, 8 déc. 2026)
- Demande A de la boîte de dépôt (8 déc.), maquette validée par l'auteur (`docs/maquettes/notifications.html`).
- **Cloche 🔔** dans l'en-tête (pastille des non lues) et page **Notifications** (`#/notifications`, aussi dans Moi) :
  Non lues / Toutes, Tout marquer comme lu ; un clic ouvre le contenu et marque lu.
- **Déclencheurs** (Cloud Functions `functions/notifs.js`, région Montréal) : mention `@Nom` dans un commentaire, une
  interprétation, une note publiée, une réponse, un message, un témoignage, un article ou un « Qui suis-je » ; réponse à
  son fil ou à son message (regroupées : « 3 nouvelles réponses… ») ; commentaire sur son article ou sa racine ;
  nouvelle interprétation (au choix, désactivé par défaut). Contenu supprimé : notification retirée. Effacement après
  30 jours (`menageNotifs`).
- **Garde-fous** : jamais pour soi-même, droits de lecture vérifiés (message à niveau restreint, anonymat du Contact),
  10 mentions par texte, 30 notifications par heure et par auteur, aucun extrait de message privé sur l'appareil.
- **Réglages** (Mon compte › Notifications) : types voulus, tout couper ; **notifications sur cet appareil** (Web Push,
  service worker `push` / `notificationclick`, pastille de l'icône) ; sur iPhone, seulement dans l'application
  installée (iOS 16.4+), avec explication sinon.
- Données : `notifications/{uid}/recues`, `notifications/{uid}/appareils`, `reglagesNotifs`, `limitesNotifs` (voir
  docs/MODELE-DONNEES.md) ; règles fermées sauf lecture/`lu`/suppression par le titulaire ; clé VAPID privée dans
  Secret Manager (`VAPID`), publique dans `src/js/push-cles.js`.
- Aide : sous-rubrique Notifications, Mentions (« la personne est prévenue »).
- Tests : tests/notifications.test.mjs, tests/regles/notifications.test.mjs, e2e notifications.

### Modifié — menu sur une seule ligne au téléphone (branche `interface/menu-une-ligne`, 8 déc. 2026)
- Demande de l'auteur : sur iPhone, les sept onglets tiennent sur une ligne (ils passaient sur deux à 390 px).
  Pastilles serrées (marges 7 px, texte 14 px, loupe 17 px) réparties sur toute la largeur ; deux lignes seulement
  sous 360 px. Vérifié à 390 et 375 px, avec une marge d'au moins 30 px pour la pastille des non lus.
- Tests : e2e menu.

### Modifié — menu principal : Tafsir et Articles (branche `app/menu-tafsir-articles`, 7 déc. 2026)
- Décision de l'auteur (7 déc., 22 h 46, boîte de dépôt) : le menu devient Loupe (Lecture) · **Tafsir** · Notes ·
  **Articles** · 🎓 iqraʾ · Communauté · ?.
- L'onglet « Lexique » devient **Tafsir**, avec deux pages : **Lexique** (racines et expressions, `#/lexique` inchangé)
  et **Versets** (l'ancienne page Tafsir, liste des versets interprétés). Nouvelle adresse `#/tafsir/versets` ;
  l'ancienne `#/tafsir` y renvoie (sans entrée de plus dans l'historique) ; la fiche d'un verset garde `#/tafsir/2:255`.
- **Articles** quitte Communauté pour un onglet à lui, sans second bandeau. Communauté garde Biblio, Forum,
  Témoignages et Contact (et ouvre Biblio au départ).
- Aide : rubriques dans l'ordre du nouveau menu, phrase du menu (sept onglets), rubrique « Tafsir (Lexique et Versets) »
  avec une sous-rubrique Versets, liens vers `#/tafsir/versets`.
- Tests : tests/tafsir-liste.test.mjs ; e2e menu, tafsir-liste, tafsir-import, champs-sens.

### Modifié — récitation : EveryAyah sur permission, « Ma récitation » (branche `recitation/source-personnelle`, 7 déc. 2026)
- **Qui écoute** (décision de l'auteur, maquette `docs/maquettes/recitation.html`) : la récitation d'EveryAyah n'est plus
  lue que pour les membres qu'un admin a autorisés (**case EveryAyah** de l'onglet Membres, décochée pour tous au départ,
  filtre et journal « niveau et permission » ; Cloud Function `changerEveryayah`, revendication `everyayah` du jeton,
  prise en compte au rechargement de la page). Visiteur, ou membre sans permission ni récitation : message de l'auteur
  (« L'écoute de la récitation n'est pas encore ouverte… ») avec Créer un compte / Se connecter ou Ouvrir Ma récitation ;
  aucune requête vers everyayah.com.
- **Mon compte › Ma récitation** : récitation personnelle, privée, jamais envoyée à Alfamous. **Sur cet appareil** :
  zip (celui d'EveryAyah compris, décompressé par l'application), fichiers ou dossier ; lus sur place sur ordinateur
  avec Chrome ou Edge, copiés dans l'espace de l'application ailleurs (iPhone : ≈ 1,9 Go) ; versets comptés, liste de
  ce qui manque, lecture d'essai, vérification facultative avec `000_checksum.md5` ; marche sans connexion.
  **Lien personnel** : modèle `https://…/{SSS}{VVV}.mp3`, essayé sur 1:1, 2:255 et 114:6, gardé dans le compte
  (`recitationsPerso/{uid}`, règle fermée à tout autre).
- **Ordre d'écoute** : EveryAyah (si autorisé et en ligne), puis cet appareil, puis le lien ; si un verset échoue sur le
  réseau, la source suivante prend le relais. Fichier par sourate accepté (sans suivi verset par verset). La fenêtre de
  lecture dit d'où vient le son. Même règle dans Apprendre › Lire un verset (avis avec bouton).
- Aide (Écouter le Coran, sans réseau) et À propos (sources) à jour ; docs/LECTURE-AUDIO.md § 7, MODELE-DONNEES.md.
- Essai de l'auteur sur iPhone (7 déc.) : « Choisir le zip… » ne réagissait pas. Sur iPhone, iPad, Firefox et Safari, les
  boutons de choix sont désormais le champ de fichier lui-même (Safari ignore parfois un clic par programme sur un champ
  caché), sans filtre de type pour le zip (zip de Google Drive mal typé) ; message dès le toucher (téléchargement
  depuis Google Drive ou iCloud avant qu'Alfamous reçoive le fichier), puis « Fichier reçu : … » ; section jamais vide.
- Essai de l'auteur sur iPhone (7 déc., suite) : « Nom, courriel, mot de passe » n'ouvrait pas Mon compte. La fenêtre
  attendait une lecture Firestore sans fin : attente limitée à 4 s (5 s pour Ma récitation, 6 s pour le stockage de
  l'appareil, avec message), et un échec d'une action du compte s'affiche (avis) au lieu de rester dans la console.
  Page 👤 : nouveau bouton **Ma récitation**.
- Tests : tests/recitation.test.mjs, tests/lecteur.test.mjs, tests/membres.test.mjs ; règles (recitations) ;
  e2e recitation (et scénarios du son connectés avec un compte autorisé).
### Modifié — robustesse : son jamais muet, lecture et écriture hors connexion (branche `robustesse/hors-ligne`, 7 déc. 2026)
- **Son** : la récitation dit toujours pourquoi elle se tait (hors connexion, fichier injoignable, appareil qui refuse,
  rien après 10 s : pistes volume, bouton silencieux de l'iPhone, redémarrer) avec **Réessayer** ; même chose dans
  Apprendre et la réécoute. Voix des membres et voix de l'appareil : un **avis** en bas de l'écran en cas d'échec.
  Clavier parlant : l'option « voix des membres » est enfin utilisée (elle ne l'était jamais).
- **Lire hors connexion** : copie Firestore sur l'appareil ; articles, témoignages, Mes Notes, forum et commentaires déjà
  lus restent lisibles en mode avion (bandeau « copie gardée ») ; À propos › **Garder les articles et témoignages**
  (et leurs images) ; message clair pour une page jamais gardée.
- **Écrire hors connexion** (décision de l'auteur : Notes et commentaires) : note et commentaire écrits sans réseau
  partent seuls au retour ; compteur **⏳** dans l'en-tête, « en attente d'envoi » sur la page ; un envoi refusé
  (droits, 20 publications par heure, contenu modifié ailleurs) garde son texte (**⚠**, Copier, Ouvrir, Retirer).
  Témoignages et messages Contact : rien n'est envoyé, le texte est gardé et revient en rouvrant la page ; articles :
  message clair, copie locale de l'éditeur. Limite de fréquence : compteur juste hors connexion (increment).
- **Échecs silencieux** triés : mot à mot, profil (« aucune contribution » quand le réseau manquait), exemples du
  clavier parlant, interprétations d'un membre choisies, racines de l'éditeur, propositions de la Biblio, voix déjà
  enregistrées : désormais un avis ou un message. « Service injoignable » ne parle plus des émulateurs en ligne.
- Tests : tests/lecteur.test.mjs, tests/file-attente.test.mjs, tests/e2e/son-robuste, hors-ligne-communaute,
  file-attente ; règles (limite).
### Modifié — articles : recherche dans le texte, résumé jamais en double (branche `articles/recherche-resume`, 7 déc. 2026)
- **Filtre de la liste** : cherche aussi dans le **texte complet** (plus seulement le titre et le résumé), sans
  majuscules, accents ni voyelles arabes. Mot trouvé seulement dans le texte : un court **extrait** du passage, mot
  surligné, remplace le résumé (comme Mes Notes) ; l'article ouvert depuis le filtre surligne le mot. Aide du filtre
  mise à jour. Le corps était déjà chargé avec la liste : aucun poids en plus.
- **Résumé en double** : le chapeau n'est plus affiché quand le texte commence déjà par le résumé (résumés importés de
  Blogger faits des premiers mots du texte, « … » final ignoré) : onglet Articles, aperçu de l'éditeur, pages
  publiques. **Aucune donnée modifiée** : le résumé reste pour la liste, la description et Open Graph des pages
  publiques et le Dossier pour Claude (src/js/articles-outils.js : texteDuCorps, chapeauUtile).
- Tests : tests/articles-corps.test.mjs, tests/e2e/articles-recherche.e2e.mjs ; article d'essai « critique » au
  résumé repris du texte.
### Modifié — règle d'aiguillage dans CLAUDE.md (branche `docs/aiguillage`, 7 déc. 2026)
- La section « Répartition du travail » renvoie aux pages Notion « Qui fait quoi — claude.ai et Claude Code » et
  « Boîte de dépôt — claude.ai ⇄ Claude Code » : classer chaque demande (à moi, à claude.ai, mixte, doute), déposer
  un prompt dans la boîte pour l'autre agent, lire la boîte au début de chaque chantier et passer les entrées à
  « Fait » à la fin. Aucun changement de l'application.
### Modifié — bouton 👤 « Mon compte » (branche `interface/onglet-moi`, 6 déc. 2026)
- L'en-tête n'a plus le nom, le statut ni « Se déconnecter » (trois lignes sur téléphone) : il tient sur une ligne.
- Connecté, un bouton **👤** prend la place de « Se connecter » (en haut à droite) ; le menu ne change pas. Il ouvre la
  page **Mon compte** (#/moi, src/js/moi.js) : nom, statut, courriel, « Nom, courriel, mot de passe » (la fenêtre Mon
  compte), Qui suis-je, Membres (admin) et Se déconnecter ; second bandeau **Mon compte · Qui suis-je · Membres**
  (admin) ; le 👤 est actif sur ces pages. **Membres** quitte Communauté. Un « ! » rouge sur le 👤 quand il reste un nom
  à choisir ou un courriel à vérifier. Aide mise à jour.
- Test : tests/e2e/onglet-moi.e2e.mjs.
### Corrigé — أُمّ « mère » sous أمم (même branche, 6 déc. 2026)
- Les 7 أُمّ (أُمَّ, أُمُّ, أُمِّ : 6:92, 7:150, 13:39, 28:7, 28:10, 42:7, 43:4) passent de **أم** à **أمم**, avec les
  autres أُمّ, أُمَّة et إِمَام. **أم** ne garde que la particule أَمْ (« ou bien ») et أَمَّن.
- Leur mot à mot disait partout « (ma) mère! » : devant un complément (أُمَّ ٱلْقُرَىٰ, أُمُّ ٱلْكِتَٰبِ, أُمِّ مُوسَىٰ) il
  dit maintenant « la mère (de) » ; 7:150 (ٱبْنَ أُمَّ, « fils de ma mère ») est inchangé.
### Corrigé — sens de أَمَّن en 27:60-64 (même branche, 6 déc. 2026)
- **أَمَّن** = **أَمْ** (« ou bien ») + **مَنْ** (« celui qui ») : le mot à mot de 27:60 à 27:64 le traduisait
  « on fait confiance » (confusion avec أَمِنَ). Corrigé en « ou bien celui qui ». Il reste sous **أم**, comme les
  autres mots soudés gardent la racine de leur premier élément (مِمَّا → من, عَمَّا → عن).
- `donnees/corrections-racines.json` accepte désormais des **corrections de sens** (`sens` : racine, sens fautif,
  sens juste, versets), appliquées par `npm run racines:corriger -- --ecrire`.
### Ajouté — site d'essai reconnaissable (branche `app/essai-distinct`, 6 déc. 2026)
- Installées, l'application d'essai et celle de production portaient le même nom, la même icône et le même titre.
  La construction pour l'essai (`npm run construire -- --projet essai`, donc `deployerAlfamous1.bat`) marque
  désormais `dist/` (scripts/lib/site-essai.mjs) : nom **« Alfamous ESSAI »**, couleur de fenêtre **rouge**
  (#c62828), icônes avec un **bandeau « ESSAI »** (src/img/essai/, produites par scripts/icones-essai.mjs), pastille
  rouge « ESSAI » à côté du logo, et **chaque titre de page commence par « ESSAI · »** (src/js/site.js). La
  production n'est pas touchée (vérifié : aucune trace d'ESSAI, dossier img/essai retiré). Test :
  tests/site-essai.test.mjs.
### Corrigé — racine de مِن et de مَن (même branche, 6 déc. 2026)
- La préposition **مِن** (« de, issu de ») et le pronom **مَن** (« qui ») étaient rangés sous **أم** (centre, mère)
  quand ils n'avaient pas de préfixe (2 759 mots), sous **من** avec préfixe (وَمِنَ, مِنْهُم, وَمَن, لِمَن…). Décision de
  l'auteur : sous **من**. Au passage : **أَمِنَ** (2:283, faire confiance) → **أمن** ; **مَنَّ** (octroyer des faveurs,
  4 fois) → **منن**. Quatre règles dans `donnees/corrections-racines.json`, appliquées par `npm run racines:corriger`
  (2 763 racines dans `texte/`, 2 764 dans `mots/`) ; `racines.json` et `syllabes.json` reconstruits. أم passe de
  2 903 à 140 occurrences (أُمّ, أَمْ « ou bien », أَمَّن) ; من de 1 292 à 4 050. Restent sous أم, en attente de
  l'avis de l'auteur : أَمْ / أَمِ (« ou bien ») et أَمَّن.
### Ajouté — racines du verset dans la section Interprétations (branche `tafsir/racines-interpreter`, 6 déc. 2026)
- Sous les interprétations d'un verset (bouton **Interprétations**), un bloc **Racines du verset**, **replié par défaut**
  et chargé à sa première ouverture : les racines du verset sans répétition, chacune **repliable**. Repliée, elle montre
  ses mots dans le verset (avec leur sens) et les **noms des membres** qui l'ont interprétée (ou « aucune
  interprétation ») ; dépliée, leurs interprétations signées du lexique, avec Ajouter / Modifier / « À étudier »
  comme dans la fiche Tafsir. Le bloc reste ouvert quand la section est redessinée, la racine ouverte aussi après une
  publication. La fiche Tafsir garde son bloc déplié. (`racines-verset.js` : option repliée, `blocRacinesReplie` ;
  actions rattachées à leur propre bloc quand plusieurs versets sont ouverts.)
- Tests : nouvel essai de bout en bout `racines-interpreter` (replié par défaut, رحم une fois en 1:1, noms des
  interprètes, dépliage, ajout par un membre). Aucune migration.
### Modifié — champs, ampoules et menu (branche `interface/champs-ampoules`, 6 déc. 2026)
- **Sens d'écriture des champs** : chaque champ de texte reçoit `dir="auto"` (clavier.js) et, ligne par ligne,
  `unicode-bidi: plaintext` + `text-align: start` : une ligne qui commence par une lettre arabe va à droite, les
  autres à gauche (zones de texte comprises). Vérifié dans toutes les pages à champs : aucune icône (clavier, ampoule,
  ×, compteur) ne recouvre le texte. **Corrigé** : dans le Clavier parlant, l'ampoule recouvrait 23 px du tableau
  (marge droite portée de 44 à 74 px).
- **Menu des termes dans les champs** (champs d'une ligne, zones de texte, éditeur d'article) : sélectionner du texte
  ouvre le menu (Écouter, Rechercher, En arabe, Enregistrer, Copier) sous le champ ; il se cache dès qu'on tape.
- **Recherche principale** : l'ampoule remplace le « ? », comme partout ailleurs.
- **Ampoules des titres de pages** (`ampouleTitre`, aides-outils.js) : les paragraphes d'introduction passent dans une
  bulle ouverte par une ampoule à côté du titre : iqraʾ et ses quatre étapes, Sons, Clavier parlant, Enregistrer ma
  voix, Biblio, Tafsir, Témoignages ; **Contact** : le « Bienvenue » pliable devient l'ampoule du titre. Règle
  désormais constante : une ampoule plutôt qu'un long descriptif.
- **Menu principal en pastilles**, comme les seconds bandeaux (onglet ouvert plein, couleur d'accent) ; **🎓 lisible en
  thème sombre** (halo clair, classe `emoji-sombre`, aussi sur le bouton 🎓 des versets et le second bandeau).
- Tests : `aides.test.mjs` (ampoule de la recherche, `ampouleTitre`, plus d'introductions sous les titres), nouveau
  `selection-champ.test.mjs` ; nouvel essai de bout en bout `champs-sens` (icônes hors du texte et sens sur 14
  pages, menu des termes dans un champ, ampoules des titres, pastilles, thème sombre) ; `champs` adapté. Aucune migration.
### Ajouté — navigation de l'application installée (branche `interface/navigation-historique`, 6 déc. 2026)
- **← et →** en **en-tête** (à côté du compte) et en **bas de page** (« ← Page précédente », « Page suivante → ») :
  un **historique général**, celui du navigateur (la souris, Alt+← / Alt+→ et le bouton retour du téléphone le suivent
  aussi). Chaque entrée reçoit sa position (`history.state.navI`) : **←** ne sort jamais de l'application (inactif sur
  la première page ouverte), **→** n'est actif qu'après un retour, un nouveau lien efface les pages suivantes. Les
  flèches du bas sont cachées tant que les deux sont inactives. Module `navigation.js` (+ `navigation-outils.js`).
- **⟳ Actualiser** (en-tête) : cherche une nouvelle version d'Alfamous, attend qu'elle soit prête, puis recharge la page
  à la même adresse (données relues, historique gardé).
- **Nouvelle version cherchée pendant que l'application reste ouverte** : toutes les 30 minutes et au retour dans la
  fenêtre (au plus toutes les 5 minutes) ; une version trouvée fait paraître le bandeau « Recharger » existant.
  Auparavant, elle n'était cherchée qu'à l'ouverture.
- Téléphone (≤ 480 px) : logo plus petit, sous-titre « l'atelier du codex » caché, pour garder l'en-tête sur une ligne.
### Retiré
- Les liens « ← Retour », « ← Articles », « ← Biblio », « ← La fiche », « ← Notes », « ← Forum », « ← Tous les sons »,
  « ← Tout le lexique », « ← Iqraʾ »… en haut des pages, et leur mécanisme (`LIEN_RETOUR`, `data-retour`, pile
  des adresses d'`app.js`) : les flèches générales les remplacent. Les fenêtres gardent leur × ou « Annuler », et
  les boutons « Annuler » des formulaires restent. Les `history.replaceState` gardent désormais `history.state`.
- Tests : nouveau `navigation.test.mjs` ; `profil.test.mjs` (flèches dans index.html, plus aucun lien de retour) ;
  nouvel essai de bout en bout `navigation` (←, →, bas de page, ⟳, 420 et 360 px) ; `menu`, `apprendre-onglet`,
  `sons`, `tafsir-liste`, `tafsir-import`, `clavier-parlant` adaptés. Aucune migration.
### Modifié — quatre améliorations d'interface (branche `interface/ameliorations-6dec`, 6 déc. 2026)
- **iqraʾ** : l'icône 🎒 (cartable) devient 🎓 (mortier des diplômés), partout (menu, bouton de chaque verset, Aide).
- **iqraʾ › 3. Écouter et choisir** : le verdict « ✓ Juste » s'affiche en **vert** (classe `ok` déjà utilisée par les
  formulaires, thème sombre automatique compris) ; « ✗ C'était … » reste rouge.
- **Signatures liées au profil** (`signatureHtml`) là où le nom était en texte simple : bulle d'un message ou d'une
  réponse de **Contact** (anonyme : sans lien), « Proposée par » d'une ressource **Biblio**, auteur d'une **voix des
  membres** (fiches des sons). Les lignes de liste restent sans lien (la ligne entière est déjà un lien).
- **Menu des termes** : il ne disparaît plus au-delà de 40 caractères sélectionnés. De 41 à **500 caractères** (un verset
  entier, par exemple), il propose **🔊 Écouter**, **🔍 Rechercher ces mots** et **📋 Copier** (l'enregistrement reste
  limité à 40 caractères ; fiche, racine et son visent un terme court) ; au-delà de 500, pas de menu. Il reste dans
  l'écran même si la sélection déborde. Aide (« Menu des termes ») complétée.
- **Recherches récentes** (liste sous le champ Lecture) : chaque recherche se retire seule avec **×** au bout de sa
  ligne, ou au clavier (↓ puis **Suppr**) ; « Effacer » les retire toutes. Membre connecté : le retrait vaut pour toutes
  ses machines (nouveau champ `retirees` de `historiques/{uid}`, règle Firestore ouverte à ce champ, 50 au plus) ; une
  recherche refaite ensuite revient. Aide (« Rechercher ») et `docs/MODELE-DONNEES.md` complétées.
- Tests : `termes.test.mjs` (long passage, 500 caractères), `historique.test.mjs` (`sansRetirees`), test de règles
  (`retirees`) ; essais de bout en bout `apprendre-onglet` (couleur du verdict), `termes` (long passage, Rechercher,
  plus de 500), nouveaux `liens-profil` (message de Contact) et `historique` (×, Suppr, membre, autre machine).
  Aucune migration (champ facultatif).
### Corrigé — page À propos : arabe copié de `donnees/texte/` (branche `app/a-propos`, 6 déc. 2026)
- Texte de la boîte de dépôt claude.ai ⇄ Claude Code (« Page À propos », rédigé le 2 déc.) : il était déjà en place
  depuis le 2 déc. ; seules les lignes arabes de **14:7** et **76:3** avaient été retapées (chadda et fatha dans l'ordre
  inverse, un caractère de trop dans 76:3). Les trois versets cités (2:152, 14:7, 76:3) sont maintenant copiés
  caractère pour caractère de `donnees/texte/`. Références s:v déjà cliquables (vers le verset), inchangées.
- Tests : `apropos.test.mjs` (4 tests : arabe identique à `donnees/texte/`, liens des références, liste des sept
  versets qui réunissent شكر et كفر recalculée à partir des racines) ; essai de bout en bout `apropos` complété
  (versets de droite à gauche, clic sur 14:7 → le verset s'ouvre avec le même texte). Aucune migration.
### Ajouté — liste Tafsir et fiche du verset (branche `tafsir/liste-fiche`, chantier Tafsir 4, 4 déc. 2026)
- **Page Tafsir** : liste **Versets interprétés** en tête de page. Membre connecté : **Mes versets** par défaut
  (décision de l'auteur) ; visiteur : tous les auteurs. Menu **Auteur** (mes versets, tous, chaque membre interprète),
  ordre **du Coran** ou **plus récentes**, filtre texte (`2` = sourate, `2:255` ou `2.255` = verset, sinon nom de
  sourate, auteur ou mot ; compteur « affichés / total » et infobulle). Une ligne par verset : référence, sourate,
  auteurs, extrait, nombre d'interprétations, date ; 100 lignes puis « Afficher plus ». Une interprétation masquée n'est
  listée que pour un modérateur.
- **Fiche du verset** (`#/tafsir/2:255`) : le verset (même carte que dans Lecture), ses interprétations (celles des
  membres **dépliées**, avec Modifier, Historique, Signaler… ; celles de **Tanzil repliées**, ouvertes d'un clic) et ses
  **commentaires**, ouverts d'office ; bloc **Racines du verset** : chaque racine (lien vers son entrée du lexique), ses
  mots dans le verset avec leur sens, ses interprétations du lexique ; membre au courriel vérifié : **+ Ajouter mon
  interprétation** s'il n'en a pas pour cette racine, **Modifier** sur la sienne (historique) ; **Supprimer** pour l'admin
  seulement (règle inchangée). L'interprétation d'une racine peut être **vide** : la racine est alors marquée
  **À étudier** (dans la fiche, sur l'entrée du Lexique, et nouveau filtre **À étudier** dans la liste du Lexique) ;
  « Modifier » la complète ensuite ; navigation verset précédent / suivant, « Liste Tafsir », « Lecture » ; ← Retour ; verset inexistant :
  message et lien vers la liste.
- Sous chaque verset, la section Interprétations a un lien **Fiche du verset**.
- **Règles Firestore** : une interprétation du lexique (commentaire `lexique`) peut être vide, à la création comme à la
  modification ; un commentaire de verset, d'article ou de son, toujours pas (test de règles ajouté).
- Aide (« Interpréter un verset ») complétée. Tests : `tafsir-liste.test.mjs` (7 tests), essai de bout en bout
  `tafsir-liste`. Aucune migration.
### Ajouté — import et export des interprétations au format tanzil (branche `tafsir/import-tanzil`, chantier Tafsir 3, 4 déc. 2026)
- **Page Tafsir** (Lexique › Tafsir) : **Exporter** les interprétations d'un membre (vous par défaut ; ouvert à tous) dans
  un fichier `sourate|verset|texte`, le format de tanzil.net ; **Importer vos interprétations** depuis un tel fichier
  (membre au courriel vérifié). Import partiel accepté. **Aperçu** d'abord : nouvelles, remplacées (avant / après),
  identiques et masquées (ignorées), lignes en erreur avec leur numéro, versets en double (la dernière ligne l'emporte) ;
  rien n'est publié avant « Importer », « Annuler » ramène à la page. Une interprétation remplacée garde l'ancienne
  version dans son historique. Écriture par lots (20 créations ou 5 remplacements) ; un lot de créations compte pour une
  publication dans la limite de fréquence ; un import interrompu se termine en réimportant le même fichier.
- **Script de migration** `npm run importer:interpretations` (à blanc, `--ecrire`, `--purger` ; `--projet essai|prod`),
  à partir des fichiers relus dans `import/interpretations/` (hors Git) : interprétations d'**Amha Nathali** (255) et
  d'**Afrukh Ifereles** (9), datées de leur source ; le commentaire du classeur qui a servi à chaque ligne est
  **supprimé** (250) ; les **115 rendus de versets trouvés dans les articles** deviennent des commentaires signés de
  l'auteur, avec la mention « Tiré de l'article … » et son lien. Afrukh Ifereles, sans compte : identifiant
  `import-afrukh-ifereles`, signature sans lien de profil.
- Tests : `interpretations-tanzil.test.mjs`, `import-interpretations.test.mjs` (11 tests), 2 tests de règles (lots de
  l'import), essai de bout en bout `tafsir-import` ; migration essayée dans les émulateurs (écriture, relance sans
  effet, retrait).
### Modifié — bandeau d'iqraʾ (branche `interface/iqra-sous-menu`, demande de l'auteur du 4 déc. 2026)
- Le second bandeau de **🎒 iqraʾ** devient : iqraʾ · 🎵 Sons · **⌨️ Clavier parlant** · **🎙 Enregistrer ma voix**.
- **Clavier parlant** : nouvelle adresse `#/clavier` (l'ancienne, `#/sons/clavier`, y renvoie), « ← Retour ».
- **Enregistrer ma voix** (`#/voix`) : page qui ouvre d'elle-même l'enregistreur pour un membre (bouton pour le rouvrir) ;
  un visiteur est invité à se connecter.
- Page **Sons** : les boutons à droite du filtre (« Apprendre à lire », superflu ; « Clavier parlant » et « Enregistrer ma
  voix », montés dans le bandeau) sont retirés.
- Aide et essais de bout en bout `menu`, `clavier-parlant`, `apprendre-onglet`, `enregistreur` adaptés.
### Ajouté — interprétations de versets, tafsīr (branche `tafsir/interpretations`, chantier Tafsir 2, 4 déc. 2026)
- **Bouton « Interprétations »** sous chaque verset, à gauche de « Commentaires » (sur téléphone : crayon et nombre).
  Une interprétation **par membre et par verset**, qui couvre tout le verset ; publiée tout de suite (niveau 1), modifiable
  (historique des versions), signalable, masquable par un modérateur ; supprimée par l'admin seulement (règle inchangée).
- La section montre **deux catégories** : **Tanzil** (textes de tanzil.net, niveau 1, non vérifiés) et **Alfamous**
  (membres). La vôtre et celle choisie dans l'en-tête sont ouvertes ; les autres sont listées par nom et s'ouvrent d'un clic.
- **Menu de l'en-tête** (« No Comment » par défaut) : groupes **Tanzil** et **Alfamous** ; un membre y apparaît dès sa
  première interprétation (annuaire `interpretes`). L'interprétation choisie est montrée sous chaque verset et cherchée
  avec le latin (« Trouvé dans : interprétation Alfamous (…) »). Le mot « traduction » et « commentaire traditionnel »
  ne sont plus affichés ; le texte Tanzil n'est plus compté parmi les commentaires.
- Données et règles : collections `interpretations/{s-v}_{uid}` (identifiant imposé) et `interpretes/{uid}`, fermées par
  défaut, 11 tests de règles ; tests unitaires `interpretations.test.mjs` ; essai de bout en bout `interpretations` ;
  interprétations d'essai dans les émulateurs. Copie de versets : « Interprétation (nom, Tanzil|Alfamous) ».
- Page Tafsir : annonce ce qui est déjà possible et la suite (liste, fiche du verset, import et export tanzil).

### Modifié — menu à 6 onglets (branche `interface/menu-six-onglets`, demande de l'auteur du 4 déc. 2026)
- **9 onglets → 6** : Lecture · **🎒 iqraʾ** (iqraʾ, Sons) · **Lexique** (Lexique, Tafsir) · Notes · **Communauté**
  (Articles, Biblio, Forum, Témoignages, Contact, et Membres pour l'admin) · **?** (Aide, À propos). Chaque groupe montre
  ses pages dans le second bandeau ; son onglet mène à la dernière page ouverte du groupe (sa première page au départ :
  iqraʾ, Lexique, Articles, Aide). Sur téléphone, le menu tient sur une ligne.
- **Tafsir** (`#/tafsir`) : page d'attente avec ← Retour, en attendant le chantier des interprétations de versets.
- Lexique : la liste, si on la quitte pendant son chargement, n'écrase plus la page ouverte entre-temps (vu en passant
  vite de Lexique à Tafsir).
- Aide : menu et groupes de chaque page décrits à nouveau. Essais de bout en bout `menu`, `sons` et `aide` adaptés.

### Ajouté — tests sur GitHub à chaque PR (branche `ci/github`, 4 déc. 2026) — invisible pour les visiteurs
- `.github/workflows/tests.yml` : à chaque pull request et à chaque fusion dans `main`, GitHub lance les tests unitaires,
  les tests des règles (émulateurs) et les essais de bout en bout (Chrome) ; en cas d'échec, captures et rapport en pièce
  jointe. Aucun secret : projet d'émulateurs `demo-alfamous1`.

### Ajouté — étoiles d'iqraʾ liées au compte (branche `apprendre/etoiles-compte`, point 3.3, 4 déc. 2026)
- Connecté, ses étoiles (étapes ouvertes, meilleur score) **suivent le compte sur tous ses appareils** : document privé
  `avancements/{uid}` (règles : son seul titulaire, forme contrôlée), fusionné avec le navigateur à la connexion et après
  chaque étoile ; rien ne se perd (étapes réunies, meilleur score gardé). Les étoiles gagnées sans compte sur l'appareil
  rejoignent le compte ; deux comptes sur une même tablette gardent chacun les leurs.
- Accueil d'iqraʾ : « Vos étoiles suivent votre compte » ou, pour un visiteur, invitation à se connecter.
- Essais : `fusionnerAvancements` (`tests/apprendre.test.mjs`), règles (`tests/regles/avancements.test.mjs`), scénario
  `etoiles-compte` (navigateur vidé, étoiles retrouvées).

### Ajouté — application installable et lisible sans réseau (branche `interface/hors-ligne`, point 3.2, 4 déc. 2026)
- **Installable** (`manifest.webmanifest`, icônes 192 et 512 px, dont une « maskable ») : icône sur l'écran d'accueil d'un
  téléphone, d'une tablette ou d'un ordinateur ; s'ouvre comme une application. Icônes agrandies depuis le logo de 96 px
  (`src/img/icone-*.png`) : à remplacer par une version haute définition du logo.
- **Service worker** (`src/sw.js`, préparé par `npm run construire` : `scripts/lib/hors-ligne.mjs`) : l'application
  (page, styles, modules, SDK Firebase, icônes) et les petites données sont gardées dès la première visite ; le texte
  du Coran est gardé à la lecture. Polices Google gardées. Firebase, récitation et voix des membres : réseau seul.
  Nouvelle version mise en ligne → bandeau « Nouvelle version d'Alfamous · Recharger ».
- **À propos › Installer et lire sans réseau** : bouton « Installer Alfamous » (Chrome, Edge, Android ; consignes pour
  iPhone) et « Garder le Coran sur cet appareil » (texte, mot à mot et racines des 114 sourates, environ 9 Mo), fait
  d'office dans l'application installée. Sans réseau : bandeau « Hors ligne » ; Coran, recherche et iqraʾ restent lisibles.
- **Essais** : `tests/hors-ligne.test.mjs` (liste gardée, versions, manifeste) ; scénario `hors-ligne` (Coran gardé,
  réseau coupé : sourate, recherche par racine, iqraʾ). Les essais de bout en bout construisent `dist/` et le servent
  sur le port 5070 (`options = { dist: true }`) ; `npm run fermer:emulateurs` ferme aussi ce port.

### Modifié — racine de إله, titre Iqraʾ (branche `donnees/racine-ilah`, décisions de l'auteur du 4 déc. 2026)
- **إِلَٰهَ en 9:129 revient sous أله**, comme les 151 autres إله et ءَالِهَة du Coran (152 occurrences sous أله).
  Remplace la décision du 3 déc. (الله).
- **Page Apprendre** : titre « 🎒 Iqraʾ » (et « Iqraʾ — Alfamous » dans l'onglet du navigateur), comme l'onglet du menu.
- Sens validés par l'auteur, sans changement : « à Dieu » en 23:87 et 23:89, mots séparés de 2:181, 8:6, 13:37, 37:130, 96:5.

### Modifié — menu regroupé (branche `interface/menu-regroupe`, demande de l'auteur du 3 déc. 2026)
- **12 onglets → 9** : Forum, Témoignages et Contact sont réunis sous **Communauté** ; Aide et À propos sous **?**.
  L'onglet du groupe ouvre la dernière page visitée du groupe (Forum, Aide au départ) ; un **second bandeau** en
  pastilles montre les pages du groupe ouvert. Le nombre de messages non lus s'affiche sur Communauté et sur Contact.
- **Téléphone** : même à 9, les onglets ne tenaient pas sur une ligne (620 px pour 390) ; sous 520 px de large, ils passent
  sur deux lignes : rien de caché, plus de flèches ‹ ›. Sur ordinateur, tout tient sur une ligne.
- **Libellés** (demande de l'auteur du 3 déc.) : l'onglet Apprendre devient **🎒 iqraʾ** (« lis ») ; Communauté est une icône
  (deux bulles de dialogue), son nom reste dans l'infobulle et pour les lecteurs d'écran.
- Aide : les groupes du menu sont expliqués (Lecture et recherche, Témoignages, Contact).
- Essais de bout en bout `menu` (regroupement, second bandeau, dernière page retenue, deux lignes à 420 px, une ligne à
  1000 px) et `apropos` adaptés.

### Modifié — Tanzil devient la référence du texte arabe ; mot à mot de 9:128 et 9:129 (branche `donnees/mot-a-mot-9-128`, demandes de l'auteur du 3 déc. 2026)
- **Le classeur Lexique-Coran n'est plus la référence** : les fichiers `donnees/` le sont, et leur texte arabe est celui de
  la dernière version de Tanzil (Uthmani 1.1). Retirés : `scripts/convertir-classeur.mjs`, le complément
  `donnees/complements-mots.json` et son script (`npm run convertir`, `npm run mots:completer`).
- **`npm run tanzil`** (nouveau, `scripts/tanzil.mjs`) : télécharge Tanzil et aligne `texte/` et `mots/` (à blanc par défaut,
  `--ecrire` pour appliquer) ; racines et sens ne bougent pas ; un verset dont le nombre de mots diffère est refusé.
  `donnees/TANZIL.md` garde la version et l'avis de droits de Tanzil (CC BY 3.0).
- **Alignement fait** : 3 423 versets de `texte/` (trait d'allongement d'une copie plus ancienne) et 890 mots de `mots/`
  (surtout l'écriture de la hamza : ٱلْـَٔاخِرَةِ). De vraies fautes du mot à mot disparaissent : لِلَّهِ en 23:87 et 23:89
  (sens « à Dieu »), يَبْصُۜطُ (2:245), بَصْۜطَةً (7:69), يَٰصَٰحِبَىِ (12:39, 12:41), نٓ (68:1). Cinq mots fusionnés sont
  séparés comme chez Tanzil : بَعْدَ / مَا (2:181, 8:6, 13:37), إِلْ / يَاسِينَ (37:130), مَا / لَمْ (96:5).
- **9:128 et 9:129** manquaient au mot à mot (« Verset introuvable » dans Apprendre) : arabe de Tanzil, racines et sens
  de l'auteur. Décisions du 3 déc. : إِلَـٰهَ (9:129) sous la racine **الله** (pas لهو) ; عَزِيزٌ « puissant » (à étudier) ;
  حَرِيصٌ « alerte (très vigilant) » (à confirmer après étude).
- **Découpage en syllabes** : la hamza posée sur un trait d'allongement (ـَٔ) et le petit yā ـۧ de Tanzil sont lus
  comme ء et ۦ ; le mot écrit est gardé tel quel (surlignage juste dans le clavier parlant). Index : 77 433 mots,
  290 769 syllabes (inchangé).
- **Tests** : `tests/tanzil.test.mjs` (lecture de Tanzil, basmala, `texte/` = `mots/` sur les 6 236 versets, une racine
  par mot, décisions de 9:128-129, syllabes) ; essai de bout en bout `mot-a-mot-9-128`.

### Modifié — solidité (branche `solidite`, 3 déc. 2026) — invisible pour les visiteurs
- **Essais de bout en bout dans le dépôt** (`tests/e2e/`, `npm run test:e2e`) : les scripts qui pilotent Chrome à chaque
  chantier vivaient dans un dossier temporaire de Claude. Ils sont regroupés autour d'un harnais commun (Chrome sans
  fenêtre, protocole DevTools, faux micro) et d'un lanceur qui démarre des émulateurs neufs, les peuple, sert
  l'application et passe chaque scénario dans un Chrome neuf : 14 scénarios, 203 vérifications, environ 2 min 30.
  Rapport et captures dans `.e2e-captures/` (non versionné). Scénarios caducs retirés (anciennes fenêtres d'enregistrement,
  ancien parcours `#/sons/apprendre`), les autres actualisés. Mode d'emploi : `tests/e2e/LISEZMOI.md`.
- **Version des données calculée à la construction** (`scripts/lib/version-donnees.mjs`) : `npm run construire` écrit
  dans `dist/js/donnees.js` l'empreinte de tous les fichiers de `dist/donnees`. Plus de numéro à changer à la main
  (l'oubli gardait les anciennes données 24 h dans le navigateur) ; le `?v=2` des syllabes devient inutile. 4 tests.
- **storage.rules** : la fiche Firestore (article, fiche d'un son) est lue une fois et testée avant usage ; mêmes refus
  qu'avant, sans les avertissements « Null value error » des tests et des déploiements.
- **Dépendances** : `npm audit fix` (Functions : 0 faille), firebase-tools 15.38.1, DOMPurify 3.5.1, @grpc/grpc-js forcé
  en 1.14.7 (`overrides` : Firebase 13.4.0, la dernière, impose encore 1.9). Ce qui part dans le navigateur : 0 faille
  (`npm audit --omit=dev`) ; le SDK servi ne contenait de toute façon ni gRPC ni websocket-driver (code pour Node).
  Restent 14 alertes dans l'outillage de firebase-tools (tar, uuid, glob…), sur le PC seulement, à suivre aux prochaines
  versions de firebase-tools.
### Modifié — onglet À propos, sources et remerciements (branche `interface/apropos`, demande de l'auteur du 3 déc. 2026)
- **Onglet « À propos »** dans le menu (en dernier, après Aide), qui ouvre la page À propos actuelle (`#/apropos`).
- **Menu plus large que l'écran** (12 onglets) : flèches ‹ › et fondu sur le bord où des onglets sont cachés, molette
  qui fait défiler de côté sur ordinateur, et l'onglet ouvert est toujours ramené en vue (avant, « À propos » était
  coupé et rien n'indiquait qu'on pouvait faire défiler).
- **À propos › sommaire en tête**, comme dans l'Aide : 🔑 Le mot maître · 🎯 La mission · 🤝 Comment y prendre part
  (Chercher · Comprendre · Partager) · 🙏 Sources et remerciements (une entrée par source). Les liens font défiler la
  page sans changer d'adresse ; « ↑ Sommaire » au bas de chaque rubrique. Le sommaire est tiré des titres de la page
  (`sommaireAPropos`), il suit donc le texte s'il change.
- **Pied de page** : la mention « commentaires traditionnels (comparaison) : tanzil.net » est retirée de toutes les pages.
- **À propos › Sources et remerciements** : texte du Coran (projet Tanzil, CC BY 3.0, sans modification), commentaires
  traditionnels (tanzil.net/trans, usage non commercial), récitation (Muhammad Ayyoub, Complexe du roi Fahd, diffusée par
  EveryAyah), mot à mot et racines (classeur de l'auteur), polices (Amiri, Noto Sans Tifinagh, Source Sans 3 ; SIL OFL),
  **voix des membres** (liste nominative tirée de la banque de voix, avec le nombre d'enregistrements) et contributions des membres.
- Tests : 1 de plus (`contributeursVoix`) ; essai dans Chrome (7 vérifications).
### Ajouté — lecture mot à mot (branche `apprendre/mot-a-mot`, chantier D, demande de l'auteur du 2 déc. 2026)
- **Apprendre › Lire un verset : « ▶ Lire »**, chaque mot encadré au fil de la lecture, avec sa lecture et son sens dessous,
  de deux façons (essai de l'auteur : la lecture mot par mot était trop hachée) :
  **Normale** (par défaut) : le verset dit d'un trait par la voix de l'appareil, le mot suivi grâce aux événements de la voix
  (« boundary »), ou, sans eux, selon un calendrier estimé d'après la longueur des mots (sans voix arabe : encadré sans être dit) ;
  **Mot à mot** : chaque mot dit (voix d'un membre s'il y en a une), puis une **pause réglable de 0 à 1,5 s**, ou le temps de
  le **répéter** (1,2 à 4 s selon ses syllabes). **Continuer au verset suivant** vaut pour les trois lectures (▶ Lire,
  syllabe par syllabe et **récitateur**, qui s'arrêtait au bout du verset : essai de l'auteur). Réglages gardés dans le navigateur.
- **Pause et reprise** (demande de l'auteur) : ⏸ Pause / ▶ Reprendre (au mot en cours) pour ▶ Lire et syllabe par syllabe,
  et pour le récitateur (l'enregistrement reprend où il s'est arrêté). **Toucher un mot** : pendant une lecture, elle repart de
  ce mot ; à l'arrêt, il est dit et devient le point de départ (encadré en pointillé) ; « ⏮ Du début » revient au premier mot.
  Toucher la lecture d'un mot le fait entendre en entier. « Syllabe par syllabe » et le récitateur restent.
- **Depuis la lecture** : bouton 🎒 dans chaque verset, et « 🎒 Lire ce verset mot à mot » dans la fiche d'un mot : ouvrent
  l'étape sur ce verset et lancent la lecture (`#/apprendre/4?v=s:v&lire=mots`).
- Tests : 3 de plus (`versetVoisin`, `dureeRepeter`, `positionsMots` / `motAuCaractere` / `calendrierMots`) ; essai dans
  Chrome (14 vérifications).
### Modifié — Apprendre devient un onglet (branche `apprendre/onglet`, chantier E, demande de l'auteur du 3 déc. 2026)
- **Onglet « 🎒 Apprendre »** juste après la loupe (`#/apprendre`, `#/apprendre/<n>`), pour un large public, enfants compris ;
  il n'est plus un bouton de la page Sons. Les anciennes adresses `#/sons/apprendre…` y mènent (verset compris).
- **Accueil** : quatre grandes cartes illustrées (ا ب ت, بَ بِ بُ, 👂, ﴿ ﴾), **étoiles** d'avancement (une par étape ouverte,
  jusqu'à trois pour « Écouter et choisir » selon le meilleur score ; 6 en tout), peu de texte, grandes zones à toucher.
- **Fin de partie** : « Bravo ! », étoiles gagnées, score ; « ← Apprendre » sur chaque étape.
- Sons : bouton « 🎒 Apprendre à lire ». Aide : rubrique Apprendre à part.
- Tests : 1 de plus (`etoiles`) ; essai dans Chrome (11 vérifications). Avancement toujours gardé dans le navigateur.
### Corrigé — racine de qul (branche `donnees/racine-qwl`, signalé sur le forum, 3 déc. 2026)
- **قُلْ, قُل, قُلِ, أَقُل, أَقُلْ, وَأَقُل, قَٰلَ** (303 occurrences) étaient rattachés à **قلل** (peu) au lieu de **قول**
  (dire) : 112:1 « qul » en tête. قول passe de 1 419 à 1 722 occurrences, قلل de 379 à 76 (qalīl, aqalla…).
- **Table de corrections** `donnees/corrections-racines.json` (racine fausse, racine juste, formes exactes du mot),
  appliquée par `convertir-classeur.mjs` à chaque conversion du classeur et par `npm run racines:corriger` sur les
  données en place (`texte/`, `mots/`, `racines.json` reconstruit). Le tatweel est ignoré (قَـٰلَ = قَٰلَ).
- **Version des données** (`donnees.js`) ajoutée à chaque adresse : les fichiers de `donnees/` sont gardés 24 h par le
  navigateur ; la changer à chaque modification des données.
- **Liste ouverte sur un verset** (`?v=`) : chaque lot de versets est attendu avant le suivant (un même lot pouvait
  partir deux fois) et la recherche n'abandonne plus avant le verset (r:قول → 112:1, 1 383 versets).
- **Audit des racines** (racine à lettre doublée pour un mot qui ne l'a pas) : 22 autres règles validées par l'auteur,
  94 occurrences corrigées : كنن → كون (تَكُن), ألل → أول (ءَال), عدد → عدو / عود / وعد, شقق → شقو, تبب → توب,
  ردد → ردي / ريد, ذرر → ذرو, أمم → أمن, خفف → خوف, سرر → سري, مسس → مسك, كفف → كفي / كفأ, تمم → ولي,
  لدد → لدي, ضلل → فضل, ربب → ربو, عضض → عضو, سنن → سنه (سَنَة) / وسن (سِنَة), قرر → وقر (وَقَرْنَ).
- **أراد / يُرِيدُ sous ريد** (le classeur les rangeait tantôt sous رود) : 28 formes, 57 occurrences ; يُرَدُّ → ردد ;
  رود garde رَاوَدَ et رُوَيْدًا. آية reste sous أيي (décision de l'auteur). Restent justes : حيي, ظلل, عيي. Tests : 3 de plus.
### Ajouté — menu des termes, navigateur de mots (branche `sons/termes`, chantier C, demandes de l'auteur du 2 déc. 2026)
- **Menu des termes** (`selection-voix.js`, `termes-outils.js`) : un double-clic sur un mot (ou toute sélection) ouvre un
  menu dont les commandes dépendent du terme : 🔊 Écouter, 🔍 Rechercher, 📄 Fiche du mot et 🌱 Racine (mot d'un verset),
  🎵 Fiche du son (syllabe arabe), 🔍 En arabe (latin : kitab → كتب), 🎙 Enregistrer (membres), 📋 Copier. **Plusieurs
  mots** : « Rechercher ces mots » (versets qui les contiennent tous). Remplace la pastille « 🎙 Enregistrer ».
- **Simple clic** sur un mot d'un verset : sa fiche, après un court délai (un double-clic l'annule). La **fiche du mot**
  a 🔊 🎙 sur le mot et sur chacune de ses **syllabes**, et « Chercher ce mot » ouvre la liste sur le verset d'origine.
- **Recherche ouverte sur un verset** : `#/q/…?v=s:v` fait défiler la liste des résultats jusqu'au verset (surligné
  4 secondes), en chargeant les pages qu'il faut.
- **Fiche d'un son** : sous chaque syllabe, **un seul mot du Coran à la fois** (au lieu d'une liste), ◀ ▶ pour avancer
  ou reculer dans tous les mots qui la contiennent (« 6 / 3 270 », chargés sourate par sourate), 🔊 et 🎙 sur le mot ;
  le toucher cherche ce mot et ouvre la liste sur son verset. Index des syllabes : nombre de mots par syllabe (`nm`).
- L'index des syllabes est demandé en `syllabes.json?v=2` : les fichiers de `donnees/` sont gardés 24 h par le
  navigateur, l'ancien index (sans `nm`) masquait le navigateur de mots (essai de l'auteur) ; repli sur `n` s'il revient.
- Tests : 3 de plus (commandes du menu) ; essai dans Chrome (20 vérifications). Aucune migration, règles inchangées.
### Ajouté — un seul enregistreur (branche `sons/enregistreur-unique`, chantier B)
- **Une seule fenêtre « Enregistrer ma voix »** (essai de l'auteur : depuis une syllabe, les mots n'étaient pas proposés,
  contrairement à la série) : l'ancien formulaire et la série sont fusionnés en un enregistreur appelé avec des arguments
  qui le préremplissent, en trois modes : **Libre**, **Syllabes**, **Mots du Coran**. 🎙 d'une syllabe ouvre le mode Syllabes
  sur elle, avec ses deux mots ; le bouton de la fiche d'une lettre, sa première syllabe ; la pastille, le mode Libre.
  Ce que devient la prise dépend de la nature du terme : syllabe suivie de mots → découpée (la syllabe et chaque mot,
  avec ses syllabes) ; mot ou terme → une seule prise. Tout part en WAV.
- **Enregistrer ma voix** : un seul champ « Ce que je lis ». La langue (écriture arabe, tifinagh ou latine), la nature
  (**syllabe**, **mot** ou **terme**) et le champ facultatif se déduisent en direct : pour une syllabe, « Dans le mot » ;
  pour un mot arabe, **ses syllabes**, remplies seules ; pour une expression, une note. Une syllabe est enregistrée sous
  sa forme de base (أَ → ءَ), celle que 🔊 retrouve.
- **N'importe quel terme** : en sélectionnant un mot ou une expression dans la page (versets, fiches, articles…), un
  membre voit une pastille « 🎙 Enregistrer » qui ouvre le formulaire prérempli.
- **Série « Mots du Coran »** (onglet de la fenêtre En série, et bouton « 🎙 Enregistrer les mots de ce verset » dans
  Apprendre › Lire un verset) : ◀ ▶ parcourent les mots d'un verset à l'autre, « Verset » pour y aller ; la prise est
  le mot seul (blancs retirés), ses syllabes vont dans le champ facultatif. En série de syllabes, les mots enregistrés
  ont désormais la nature « mot » (sans son).
- Données : champ `nature` (facultatif, pour les versions déjà ouvertes de l'application) ; terme jusqu'à 40 caractères.
  Règles Firestore mises à jour et testées dans l'émulateur.
- Tests : 1 de plus (`analyserTerme`), 1 de plus dans les règles ; essai dans Chrome (16 vérifications) ; essais
  voix, série, fenêtres, Aide, Apprendre, clavier, Sons repassés. Aucune migration.
### Modifié — fenêtres, Aide, À propos (branche `interface/fenetres-aide`, demandes de l'auteur du 2 déc. 2026)
- **Bulles au premier plan** (`src/js/superposition.js`) : une fenêtre modale passe au-dessus de tout z-index ; une bulle
  (infobulle, clavier à l'écran, liste des mentions) liée à une fenêtre ouverte se place donc dans cette fenêtre, et
  chaque bulle prend « zmax + 1 » (règle de l'ancienne application) : la dernière ouverte passe devant. Les infobulles
  ne passent plus sous les fenêtres ; elles se ferment avec leur fenêtre.
- **Menu** : 🎵 devant Sons.
- **Aide** refaite : sommaire en tête, une rubrique par onglet dans l'ordre du menu (Lecture et recherche, Lexique, Sons,
  Articles, Notes et Forum, Biblio, Témoignages, Contact, Mon compte, Outils communs), chacune avec ses sous-rubriques ;
  rubriques ajoutées (Lexique, Articles, Notes et Forum, Écouter le Coran, Statistiques). Dans Sons, la réflexion de
  l'auteur « De la lettre au texte » (lettre = proton, syllabe = atome, mot, phrase = molécule… ; ʿarabī = construction
  logique et sophistiquée).
- **À propos** (`#/apropos`, lien dans l'Aide et le pied de page) : la mission et le mot maître chokr (شكر), contraire
  de kofr (كفر). Texte rédigé avec Claude Auteur (2 déc. 2026) : les 7 versets qui réunissent les deux racines
  (2:152, 5:89, 14:7, 27:40, 31:12, 39:7, 76:3, vérifiés dans racines.json), trois cités en arabe (vérifiés dans
  donnees/texte) avec une traduction de travail à valider (شكر = manifester, كفر = voiler) ; mission ; comment y prendre part.
- Page Sons : « 35 lettres (28 de l'alphabet coranique + 7 d'autres langues) · 196 syllabes (sons) du Coran ».
- Tests : `tests/superposition.test.mjs` (2) ; essai dans Chrome (11 vérifications) ; essais Sons, clavier parlant,
  voix, Apprendre, fenêtres repassés.
### Ajouté — enregistrement en série (branche `sons/serie-voix`, proposé par l'auteur)
- Bouton **« 🎙 En série »** (liste des sons ; fiche d'une lettre pour commencer par elle) : une fenêtre préremplie
  parcourt les **196 syllabes** (◀ ▶) : lettre par lettre, fatha, fatha longue, kasra, kasra longue, damma, damma
  longue, **soukoun** ; pour chacune, **2 mots du Coran** proposés (modifiables) ; « sauter celles déjà faites ».
- **Une prise par syllabe** : « syllabe … mot … mot » ; la prise est **découpée sur les silences**, chaque morceau
  s'écoute (▶), puis la syllabe et chaque mot partent comme des enregistrements à part (WAV 16 kHz, `ar_N.wav`) ;
  la fenêtre passe ensuite à la syllabe suivante. Mauvais nombre de morceaux : message, prise entière possible.
- `donnees/syllabes.json` : 2 mots proposés par syllabe (`mots`), calculés par `npm run syllabes`.
- Règles Firestore : format `audio/wav` (extension `.wav`) accepté.
- Tests : `tests/serie-voix.test.mjs` (5), 1 de plus dans les règles ; essai dans Chrome avec un faux micro (un WAV
  « son … son … son ») : 16 vérifications. Aucune migration.
### Ajouté — Apprendre (branche `sons/apprendre`)
- Chantier 5 (`docs/SONS.md`, § 5). Bouton **Apprendre** dans l'onglet Sons (`#/sons/apprendre`), quatre étapes :
  **l'alphabet** (nom de chaque lettre dit au toucher, formes en fin, milieu et début de mot, lettres qui ne se
  lient pas, lien vers la fiche) ; **les voyelles** (une lettre au choix : fatha, kasra, damma, soukoun, voyelles
  longues, shadda, tanwin) ; **Écouter et choisir** (10 syllabes à reconnaître parmi quatre : voyelles, lettres
  voisines, ou tout ; meilleur score gardé) ; **Lire un verset** (Al-Fatiha par défaut, tout verset au choix ; lecture
  et sens sous chaque mot ; chaque syllabe à écouter ; lecture syllabe par syllabe surlignée ; récitateur).
- Voix des membres quand l'option est choisie, sinon voix de l'appareil. Avancement gardé dans le navigateur.
- Tests : `tests/apprendre.test.mjs` (6) ; essai dans Chrome sans fenêtre (20 vérifications) ; essais de l'onglet
  Sons, du clavier parlant et de la banque de voix repassés. Aucune migration.
### Corrigé — clavier à l'écran dans les fenêtres, et sur téléphone (essai de l'auteur, 1er déc. 2026)
- **Fenêtres** (Enregistrer ma voix, Nouvelle entrée du lexique, Mon compte…) : une fenêtre modale passe au-dessus de
  tout et rend le reste de la page inactif ; le clavier à l'écran restait donc derrière, inutilisable. Il s'installe
  maintenant **dans la fenêtre** (devant, cliquable) et revient dans la page à la fermeture ; en mode ancré, la fenêtre
  se raccourcit au-dessus du clavier et défile si besoin.
- **Téléphone** : en touchant l'icône du clavier, le clavier du système se ferme (sur écran tactile, le focus est rendu
  au champ un instant après, sinon l'iPhone le laissait ouvert).
- Toucher un bouton (Annuler, Envoyer…) ne ferme plus le clavier : la page changeait de taille sous le doigt et il
  fallait toucher deux fois. Le clavier se ferme avec la fenêtre, en passant à un autre champ ou en changeant d'écran.
- **Enregistrer ma voix** compacte : langue et syllabe sur une ligne ; les explications passent dans l'infobulle
  (ampoule) ; « Public, signé … » reste à côté des boutons.
- Tests : 1 de plus dans `tests/clavier.test.mjs` ; essai dans Chrome en mode tactile (13 vérifications) ; essais
  Sons, clavier parlant, banque de voix et Apprendre repassés.
### Corrigé — repérage des syllabes dans le texte du Coran
- Le texte du Coran écrit la shadda avant la voyelle (لّ puis َ) ; le repérage des syllabes parlées (clavier parlant,
  Lire un verset) comparait avec la forme normalisée et se décalait après chaque shadda (ٱللَّهِ mal découpé quand on
  collait un verset dans le tableau). Il avance désormais lettre par lettre, signes compris, quel que soit leur ordre.
  Test sur toute la sourate 2 et la sourate 112.
### Ajouté — banque de voix (branche `sons/banque-voix`, construite sur le clavier parlant)
- Chantier 4 (`docs/SONS.md`). Sur la fiche d'un son : **🔊** sur chaque syllabe (la voix d'un membre s'il y en a
  une, sinon la voix de l'appareil), **🎙** pour enregistrer cette syllabe, section **« Voix des membres »** (écouter,
  supprimer la sienne en deux clics) et « Enregistrer ma voix » (syllabe libre, toute langue).
- **Enregistrement** (membre au courriel vérifié) : langue, syllabe ou lettre, mot-exemple facultatif (« k comme dans
  clavier »), 10 s au plus, écoute avant l'envoi, « Recommencer » ; fenêtre avec × et Annuler (le micro est coupé).
- **Nommage voulu par l'auteur** : code de la langue + compteur (`fr_1.webm`, `ar_12.webm`, `kab_3.m4a`) ; le compteur
  `compteursAudio/{langue}` est augmenté dans la même transaction que la fiche `audios/{langue}_{n}`, puis le fichier
  part dans Storage (`sons/…`) ; si l'envoi échoue, la fiche est retirée.
- **Clavier parlant** : option « Voix des membres quand il y en a » active (voix de l'appareil par défaut) : une
  syllabe arabe (un mot latin) enregistrée par un membre est jouée à sa place.
- **Règles Firestore et Storage** (nouvelles collections `audios`, `compteursAudio` ; dossier Storage `sons/`) :
  lecture publique ; création par un membre, numéro suivant obligatoire, langues et sons connus, 15 s, limite de
  fréquence ; fichier envoyé une fois, par l'auteur de la fiche, audio, 1 Mo ; suppression par l'auteur ou un modérateur.
- Aide, `docs/SONS.md`, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`. Tests : `tests/banque-voix.test.mjs` (6),
  `tests/regles/audios.test.mjs` (7, Firestore et Storage dans l'émulateur) ; essai dans Chrome sans fenêtre avec
  micro simulé (16 vérifications : enregistrer, ar_1 puis ar_2, écouter depuis Storage, clavier parlant avec la voix
  du membre, supprimer). Aucune migration.
### Ajouté — clavier parlant (branche `sons/clavier-parlant`)
- Chantier 3 (`docs/SONS.md`). Bouton **Clavier parlant** dans l'onglet Sons (`#/sons/clavier`) : un **tableau** (zone
  de notes) au-dessus du clavier à l'écran, ouvert d'office et ancré en bas le temps de cet écran (la préférence
  flottant / ancré revient en sortant ; la changer sur cet écran l'enregistre).
- **Mode muet** (par défaut) : saisie libre, comme l'ancien clavier, conversion arabe ⇄ latin comprise.
- **Mode parlant** (bouton haut-parleur) : une lettre arabe, française, kabyle ou tifinagh, tapée au clavier à l'écran
  ou au clavier de l'ordinateur, insère sa **fiche complète sur une nouvelle ligne** et dit le nom de la lettre ;
  voyelles, signes et espace s'écrivent normalement. **« Toutes les fiches »** insère un alphabet entier (arabe,
  français, kabyle, tifinagh).
- **▶ Lire depuis le curseur** : le texte est dit unité par unité et chaque unité est **surlignée** (calque posé
  derrière la zone de texte, aux mêmes mesures). Unité = syllabe parlée pour l'arabe (lettre + voyelle, avec ses
  consonnes à soukoun : بِسْ·مِ ; lettres non prononcées surlignées avec leur voisine ; lettre doublée dite) et pour le
  tifinagh (lu avec la voix arabe : ⵃⴰ → حَ) ; mot entier pour le latin (la voix prononce mal un morceau de mot
  français). Nombres, références et symboles ne sont pas lus. **■ Arrêter** laisse le curseur après la dernière
  unité lue.
- **Voix** : synthèse vocale de l'appareil, voix arabe et voix française au choix, vitesse 0,5 à 1,25 (gardées dans
  le navigateur) ; message si l'appareil n'a pas de voix arabe. Option « voix des membres » annoncée (chantier 4).
- Le texte du tableau est gardé dans le navigateur (rien n'est envoyé) ; « Effacer » demande un second clic.
- `clavier.js` : événement annulable `clavier-touche` envoyé au champ avant chaque touche (un écran peut la prendre à
  sa charge) ; `ouvrir(champ, { ancre })`.
- Tests : `tests/clavier-parlant.test.mjs` (6 tests), 1 de plus dans `tests/clavier.test.mjs` ; essai dans Chrome sans
  fenêtre à 420 px (24 vérifications : clavier ancré, muet / parlant, clavier physique, toutes les fiches, lecture
  surlignée et alignée, arrêt, texte gardé, effacement, retour) ; essai de l'onglet Sons repassé. Aucune migration.
### Ajouté — onglet Sons (branche `sons/onglet`)
- Chantier 2 (`docs/SONS.md`). Nouvel onglet **Sons** dans le menu, après Lexique (`#/sons`).
- **Liste** : une carte par son (lettre, translittération, nom, écritures française, kabyle et tifinagh, nombre de
  syllabes dans le Coran). Filtre comme celui du Lexique : par n'importe quelle écriture (ح, ḥ, ħ, ⵃ, kh), par syllabe
  (ba, bou, ḥi : la fiche s'ouvre sur cette syllabe), par mot-exemple (clavier → k), avec le compteur « affichés / total »
  et son infobulle ; boutons Tous · Sons de l'arabe · Absents de l'arabe.
- **Fiche d'un son** (`#/sons/<son>`) : écritures (API, translittération, français, anglais, kabyle, tifinagh), note ;
  les **7 syllabes** (a, ā, i, ī, u, ū, soukoun) avec leur nombre dans le Coran et 5 mots où elles se trouvent (la syllabe
  en couleur, la lecture syllabe par syllabe, le clic ouvre le verset) ; **« Plus d'exemples »** en ajoute 20 à la fois,
  dans l'ordre du Coran ; langues qui ont ce son, mots-exemples, sons voisins, lettres du français qui le donnent.
- **Commentaires des membres** sur chaque son (type `son`, clé = le son ; même fonctionnement que ceux des versets :
  modifier, historique, signaler, masquer). Règles Firestore : le type `son` n'accepte que les 35 sons des fiches
  (un test vérifie que la liste des règles reste celle des données).
- Aide : section « Sons ». Police Noto Sans Tifinagh ajoutée. Le serveur local sert `donnees/syllabes.json`.
- Tests : 5 de plus dans `tests/sons.test.mjs`, 1 de plus dans les règles (`tests/regles/commentaires.test.mjs`) ;
  essai dans Chrome sans fenêtre à 420 px de large sur les émulateurs (24 vérifications : filtre, fiche, exemples,
  « Plus d'exemples », son inconnu, commentaire publié, aucune erreur dans la console). Aucune migration.
### Ajouté — fiches des sons (branche `sons/fiches`)
- Chantier 1 de l'onglet **Sons** (cadrage : `docs/SONS.md`). Rien de visible dans l'application pour l'instant :
  ce sont les données et les fonctions qui serviront à l'onglet Sons et au clavier parlant.
- `src/js/sons-donnees.js` : **35 sons** (28 de l'arabe + p, v, g, j, tch, gn, ng), chacun avec ses écritures (API,
  translittération savante, arabe, français, anglais, kabyle, tifinagh), les langues qui ont ce son (maltais ħ pour ح,
  allemand ch pour خ, anglais th, h…), mots-exemples, sons voisins ; voyelles arabes, françaises et kabyles ;
  syllabes des lettres françaises avec mot-exemple et équivalent arabe exact ou approchant (bè ≈ بَ 🐑).
- `src/js/sons-outils.js` : `syllabes(mot)` découpe un mot du Coran selon les décisions de l'auteur (syllabe =
  lettre + fatha, kasra, damma ou soukoun ; shadda = lettre doublée ; tanwin = voyelle + n ; voyelle longue = forme
  dérivée), avec les petits signes du texte uthmani (alif suscrit, petit waw et ya, madda, petit zéro, iqlāb) ;
  `fiche(touche, langue)` (arabe, français, kabyle, tifinagh) ; `chercherSons` par n'importe quelle écriture.
- `npm run syllabes` → `donnees/syllabes.json` (20 ko, copié par la construction) : 290 659 syllabes prononcées,
  **196 syllabes distinctes = 28 sons × 7 formes**, chacune avec son nombre et ses 5 premiers exemples.
- Tests : `tests/sons.test.mjs` (9 tests, dont la vérification que l'index est à jour). Aucune migration.
### Modifié — règles de travail (CLAUDE.md)
- Règles 1 et 9 : accord permanent de l'auteur (30 nov. 2026), Claude ne demande plus de confirmation pour fusionner
  une PR ni pour déployer sur l'essai ou en production (après l'essai réussi de l'auteur).
### Ajouté — clavier latin et conversion (branche `clavier/translitteration`)
- Le clavier à l'écran a un **mode latin** (bouton **abc** / **أبج** dans la rangée du bas ; l'alphabet choisi est
  gardé dans le navigateur). Page latine : QWERTY en minuscules + à â î ô ç ā ẗ ʾ ã #, avec la lettre arabe obtenue
  rappelée en petit sur chaque touche et une ligne de rappel des formes à deux ou trois lettres (th, kh, ddh…).
- **Le clavier suit la langue du mot visé par le curseur** (déplacement, clic, frappe) : mot arabe → clavier arabe,
  mot latin → clavier latin ; sur la page des symboles ou des signes, on y reste.
- **Bouton de conversion** (**ع→a** / **a→ع**) : il translittère la sélection ; sans sélection, le seul mot qui touche
  le curseur (dedans, au début ou à la fin). **Jamais tout le champ** (texte mixte arabe, latin, français ; décision de
  l'auteur) ; rien si le curseur n'est collé à aucun mot. **Le sens vient de la langue détectée du texte visé** (lettres
  arabes ou latines majoritaires), pas du mode du clavier : convertir un autre mot du même texte marche toujours.
  Après la conversion, le clavier passe à la langue du mot converti.
- Table reprise de l'ancienne application (`public/jsZC/FR-AR.js`), dans `src/js/translitteration.js`. Écarts
  voulus : « à » ne donne plus que أ (plus ء) ; ٱ s'écrit « ã » (« â » = آ) ; ة ajouté (« ẗ », norme ISO 233) ;
  espace et « + » ne sont plus échangés ; chiffres arabes → latins, mais les chiffres latins restent (références
  `2:255`) ; la shadda est gardée (« # »). Limite connue de la table d'origine : ط + ه (« tthh ») est relu ظ + ح.
- Aide (section « Clavier arabe ») complétée. Tests : `tests/translitteration.test.mjs` (4 tests), un test de plus dans
  `tests/clavier.test.mjs`. Essai dans Chrome sans fenêtre à 420 px de large (16 vérifications, dont le suivi du
  curseur et l'éditeur d'article). Aucune migration.
### Ajouté — journal des clics (branche `interface/journal-clics`)
- Chantier 3 du plan d'ergonomie (`docs/DECISIONS.md`, 30 nov. 2026). **Compteurs publics** (œil + nombre, grands
  nombres abrégés : 999 · 1,2 k · 12 k · 3,4 M · 1,2 Md ; nombre exact au survol) sur :
  les **versets** (en-tête de chaque carte), les **recherches** de mots et de racines (ligne de résumé), les
  **articles** publiés, les **fils** du forum et les **profils**. Compteur caché tant qu'il vaut 0.
- **Dans les listes aussi** (après essai de l'auteur) : articles, forum, lexique, témoignages et Biblio affichent le
  compteur de chaque élément, pour voir d'un coup d'œil ce qui est le plus lu.
- Ce qui compte : un verset demandé par sa référence (`2:255`, ou une plage de 10 versets au plus ; une sourate
  entière ou une page ne compte pas pour chacun de ses versets), cliqué dans une liste, dont on ouvre les commentaires
  ou dont on clique un mot ; une recherche qui donne des résultats ; une entrée du lexique (mot, racine ou expression)
  ouverte ; la lecture d'un article publié, d'un témoignage ; l'ouverture d'un fil du forum, d'une ressource de la
  Biblio ; la visite d'un profil. **Visiteurs anonymes compris** ;
  **une fois par session** de navigation (`sessionStorage`) ; **l'auteur compte aussi**, et **chaque modification
  enregistrée** compte +1, même dans la même session (« ça prouve un intérêt », décision de l'auteur).
- **Un compteur par commentaire** (verset, interprétation du lexique, article) : chaque commentaire affiché compte
  une lecture quand on ouvre les commentaires ; le tout part en un seul appel au serveur.
- **« Les plus consultés »** en tête de la page Statistiques : 10 versets, recherches, entrées du lexique, articles et fils du forum
  (une recherche n'y paraît qu'à partir de 5 sessions, jamais si elle ressemble à une adresse ou à un numéro).
- Serveur : Cloud Functions `clics` (compter et lire, regroupe les demandes d'une page en un appel) et `palmares`
  (`functions/clics-outils.js`) ; collection `compteurs` **fermée au navigateur** (personne ne peut gonfler un
  compteur ni lire les recherches des autres). Index `compteurs (type, n desc)`. Modèle : `docs/MODELE-DONNEES.md`.
- Navigateur : `src/js/clics.js` (regroupement des appels, remplissage automatique des compteurs qui entrent dans la
  page), `src/js/clics-outils.js` (abréviation, clés). Aide : ligne « Œil et nombre ». Aucune migration.
- Tests : `tests/clics.test.mjs` (13 tests), test de fermeture de `compteurs` dans `tests/regles/fermeture.test.mjs`.
  Essai de bout en bout dans les émulateurs : fonction appelée directement (18 vérifications : anonyme, connecté,
  brouillon, fil masqué, note privée, clés invalides, palmarès) et Chrome sans fenêtre (22 + 20 + 10 vérifications :
  session, abréviation, listes, lexique, témoignages, Biblio, commentaires et mots d'un verset, compteur de chaque
  commentaire, l'auteur qui compte, +1 à chaque modification enregistrée, palmarès, 390 px).

### Ajouté — profil public « Qui suis-je » (branche `compte/profil-public`)
- Chantier 2 du plan d'ergonomie (`docs/DECISIONS.md`, 30 nov. 2026) : le profil d'un membre est **visible par tous**,
  visiteurs compris ; courriel et mot de passe restent dans « Mon compte », pour le propriétaire seulement.
- **Page `#/profil/<uid>`** (`src/js/profil.js`, `profil-outils.js`) : nom, « Membre depuis … », présentation
  « Qui suis-je » écrite par le membre (3 000 caractères, renvois `2:255`, `r:…` et mentions `@`), contributions
  publiques (nombres, derniers commentaires et interprétations, fils du forum, articles ; pas les témoignages, par
  respect de l'anonymat). Sur son propre profil : « Écrire / Modifier ma présentation » et « Mon compte ».
- **`@Nom` devient un lien** vers le profil, pour tous les lecteurs (avant : couleur seulement, et seulement pour les
  membres connectés). La **signature** des commentaires, interprétations, réponses du forum, articles et témoignages
  signés ouvre aussi le profil (les commentaires importés sans compte restent sans lien).
- « Mon compte » : lien « mon profil public (Qui suis-je) ».
- **Modération** : un modérateur peut effacer une présentation ; le membre et les modérateurs voient qui l'a effacée,
  le membre peut en écrire une autre.
- Données : `profils/{uid}` (`docs/MODELE-DONNEES.md`), lecture publique ; nom, clé et date d'inscription posés par le
  serveur (`changerNom`) ; la page n'écrit que la présentation. Il sert aussi d'annuaire des mentions. 3 index ajoutés
  (contributions d'un membre triées par date). Droits : `docs/DROITS.md`.
- **Déploiement** : juste après la mise en ligne, relancer `npm run migrer:noms -- --projet essai --ecrire` (puis
  `prod`) : crée le profil de chaque compte existant (relançable sans risque, la présentation n'est jamais touchée).
- Tests : `tests/profil.test.mjs` (6 tests), `tests/regles/profils.test.mjs` (4 tests de règles). Essai de bout en bout
  dans les émulateurs (Chrome sans fenêtre) : 29 vérifications (visiteur, membre, modérateur, largeur 390 px).
- Aide : section « Mon compte, profil et mentions » ; infobulle de la présentation.
- **Toujours une sortie** (règle de l'auteur) : vérification de toutes les fenêtres (la fenêtre commune, la fiche d'un
  mot, le lecteur audio, le clavier arabe et les infobulles avaient déjà leur ×). Ajouts : « ← Retour » sur le profil,
  l'Aide et les Statistiques (page précédente de l'application, sinon l'accueil ; jamais de sortie du site) ; lien
  vers la liste dans les messages « Note introuvable », « Fil introuvable » et « Article introuvable » de l'éditeur.
  Test qui garde la règle (`tests/profil.test.mjs`) ; essai de bout en bout porté à 36 vérifications.

### Modifié — champs allégés, « interprétation », compteur des filtres (branche `interface/champs-alleges`)

- **Ampoule au lieu de la loupe** dans les filtres (décision de l'auteur après essai) : l'ampoule, à droite à côté du clavier, ouvre l'aide de chaque filtre ; le compteur « affichés / total » se place juste avant elle. Le « ? » reste dans la recherche principale.
- **Aide de la recherche** : on peut écrire un verset `3:1` ou `3.1`, plusieurs versets `3:1-2` ou `3.1-2` (exemples cliquables ajoutés).
- Maquette validée le 30 nov. 2026 : `docs/maquettes/champs-alleges.html` (5 vues). Chantier 1 du plan d'ergonomie
  (`docs/DECISIONS.md`, 30 nov. 2026).
- **Infobulles des champs** (`src/js/aides.js`, `aides-outils.js`) : les explications longues quittent les champs et
  leurs abords. Une icône au trait, dans le style du clavier, ouvre une courte aide (×, Échap, clic ailleurs ou
  défilement pour la fermer) :
  - **ampoule** au bout de chaque filtre (Accueil, Lexique, Articles, Notes, Forum, Biblio, Témoignages, Contact,
    Membres) : ce que le filtre cherche, surlignage, compteur ;
  - **ampoule** à côté du clavier dans les zones d'écriture (commentaires, interprétations, nouvelle entrée du lexique,
    notes, réponses du forum, messages et réponses de Contact, témoignages, résumé et liens de la Biblio) : renvois
    (`3:14`, `r:1`, `p50`, `r:رحم`, `m:…`), mentions `@`, règles de publication propres à l'écran ;
  - **?** dans le champ de recherche (onglet Lecture) : exemples cliquables (ils remplissent le champ), préfixes `r:`
    et `m:`, ME et MC, lien vers l'Aide.
  Les champs gardent un texte court (« Verset, page, mot ou racine… », « Filtrer le lexique… », « Votre commentaire sur
  2:255… ») ; sous les zones d'écriture ne restent que la signature, le compteur et le bouton. Les écrans posent
  `data-aide="<clé>"` ; `champs.js` équipe les champs juste après l'icône du clavier.
- **Compteur des filtres** : « affichés / total » au bout de chaque filtre (« 12 / 357 », en couleur quand le filtre
  retire des éléments ; « 20+ » quand la liste n'est pas entièrement chargée). Il remplace les comptes dispersés
  (« 12 entrées sur 357 » du Lexique, « 4 sur 20 » de Membres et Biblio, nombre de sourates de l'Accueil) ; les titres
  gardent le total.
- **« Définition » devient « interprétation »** dans tout ce qui s'affiche (Lexique, commentaires, Membres, panneau
  Contexte et dossier pour Claude des articles, données d'essai). Les données Firestore et les noms internes ne
  changent pas : aucune migration.
- Tests : `tests/aides.test.mjs` (10 tests : choix de l'aide et de l'icône, compteur, chaque `data-aide` a son texte,
  plus de « définition » affichée, import de `compteFiltre`, ouverture et fermeture des infobulles dans jsdom). Essai de
  bout en bout dans les émulateurs (Chrome sans fenêtre) : 31 vérifications, dont la largeur d'un téléphone (390 px)
  et les suggestions `@` à côté de l'ampoule.
- Aide : ligne « Icônes des champs ».
### Ajouté — Mon compte : nom affiché, courriel, mot de passe ; mentions « @ » (branche `compte/parametres`)
- Maquette validée le 29 nov. 2026 : `docs/maquettes/mon-compte.html` (7 vues).
- **Fenêtre « Mon compte »** (`src/js/compte.js`) : le nom en haut de la page devient un bouton. Trois sections :
  **nom affiché** (noms précédents, date du prochain changement possible), **courriel** (mot de passe actuel demandé,
  lien de confirmation envoyé à la nouvelle adresse par Firebase, changement effectif au clic) et **mot de passe**
  (actuel + nouveau deux fois).
- **Nom affiché** : unique (sans majuscules ni accents ; un ancien nom reste réservé à son titulaire), **un changement
  tous les 30 jours**. Les contenus déjà publiés gardent leur signature (choix A) ; seuls les nouveaux portent le
  nouveau nom. Nouvelles Cloud Functions `nomLibre` et `changerNom` (`functions/noms-outils.js`, 8 tests).
- **Signature protégée** : les règles ne signent plus qu'avec la revendication `nom` du jeton, posée par le serveur ;
  le nom du profil, modifiable depuis la console du navigateur, est ignoré. **L'inscription** vérifie le nom auprès du
  serveur avant de créer le compte, puis le serveur le pose.
- **Onglet Membres** : icône « deux personnes » au lieu du mot ; sous chaque nom, « anciennement : … » (pris en
  compte par le filtre) ; journal des changements de nom ; le nom affiché est le nom officiel (signature).
- **Mentions « @ »** (`src/js/mentions.js`, `mentions-outils.js`, 4 tests) : dans les textes publiés, « @ » + une
  lettre propose les noms inscrits (↑ ↓, Entrée ou Tab, Échap) ; à l'affichage, « @Nom » d'un membre est en couleur.
  Aucune notification.
- Données : `nomsMembres/{uid}` (annuaire, lisible par les membres connectés) et `nomsHistorique/{uid}` (soi et
  admins), écrits seulement par le serveur (`docs/MODELE-DONNEES.md`). 3 tests de règles (`tests/regles/noms.test.mjs`) ;
  les profils des autres tests de règles portent maintenant `nom`. Essai de bout en bout dans les émulateurs
  (Auth, Firestore, Functions) : 23 vérifications.
- **Déploiement** : juste après les règles et les fonctions, lancer `npm run migrer:noms -- --projet essai --ecrire`
  (puis `prod`) : chaque compte existant reçoit son nom (doublons : « (2) », le plus ancien garde le nom). Sans cela,
  ces comptes ne peuvent plus publier. Le peuplement des émulateurs le fait tout seul.
- Aide : section « Mon compte et mentions ».
- **Déroulement des essais** (décision de l'auteur, 29 nov. 2026) : plus d'essai local ; la branche du chantier est
  mise en ligne sur le site d'essai (https://alfamous-essai.web.app), puis la production après fusion.
  `deployerAlfamous1.bat` : sans argument, la branche modifiée le plus récemment sur GitHub sur l'essai ;
  `<branche>` cette branche sur l'essai ; `prod` toujours `main`. CLAUDE.md (règles 1 et 9) mis à jour.

### Modifié — Contact devient la messagerie d'Alfamous, sans courriel ni infolettre (branche `contact/messagerie`)
- Décision de l'auteur (29 nov. 2026) : plus d'infolettre, plus aucun courriel envoyé par l'application ; les messages
  s'affichent dans Contact, comme au forum. Maquette validée le 29 nov. 2026 (`docs/maquettes/contact-messagerie.html`).
  La piste Brevo (PR n° 37) est abandonnée et fermée.
- **Onglet Contact** (`src/js/contact.js`) : message de bienvenue (boîte de messages propre au projet, aucun courriel)
  replié une fois lu ; **contact@alfamous.ca** en évidence pour écrire par courriel ; filtre (nom, objet, texte,
  réponses) ; onglets **Non lus** (par défaut), Réception, Envois, Répondus, Tous, et **Signalés** pour les modérateurs ;
  « Tout marquer comme lu » ; nombre de non lus sur l'onglet Contact du menu.
- **« + Ajouter un message »** : De (son nom ou Anonyme), À (Tous les visiteurs, Membres connectés, Modérateurs,
  Administrateurs — compris comme niveau ≥ 3), Objet, Texte ; « Enregistrer le brouillon » (privé, onglet Envois) et
  « Envoyer ». Anonyme : « À » bloqué sur « Tous les visiteurs », nom caché à tous sauf l'admin ; l'auteur répond dans
  son fil sous « Anonyme (auteur du message) ».
- **Règles de cohérence** : le public d'un message vaut pour ses réponses ; on modifie ou supprime son message tant
  qu'il n'a aucune réponse, sa réponse tant qu'elle est la dernière du fil ; tout membre signale (une fois, jamais son
  propre contenu) ; les modérateurs masquent (réversible) ; l'admin supprime. Non lu propre à chaque membre : un message
  redevient non lu à chaque nouvelle réponse ; à la première visite, les messages déjà présents comptent comme lus.
- Données (`docs/MODELE-DONNEES.md`) : `messages` (+ `reponsesMessage`, `auteurMessage`, `signalements`, `prive`),
  `brouillonsMessages`, `lus` ; index de groupe sur `auteurMessage.uid`. Règles fermées par défaut, **8 tests** avec
  l'émulateur (`tests/regles/messages.test.mjs`) ; logique pure `src/js/messages-outils.js` (5 tests). Essai de bout
  en bout du vrai code de l'onglet dans les émulateurs : 42 vérifications (visiteur, membre, anonyme, brouillon, non lus,
  filtre, signalement, masquage, suppression par l'auteur et par l'admin).
- **Retiré** : envoi de courriels et infolettre — Cloud Functions `envoyerMessage`, `repondreMessage`, `monAbonnement`,
  `infolettreAdmin`, `infolettre`, `infolettreAuto` (`functions/contact.js`, `contact-outils.js`, dépendance
  `nodemailer`), réécriture Hosting `/infolettre/**`, `src/js/courriel-config.js`, « Mon compte » et la case infolettre
  de la création de compte, `docs/COURRIEL.md`, secret de simulation des émulateurs. Le secret `CONFIG_COURRIEL` n'est
  plus utilisé (à supprimer de Secret Manager après le déploiement).
- `scripts/migrer-contact.mjs` (essayé dans les émulateurs) : les messages de l'ancien Contact deviennent des messages
  « Modérateurs » signés, avec leurs réponses (courriel de l'expéditeur sans compte ajouté au texte) ; collections de
  l'infolettre effacées. Émulateurs : 4 messages d'essai, non lus depuis le 20 nov.
- Corrigé au passage : la feuille de style de l'ancien Contact redéfinissait `.chiffres`, ce qui changeait l'affichage
  des chiffres du Lexique ; ils retrouvent leur style.
- Note : Contact et infolettre (PR n° 36) ont été déployés sur `alfamous-essai` puis `alfamous-atelier` le
  28 nov. 2026, avec l'accord de l'auteur (fonctions `envoyerMessage`, `repondreMessage`, `monAbonnement`,
  `infolettreAdmin`, `infolettre`, `infolettreAuto` ; secret `CONFIG_COURRIEL` à `{}`, solution provisoire sans envoi).

### Ajouté — Contact et infolettre (branche `contact/infolettre`)
- Maquette validée le 28 nov. 2026 (`docs/maquettes/contact.html`) ; décisions de l'auteur : envoi par Gmail (SMTP),
  expéditeur contact@alfamous.ca ; messages lus par les modérateurs et l'admin, réponse depuis l'application ;
  infolettre automatique, nouveaux articles seulement (le lundi à 9 h, heure de Montréal).
- **Onglet Contact** (`src/js/contact.js`, avant Aide) : formulaire ouvert aux visiteurs (nom et courriel du compte
  s'il est connecté), case infolettre jamais précochée, champ piège, 3 messages par heure par adresse IP et par
  courriel. Avis à contact@alfamous.ca à chaque message.
- **Messages reçus** (niveaux 2–3) : À traiter / Traités / Tous, filtre (nom, courriel, sujet, message **et réponses**)
  avec surlignage ; fil du message ; réponse envoyée par courriel et gardée dans le fil ; traité / à traiter ;
  suppression (admin).
- **Infolettre** : confirmation par courriel (Contact) ou par la vérification du compte (case de la création de
  compte, fenêtre « Mon compte » ouverte en cliquant son nom) ; trace du consentement ; envoi automatique des nouveaux
  articles (450 par jour au plus, suite le lendemain) ; pied LCAP (identité, adresse postale, contact) et lien de
  désabonnement en un clic, en-têtes `List-Unsubscribe` / `List-Unsubscribe-Post` ; page admin (totaux, envoi
  automatique, aperçu, envoi d'essai, envois passés). Liens `/infolettre/…` : réécriture Hosting vers la fonction.
- Cloud Functions `envoyerMessage`, `repondreMessage`, `monAbonnement`, `infolettreAdmin`, `infolettre`,
  `infolettreAuto` (`functions/contact.js`, nodemailer) ; secret `CONFIG_COURRIEL` hors Git (`docs/COURRIEL.md`).
  Émulateurs : aucun courriel ne part (collection `courrielsEssai`) ; 2 messages d'essai.
- Règles : `contact` lu par les niveaux 2–3 (seul « traité » modifiable), abonnés et infolettre fermés à tous ;
  3 tests avec l'émulateur. 7 tests des gabarits et validations ; essai de bout en bout dans les émulateurs
  (25 vérifications : message, confirmation, limite, réponse, infolettre, désabonnement en un clic, compte).
- Aide, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`, `docs/COURRIEL.md`.
- **Solution provisoire (décision de l'auteur, 28 nov. 2026)** : `ENVOI_COURRIEL = false` (`src/js/courriel-config.js`).
  Les messages sont enregistrés et lus dans l'application ; « Répondre dans Gmail » ouvre la rédaction de Gmail
  (destinataire, « Re: sujet », message cité) avec le compte connecté ; « Autre messagerie » (mailto). L'infolettre est
  cachée (cases du formulaire et de la création de compte, « Mon compte », page admin) ; le code reste prêt. Le secret
  `CONFIG_COURRIEL` est créé vide (`{}`) pour que les fonctions se déploient ; pas d'avis par courriel à chaque message.
- **Compte obligatoire pour écrire (décision de l'auteur, 28 nov. 2026)** : `envoyerMessage` refuse les visiteurs et les
  comptes non vérifiés (`compteContact`, testé) ; nom et courriel viennent du jeton (plus d'adresse inventée ou
  usurpée). **Choix de la boîte pour répondre** : « Répondre depuis » (compte Gmail par défaut ou
  une boîte ajoutée, contact@alfamous.ca n'étant pas un compte), gardé dans le navigateur seulement (aucune adresse personnelle dans le code) ; paramètre
  `authuser` de Gmail.
- **Infolettre pour les membres, envoyée à la main (décisions de l'auteur, 28 nov. 2026)** : `INFOLETTRE = true`. Case
  « Recevoir l'infolettre » (jamais cochée d'avance) dans « Mon compte » (cliquer son nom), à la création de compte et
  dans Contact ; le courriel du compte vérifié vaut confirmation (aucun courriel envoyé). Page Infolettre (admin) :
  articles à annoncer (nouveaux depuis le dernier envoi), adresse postale (gardée dans le navigateur), sujet et texte
  prêts avec pied LCAP, « Copier les adresses (Cci) », « Ouvrir Gmail » (boîte choisie), « Marquer comme envoyée ».
  Désabonnement sans connexion : `/infolettre/desabonner` (on tape son adresse ; même réponse si elle n'est pas
  abonnée) ou décocher la case. `infolettreAdmin` : actions `liste` et `envoiManuel` ; tâche automatique inactive tant
  que l'envoi n'est pas configuré. Essai dans les émulateurs : 11 vérifications.
  contact@alfamous.ca n'existant pas (courriel refusé par Google : 550 5.1.1 NoSuchUser), le pied de l'infolettre donne
  comme contact la boîte d'envoi choisie (obligatoire, avec l'adresse postale, avant « Ouvrir Gmail »).
- Note : Biblio (PR n° 35) a été déployée sur `alfamous-essai` puis `alfamous-atelier` le 28 nov. 2026, avec l'accord
  de l'auteur (tests 129/129, règles 80/80).

### Ajouté — onglet Biblio (branche `biblio/onglet`)
- Maquette validée le 28 nov. 2026 (`docs/maquettes/biblio.html`) ; décisions de l'auteur : les membres proposent,
  un modérateur publie ; résumé de **300 caractères** au moins ; onglet entre Forum et Témoignages.
- **Onglet Biblio** (`src/js/biblio.js`) : ressources gratuites et légales (article, livre, audio, vidéo, site) ;
  liste des fiches publiées (plus récentes d'abord) avec filtre texte (titre, auteur, résumé, verset, racine ;
  surlignage, sans accents ni voyelles), filtre par type et par langue ; « Mes propositions non publiées ».
- **Fiche** : lien « Ouvrir la ressource », résumé, « pourquoi c'est utile », versets / racines / lexique liés
  (cliquables), qui a proposé et publié ; historique des versions ; « Signaler un lien mort ».
- **Proposer / modifier** : compteur du résumé, attestation « accès gratuit et légal » obligatoire, liens saisis
  « 2:153 · صبر · lexique:… » (`src/js/biblio-outils.js`, 5 tests). La personne qui propose modifie ou retire sa
  proposition tant qu'elle n'est pas publiée ; une fiche refusée redevient une proposition une fois corrigée.
- **Modérateurs** : publier, refuser (motif montré à la personne), masquer / republier, modifier toute fiche ;
  file « Biblio à valider » (propositions, liens signalés morts, fiches masquées) ; rappel des propositions en
  attente en tête de la liste. Admin : suppression définitive.
- **Articles** : « + Depuis Biblio… » dans le panneau Contexte ajoute une ressource aux sources ; son résumé passe
  dans le Dossier pour Claude (pas dans la page publique de l'article).
- Règles Firestore `biblio` (+ `versions`, `signalements`) fermées par défaut, 12 tests avec l'émulateur
  (`tests/regles/biblio.test.mjs`) ; aucun index composite (tri dans le navigateur).
- Émulateurs : 4 fiches d'essai (2 publiées, 1 proposée, 1 refusée). Aide, `docs/MODELE-DONNEES.md`, `docs/DROITS.md`.
- Note : le filtre de Membres (PR n° 34) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 28 nov. 2026,
  avec l'accord de l'auteur (tests 124/124, règles 68/68).

### Modifié — filtre de Membres aligné sur les autres onglets (branche `admin/filtre-membres`)
- Le champ existant (nom ou courriel, majuscules seulement ignorées) devient **« Filtrer les membres »** : nom,
  courriel et niveau (« modérateur », « bloqué »…), sans tenir compte des majuscules, des accents ni des voyelles
  arabes (`surligner.js`) ; se combine toujours avec Tous / Admins / Modérateurs / Bloqués / Courriel non vérifié.
- Terme surligné dans le nom et le courriel ; compteur « n sur N » inchangé.
- Seul le tableau est redessiné pendant la frappe (avant : toute la page, ce qui fermait le clavier arabe).
- Note : le filtre de Notes (PR n° 33) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 27 nov. 2026,
  avec l'accord de l'auteur (tests 124/124, règles 68/68).

### Ajouté — filtre de recherche dans Notes (branche `notes/filtre`)
- Champ **« Filtrer mes notes »** sous les boutons Toutes / Privées / Publiées : cherche dans le titre, le texte et la
  cible (verset, racine, entrée du lexique), sans tenir compte des majuscules, des accents ni des voyelles arabes
  (`surligner.js`, comme Forum et Témoignages). Se combine avec Toutes / Privées / Publiées.
- Terme surligné dans le titre et l'extrait ; quand il n'est pas dans le titre, l'extrait montre le passage trouvé.
  Compteur « n notes sur N ». Seule la liste est redessinée pendant la frappe (le champ garde le focus et le clavier
  arabe reste ouvert) ; le filtre est gardé au retour d'une note.
- Aide : Notes ajouté à la ligne « Filtres des listes ».
- Note : l'en-tête (PR n° 32) a été déployé sur `alfamous-essai` puis `alfamous-atelier` le 27 nov. 2026, avec
  l'accord de l'auteur (tests 124/124, règles 68/68, 207 pages d'articles).

### Modifié — en-tête affiné : logo, onglet Lecture en loupe, recherche seulement dans Lecture (branche `interface/entete-logo`)
- **Logo** : médaillon de `ZC2.png` (ancienne application, fichier seulement lu) recadré sans le texte « AL Famous »,
  réduit à 96 × 96 (`src/img/logo.png`, 25 Ko), affiché à 40 px devant « Alfamous » ; sert aussi d'icône d'onglet
  du navigateur et d'icône d'écran d'accueil (iPhone). Même logo sur les pages publiques des articles.
- **Onglet Lecture** : une loupe au lieu du mot (nom « Lecture et recherche » en infobulle et pour les lecteurs d'écran).
- **Champ de recherche principal et réglages (ME, MC, statistiques, commentaire traditionnel)** : affichés seulement
  dans Lecture (accueil, recherches, statistiques). Lexique, Articles, Notes, Forum, Témoignages, Membres et Aide ont
  leur propre filtre : l'en-tête collant y est plus bas, le contenu gagne de la place. La vue est calculée dès le
  `<head>` (pas de sursaut à l'ouverture), puis par le routeur (`vueDuLien`, `app.js`). Aide : une phrase.

### Ajouté — l'auteur retire son témoignage (branche `temoignages/retirer`)
- Bouton **« Retirer mon témoignage »** sur son propre témoignage (même publié en Anonyme), avec confirmation :
  suppression définitive du témoignage, de son historique et de `prive/auteur`, en un seul lot.
- Règles Firestore : retrait permis à l'auteur réel (d'après `prive/auteur`), témoignage non masqué ; retrait partiel
  refusé (`prive/auteur` ou historique seuls). L'admin garde « Supprimer définitivement ». 3 tests de plus (68/68).
- Aide, `docs/DROITS.md`, `docs/MODELE-DONNEES.md`.

### Ajouté — surlignage du filtre dans tous les onglets ; filtre du Forum (branche `temoignages/onglet`)
- Module commun `src/js/surligner.js` (tests `tests/surligner.test.mjs`) : surlignage sans majuscules, accents,
  voyelles arabes ni tatwīl, formes d'alif confondues ; seuls les nœuds de texte sont touchés (liens intacts).
- **Lecture** : la grille des sourates surligne le début du numéro, le nom arabe ou le nom latin (« kawthar » aussi).
- **Lexique** : clé et extrait surlignés (extrait pris près du passage trouvé) ; la fiche ouverte (`?q=`) surligne
  la clé et les définitions.
- **Articles** : titres et résumés surlignés ; l'article ouvert (`?q=`) surligne titre, chapeau et texte ; le filtre
  est gardé au retour à la liste.
- **Forum** : nouveau champ de filtre (titre, texte, **réponses**, auteur, verset ou racine) ; extrait du texte ou de
  la réponse trouvée (« ↪ Nom : … ») quand le terme n'est pas dans le titre. Les réponses sont lues fil par fil au
  premier terme tapé, puis gardées pendant la visite (relues si leur nombre change) : une requête « groupe de
  collections » demanderait d'ouvrir les règles, car la lecture d'une réponse dépend de son fil ; le fil ouvert (`?q=`) surligne titre et messages. Pendant la frappe, seule la liste est
  redessinée (le champ garde le focus).
- **Témoignages** : passent par le module commun (mêmes règles d'accents).
- Dans chaque cas, l'élément ouvert descend jusqu'au premier passage surligné. Aide : une ligne.

### Ajouté — onglet Témoignages et import depuis l'ancienne application (branche `temoignages/onglet`)
- Menu : onglet **Témoignages** avant Aide (`src/js/temoignages.js`, sur le modèle de l'onglet Articles) : liste
  (plus récents d'abord, filtre), lecture, « + Témoigner » (niveau ≥ 1, publié tout de suite, limite de fréquence),
  modification par l'auteur avec historique, masquage (2+), suppression (3).
- Case **« Masquer mon nom (publier en Anonyme) »** : la page affiche « Anonyme » ; le document public ne porte alors
  ni le nom ni le compte (sinon l'uid permettrait de retrouver la personne par ses commentaires). L'auteur réel est
  dans `temoignages/{id}/prive/auteur`, lu par lui seul et par l'admin ; c'est ce document qui lui donne le droit de
  modifier. La case peut être cochée ou décochée en modifiant.
- Règles Firestore `temoignages` (+ `versions`, `prive/auteur`, `prive/texte`) et 12 tests avec l'émulateur
  (`tests/regles/temoignages.test.mjs`).
- `npm run importer:temoignages` (`scripts/importer-temoignages.mjs`) : lit publiquement l'ancienne collection
  `temoignages` du projet `alfamous-amha` (API REST, aucune clé, rien n'y est écrit), copie locale dans
  `import/temoignages/` (hors Git). Seuls les témoignages approuvés sont repris (13 aujourd'hui) ; alias « anonyme »
  ou « moi » → Anonyme, « Amha » → Amha Nathali (relié à son compte) ; le courriel n'est jamais recopié ; HTML de
  l'ancien forum (`<br>`, liens) → texte simple. Modes à blanc, `--ecrire`, `--projet essai|prod`, `--verifier`,
  `--purger`, `--forcer`, comme l'import des articles. Tests : `tests/temoignages.test.mjs`.
- `npm run emulateurs:peupler` : deux témoignages d'essai du membre (un signé, un anonyme), puis import des vrais
  témoignages dans les émulateurs.
- Aide : section Témoignages.
- **27 nov. 2026, avec l'accord de l'auteur** : règles Firestore de cette branche déployées sur `alfamous-essai` puis
  `alfamous-atelier` ; 13 témoignages importés sur les deux projets (vérification : 13 conformes ; lecture publique
  contrôlée sans compte, aucun courriel, `prive/auteur` refusé aux visiteurs). Le code de l'onglet n'est pas encore
  déployé (Hosting) : il le sera après la fusion de la PR.
- Filtre de la liste : le terme est surligné (titre, extrait, signature) ; l'extrait commence près du passage trouvé
  s'il est loin dans le texte. Le témoignage ouvert depuis la liste filtrée (`#/temoignage/<id>?q=…`) surligne le
  terme dans le titre et le texte et défile jusqu'au premier passage ; le filtre est gardé au retour à la liste.
  Fonctions `surlignerDans` et `extrait` (`src/js/temoignages-outils.js`), testées.

### Ajouté — champ de recherche des sourates sur l'accueil (branche `interface/filtre-sourates`)
- Accueil (onglet Lecture) : un champ au-dessus de la grille filtre les sourates pendant la frappe, avec le nombre
  trouvé ; Entrée ouvre la première sourate affichée ; message si aucune ne correspond.
- Recherche par numéro (début du numéro), par nom latin (sans accents, tirets, ʿ ni ʾ ; ṯ ḏ ḫ š ġ aussi écrits
  th dh kh sh gh) ou par nom arabe (sans voyelles, formes d'alif confondues, avec ou sans l'article).
  Fonction `filtrerSourates` dans `src/js/sourates.js`, tests `tests/sourates.test.mjs`.
- Le champ a l'icône du clavier arabe ; la grille est filtrée sans être redessinée (le clavier reste ouvert).
- Aide : une ligne sur ce champ.

### Modifié — accueil Lecture sans explications (branche `interface/accueil-sans-aide`)
- L'encadré d'explications de l'accueil (onglet Lecture) est retiré : son contenu est dans l'onglet Aide, seule
  place des explications. L'accueil ne montre plus que la grille des sourates. Styles `.intro` retirés.

### Ajouté — fermeture des émulateurs par Claude (branche `outils/fermer-emulateurs`)
- `npm run fermer:emulateurs` (`scripts/fermer-emulateurs.mjs`) : ferme seulement les processus qui écoutent sur les
  ports d'Alfamous1 (émulateurs 4000, 4400, 4500, 5001, 5005, 8085, 9099, 9150, 9199 ; serveur local 5050), avec
  leurs enfants ; jamais le système. `--voir` affiche ce qui serait fermé. Tests : `tests/fermer-emulateurs.test.mjs`.
- `.claude/settings.json` : cette commande est autorisée sans confirmation (pas de `taskkill` général).
- `CLAUDE.md`, règle 10 : Claude l'utilise quand un essai local occupe les ports avant les tests des règles ou un
  déploiement.

### Modifié — en-tête compact et onglet Aide (branche `interface/entete-compacte`)
- Sous le champ de recherche, une seule ligne de réglages : cases **ME** (mot entier) et **MC** (mots contigus),
  avec info-bulle et nom accessible complets ; icône des statistiques (lien `#/stats`, sans libellé) ; menu des
  commentaires traditionnels sans libellé, valeur par défaut « No Comment » (rétrécit sur téléphone).
- Retirés de l'en-tête : la ligne d'exemples de saisie et la note « ℹ️ Le latin est cherché… », déplacées dans
  l'Aide.
- Nouvel onglet **Aide** (`#/aide`, dernier du menu) : explications de l'accueil Lecture, exemples de saisie, note
  sur la recherche en latin, rôle des réglages ME / MC / statistiques / commentaire. À compléter au fil de
  l'application.
- Menu : défile horizontalement sur téléphone (sept onglets possibles) ; le trait du bas devient une ombre
  intérieure pour ne pas être rogné.
- Textes mis à jour : accueil (ME / MC, lien vers l'Aide), bouton « décocher « MC » (mots contigus) ».
- **Clavier arabe à l'écran** (`src/js/clavier.js`) : icône collée au champ de recherche, aux champs « dir=auto »
  (filtres, clés du lexique, notes…) et aux zones de texte (dans la barre Copier / Effacer). Ouvert, il masque le
  clavier du système (`inputmode="none"`) ; fermé (bouton ×), l'inputmode d'avant est remis et le champ reprend le
  focus, ce qui rend le clavier du système. Suit le champ actif ; se ferme au changement d'écran. Rangée du bas :
  ×, +, espace, ⌫, ↵ (recherche ou retour à la ligne). Tests : `tests/clavier.test.mjs`.
- Clavier arabe, retours d'essai : icône sur **tous** les champs texte (titres, références, nom affiché, filtres…,
  plus seulement « dir=auto »), sur les zones de texte (en haut à droite, collée au champ, au lieu de la barre
  Copier / Effacer) et sur l'éditeur visuel des articles (masquée en mode HTML). Exclus : courriel, mot de passe,
  cases, lecteur audio, code HTML. Nouvelle page **123** : chiffres 0-9 et symboles : - ( ) { } [ ] | \ = * / < > etc.
  Le focus et le curseur sont rendus au champ quand l'icône est posée.
- Clavier arabe **compact et amovible** : petite fenêtre flottante (440 px au plus), déplaçable à la souris ou au doigt
  par sa barre du haut (nom, poignée, bouton ancrer / détacher, ×) ; mode **ancré** en bas, pleine largeur, au choix.
  Ancrage et position gardés dans le navigateur (`localStorage`, repli sans). S'il recouvre le champ, il se place
  dessous (ou dessus). Trois pages de trois rangées : lettres ; **123** chiffres et symboles ; **◌َ** voyelles et
  signes, chiffres arabes ١٢٣, ponctuation arabe et derniers symboles. Touches plus basses (36 px).
- Corrigé : dans le filtre de la liste des **Articles** (et celui des **Membres**), le clavier arabe se fermait à
  chaque lettre. Ces filtres redessinent leur champ à chaque frappe ; le clavier suit désormais le champ qui remplace
  le sien (clavier du système toujours masqué, icône reposée), au passage du focus ou, à défaut, à la frappe suivante.
  Test ajouté ; balayage dans Chrome des champs publics (recherche, Lexique, Articles, Forum, Notes, Aide).

### Ajouté — configuration de Claude Code et ménage (branche `outils/claude-config`)
- `.claude/settings.json` : réponses en français, mode auto ; commandes courantes autorisées (npm, node, git hors
  fusion, ouverture de PR, .bat d'essai) ; confirmation exigée pour fusionner, déployer et importer ; interdits :
  pousser sur main, forcer un push, `git reset --hard`, modifier `fTabVersets1.js` / `fTabLexique1.js`, lire les
  clés et secrets.
- `.gitignore` : ignore les exports d'émulateurs (`firebase-export-*/`) et les anciennes copies (`*.ancien.json`).
- Ménage local (fichiers non versionnés) : suppression de `package-lock.ancien.json` et de deux dossiers
  `firebase-export-*`.
- `CLAUDE.md` : nouvelle section « Répartition du travail » (Claude Code pour le code et le journal Notion du
  chantier ; Claude sur claude.ai pour le blog, les livres, le pilotage Notion et le cadrage ; l'auteur fait le lien).

### Modifié — tous les .bat : bon dossier et rien qui bloque (branche `outils/bat-robustes`)
- Les cinq .bat (`ESSAI_LOCAL`, `deployerAlfamous1`, `LANCER_ALFAMOUS1`, `LANCER_EMULATEURS`, `INVITE_ALFAMOUS1`) se
  placent explicitement dans le dossier Alfamous1 (celui du fichier, sinon `%USERPROFILE%\Desktop\Alfamous1`) et
  vérifient que c'est bien lui (package.json « alfamous1 ») ; sinon arrêt avec un message. Plus jamais le dossier par
  défaut de cmd (réglage AutoRun du PC vers Desktop\Alfamous).
- Avant de commencer, ils ferment ce qui peut les bloquer : processus qui écoutent sur les ports des émulateurs
  (4000, 4400, 4500, 5001, 5005, 8085, 9099, 9150, 9199) et du serveur local (5050). `ESSAI_LOCAL` et
  `deployerAlfamous1` ferment aussi les processus node/java d'Alfamous1 ou de Firebase et les autres fenêtres cmd
  (la leur et ses parents sont gardées). `LANCER_ALFAMOUS1` ne libère que le port 5050, `LANCER_EMULATEURS` que ceux
  des émulateurs.
- `deployerAlfamous1` remet aussi les `package-lock.json` (régénérés par npm) à leur version GitHub avant de passer
  sur main.

### Corrigé — `ESSAI_LOCAL.bat` restait sur main (branche `outils/essai-local-2`)
- Causes trouvées sur le PC : `functions/package-lock.json` modifié localement le 23 nov. (lien « alfamous1: file:.. »
  ajouté par une installation npm) faisait arrêter le script sur « modifications locales » ; et les commandes git
  lancées dans des sous-invites (`for /f`) subissaient le réglage AutoRun du PC, qui les renvoie vers Desktop\Alfamous.
- Correctifs : les deux `package-lock.json` (régénérés par npm) sont remis à leur version GitHub avant la
  vérification ; plus aucune commande git en sous-invite (fichiers temporaires dans %TEMP%\essai-alfamous1) ;
  la fermeture des fenêtres garde la fenêtre du script et tous ses parents ; journal `essai-local.log` dans le
  dossier (non versionné) pour le diagnostic à distance.

### Modifié — procédure fixe d'essai local (`ESSAI_LOCAL.bat`, branche `outils/essai-local`)
- Un double-clic : ferme toutes les autres fenêtres cmd.exe, les émulateurs et le serveur local ; récupère la
  dernière version préparée (branche la plus récente sur GitHub, ou `main`) et l'affiche ; s'arrête sans rien changer
  s'il y a des modifications locales ; puis outils, émulateurs, données d'essai, application et navigateur.
  `ESSAI_LOCAL.bat main` ou `ESSAI_LOCAL.bat <branche>` pour une version précise. Le script s'exécute depuis une
  copie dans %TEMP% (changer de branche ne le modifie pas en cours de route). README et CLAUDE.md (règle 9) à jour.
### Modifié — lecture, commentaires et champs (branche `interface/lecture-commentaires`, demande de l'auteur du 26 nov.)
- En-tête : le choix de la traduction passe sous la ligne des exemples et s'appelle « Commentaires traditionnels »
  (option « aucun ») ; une note ℹ️ sous les exemples : « Le latin est cherché dans la translittération, les
  commentaires Alfamous et le commentaire traditionnel choisi ». Le choix « Chercher le latin dans » est supprimé.
- Recherche en lettres latines (`chercherLatin`, `recherche.js`) : à la fois dans la translittération, dans le
  commentaire traditionnel choisi et dans les commentaires Alfamous des versets (lus une fois par session sur le
  serveur, masqués exclus, relus après chaque écriture). Chaque résultat indique « Trouvé dans : … » ; la
  translittération s'ouvre quand elle contient le mot, le commentaire traditionnel s'affiche surligné quand c'est lui.
- Le commentaire traditionnel choisi n'est plus sous chaque verset : il s'affiche en tête des commentaires du verset
  (bouton Commentaires), et le bouton le compte (ex. « 3 commentaires » = 2 Alfamous + 1 traditionnel).
- Translittération masquée par défaut ; bouton « Aa » à côté de ▶ sur chaque verset pour l'afficher ou la masquer.
- Onglet « Mes Notes » renommé « Notes », visible pour tous : sans connexion, « Connectez-vous pour utiliser Notes »
  avec Se connecter / Créer un compte ; courriel non vérifié, message dédié. « Mes Notes liées » → « Notes liées ».
- Icônes devant les boutons Modifier, Supprimer… et Enregistrer… de tous les écrans, et « Copier » / « Effacer »
  (avec « Annuler » pendant 8 s) sous chaque champ d'édition (commentaires, définitions, notes, réponses, motifs,
  article, Dossier pour Claude en copie seule) : module `src/js/champs.js`.
- Renvois dans les commentaires, définitions et notes : en plus de 3:14 et r:رحم, `r:3.14` (verset), `r:1`
  (sourate, dès 1:1), `p50` (page), `m:رحم+سلم` et `m:abc+xyz` (recherche de mots) ; un nombre seul reste du texte.
  Aide des champs mise à jour (`AIDE_RENVOIS`).
- Tests : `tests/lecture-commentaires.test.mjs` (recherche latine, icônes) et renvois ; `npm test` 96/96. Essai dans
  Chrome (ordinateur et 375 px), avec une traduction d'essai non versionnée.

### Ajouté — écouter et suivre la lecture (branche `lecture/ecouter-suivre`, cadrage `docs/LECTURE-AUDIO.md`)
- Bouton « écouter » rond à côté de la référence de chaque verset (onglet Lecture) : lit à partir de ce verset.
  Nom accessible « Écouter à partir du verset 3:14 », zone de toucher de 44 px.
- Lecture continue, un audio par verset : verset suivant à la fin de chaque verset, y compris d'une sourate à
  l'autre ; arrêt avec « Fin du texte » après 114:6 ; verset suivant préchargé. Récitation de Muhammad Ayyoub
  (récitateur du complexe du roi Fahd, choix de l'auteur), 128 kbps, publiée par EveryAyah
  (`Muhammad_Ayyoub_128kbps`), lue sur place, rien copié dans le dépôt ni dans Storage ; source isolée
  dans `urlAudio` (`src/js/lecteur-outils.js`) pour pouvoir en changer. Droits à vérifier avant la production.
- Suivi dans la page : le verset en cours est encadré et surligné, et placé entre l'en-tête et la fenêtre. Lecture
  lancée depuis une sourate ou une page : la page suit (versets de plus chargés, sourate ou page suivante ouverte,
  sans noter ces changements dans l'historique des recherches), seulement si elle suivait déjà (on peut consulter
  autre chose pendant l'écoute). Depuis une recherche : la liste reste, la fenêtre propose « Aller au verset ».
- Fenêtre de lecture (`src/js/lecteur.js`) attachée à la page entière : reste ouverte d'un onglet à l'autre.
  Référence et sourate, texte arabe et translittération (données du dépôt), lecture/pause, précédent/suivant,
  vitesse 0,75 · 1 · 1,25 · 1,5 (retenue dans le navigateur), réduire (pastille, aussi par Échap), fermer (= arrêt).
  Carte en bas à droite sur ordinateur, panneau en bas sur téléphone ; thèmes clair et sombre ; masquée à l'impression.
- « Reprendre à » : `p3` → premier verset de la page 3, `3` → 3:1, `3.14` → 3:14, analysés par `analyserRequete`
  (la même fonction que le champ de recherche) ; autre saisie refusée avec un message.
- Erreurs : fichier ou réseau indisponible → pause et message (pas de saut silencieux) ; lecture refusée par le
  navigateur → « Appuyez sur lecture pour démarrer ». Annonce du verset au lecteur d'écran (`aria-live`).
- `versetVoisin` partagé entre les boutons ⌃/⌄ des versets et le lecteur (plus de copie dans `app.js`).
- Tests `tests/lecteur.test.mjs` (14) : saisie, enchaînement, changement de sourate, fin du texte, pause, précédent/
  suivant, arrêt, erreurs, vitesse ; `npm test` 91/91. Essai dans Chrome (ordinateur et 375 px, sons de remplacement) :
  2:284 → 3:1 avec ouverture de la sourate 3, au-delà du 50e verset, onglet Forum, retour à Lecture, recherche puis
  « Aller au verset », Échap, fermeture sans son résiduel.

### Ajouté — sous-domaine forum.alfamous.ca
- Sur `forum.alfamous.ca` (même site Hosting que l'atelier), l'accueil ouvre directement l'onglet Forum (`/#/forum`), comme `blog.alfamous.ca` ouvre les articles. Aucun effet sur les autres domaines.

### Modifié — champ de recherche et champs de saisie (branche `interface/recherche`, maquette `docs/maquettes/recherche.html`)
- Bouton de recherche : une loupe (SVG intégré) au lieu du texte « Chercher » ; nom accessible « Chercher »
  (`aria-label`, info-bulle), la touche Entrée valide toujours. Bouton de 46 px au lieu de 102 px : le champ gagne
  56 px sur iPhone (233 → 289 px en largeur 375 px).
- Police d'au moins 16 px dans tous les champs de saisie (en dessous, l'iPhone zoome quand on touche le champ ; le zoom
  reste permis, pas de `maximum-scale` ni de `user-scalable=no`). Champs corrigés : « Comparer avec » et « Chercher
  le latin dans » (en-tête, 14 px), niveau d'un membre (14 px), panneau Contexte des articles — 11 champs « Ajouter »
  (14 px), type de point à vérifier et note d'un verset (13 px) —, code HTML de l'article et Dossier pour Claude
  (13 px), texte d'une note dans l'éditeur de Mes Notes (14 px : `font: inherit` reprenait la taille du libellé ; trouvé
  par le relevé dans le navigateur). Règle de base `input, select, textarea { font-size: max(16px, 1em) }` : un champ
  prend la taille de son parent, jamais moins de 16 px (couvre aussi les champs ajoutés plus tard). Les autres champs
  étaient déjà à 16, 17 ou 18 px.
- Thème sombre : la croix d'effacement du champ de recherche était de la couleur du fond (règle qui visait tous les
  boutons de la recherche) ; la règle ne vise plus que la loupe.
- Test `tests/champs-16px.test.mjs` : aucune règle de `app.css` ne met un champ sous 16 px, zoom non bloqué, loupe
  avec son nom accessible, champ en `font: inherit` sans taille ; `npm test` 77/77.
- Relevé dans le navigateur intégré sur les émulateurs du PC, connecté en admin d'essai : 82 champs en largeur 375 px
  et 65 en largeur ordinateur (lecture et commentaires, lexique et entrée, nouvelle entrée, articles, éditeur et
  panneau Contexte, Dossier pour Claude, insérer un verset, Mes Notes et nouvelle note, forum et fil, membres), tous à
  16 px ou plus. Recherche lancée par Entrée et par la loupe.
- Clavier arabe à l'écran : maquette faite, mise en œuvre remise à plus tard à la demande de l'auteur.

### Ajouté — onglet Articles, étape 6 : pages publiques, plan du site, flux, redirections de l'ancien blog
- `npm run construire -- --articles --projet essai|prod` : lit les articles publiés (clé de service hors dépôt) et écrit
  dans `dist/` une page par article (`/articles/<slug>/` : HTML assaini de nouveau, canonical, Open Graph, données
  structurées, date Blogger, versets liés vers l'atelier, « Lire et commenter dans l'atelier »), la liste par famille
  (`/articles/`, filtrée par libellé à `/articles/libelle/<libellé>/`), le flux Atom (`/articles/flux.xml`, 50 derniers
  articles), `/sitemap.xml` et `/robots.txt`. Feuille `src/css/articles-public.css`.
- alfamous-essai : pages `noindex` et `robots.txt` fermé ; seule la production (`blog.alfamous.ca`) est indexée.
- `firebase.json` : 213 redirections 301 de l'ancien blog (207 articles, libellés, flux, recherche, pages, archives)
  et la réécriture des pages de libellé ; vérifiées avec l'émulateur Hosting. Sur `blog.alfamous.ca`, l'accueil mène
  à `/articles/`.
- `deployerAlfamous1.bat` construit les pages avec la clé `%USERPROFILE%\cles\alfamous-<projet>.json` ; sans clé, il
  demande s'il faut continuer sans les pages. 13 tests (`tests/pages-articles.test.mjs`) ; `npm test` 72/72.

### Ajouté — onglet Articles, étape 5 : import du blog Blogger « Zoom-Coran »
- `npm run importer:articles` (`scripts/importer-articles.mjs`, `scripts/lib/import-articles.mjs`) : lit la sauvegarde
  Takeout `import/articles/feed.atom` et la fiche `import/articles/controle-familles.csv` (hors Git). À blanc par
  défaut (rapport `rapport-import.txt`, fiche `controle-import.csv`) ; `--ecrire`, `--verifier`, `--purger` ;
  émulateurs, `--projet essai`, `--projet prod` (confirmation PROD) ; `--forcer`.
- Articles : publiés → `publie` (adresse reprise de Blogger ; adresses identiques → titre complet), brouillons →
  `brouillon` ; signés Amha Nathali et reliés à son compte ; famille d'après la fiche ; libellés Blogger ; HTML
  assaini (34 `<style>`, 1 `<script>`, 3 cadres non YouTube retirés) ; versets repérés marqués « cités » ; version 1
  publiée, atelier, adresse réservée ; champ `import` (source, URL, dates et libellés Blogger).
- Images (205) téléchargées depuis Blogger et copiées dans Storage (`articles/<id>/images/blogger-…`), adresses
  réécrites ; une image introuvable garde son adresse Blogger et figure dans le rapport.
- Commentaires (51) : type `article`, « Anonymous » → Anonyme, « Amha NathAli » → Amha Nathali (relié à son compte),
  supprimés écartés (2), réponses précédées de « ↪ en réponse à … » ; les 14 de la page brouillon « Zoom-Coran » →
  fil du forum « Commentaires de l'ancienne page Zoom-Coran ».
- Un article modifié dans l'atelier depuis l'import n'est pas écrasé par un nouvel import (sauf `--forcer`).
- `deployerAlfamous1.bat` et le README déploient aussi les règles Storage (`--only hosting,firestore,functions,storage`),
  nécessaires aux images et fichiers des articles.
- Essai complet sur les émulateurs : 210 articles et 51 commentaires écrits, vérification conforme.
- `lireCsv` accepte un séparateur (« ; »). 6 tests (`tests/import-articles.test.mjs`) ; `npm test` 58/58.

### Ajouté — onglet Articles, étape 3b : panneau Contexte complet, liens, Dossier pour Claude
- Panneau **Contexte** (`src/js/articles-contexte.js`) : versets, racines (occurrences et versets d'après
  `racines.json`), entrées du lexique, sources, fichiers, discussions du forum (fils liés à l'article repérés
  automatiquement, ou ajoutés par leur adresse), Mes Notes liées, **vérification** (fait / déduction / hypothèse,
  « vérifié » ; rappel à la publication, sans bloquer), **définitions proposées** « à valider » (publiées au lexique
  seulement sur décision, avec confirmation), recherches Alfamous, articles liés (affichés en bas de l'article).
- **Dossier pour Claude** : brouillon et contexte en Markdown (consignes selon la famille, règle d'or, versets copiés
  de `donnees/texte`, occurrences des racines, définitions publiées du lexique, vérification, sources, notes, fils,
  articles liés, demande) ; modifiable, copier ou télécharger `.md`.
- **Articles sous les versets** (`src/js/articles-liens.js`) : ligne « Articles : … » sous chaque verset cité par un
  article publié (une requête par lot de 10 sourates affichées). **Fiche du lexique** : bloc « Articles ».
- **Ajouter au contexte…** (rédacteurs) : depuis la barre de sélection des versets et depuis la fiche du lexique.

### Ajouté — onglet Articles, étape 3a : liste, lecture, éditeur, publication
- Onglet **Articles** dans le menu (`src/js/articles.js`) : liste `#/articles` (familles, libellés, filtre des titres
  et résumés, 30 par page ; brouillons et articles retirés visibles des rédacteurs), lecture `#/article/<adresse>`
  (texte assaini, versets cités, sources, commentaires de type `article`, ligne du forum « cet article »).
- **Éditeur maison** (niveau ≥ 2) : modes Visuel et HTML, barre courte (titres, gras, italique, citation, listes,
  lien, image envoyée dans Storage, tableau, encadré, droite-à-gauche), « + Verset » (arabe et translittération copiés
  de `donnees/texte`), collage assaini, **import de fichiers** Word `.docx` (mammoth.js ; images envoyées dans
  Storage), HTML, Markdown, texte ; fichier d'origine rangé dans le contexte. Brouillon privé (`atelier/brouillon`),
  copie locale automatique (reprise proposée), « Enregistrer une version », historique (aperçu, restaurer),
  aperçu, publier (adresse vérifiée puis réservée), publier les modifications, retirer, republier.
- Panneau **Contexte** (étape 3a) : versets (cité, note, insérer), sources (publiées ou non), fichiers.
- `src/js/articles-assainir.js` (DOMPurify) : un seul assainissement pour l'affichage et l'enregistrement ;
  `src/js/articles-import.js` (Markdown, texte, Word). 8 tests (`tests/articles-assainir.test.mjs`,
  `tests/articles-import.test.mjs`, avec jsdom). `npm test` : 52/52.
- Bibliothèques servies par l'application (`vendor/`, `scripts/lib/vendor.mjs`) : DOMPurify 3.5 (MPL-2.0 ou
  Apache-2.0), mammoth.js 1.13 (BSD-2-Clause) ; SDK Firebase Storage ; relais de l'émulateur Storage (9199) dans
  `servir.mjs`. Index : libellé + famille.
- Articles d'essai dans `npm run emulateurs:peupler` (2 publiés, 1 brouillon, 1 commentaire).

### Ajouté — onglet Articles, étape 2 : données et règles (pas encore d'écran)
- `firestore.rules` : `articles/{id}` (lu par tous une fois publié, par les rédacteurs sinon), `atelier/brouillon`
  (version de travail privée), `versions/{n}` (historique), `slugs/{slug}` (adresses réservées) ; rédaction dès le
  niveau 2, un modérateur sur ses articles, l'admin sur tous ; publication en un seul lot (version « publiée » +
  adresse) ; un article publié n'est jamais modifié en direct. Commentaires de type `article` (article publié
  seulement) ; fil du forum lié à un article (`lien.type = 'article'`).
- `storage.rules` : `articles/{id}/images/` (lecture publique, images PNG/JPEG/GIF/WebP ≤ 5 Mo) et
  `articles/{id}/fichiers/` (rédacteurs, ≤ 25 Mo) ; propriétaire lu dans Firestore ; le reste reste fermé.
- `firestore.indexes.json` : 8 index pour les listes d'articles.
- `src/js/articles-outils.js` (slug, slug depuis Blogger, versets repérés dans un texte, sourates, libellés, versets
  cités) et 8 tests (`tests/articles.test.mjs`) ; 15 tests des règles (`tests/regles/articles.test.mjs`, à lancer sur
  le PC avec `npm run test:regles`).
- Sauvegarde Blogger examinée (`docs/ARTICLES.md` § 6) ; fiche `import/articles/controle-familles.csv` (hors Git).
- Création d'un article en deux requêtes (article, puis `atelier/brouillon`) : réunies dans un lot, les deux règles
  dépassaient la limite de 1 000 expressions par requête (tests sur le PC, 24 nov.). Comparaisons d'ensembles et
  garde-fou `resource != null` dans les règles des articles.

### Ajouté — onglet Articles : cadrage (rien de codé)
- `docs/ARTICLES.md` : modèle de données (`articles`, brouillon privé `atelier/brouillon`, `versions`, `slugs`,
  commentaires de type `article`, Storage), droits, éditeur, HTML assaini, import depuis Blogger, « Dossier pour
  Claude », pages publiques et redirection de blog.alfamous.ca ; 9 questions pour l'auteur.
- Maquette cliquable `docs/maquettes/articles.html` : liste et filtres, lecture et commentaires, éditeur et panneau
  Contexte, historique, Dossier pour Claude, ligne « Articles » sous un verset, fiche du lexique, page publique,
  fiche de contrôle de l'import. Titres et dates copiés de Blogger ; versets copiés de `donnees/` ; textes fictifs.
- Décisions de l'auteur du 24 nov. reportées (cadrage, maquette, `docs/DECISIONS.md`) : rédaction dès le niveau 2 ;
  éditeur maison simple avec « Importer un fichier » (Word `.docx`, HTML, Markdown, texte) ; commentaires Blogger
  importés (67 annoncés) ; éléments du panneau Contexte retenus. 7 questions restent ouvertes.
- Cadrage accepté par l'auteur (« ok pour tout ») ; import de tous les articles et commentaires depuis la sauvegarde
  complète de Blogger (.xml), articles signés Amha Nathali.

### Ajouté — phase 4 : import des commentaires de l'ancienne application
- `npm run importer` (`scripts/importer.mjs`) : lit les exports CSV de Versets1 et Lexique1 (dossier `import/`, hors Git)
  et écrit les commentaires dans `commentaires/` (types `verset` et `lexique`). À blanc par défaut (rapport
  `import/rapport-import.txt` et fiche de contrôle `import/controle-import.csv` avec un lien par commentaire) ;
  `--ecrire`, `--verifier` (Firestore relu et comparé au classeur), `--purger` (seulement les documents importés) ;
  émulateurs, `--projet essai` ou `--projet prod` (confirmation PROD).
- Décisions de l'auteur appliquées : seuls les commentaires d'Amha Nathali et d'Afrukh Ifereles ; signatures
  harmonisées ; clés du lexique sans voyelles (clés confondues regroupées et listées) ; date du 1er janvier 2024
  (midi, Montréal) pour les commentaires sans date, marquée `import.dateEstimee` ; commentaires d'Amha Nathali reliés
  à son compte (gmpcdz@gmail.com) ; comptes des anciens membres non importés ; ni les commentaires « Validé par »
  (commentaire validé et mention), ni les blocs non signés suivis d'une signature seule, ni les essais (lexique
  « todo », verset 5:1 « - »). Classeur du 22 nov. : 673 commentaires (320 de versets, 353 définitions sur 345 entrées).
- Identifiants stables (`imp-v-…`, `imp-l-…`) : relancer l'import remplace sans doublon. Champ `import`
  (source, clé d'origine, ordre, date brute, date estimée, date de l'import), toléré par les règles.
- 7 tests (`tests/import.test.mjs`).

### Corrigé — outils
- Dépendances des Cloud Functions installées par `npm ci` (ESSAI_LOCAL.bat, deployerAlfamous1.bat, `npm run emulateurs`) :
  `npm install` récrivait `functions/package.json` et `package-lock.json` sur le PC, ce qui bloquait ensuite
  `git checkout main` dans deployerAlfamous1.bat.

### Ajouté — onglet Membres (admins)
- Onglet **Membres** (`#/membres`, visible des seuls admins) : inscrits (nom, courriel, vérifié, inscription, dernière
  connexion, commentaires et définitions, fils et réponses du forum), recherche et filtres, niveau changé avec
  confirmation (jamais le sien), journal des changements. Maquette : `docs/maquettes/membres.html`.
- Premières **Cloud Functions** (`functions/`, Node 22, Montréal) : `membres` et `changerNiveau`, réservées aux admins ;
  blocage = sessions fermées ; journal dans `journalNiveaux` (fermé aux clients). 5 tests des fonctions pures
  (`tests/membres.test.mjs`) ; 1 test de règles (journal fermé).
- Émulateur Cloud Functions en local (port 5001, relayé par `servir.mjs`) ; `deployerAlfamous1.bat` déploie aussi les
  fonctions ; index `reponses.auteurUid` (groupe de collections).
- Messages en français pour « connexion par courriel non activée » et pour les erreurs des Cloud Functions.

### Ajouté — outils
- `deployerAlfamous1.bat` : mise à jour du code (main), tests, tests des règles, construction, puis déploiement du site
  et des règles et index Firestore (essai par défaut ; `prod` avec confirmation).

### Ajouté — phase 3 : lexique, racines proches, historique, copie de versets
- Onglet **Lexique** (`#/lexique`) : toutes les entrées par ordre alphabétique arabe, nombre de définitions, occurrences
  dans le Coran, extrait ; filtre sur la clé et le texte des définitions ; Racines du Coran / Expressions et autres ;
  « + Nouvelle entrée » (niveau 1 : clé sans voyelles et première définition).
- Fiche d'une entrée (`#/lexique/<clé>`) : occurrences, versets et sourates (si la clé est une racine), lien vers les
  versets, les amis et les déclinaisons ; définitions (même code que les commentaires : publier, modifier avec
  historique, signaler, masquer, supprimer) ; fils du forum et « Ouvrir une discussion » ; racines proches.
- **Racines proches (lettres communes)**, reprise des « synonymes » de l'ancienne application, calculées sur les
  racines du Coran, avec l'option « Sens inverse » ; entrées du lexique marquées.
- Encadré « Lexique » en tête des résultats d'une racine ; ligne « Lexique » dans la fiche d'un mot.
- **Historique des recherches** sous le champ (flèches, Entrée, Échap ; « Effacer ») suivi des clés du lexique qui
  commencent par la saisie ; synchronisé entre les machines d'un compte connecté (`historiques/{uid}`), local pour
  un visiteur.
- **Copie de versets** : case « Choisir » sur chaque verset, barre Aperçu · Copier · Vider, options (translittération,
  commentaire traditionnel, lien), texte simple et texte mis en forme.
- Règles Firestore de `historiques/{uid}` et 4 tests (`tests/regles/historiques.test.mjs`) ; tests des fonctions pures
  (`tests/lexique.test.mjs`, `historique.test.mjs`, `selection.test.mjs`) ; définitions d'essai dans
  `npm run emulateurs:peupler`.
- Liens « lexique » des notes et du forum cliquables ; ligne du forum aussi sous une entrée du lexique.

### Ajouté — phase 3 : cadrage du lexique
- Maquette cliquable `docs/maquettes/lexique.html` : liste du lexique, fiche d'une entrée (occurrences, définitions,
  racines proches, forum), encadré « Lexique » dans les résultats, historique des recherches, sélection et copie de
  versets ; 8 questions en attente. Versets et chiffres copiés de `donnees/` ; définitions fictives.

### Ajouté — phase 2 : limite de fréquence et niveaux
- Limite de 20 publications par heure et par membre (commentaires, notes, réponses, signalements), vérifiée par les
  règles (`limites/{uid}`, écrit dans le même lot) ; message clair avec l'heure de reprise ; modérateurs et admin exemptés.
- `npm run niveau` : nommer modérateur (2) ou admin (3), bloquer (0), lister ; émulateurs ou `--projet essai|prod`
  (confirmation pour la production) ; le niveau est relu au chargement de la page.
- Tests : 6 tests de la limite (`tests/regles/limite.test.mjs`) ; tous les tests de création passent par le compteur.

### Ajouté — phase 2 : Mes Notes et forum
- `ESSAI_LOCAL.bat` : émulateurs, données d'essai, application et navigateur en un double-clic.
- Onglets **Lecture · Mes Notes · Forum** sous le titre.
- Mes Notes (`#/notes`, `#/note/…`) : notes privées (titre facultatif, lien vers un verset, une racine ou une entrée du
  lexique), publication au forum, dépublication tant qu'aucun autre membre n'a répondu, suppression des notes privées.
- Forum (`#/forum`, `#/fil/…`) : fils par dernière activité, filtres, verset cité, réponses de la plus ancienne à la plus
  récente ; modifier (historique), signaler, masquer, supprimer selon le niveau.
- Sous les commentaires d'un verset : fils du forum sur ce verset, « Ouvrir une discussion », « Mes notes sur ce verset ».
- Règles Firestore de la collection `notes` (et `reponses`) ; 12 tests (`tests/regles/notes.test.mjs`) ; index ;
  notes et fils d'essai dans `npm run emulateurs:peupler`.

### Ajouté — phase 2 : écran des commentaires et comptes
- Bouton sous chaque verset (à droite de ⌃ / ⌄) : nombre de commentaires, ouvre et ferme ceux de ce verset seulement ;
  les plus récents en premier (contributeur, date, texte), liste qui défile ; liens automatiques 2:255 et r:….
- Écrire (niveau 1), modifier le sien avec historique, signaler, masquer / démasquer (niveau 2), supprimer (niveau 3).
- Comptes : connexion, création de compte (nom affiché = signature), vérification du courriel, mot de passe oublié,
  déconnexion ; niveau lu dans le jeton.
- `src/js/firebase.js` : émulateurs sur localhost, configuration de Hosting en ligne ; SDK Firebase 13.4.0 servi par
  l'application (`vendor/firebase/`, copié depuis node_modules par `construire` et `servir`).
- Serveur local : relais des appels vers les émulateurs (Auth, Firestore) par l'adresse de la page, pour les
  navigateurs qui refusent qu'une page joigne un autre port.
- `firestore.indexes.json` : index (type, cle, creeLe décroissant) pour la liste des commentaires.
- `npm run emulateurs:peupler` crée aussi des commentaires d'essai sur 112:1.

### Ajouté — phase 2 : commentaires (règles)
- Collection `commentaires` (versets et lexique) ouverte dans `firestore.rules` : lecture publique ; écriture dès le
  niveau 1 (courriel vérifié), signée du nom du compte, 4 000 caractères au plus ; modification par l'auteur avec
  historique (`versions/`) ; masquage réversible par les modérateurs (texte mis à part dans `prive/texte`) ;
  signalements (`signalements/{uid}`) ; suppression par l'admin.
- 12 tests de règles (`tests/regles/commentaires.test.mjs`) ; modèle de données dans `docs/MODELE-DONNEES.md`.
- Maquette v2 des commentaires avec les décisions de l'auteur ; « Signaler » ajouté à `docs/DROITS.md`.

### Ajouté — phase 2 : émulateurs Firebase
- `LANCER_EMULATEURS.bat` / `npm run emulateurs` : Auth, Firestore et Storage en local sur le projet fictif
  `demo-alfamous1` (aucun accès au nuage), console http://localhost:4000, données d'essai gardées dans `.emulateurs/`.
- `npm run emulateurs:peupler` : comptes d'essai des niveaux 0 à 3 (revendication `niveau`, docs/DROITS.md).
- `npm run test:regles` : tests des règles avec les émulateurs (`tests/regles/`) ; premier test : tout est fermé
  pour tous les niveaux.
- Outils de développement : firebase-tools, firebase, firebase-admin, @firebase/rules-unit-testing.

### Ajouté
- Lancement local rapide : double-clic sur `LANCER_ALFAMOUS1.bat` (http://localhost:5050), mode développement
  sans reconstruction (F5 suffit) ; `npm run servir:dist` pour essayer exactement ce qui sera déployé.
- Croix pour effacer le champ de recherche (aussi : touche Échap).
### Modifié
- Les « traductions » sont présentées comme des **commentaires traditionnels**, cités seulement pour la comparaison
  (« Comparer avec … », mention « (tradition) » sous chaque verset).

### Ajouté
- Bas de chaque verset : boutons ⌃ / ⌄ (centrés) pour afficher le verset précédent ou suivant juste
  au-dessus ou au-dessous, sans quitter les résultats (passage d'une sourate à l'autre géré).
- Aide quand « Mots contigus » ne donne aucun résultat (nombre de versets sans l'option, bouton pour la décocher).

### Ajouté — phase 1 : lecture et recherche
- Application web sans connexion (`src/`) : recherche par verset (2:255, 2:1-5), sourate, page Warsh,
  mot arabe ou translittéré (option mot entier), racine ; mot à mot au clic (lecture, racine, sens) ;
  vue racine avec amis, amis contigus et répartition par sourate ; thème clair/sombre ; mobile.
- Moteur de recherche testé (`src/js/recherche.js`, `npm test`).
- `npm run construire` (dossier `dist/` pour Firebase Hosting, sans `import/`), `npm run servir` (essai local),
  `npm run traductions` (téléchargement tanzil.net, à lancer sur le PC).
- Basmala séparée du verset 1 (112 sourates), affichée en tête de sourate.

### Ajouté — recherche avancée (parité avec l'ancienne application)
- Plusieurs mots ou racines (espace ou « + ») : versets contenant TOUS les termes ; option « mots contigus »
  (fenêtre de k mots, ordre libre) ; « mot entier » ; préfixes `r:` (racines) et `m:` (mots).
- Normalisation de l'ancienne application : lettres ا و ي non tapées ignorées (AWY), ة → ت, formes d'alif unifiées.
- Recherche dans la traduction tanzil choisie (« chercher le latin dans la traduction »), avec surlignage.
- Vue racine : onglets Versets, Amis (N paires, versets, distance moyenne et minimale, lien = N / distance
  moyenne, tri), Amis contigus (distance 1), Déclinaisons (formes et fréquences) ; répartition par sourate.
- Statistiques de toutes les racines (`#/stats`), filtre par première lettre.
- Index des racines construit sur la colonne Racines de Versets1 (alignée mot à mot), comme l'ancienne application.

- Socle du dépôt : licence GPL v3, README, règles de travail (CLAUDE.md), décisions.
- Configuration Firebase des projets `alfamous-essai` et `alfamous-atelier`.
- Règles Firestore et Storage fermées par défaut.
- Liste des traductions tanzil.net (`donnees/traductions/langues.json`).
- Script `scripts/convertir-classeur.mjs` : conversion des exports CSV du classeur Lexique-Coran
  (Versets1, Lexique1, Feuille22) en données découpées par sourate.
- Translittération savante calculée à partir de l'arabe (`scripts/lib/translitteration.mjs`),
  en remplacement des transcriptions de coran-seul.com.
- Données du texte : `donnees/texte/` (arabe, racines, page Warsh, translittération),
  `donnees/mots/` (mot à mot : translittération, racine, arabe, sens), `donnees/racines.json`
  (index des 1 797 racines → occurrences), `donnees/sourates.json`.
- Commentaires et lexique préparés pour Firestore dans `import/` (non versionné).
