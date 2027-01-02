// « Racine ou mot, terme par terme » (1er janv. 2027).
import test from 'node:test';
import assert from 'node:assert/strict';
import { analyserRequete, chercherMixte } from '../src/js/recherche.js';
import { analyserCroisee } from '../src/js/recherche-croisee-outils.js';
import { cleRecherche, requeteDeCle } from '../src/js/clics-outils.js';
import { genreDeRequete, empreinteDeRequete } from '../src/js/projets-depart-outils.js';
import { secombine } from '../src/js/suggestions-outils.js';

const R = new Set(['قول', 'رحم', 'سلم']);
const mixte = { type: 'mixte', termes: ['قول', 'موسى'], parRacine: [true, false], langue: 'ar' };

test('chaque terme est jugé à part', () => {
  assert.deepEqual(analyserRequete('قول موسى', R), mixte);
  assert.deepEqual(analyserRequete('قول + موسى', R), mixte);
  assert.equal(analyserRequete('قول رحم', R).type, 'racines');
  assert.equal(analyserRequete('موسى هارون', R).type, 'mots');
});
test('voyelles, shadda, « mots entiers » et préfixes', () => {
  assert.deepEqual(analyserRequete('قَول رحم', R).parRacine, [false, true]);
  assert.equal(analyserRequete('قَالَ موسى', R).type, 'mots');
  assert.equal(analyserRequete('رحّم', R).type, 'mots');
  assert.equal(analyserRequete('قول موسى', R, { motsSeulement: true }).type, 'mots');
  assert.equal(analyserRequete('m:قول موسى', R).type, 'mots');
  assert.equal(analyserRequete('r:قول رحم', R).type, 'racines');
  assert.equal(analyserRequete('قول موسى').type, 'mots'); // sans la liste des racines
  assert.equal(analyserRequete('قول Ibrahim', R).type, 'mots'); // latin et arabe mêlés : comme avant
});

const texte = new Map([[1, { versets: [
  { v: 1, ar: 'قَالَ مُوسَىٰ لِقَوْمِهِۦ', racines: ['قول', '', 'قوم'] },
  { v: 2, ar: 'قَالَ رَبُّكَ', racines: ['قول', 'ربب'] },
  { v: 3, ar: 'مُوسَىٰ ٱلْكِتَـٰبَ', racines: ['', 'كتب'] },
  { v: 4, ar: 'مُوسَىٰ ثُمَّ قَالَ', racines: ['', '', 'قول'] },
] }]]);
const vus = (l) => l.map((x) => x.v);

test('le verset contient tous les termes ; les deux sont surlignés', () => {
  const r = chercherMixte(texte, ['قول', 'موسى'], [true, false]);
  assert.deepEqual(vus(r), [1, 4]);
  assert.deepEqual(r[0].positions, [0, 1]);
});
test('mots qui se suivent : sur l’ensemble des termes, dans les deux ordres', () => {
  assert.deepEqual(vus(chercherMixte(texte, ['قول', 'موسى'], [true, false], { contigus: true })), [1]);
});
test('mots qui se suivent : un mot qui convient aux deux termes ne prend pas la place de l’autre', () => {
  const t = new Map([[1, { versets: [{ v: 1, ar: 'قَالَ قَوْلًا', racines: ['قول', 'قول'] }] }]]);
  assert.deepEqual(vus(chercherMixte(t, ['قول', 'قال'], [true, false], { contigus: true })), [1]);
  assert.deepEqual(vus(chercherMixte(t, ['قال', 'قول'], [false, true], { contigus: true })), [1]);
});

test('un « m: » au milieu garde son terme comme mot, y compris à la relance', () => {
  const a = analyserRequete('قول m:رحم', R);
  assert.deepEqual(a.parRacine, [true, null]);
  assert.equal(analyserRequete('موسى m:رحم', R).type, 'mots');
  for (const q of ['قول m:رحم', 'قول سلم m:رحم موسى']) {
    const r = analyserRequete(q, R);
    const b = analyserRequete(requeteDeCle(cleRecherche(r)), R);
    assert.deepEqual([...b.termes].sort(), [...r.termes].sort(), q);
    assert.equal(b.type, 'mixte', q);
    assert.equal(b.parRacine[b.termes.indexOf('رحم')], null, q);
  }
});

test('références, compteur, projets et récentes', () => {
  assert.equal(analyserCroisee('36 قول موسى', R).analyse.type, 'mixte');
  const cle = cleRecherche(mixte);
  assert.equal(cle, 'recherche:قول موسى');
  assert.deepEqual(analyserRequete(requeteDeCle(cle), R), mixte);
  assert.equal(genreDeRequete('قول موسى', R).genre, 'expression');
  assert.equal(empreinteDeRequete('قول موسى', R), empreinteDeRequete('m:قول موسى', R)); // comme avant : même recherche gardée
  assert.ok(secombine('r:رحم', 'موسى r:رحم', R));
  assert.ok(secombine('m:هارون', 'قول m:هارون', R));
  assert.ok(secombine('m:رحم', 'موسى m:رحم', R));
  assert.ok(secombine('قول موسى', 'سلم قول موسى', R));
});
