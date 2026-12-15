# Alfamous1 — règles de travail (obligatoires)

Application « atelier du codex » (alfamous.ca). Dépôt `amhanathali/alfamous1`.
L'ancienne application (dépôt `amhanathali/alfamous`, projet Firebase `alfamous-amha`) est hors service : historique
seulement, jamais modifiée depuis ce dépôt.

## Projets Firebase
- `alfamous-essai` : essai (alias `essai`, par défaut) — https://alfamous-essai.web.app
- `alfamous-atelier` : production (alias `prod`).
- Région des données : `northamerica-northeast1` (Montréal).

## Règles
1. Fusion d'une PR dans `main`, mise en ligne sur l'essai et en production : **ne jamais demander de confirmation**
   (accord permanent de l'auteur). Ne pas fusionner une PR que l'auteur n'a pas encore essayée.
2. Une branche par chantier, puis PR vers `main`. Branche poussée : mise à jour par `git merge main`, jamais de rebase
   ni de poussée forcée.
3. Aucun secret dans Git (clés de compte de service, `.env`, mots de passe SMTP). `src/config/*.json` n'est pas un secret.
4. Règles Firestore et Storage fermées par défaut ; toute ouverture est testée avec l'émulateur.
5. Les traductions de tanzil.net ne sont jamais commitées (`donnees/traductions/`).
6. Les données éditoriales vivent dans Firestore, pas dans le dépôt. `fTabVersets1.js` et `fTabLexique1.js` intouchables.
7. Expliquer chaque changement ; tenir `CHANGELOG.md` à jour. Projet en français (réponses, commentaires du code).
8. Une conversation = un chantier ; un seul chantier à la fois sur l'essai.
9. Émulateurs ou serveur local qui occupent les ports : `npm run fermer:emulateurs` (`--voir` pour vérifier), jamais
   un `taskkill` général.

## Déroulement d'un chantier
1. **Début** : lire seulement la « Boîte de dépôt » Notion (entrées actives) et, en cas de doute d'aiguillage,
   « Qui fait quoi ». Jamais les archives, sauf besoin. Reformuler la demande et donner une estimation de durée.
2. **Pendant** : tests ciblés (le fichier de test concerné). **Voie rapide** pour une petite correction (une règle, un
   libellé, un style) : tests ciblés seulement jusqu'à l'essai.
3. **Avant l'essai** : `npm test`, `npm run test:regles` ; si l'interface change, seulement les scénarios e2e des
   onglets touchés (`npm run test:e2e -- <noms>`, nouveau scénario compris). Pousser, ouvrir la PR,
   `deployerAlfamous1.bat essai complet </dev/null` (branche modifiée le plus récemment), dire à l'auteur quoi essayer.
   **Aussitôt après**, lancer en fond la suite complète `npm run test:e2e` (environ 18 min) pendant que l'auteur essaie
   (accord de l'auteur, 13 déc. 2026).
4. **Essai bon** : suite complète réussie (sinon corriger, remettre sur l'essai, ne pas fusionner) ; fusionner la PR,
   puis `printf 'PROD\n' | ./deployerAlfamous1.bat prod` (toujours `main`).
   Migration de données éventuelle juste après chaque mise en ligne (essai puis prod).
5. **Fin** : entrée de la boîte passée à « Fait » et déplacée dans « Archives — Boîte de dépôt » ; une ligne courte
   (2 lignes au plus) au journal du hub Notion « Alfamous.ca — application (hub) ». Le détail reste dans la PR et le
   CHANGELOG. Dans Notion, ne rien modifier d'autre sans accord de l'auteur.

## Aiguillage claude.ai ⇄ Claude Code
Selon la page Notion « Qui fait quoi » : à moi → traiter ; à claude.ai → rédiger le prompt (modèle de la page), le
déposer dans la boîte (« À faire ») et le donner à l'auteur ; mixte → ma part + le prompt ; doute → une seule question.
