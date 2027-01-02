# Droits d'accès (décidés le 23 nov. 2026)

## Niveaux
| Niveau | Qui | Comment on l'obtient |
| --- | --- | --- |
| 0 | Visiteur (non connecté) ou compte dont le courriel n'est pas vérifié | Par défaut |
| 1 | Inscrit, courriel vérifié | Automatiquement après la vérification du courriel |
| 2 | Modérateur | Attribué par un admin |
| 3 | Admin | Attribué par un admin |

Le niveau 1 est déduit du courriel vérifié. Les niveaux 2 et 3 (et 0 pour bloquer un compte) sont une revendication
(*custom claim*) Firebase Auth posée côté serveur par `npm run niveau` (voir le README) ; les règles Firestore lisent
`request.auth.token.niveau` et le client ne peut jamais le modifier.

## Grille
| Action | 0 | 1 | 2 | 3 |
| --- | --- | --- | --- | --- |
| Lire le Coran, les commentaires Alfamous, le lexique, les fils publiés | ✓ | ✓ | ✓ | ✓ |
| Écrire un commentaire sur un verset, ou une définition du lexique (publié tout de suite, sans validation) ; créer une entrée du lexique (sa première définition) | — | ✓ | ✓ | ✓ |
| Modifier ses propres commentaires (historique conservé) | — | ✓ | ✓ | ✓ |
| Interpréter un verset (une interprétation par verset, publiée tout de suite) ; la modifier (historique conservé) ; ne pas la supprimer | — | ✓ | ✓ | ✓ |
| Signaler une interprétation (une fois, pas la sienne) | — | ✓ | ✓ | ✓ |
| Masquer une interprétation (réversible) ; supprimer définitivement une interprétation | — | — | masquer | ✓ |
| Mes Notes : créer, modifier, supprimer ses notes privées | — | ✓ | ✓ | ✓ |
| Mes Notes : archiver et désarchiver ses propres notes (privées, publiées ou masquées ; personne d'autre, admin compris) | — | ✓ | ✓ | ✓ |
| Atelier d'interprétation : rassembler un dossier et copier un prompt (rien n'est enregistré ; articles : les publiés et ses propres brouillons ; l'entrée est visible du visiteur, qui y trouve « Connecte-toi ») | — | ✓ | ✓ | ✓ |
| Atelier d'interprétation : lire une page web (fonction lirePage, dépôt privé) | — | — | — | ✓ |
| Historique de ses recherches synchronisé entre ses machines (privé : personne d'autre ne le lit) | compte connecté | ✓ | ✓ | ✓ |
| Projets de recherche de l'Atelier, collections `projets` et `projetsArchives` (recherches, versets gardés ou écartés, « Mes commentaires » du dossier ; privés : personne d'autre ne les lit) | compte connecté | ✓ | ✓ | ✓ |
| Publier une note dans le forum (fil d'un membre : en attente de validation, lu par les membres connectés) ; répondre à un fil publié | — | ✓ | ✓ | ✓ |
| Lire un ajout en attente de validation (fil, article, proposition Biblio) | — | ✓ | ✓ | ✓ |
| Accepter ou refuser (motif) un ajout en attente : Contact › À valider, ou sur sa page | — | — | ✓ | ✓ |
| Supprimer définitivement un ajout en attente (fil, article, fiche Biblio) depuis Contact › À valider ou sa page | — | — | — | ✓ |
| Dépublier son fil (seulement s'il n'a encore aucune réponse d'autrui) | — | ✓ | ✓ | ✓ |
| Signaler un commentaire aux modérateurs (une fois, pas le sien) | — | ✓ | ✓ | ✓ |
| Masquer un contenu d'autrui (réversible) | — | — | ✓ | ✓ |
| Sons : écouter les voix des membres | ✓ | ✓ | ✓ | ✓ |
| Sons : enregistrer sa voix (10 s, public, signé) ; supprimer la sienne | — | ✓ | ✓ | ✓ |
| Sons : supprimer la voix d'un autre membre | — | — | ✓ | ✓ |
| Lire les articles publiés ; commenter un article publié (comme un verset) | lire | ✓ | ✓ | ✓ |
| Proposer une modification de l'article publié d'un autre (une seule en attente par article ; retirable) ; lire ses propositions | — | ✓ | ✓ | ✓ |
| Décider d'une proposition sur **son** article (accepter : l'article, sa version et le crédit changent dans le même lot ; refuser : motif). L'admin décide aussi en rattrapage ; les modérateurs, non | — | ✓ (le sien) | ✓ (le sien) | ✓ (tous) |
| Lire les crédits « Amélioré avec la proposition de X » d'un article publié | lire | ✓ | ✓ | ✓ |
| Témoignages : lire | ✓ | ✓ | ✓ | ✓ |
| Témoignages : publier (signé ou « Masquer mon nom ») ; modifier le sien (historique conservé) ; retirer le sien (définitif, sauf s'il est masqué) | — | ✓ | ✓ | ✓ |
| Témoignages : masquer (réversible) ; savoir qui a écrit un témoignage anonyme | — | — | masquer | ✓ |
| Biblio : lire les ressources publiées | ✓ | ✓ | ✓ | ✓ |
| Biblio : proposer une ressource ; modifier ou retirer sa proposition tant qu'elle n'est pas publiée ; signaler un lien mort | — | ✓ | ✓ | ✓ |
| Biblio : publier, refuser (motif), masquer, modifier toute fiche ; voir les signalements | — | — | ✓ | ✓ |
| Biblio › Mes livres : créer (3 au plus, .docx de 10 Mo au plus), travailler, exporter, supprimer **ses** livres de travail ; privés : ni modérateurs ni admins ne les lisent | — | ✓ | ✓ | ✓ |
| Remarques ancrées d'un chapitre (ajouter, répondre, résoudre, supprimer) : le propriétaire du livre seul (invités plus tard) | — | ✓ | ✓ | ✓ |
| Articles : créer, modifier, publier (membre : en attente de validation), retirer **ses** articles ; panneau Contexte et fichiers (13 déc. 2026 ; avant : niveau 2) | — | ✓ | ✓ | ✓ |
| Articles : modifier, publier, retirer l'article d'un autre ; supprimer un article | — | — | — | ✓ |
| Contact : lire les messages adressés à « Tous les visiteurs » ; voir contact@alfamous.ca | ✓ | ✓ | ✓ | ✓ |
| Contact : lire les messages « Membres connectés » ; écrire (signé ou anonyme), brouillons, répondre, signaler ; modifier ou supprimer son message tant qu'il n'a aucune réponse, sa réponse tant qu'elle est la dernière ; non lus | — | ✓ | ✓ | ✓ |
| Contact : lire les messages « Modérateurs » ; masquer (réversible) ; onglet Signalés, signalements examinés | — | — | ✓ | ✓ |
| Contact : lire les messages « Administrateurs » ; savoir qui a écrit un message anonyme ; supprimer tout message ou réponse | — | — | — | ✓ |
| Profil public « Qui suis-je » d'un membre (nom, inscription, présentation, contributions publiques ; jamais le courriel) : lire | ✓ | ✓ | ✓ | ✓ |
| Profil : écrire et modifier **sa** présentation (courriel et mot de passe restent dans « Mon compte ») | — | ✓ | ✓ | ✓ |
| Profil : effacer la présentation d'un membre (trace visible du membre et des modérateurs) | — | — | ✓ | ✓ |
| Supprimer **son** compte (Mon compte ; mot de passe demandé) : le privé est effacé, les contenus publiés restent, signés de son nom (réservé), ou sont effacés s'il le choisit, après export | ✓ (compte) | ✓ | ✓ | un autre admin change d'abord son niveau |
| Supprimer définitivement ; changer le niveau d'un membre (onglet « Membres », pas le sien) | — | — | — | ✓ |


## Consignes de l'Atelier d'interprétation (24 déc. 2026)
Collection `consignes` : lue par tout membre connecté (niveau 1 et plus) ; créée et modifiée par l'admin seulement, avec l'ancienne
version gardée dans `versions/{n}` (lisible de l'admin seulement) ; jamais supprimée. Tout se fait dans la page `#/consignes` (1er janv. 2027) : un membre y lit, seul l'admin y modifie.

## Carte des thèmes (27 déc. 2026)
Collection `carteThemes` : une fiche `carte`, lue par tous, visiteurs compris (28 déc. 2026), par `get` seulement (pas de liste de la collection) ; son journal reste lu par l'admin ; créée et modifiée par l'admin seulement, chaque écriture avec la version suivante et sa ligne dans `journal/{version}` (lisible de l'admin seulement), dans le même lot ; jamais supprimée ; journal jamais modifié ni supprimé. Les outils de correction n'existent pas dans la page d'un membre. Testé dans `tests/regles/themes.test.mjs` (visiteur, courriel non vérifié, membre, modérateur, admin).

## Idées de projets (31 déc. 2026)
`ideesMembres` : privée à la création, lue par son auteur seul (l’admin ne lit pas les privées) ; publiée, lue par tous, visiteurs compris ; masquée par l’admin, lue par l’auteur et l’admin. L’auteur (courriel vérifié) crée, modifie, publie, retire, supprime, sans toucher au masquage ; l’admin ne change que le masquage d’une idée publiée. 50 par membre.

`ideesProjets/page` : lue par tous, visiteurs compris (`get` seulement) ; créée et modifiée par l’admin seulement, version suivante et ligne dans `journal/{version}` dans le même lot ; jamais supprimée ; journal lu par l’admin, jamais modifié. `ideesProjets/compte` : lue par tous, écrite par la fonction `compteIdees` seulement. Testé dans `tests/regles/idees.test.mjs`.

## Modèle simple (19 déc. 2026, décision de l'auteur)
Tout membre connecté (niveau 1) écrit et **publie tout de suite** : note, fil, article, fiche Biblio (article, livre, image, audio,
vidéo, site). Plus de validation préalable. Il peut **signaler** (articles, fils, commentaires, fiches Biblio ; une fois, pas le sien).

| Rôle | Peut |
| --- | --- |
| Membre (1) | écrire, publier, signaler |
| Modérateur (2) | masquer et démasquer (réversible) ; bloquer et débloquer un membre (lecture seule, contenus gardés ; jamais un modérateur ni un admin) |
| Admin (3) | tout, dont supprimer définitivement et changer les niveaux |

Un article masqué (statut « masque ») n'est lu que de son auteur et des modérateurs. Le blocage passe par la fonction
`moderationMembre` (bouton « Bloquer ce membre » sur la page d'un profil ; le journal des niveaux garde la trace).
Les ajouts déjà « en attente » avant cette date restent acceptables ou refusables par les modérateurs (anciennes règles conservées).
La règle « Nouveaux ajouts d'un membre » ci-dessous est celle d'avant le 19 déc. 2026.

## Règles complémentaires
- Pas de validation par un modérateur pour les commentaires, interprétations, réponses, témoignages et messages : publiés
  tout de suite ; le modérateur masque, l'admin supprime.
- **Nouveaux ajouts d'un membre** (13 déc. 2026, maquette `docs/maquettes/contributions-membres.html`) : un fil du forum,
  un article, une proposition Biblio sont lus tout de suite par les membres connectés (mention « En attente de
  validation »), et par les visiteurs quand un modérateur les accepte ; refusés (motif), ils redeviennent privés. Les
  ajouts des modérateurs et des admins sont acceptés d'office ; une modification d'un contenu accepté ne repasse pas
  par la validation. Biblio garde sa validation (qualité des résumés, accès gratuit et légal).
- À chaque nouvel ajout, un message « Alfamous » est adressé à tous les membres dans Contact ; les modifications d'un
  même contenu font un seul message par jour (« 3 fois aujourd'hui »), pas le jour de l'ajout.
- Un commentaire masqué reste à sa place : tout le monde voit la mention « Commentaire masqué par un modérateur » ;
  seuls les modérateurs et l'admin en lisent le texte. Les modérateurs voient le nombre de signalements.
- Hypothèses partagées (Croiser les mots, 25 déc. 2026) : lues par les membres seulement (niveau ≥ 1), signées ; une par membre et par paire de racines ; la création compte dans la limite de fréquence, le changement de marque non ; retrait par l'auteur ou l'admin.
- Statut de l'épreuve d'une interprétation du lexique : noté par son auteur seulement ; « éprouvé » exige tous les versets classés, signé du nom du membre, et tombe si le texte change.
- Un auteur ne supprime pas son contenu publié (d'autres ont pu y répondre) ; il peut le modifier.
- Limite de fréquence contre les robots : 20 publications par heure et par membre (commentaires, notes, réponses,
  signalements ; les modifications ne comptent pas) ; modérateurs et admin exemptés. Vérifiée par les règles (`limites/{uid}`).
- Une note et un fil de discussion sont le même objet : privé dans « Mes Notes », public après « Publier ».
- Commentaires Alfamous, lexique et forum sont reliés (un fil peut porter sur un verset, une racine ou une
  expression du lexique, ou rester libre) mais ne sont pas fusionnés.

## Import des membres de l'ancienne application (historique, bascule du 25 nov. 2026)
Ancien niveau 0 ou 1 → 1 ; 2 → 2 ; 3 → 3 (l'ancien 0 désignait un membre inscrit, le nouveau 0 un visiteur).

## Changer un niveau
- **Onglet « Membres »** (admins seulement, `#/membres`) : liste des inscrits (courriel vérifié, dates, nombre de
  commentaires et de définitions, de fils et réponses du forum) ; niveau changé par un menu, avec confirmation.
  Passe par les Cloud Functions `membres` et `changerNiveau` (région de Montréal), qui vérifient que l'appelant est
  admin. Un admin ne change jamais son propre niveau (il reste toujours au moins un admin). Chaque changement est
  inscrit dans `journalNiveaux` (fermé aux clients), affiché sous la liste.
- Bloquer (0) : la personne garde son compte et lit tout, mais n'écrit plus rien ; ses sessions sont fermées.
  Ses contenus déjà publiés restent (à masquer à part).
- En secours, sur le PC : `npm run niveau -- courriel 2 --projet essai` (clé de compte de service hors du dépôt).

## Sources : autorisations

**Audio mot à mot, Quran Foundation** (courriel du 21 déc. 2026, en réponse à la demande de l'auteur).

- Autorisé : lire les fichiers directement depuis `audio.qurancdn.com`, sans compte ni clé. Le cache HTTP normal du
  navigateur ne compte pas dans la limite d'une semaine ; des copies rangées par l'application y seraient soumises.
- Mention jugée suffisante : « Word audio provided by Quran Foundation », sans nom de récitateur.
- Conditions : citer la source, ne pas réhéberger.
- Usage décrit dans la demande : un mot à la fois, à la demande, pour les membres connectés, sans copie dans Storage ni
  dans le dépôt, mention sur la même page et dans les Sources.
- La lecture d'un verset mot à mot (enchaînement) ne figurait pas dans la demande : précision à envoyer par l'auteur
  avant la mise en production.
- Retrait : `MOTS_AUDIO_ACTIF = false` (`src/js/mots-audio-outils.js`).
