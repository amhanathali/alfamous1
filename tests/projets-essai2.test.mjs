// PR 204, deuxième essai (28 déc. 2026) : la tâche et les commentaires suivent le projet, la liste dit la tâche envoyée, forme. npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONSIGNES_DEPART } from '../scripts/lib/consignes-depart.mjs';
import { tacheProposee, tacheEffective, classer } from '../src/js/consignes-outils.js';
import { titreMigre, titreDeDepart } from '../src/js/projets-depart-outils.js';
import { projetVide, ajouterRecherche } from '../src/js/projets-outils.js';
import { assemblerCroise } from '../src/js/depot-croise-outils.js';
import { blocCommentaires } from '../src/js/atelier-dossier-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const liste = CONSIGNES_DEPART.map((c) => ({ ...c, actif: true }));
const taches = classer(liste).taches;
const etat = (source, extra = {}) => ({ texte: 'x', epreuve: null, source, dossier: { reperes: [] }, consignes: { etat: 'pret', liste, choisi: false, tache: '', ajouts: [], ...extra } });
const R = new Set(['سلم', 'جرم', 'ظلل']);
const projet = (qs) => { let p = projetVide({ titre: '', uid: 'u', t: 1 }); qs.forEach((q, i) => { p = ajouterRecherche(p, { type: 'texte', q, titre: q, cle: `#/q/${q}`, nb: 1 }, i + 1).projet; }); return p; };

// ---------- 1. La tâche passe d'un projet à l'autre ----------
test('point 1 : changer de source ou de projet remet la tâche proposée (le choix à la main ne dure que pour une source)', () => {
  const e = etat({ type: 'recherches', depot: null, tacheProjet: 'choisir' }, { choisi: true, tache: 'verset' });
  assert.equal(tacheEffective(e), 'verset', 'le choix fait à la main reste tant que la source ne change pas');
  const d = src('src/js/atelier-dossier.js');
  assert.match(d, /export function reinitialiserChoix[\s\S]*?c\.choisi = false; c\.tache = ''; etat\.epreuve = null; etat\.dossier\.reperes = null;/);
  assert.match(src('src/js/atelier-sources.js'), /etat\.source\.ref = ref;\s*reinitialiserChoix\(contenu, etat\)/, 'toute nouvelle source (projet, article, note, page) repart de zéro');
  e.consignes.choisi = false; e.consignes.tache = '';
  assert.equal(tacheEffective(e), 'aucune', 'projet à tâche « choisir » : le membre doit choisir');
});

