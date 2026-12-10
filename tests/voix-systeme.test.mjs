// Voix de l'appareil dans la fenêtre de lecture (src/js/voix-systeme.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { texteADire, morceaux, estVoix, adresseVoix } from '../src/js/voix-systeme.js';

const verset = (s, v) => JSON.parse(readFileSync(`donnees/texte/${String(s).padStart(3, '0')}.json`, 'utf8')).versets.find((x) => x.v === v).ar;

test('texte à dire : écriture courante, signes du Coran retirés', () => {
  assert.equal(texteADire('ٱلْكِتَٰبُ لَا رَيْبَ فِى عَلَىٰ ٱلْحَىُّ'), 'الْكِتَابُ لَا رَيْبَ فِي عَلَى الْحَيُّ');
  assert.match(texteADire(verset(2, 255)).replace(/[\u064b-\u0652]/g, ''), /^الله لا إلاه إلا هو الحي القيوم/);
  for (const [s, n] of [[2, 286], [112, 4], [36, 83]]) for (let v = 1; v <= n; v++) assert.doesNotMatch(texteADire(verset(s, v)), /[ٱـٰۖ-ۭٓ]/, `${s}:${v}`);
});
test('lettres isolées : dites par leur nom, en tête de sourate seulement', () => {
  for (const [s, n] of [[2, 3], [19, 5], [20, 2], [36, 2], [50, 1], [68, 1]]) assert.ok(texteADire(verset(s, 1)).split(' ').length >= n, `${s}:1 ${texteADire(verset(s, 1))}`);
  assert.match(texteADire(verset(2, 1)), /^أَلِفْ لَامْ مِيمْ$/);
  assert.match(texteADire(verset(112, 1)), /^قُلْ هُوَ/);
});
test('longs versets : morceaux équilibrés, rien de perdu', () => {
  const t = texteADire(verset(2, 282));
  const m = morceaux(t);
  assert.equal(m.join(' '), t);
  assert.ok(m.every((x) => x.split(' ').length <= 18) && m.length > 5);
  assert.deepEqual(morceaux('a b'), ['a b']);
  assert.ok(estVoix(adresseVoix(2, 255)) && !estVoix('https://x'));
});
