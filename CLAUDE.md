# Alfamous1 — consignes pour Claude

Application « atelier du codex » (alfamous.ca). Dépôt `amhanathali/alfamous1`. Projet en français (réponses, commentaires du code).

## Avant de traiter un message : est-il pour moi ?
- Je vérifie qu'il est destiné à Claude Code : ligne « Pour : Claude Code », ou répartition de la page Notion « Qui fait quoi ».
- S'il est destiné à claude.ai (rédaction, révision d'article, courriel, pilotage…), **je m'arrête**, je le dis en une phrase, j'indique où le coller et **je ne commence rien** ; je continue seulement si l'auteur confirme.
- Tout prompt que je prépare pour claude.ai commence par « Pour : claude.ai ».

Standards d'interface, de code et de méthode, chargés à chaque conversation (demande de l'auteur, 23 déc. 2026) :

@.claude/skills/alfamous-app/SKILL.md

## Ce que l'auteur demande, et ce que je fais
- **Une demande de modification** : je dis ce que j'ai compris et la durée estimée (skill, section 1), je trouve les fichiers
  concernés, je modifie, je fais tourner `npm run apercu` (aperçu
  local : F5 pour voir), puis les tests ciblés en arrière-plan. Je dis en une phrase ce que j'ai changé.
- **« Publie »** : je mets la version validée sur l'essai (`npm run publier`). Je ne fais que ce qui a changé.
- **« Publie en production »** : `npm run publier -- prod`. Possible seulement si la version est passée sur l'essai.
- **« Reviens à la version d'avant »** : voir la section Retour arrière.
- Je gère moi-même branches, commits, pull requests et étiquettes de version. L'auteur n'a pas de commande Git à taper. Je ne fusionne et ne publie en production qu'avec son accord explicite (règle 1).

## Règles
1. Accord explicite de l'auteur avant toute fusion dans main ou mise en production. Un prompt collé par l'auteur qui le demande vaut accord, pour ce qu'il nomme seulement. Jamais une PR de code qui n'a pas été essayée sur l'essai.
2. **Une branche par chantier**, puis pull request vers `main`. Branche déjà poussée : mise à jour par `git merge main`, jamais de rebase ni de poussée forcée.
3. **Aucun secret dans Git** (clés de compte de service, `.env`, mots de passe SMTP). Les clés restent dans `%USERPROFILE%\cles\` ou dans les secrets GitHub. `src/config/*.json` n'est pas un secret.
4. **Règles Firestore et Storage fermées par défaut** ; toute ouverture est testée avec l'émulateur (`npm run test:regles`).
5. **Les traductions de tanzil.net ne sont jamais commitées** (`donnees/traductions/`).
6. **Les données éditoriales vivent dans Firestore**, pas dans le dépôt. Le texte arabe (`donnees/texte`, `donnees/mots`) et les définitions des membres (Firestore) ne se modifient pas sans l'accord de l'auteur.
7. Chaque changement est expliqué dans `CHANGELOG.md`, tenu à jour.
8. **Un seul chantier à la fois** sur l'essai.
9. **Émulateurs ou serveur qui occupent les ports** : `npm run fermer:emulateurs`, jamais un `taskkill` général.
10. **Protéger les données publiques** : les pages des articles ne sont jamais publiées sans leur clé (`publier` le refuse en production).
11. **Tout fichier remis à l'auteur** va dans `G:\Mon disque\Gestion des projets Amha\GD_Alfamous1`, jamais dans Documents ; son chemin complet est indiqué à chaque remise.

## Vérifications automatiques
- `npm test` et `npm run test:regles` : lancés par `npm run publier` avant chaque mise en ligne (une seule fois par version).
- GitHub (`.github/workflows/`) : tests à chaque pull request (l'aperçu en ligne par PR est retiré : le secret GitHub manquait ; la version se teste sur l'essai).
- Les essais de bout en bout (`npm run test:e2e`, environ 18 min la suite complète ; `-- <noms>` pour des scénarios) ne se lancent **jamais** sans l'accord explicite de l'auteur, ni par moi ni par GitHub (job manuel). Je les rappelle de temps en temps, surtout avant la production.

## Ce que `npm run publier` met en ligne
Seuls les composants touchés par les changements depuis la dernière mise en ligne de la cible :
- `src/`, `donnees/`, scripts de construction : **site** (Hosting) ;
- `firestore.rules`, `firestore.indexes.json` : **règles et index Firestore** ;
- `storage.rules`, `stockage-cors.json` : **Storage** ;
- `functions/` : **fonctions** ;
- documentation, tests, GitHub : rien.

Les dépendances ne sont réinstallées que si `package-lock.json` a changé. Le site n'est reconstruit que si Hosting est concerné.

## Retour arrière
Chaque mise en ligne réussie pose une étiquette Git `deploye-essai-<date>` ou `deploye-prod-<date>`.
Pour revenir à une version : dire « Reviens à la version deploye-prod-<date> ». Je crée une branche à partir de cette étiquette
(`git switch -c retour/<date> <étiquette>`) et je lance `npm run publier -- prod --retour` : seuls les composants qui diffèrent de la
production actuelle sont remis en ligne. L'historique n'est jamais réécrit.

## Éditer ce fichier
Court et précis : une règle par ligne. Ajouter une règle seulement quand un oubli a déjà coûté quelque chose.
Les procédures détaillées sont dans `docs/` et dans les en-têtes des scripts.
