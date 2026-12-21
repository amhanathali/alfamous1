// Dictée dans les champs d'écriture : texte ajouté au bout du champ (src/js/dictee-champ.js, 20 déc. 2026). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { ajouterDicte } from '../src/js/dictee-outils.js';

test('champ vide : la phrase suivie d\'une espace', () => {
  assert.deepEqual(ajouterDicte('', '  Bonjour  '), { texte: 'Bonjour ', tronque: false });
});
test('texte déjà écrit : une seule espace de séparation', () => {
  assert.deepEqual(ajouterDicte('Très belle étude.  ', 'Merci'), { texte: 'Très belle étude. Merci ', tronque: false });
});
test('phrase vide : rien', () => {
  assert.equal(ajouterDicte('abc', '   '), null);
  assert.equal(ajouterDicte('abc', undefined), null);
});
test('maxlength : coupé et signalé ; plus de place : rien', () => {
  assert.deepEqual(ajouterDicte('abc', 'defghi', 8), { texte: 'abc defg', tronque: true });
  assert.equal(ajouterDicte('abcdefgh', 'x', 8), null);
  assert.deepEqual(ajouterDicte('abc', 'de', 0), { texte: 'abc de ', tronque: false });
});
