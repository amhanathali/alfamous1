// Dictée dans les champs d'écriture : texte ajouté au bout du champ (src/js/dictee-champ.js, 20 déc. 2026). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { ajouterDicte, estIosInstallee, messageDicteeCoupee } from '../src/js/dictee-outils.js';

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

test('iPhone ou iPad dans l\'app installée : détecté ; Safari ordinaire, ordinateur : non', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
  const ipadBureau = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15';
  assert.equal(estIosInstallee(iphone, true), true);
  assert.equal(estIosInstallee(iphone, false), false);
  assert.equal(estIosInstallee(ipadBureau, true, 5), true); // iPadOS se présente comme un Mac, mais tactile
  assert.equal(estIosInstallee(ipadBureau, true, 0), false);
  assert.equal(estIosInstallee('Mozilla/5.0 (Windows NT 10.0) Chrome/120', true), false);
});
test('message de dictée coupée : dit quoi faire', () => {
  assert.match(messageDicteeCoupee(true), /Safari/);
  assert.match(messageDicteeCoupee(true), /clavier/);
  assert.match(messageDicteeCoupee(false), /micro/);
});
