// Types de projet et 10 projets actifs (lot A, 29 déc. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITES, TYPES_PROJET, normaliserProjet, fusionnerProjets, decisionSynchro, vuePage } from '../src/js/projets-outils.js';
import { typeDe, typeDeduit, libelleType, choixTypeHtml, TYPES_OFFERTS } from '../src/js/projets-types.js';
import { tacheAffichee, tacheDeProjet } from '../src/js/projets-depart-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const P = (extra) => normaliserProjet({ auteurUid: 'u', titre: 't', ...extra });

test('ancien projet : type déduit à la lecture (verset, racine, mot seul, expression ; sinon Exploration), rien n’est écrit', () => {
  assert.equal(typeDe(P({ question: { type: 'verset', texte: 'x', ref: '2:5' } })), 'verset');
  assert.equal(typeDe(P({ question: { type: 'racine', texte: 'x', racine: 'سلم' } })), 'mot');
  for (const q of ['r:سلم', 'm:مسلمين']) assert.equal(typeDeduit(P({ recherches: [{ type: 'texte', q, cle: q }] })), 'mot', q);
  assert.equal(typeDeduit(P({})), 'exploration');
  assert.equal(typeDeduit({ titre: 'sans rien' }), 'exploration');
  assert.equal('type' in P({}), false, 'aucun champ ajouté');
});
test('type : liste fermée ; inconnu écarté ; gardé à la normalisation et à la fusion (le plus récent l’emporte)', () => {
  assert.deepEqual(TYPES_OFFERTS, ['exploration', 'mot', 'verset']);
  for (const t of TYPES_OFFERTS) assert.ok(TYPES_PROJET.includes(t));
  assert.equal('type' in P({ type: 'poeme' }), false);
  assert.equal(P({ type: 'mot', origine: 'abc', resultat: { genre: 'verset', id: 'x' } }).type, 'mot');
  assert.equal(fusionnerProjets(P({ type: 'mot', metaT: 20 }), P({ type: 'verset', metaT: 10 })).type, 'mot');
  assert.equal(fusionnerProjets(P({ metaT: 20 }), P({ type: 'verset', metaT: 10 })).type, 'verset', 'jamais effacé par une copie sans type');
  assert.equal(libelleType(P({ type: 'verset' })), 'Verset');
  assert.equal((choixTypeHtml().match(/type="radio"/g) || []).length, 3); assert.match(choixTypeHtml(), /value="exploration" checked/);
});
test('le type propose la tâche de l’IA', () => {
  assert.equal(tacheAffichee(P({ type: 'verset' })).id, 'verset');
  assert.equal(tacheAffichee(P({ type: 'mot' })).id, 'etudier-mot');
  assert.equal(tacheDeProjet(P({ type: 'mot' })).tache, 'etudier-mot');
  assert.equal(tacheDeProjet(P({ type: 'verset' })).tache, 'verset');
});
test('10 projets actifs ; un projet absent des actifs mais archivé ailleurs n’est pas « supprimé »', () => {
  assert.equal(LIMITES.projets, 10);
  assert.equal(decisionSynchro({ distant: null, envoye: true, archive: { titre: 'x' } }), 'archive-ailleurs');
  assert.equal(decisionSynchro({ distant: null, envoye: true, archive: null }), 'supprime-ailleurs');
  const s = src('src/js/projets.js');
  assert.match(s, /const archive = await lireArchive\(id\)/, 'la liste relit l’archive avant d’effacer la copie');
  assert.ok(s.indexOf('const archive = await lireArchive(id)') < s.indexOf('else oublierLocal(id);'));
  assert.match(s, /where\('auteurUid', '==', uid\), F\.orderBy\('archiveLe', 'desc'\)/);
  assert.match(s, /F\.limit\(PAGE_ARCHIVES\)/); assert.match(s, /PAGE_ARCHIVES = 20/);
  assert.match(src('src/js/projets-archives.js'), /Tu as déjà \$\{LIMITES\.projets\} projets actifs\. Archive ou supprime un projet pour en commencer un autre\./);
  assert.match(src('functions/suppression.js'), /\['projets', 'projetsArchives'\]/, 'compte supprimé : ses projets partent');
  assert.ok(JSON.parse(src('firestore.indexes.json')).indexes.some((i) => i.collectionGroup === 'projetsArchives'), 'index de la page des archives');
});

// ---------- Essai d'usage de la PR 216 (claude.ai, 29 déc. 2026) ----------
test('page d’un projet : chaque bloc à ampoule est un « proj-carte » (sinon l’ampoule flotte loin de son titre)', () => {
  const page = src('src/js/projet-page.js');
  const titres = page.match(/<div class="carte [^"]*"><h2>[^\n]*?ampouleTitre\(/g) || [];
  assert.ok(titres.length >= 6, 'les blocs sont trouvés');
  for (const t of titres) assert.match(t, /class="carte proj-carte/, t.slice(0, 70));
  assert.match(page, /class="carte proj-carte"><h2>Versets gardés \(\$\{g\.length\}\)/);
});
test('page d’un projet : elle montre le projet de son adresse, pas le projet en cours', () => {
  assert.equal(vuePage({ id: 'a', courantId: 'a' }), 'courant');
  assert.equal(vuePage({ id: 'a', courantId: 'b', actif: true }), 'autre', 'un autre projet choisi dans la barre');
  assert.equal(vuePage({ id: 'a', courantId: null, actif: true }), 'autre', '« Aucun projet »');
  assert.equal(vuePage({ id: 'a', courantId: null, archive: true }), 'archive');
  assert.equal(vuePage({ id: 'a', courantId: null, actif: true, avant: 'archive' }), 'entrer', 'remis en actif depuis sa page');
  assert.equal(vuePage({ id: 'a', courantId: 'b' }), 'introuvable');
  const page = src('src/js/projet-page.js');
  assert.match(page, /vuePage\(\{ id, courantId: cour\?\.id/); assert.doesNotMatch(page, /Tu travailles sans projet\./);
});
test('fenêtres des projets : le titre n’est pas en flex (l’espace avant un mot arabe reste) ; la liste est haute', () => {
  const css = src('src/css/selection.css');
  assert.doesNotMatch(css.match(/\.proj-rang-nom \{[^}]*\}/)[0], /flex/);
  assert.match(css, /\.proj-liste\[data-limite\], \.proj-liste\[data-archives\] \{ max-height/);
  assert.match(choixTypeHtml('mot', { sansLegende: true }), /<legend class="cache-visuel">Type</);
});
