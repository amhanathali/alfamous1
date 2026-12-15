// Recherche en trois positions (lot J, étape 2) : interprétations et traductions, ordre des interprétations.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chercherDansTextes, reunirTraductions, ordonnerInterpretations, modeValide } from '../src/js/recherche-textes.js';

const textes = new Map([
  ['2:255', [{ id: 'a', texte: 'Dieu, nul dieu sinon Lui, le Vivant' }, { id: 'b', texte: 'Allah : pas de divinité à part Lui' }]],
  ['112:1', [{ id: 'a', texte: 'Proclame : Il est le Dieu Unique.' }]],
  ['1:1', [{ id: 'c', texte: 'Au nom de Dieu, le Tout Miséricordieux' }]],
]);

test('latin : sans majuscules ni accents, dans l\'ordre du texte, avec les positions', () => {
  const r = chercherDansTextes(textes, ['dieu']);
  assert.deepEqual(r.map((x) => `${x.s}:${x.v}`), ['1:1', '2:255', '112:1']);
  assert.deepEqual(r[1].trouves, [{ id: 'a', positions: [0, 2] }]);
  assert.deepEqual(chercherDansTextes(textes, ['miséricordieux'])[0].trouves[0].positions, [6]);
});

test('mot entier et mots qui se suivent', () => {
  assert.equal(chercherDansTextes(textes, ['dieu'], { motEntier: true }).length, 3); // ponctuation ignorée : « Dieu, » = dieu
  assert.equal(chercherDansTextes(textes, ['die'], { motEntier: true }).length, 0);
  assert.equal(chercherDansTextes(textes, ['dieu', 'unique'], { contigus: true }).length, 1);
  assert.equal(chercherDansTextes(textes, ['proclame', 'unique'], { contigus: true }).length, 0);
});

test('arabe dans un texte de membre', () => {
  const t = new Map([['3:7', [{ id: 'x', texte: 'Le mot الكِتَاب ici' }]]]);
  assert.equal(chercherDansTextes(t, ['كتاب']).length, 1);
});

test('rien à chercher, ou pas de textes', () => {
  assert.deepEqual(chercherDansTextes(textes, ['']), []);
  assert.deepEqual(chercherDansTextes(null, ['dieu']), []);
});

test('traductions réunies par verset', () => {
  const r = reunirTraductions([{ id: 'fr.h', carte: new Map([['1:1', 'Au nom'], ['1:2', '']]) }, { id: 'en.s', carte: new Map([['1:1', 'In the name']]) }]);
  assert.deepEqual(r.get('1:1'), [{ id: 'fr.h', texte: 'Au nom' }, { id: 'en.s', texte: 'In the name' }]);
  assert.ok(!r.has('1:2'));
});

test('interprétations : la mienne d\'abord, puis la plus récente ; masquées exclues', () => {
  const l = [
    { auteurUid: 'u1', texte: 'ancienne', creeLe: 1000 },
    { auteurUid: 'moi', texte: 'mienne', creeLe: 500 },
    { auteurUid: 'u2', texte: 'récente', creeLe: 900, modifieLe: 3000 },
    { auteurUid: 'u3', texte: '', masque: { par: 'm' }, creeLe: 5000 },
  ];
  assert.deepEqual(ordonnerInterpretations(l, 'moi').map((c) => c.texte), ['mienne', 'récente', 'ancienne']);
  assert.deepEqual(ordonnerInterpretations(l, null).map((c) => c.texte), ['récente', 'ancienne', 'mienne']);
});

test('mode inconnu → Le Coran', () => {
  assert.equal(modeValide('traductions'), 'interpretations');
  assert.equal(modeValide('interpretations'), 'interpretations');
  assert.equal(modeValide('lexique'), 'lexique');
  assert.equal(modeValide('x'), 'coran');
});

test('interprétations en arabe : mêmes règles que « m: » (lettres faibles absentes ignorées, mot entier)', () => {
  const textes = new Map([['112:1', [{ id: 'a', texte: 'قل هو الله أحد' }]], ['2:1', [{ id: 'b', texte: 'أحدكم هنا' }]]]);
  assert.deepEqual(chercherDansTextes(textes, ['أحد']).map((r) => r.s), [2, 112]);
  assert.deepEqual(chercherDansTextes(textes, ['أحد'], { motEntier: true }).map((r) => r.s), [112]);
  assert.deepEqual(chercherDansTextes(textes, ['الله', 'أحد'], { contigus: true }).map((r) => r.s), [112]);
});
