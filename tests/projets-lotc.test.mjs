// Lot C des types de projet : résultat d'un projet Mot ou Verset, avancement d'un livre, éléments joints et projet Contenu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normaliserProjet, fusionnerProjets } from '../src/js/projets-outils.js';
import { devientResultat, phraseAvancement } from '../src/js/projets-resultat-outils.js';
import { elementsJoints, elementsDuDossier, joindreElement, retirerElement, cocherElement, blocElements, insererBloc, ELEMENTS_MAX, BLOC_MAX, normaliserContenu } from '../src/js/projets-elements-outils.js';
import { choixTypeHtml } from '../src/js/projets-types.js';
import { signatureDossier } from '../src/js/atelier-dossier-outils.js';

const p = (x) => normaliserProjet({ auteurUid: 'u', titre: 'T', ...x });
const verset = p({ type: 'verset', question: { type: 'verset', ref: '2:5' } });
const mot = p({ type: 'mot', question: { type: 'racine', racine: 'سلم' } });

test('Verset : seule l’interprétation de son verset devient le résultat', () => {
  assert.equal(devientResultat(verset, { genre: 'interpretation', cle: '2:5' }), true);
  assert.equal(devientResultat(verset, { genre: 'interpretation', cle: '2:6' }), false);
  assert.equal(devientResultat(verset, { genre: 'lexique', cle: 'سلم' }), false);
});
test('Mot : l’interprétation au lexique de sa racine, voyelles ignorées', () => {
  assert.equal(devientResultat(mot, { genre: 'lexique', cle: 'سَلَم' }), true);
  assert.equal(devientResultat(mot, { genre: 'lexique', cle: 'كتب' }), false);
  assert.equal(devientResultat(mot, { genre: 'interpretation', cle: '2:5' }), false);
});
test('Un projet, un résultat : jamais remplacé ; une exploration n’en reçoit pas', () => {
  assert.equal(devientResultat({ ...verset, resultat: { genre: 'interpretation', id: 'x' } }, { genre: 'interpretation', cle: '2:5' }), false);
  assert.equal(devientResultat(p({ type: 'exploration' }), { genre: 'interpretation', cle: '2:5' }), false);
});
test('Avancement d’un livre : d’après les statuts des chapitres', () => {
  assert.equal(phraseAvancement({ brut: 2, revision: 1, valide: 3 }), '3 / 6 chapitres validés · 1 en révision · 2 bruts');
  assert.equal(phraseAvancement({}), 'Aucun chapitre.');
});
test('Éléments joints : une note privée n’est pas dans le dossier tant qu’on ne la coche pas', () => {
  let x = joindreElement(p({}), { g: 'note', r: 'n1', n: 'Privée', prive: true }, 1).projet;
  x = joindreElement(x, { g: 'article', r: 'a1', n: 'Article' }, 2).projet;
  assert.equal(elementsJoints(x).length, 2);
  assert.deepEqual(elementsDuDossier(x).map((e) => e.r), ['a1']);
  assert.deepEqual(elementsDuDossier(cocherElement(x, 'note:n1', true, 3)).map((e) => e.r), ['n1', 'a1']);
});
test('Éléments joints : un retrait suit d’un appareil à l’autre ; la limite est tenue', () => {
  const avec = joindreElement(p({}), { g: 'lexique', r: 'سلم', n: 'سلم' }, 1).projet;
  const sans = retirerElement(avec, 'lexique:سلم', 2);
  assert.equal(elementsJoints(fusionnerProjets(avec, sans)).length, 0);
  assert.equal(elementsJoints(fusionnerProjets(sans, avec)).length, 0);
  assert.equal(elementsJoints(normaliserProjet(avec)).length, 1);
  let plein = p({}); for (let i = 0; i < ELEMENTS_MAX; i++) plein = joindreElement(plein, { g: 'article', r: `a${i}`, n: 'x' }, i).projet;
  assert.equal(joindreElement(plein, { g: 'article', r: 'de-trop', n: 'x' }).plein, true);
});
test('Contenu : format et script gardés, le plus récent l’emporte ; le carrousel n’est pas encore un format', () => {
  const a = p({ type: 'contenu', contenu: { format: 'audio', script: 'ancien', t: 1 } });
  const b = p({ type: 'contenu', contenu: { format: 'video', script: 'neuf', t: 2 } });
  assert.equal(fusionnerProjets(a, b).contenu.script, 'neuf');
  assert.equal(fusionnerProjets(b, a).contenu.script, 'neuf');
  assert.equal(normaliserContenu({ format: 'carrousel' }).format, '');
  assert.equal('contenu' in p({}), false);
});
test('Dossier : le bloc des éléments est borné et posé avant la fin', () => {
  assert.equal(blocElements([]), '');
  const long = blocElements(Array.from({ length: 10 }, (_, i) => ({ g: 'note', n: `n${i}`, texte: 'x'.repeat(5000) })));
  assert.ok(long.length < BLOC_MAX + 1500);
  const d = insererBloc('A\n\nPREUVES DEMANDÉES : aucune.\nFIN DU DOSSIER. Code : X', 'BLOC');
  assert.ok(d.indexOf('BLOC') < d.indexOf('PREUVES') && d.endsWith('Code : X'));
  const etat = { texte: '', source: {}, dossier: { joints: 'note:n1' } };
  assert.notEqual(signatureDossier(etat, ''), signatureDossier({ ...etat, dossier: { joints: '' } }, ''));
});
test('Livre et Contenu : offerts seulement à qui peut publier', () => {
  assert.equal(/value="(livre|contenu)"/.test(choixTypeHtml()), false);
  assert.equal(choixTypeHtml('livre', { article: true }).match(/type="radio"/g).length, 6);
});