// ---------- 2. Mes commentaires suivent le projet en cours ----------
test('point 2 : le champ suit le projet en cours ; gardé avant tout changement ; jamais dans un autre projet ; propre à chaque compte', () => {
  const d = src('src/js/atelier-dossier.js'); const p = src('src/js/projets.js');
  assert.match(d, /export function suivreProjet/); assert.match(d, /suivreProjet\(etat\);\s*const d = etat\.dossier;/, 'à chaque dessin');
  assert.match(d, /document\.addEventListener\('projet-change'/); assert.match(d, /avantChangerProjet\(/);
  assert.match(d, /if \(d\.projetId\) noterCommentaires\(d\.projetId, d\.mesCommentaires\)/, 'écrit dans le projet que le champ montre, pas dans « le courant »');
  assert.match(d, /atelier:mes-commentaires:\$\{uidCourant\(\)\}/, 'hors projet : un texte par compte');
  assert.match(p, /if \(courant && courant\.id !== id\) prevenir\(\)/, 'entrer dans un autre projet');
  assert.match(p, /export function quitterProjet\(\) \{ if \(courant\) \{ prevenir\(\); sortir\(\); fermerAvis\(\); \} \}/, '« Travailler sans projet », « Vider »');
  assert.match(p, /prevenir\(\); courant = null;/, 'changement de compte');
  assert.match(p, /if \(courant\?\.id === id\) sortir\(\)/, 'un projet supprimé n\'est pas réécrit par le dernier texte tapé');
});

// ---------- 3. La liste dit la tâche envoyée ----------
test('point 3 : une seule fonction pour la liste et la consigne — la liste montre toujours la tâche envoyée', () => {
  const cas = [
    etat({ type: 'recherches', depot: { racine: 'سلم', etat: { mots: [] } } }),
    etat({ type: 'recherches', depot: { verset: '68:35', etat: { mots: [] } } }),
    etat({ type: 'recherches', depot: null, tacheProjet: 'etudier-mot', racineProjet: 'ظلل' }),
    etat({ type: 'recherches', depot: null, tacheProjet: 'choisir' }),
    etat({ type: 'texte', depot: null }),
  ];
  for (const e of cas) {
    const proposee = tacheProposee(e, taches); const envoyee = tacheEffective(e);
    assert.equal(envoyee === 'aucune' ? '' : envoyee, proposee, JSON.stringify(e.source));
  }
  assert.equal(tacheProposee(cas[0], taches), 'etudier', 'projet « Racine سلم » ouvert à neuf : « étudier par croisement », pas « Choisis… »');
  assert.equal(tacheProposee(cas[1], taches), 'verset');
  assert.equal(tacheProposee(cas[3], taches), '');
  assert.match(src('src/js/consignes.js'), /const conseillee = tacheProposee\(etat, taches\)/);
});

// ---------- 4. Contraste du message d'erreur ----------
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
test('point 4 : le message d\'erreur a un contraste d\'au moins 4,5 dans les deux thèmes, pour .erreur partout', () => {
  const css = src('src/css/app.css');
  assert.match(css, /:root \{ --msg-erreur: #b42318; \}/); assert.match(css, /:root\[data-theme='sombre'\] \{ --msg-erreur: #ff8a80; \}/);
  assert.match(css, /\.erreur \{ color: var\(--msg-erreur\); \}/);
  assert.doesNotMatch(css.split('\n').filter((l) => !/background/.test(l)).join('\n').replace(/--msg-erreur: #b42318/g, ''), /[^-]color: #b42318/, 'plus de rouge fixe pour du texte : il suit le thème (les fonds rouges avec texte blanc restent)');
  const fondSombre = /\[data-theme='sombre'\][^{]*\{[^}]*--fond: (#[0-9a-f]{6})/i.exec(css)?.[1] || '#15171a';
  assert.ok(contraste('#ff8a80', fondSombre) >= 4.5, `sombre : ${contraste('#ff8a80', fondSombre).toFixed(1)}`);
  assert.ok(contraste('#b42318', '#ffffff') >= 4.5 && contraste('#b42318', '#f7f4ee') >= 4.5, 'clair');
});

// ---------- 5. Textes ----------
test('point 5 : « note du membre », « Racine سلم », « Verset 1.1 » sans « croisé avec . », « venus des recherches du projet »', () => {
  assert.deepEqual(blocCommentaires('Ma note', 'du membre'), ['', '## Mes commentaires (note du membre pour toi)', 'Ma note']);
  assert.deepEqual(blocCommentaires('Ma note'), ['', '## Mes commentaires (note de l\'auteur pour toi)', 'Ma note']);
  const dc = src('src/js/depot-croise.js'); // (le module lit Firebase : vérifié dans le source)
  assert.match(dc, /titreCroisement = \(\{ racine, etat \}\) => `Racine \$\{racine\}\$\{etat\.mots\.length \? ` croisée avec/);
  assert.match(dc, /titreVerset = \(\{ ref, etat \}\) => `Verset \$\{ref\.replace\(':', '\.'\)\}\$\{etat\.mots\.length \? ` croisé avec/);
  const t = assemblerCroise({ date: 'x', racine: 'سلم', totalRacine: 3, mots: [], versets: [{ ref: '1:1', ar: 'ا' }, { ref: '1:2', ar: 'ب' }], nbAutres: 1, mesCommentaires: 'Note', code: 'AAA-0000', preuves: [], incomplets: [] });
  assert.match(t, /note du membre pour toi/); assert.doesNotMatch(t, /note de du membre|croisée avec \.|venus des autres recherches/);
  assert.match(t, /venus? des recherches du projet/);
  assert.doesNotMatch(src('src/js/depot-croise-outils.js'), /des autres recherches du projet/);
});

// ---------- 6. Anciens titres ----------
test('point 6 : « Recherche « 1:1 » » et « Recherche « سلم جرم » » prennent le titre lisible, sauf si le membre les a renommés', () => {
  const a = projet(['1:1']); a.titre = 'Recherche « 1:1 »';
  assert.equal(titreMigre(a, R), 'Verset 1.1');
  const b = projet(['سلم جرم']); b.titre = 'Recherche « سلم جرم »';
  assert.equal(titreMigre(b, R), 'Racines سلم et جرم');
  const c = projet(['1:1']); c.titre = 'Ma Fatiha';
  assert.equal(titreMigre(c, R), '', 'renommé : inchangé');
  const d = projet(['1:1']); d.titre = 'Verset 1.1';
  assert.equal(titreMigre(d, R), '', 'déjà lisible');
  assert.equal(titreMigre(projetVide({ titre: 'Recherche « x »' }), R), '', 'sans recherche : rien');
  assert.match(src('src/js/projets.js'), /function migrerTitres[\s\S]*?titreMigre\(projet, connues\)/);
});

// ---------- 7. Pas de bruit ----------
test('point 7 : un contrôle qui arrête la copie ne laisse aucune erreur dans la console', () => {
  const d = src('src/js/atelier-dossier.js');
  assert.match(d, /texte\.catch\(\(\) => \{\}\); blob\.catch\(\(\) => \{\}\)/);
  assert.match(d, /new ClipboardItem\(\{ 'text\/plain': blob \}\)/);
});
