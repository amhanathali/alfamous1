// Références de versets : série (recherche) et repérage (Atelier d'interprétation), avec les vraies données.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireSerie, resoudreSerie, reperer, texteRef } from '../src/js/references.js';
import { analyserRequete } from '../src/js/recherche.js';

const SOURATES = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url), 'utf8'));
const RACINES = new Set(Object.keys(JSON.parse(readFileSync(new URL('../donnees/racines.json', import.meta.url), 'utf8'))));
const cles = (refs) => refs.map(texteRef);

test('série : espace, « + » et les deux mélangés, les trois écritures d\'un verset et les plages', () => {
  const attendu = ['2.87', '5.46', '57.27', '1.2-5', '3.14'];
  assert.deepEqual(cles(lireSerie('2.87 5.46 57.27 1.2-5 3:14')), attendu);
  assert.deepEqual(cles(lireSerie('2.87+5.46+57.27+1.2-5+3:14')), attendu);
  assert.deepEqual(cles(lireSerie('2:87 + 5,46   57.27 +1,2-5 3.14')), attendu);
  assert.deepEqual(cles(lireSerie('  2 : 87  5 . 46 ')), ['2.87', '5.46'], 'espaces autour de « : » et du point, comme aujourd\'hui');
  assert.deepEqual(lireSerie('1.2 - 5 3.14')[0], { s: 1, de: 2, a: 5 }, 'espaces autour du tiret');
});

test('série : refusée (null, recherche normale) pour un mot, un « ; », une virgule séparatrice, une seule référence', () => {
  for (const q of ['2.87; 5.46', '2.87, 5.46', '2.87 sabr', 'sabr 2.87 5.46', '2.87', '2:255-257', '2.87 +', '+ 2.87 5.46', '2.87 5', '2.87 5.46 x', '2.1000 5.46', '1 2', '', '   ']) {
    assert.equal(lireSerie(q), null, `« ${q} » n'est pas une série`);
  }
});

test('résolution : ordre saisi, sans doublon, plages dépliées, références inexistantes nommées', () => {
  const r = resoudreSerie(lireSerie('3.2-5 2.87 3.3 2.87 5.46'), SOURATES);
  assert.deepEqual(r.versets.map((x) => `${x.s}:${x.v}`), ['3:2', '3:3', '3:4', '3:5', '2:87', '5:46']);
  assert.deepEqual(r.manquants, []);
  const m = resoudreSerie(lireSerie('2.87 2.300 115.1 1.6-9 5.46 3.5-2'), SOURATES);
  assert.deepEqual(m.versets.map((x) => `${x.s}:${x.v}`), ['2:87', '1:6', '1:7', '5:46']);
  assert.deepEqual(m.manquants, ['2.300', '115.1', '1.8-9', '3.5-2'], 'jamais d\'omission en silence');
  assert.equal(resoudreSerie(lireSerie('2.87 5.46 57.27 1.2-5 3:14'), SOURATES).versets.length, 8, '1 + 1 + 1 + 4 + 1 versets, dans l\'ordre');
});

test('recherche : la série est reconnue ; 36, p 50, r:, m: et les recherches de mots ne changent pas', () => {
  assert.equal(analyserRequete('2.87 5.46 1.2-5 3:14').type, 'serie');
  assert.equal(analyserRequete('2.87+5.46').type, 'serie');
  assert.deepEqual(analyserRequete('36'), { type: 'sourate', sourate: 36 });
  assert.deepEqual(analyserRequete('p 50'), { type: 'page', page: 50 });
  assert.deepEqual(analyserRequete('2,255'), { type: 'versets', sourate: 2, de: 255, a: 255 });
  assert.deepEqual(analyserRequete('2:255-257'), { type: 'versets', sourate: 2, de: 255, a: 257 });
  assert.equal(analyserRequete('r:رحم غفر').type, 'racines');
  assert.equal(analyserRequete('m:رحم').type, 'mots');
  assert.deepEqual(analyserRequete('sabr'), { type: 'mots', termes: ['sabr'], langue: 'latin' });
  assert.equal(analyserRequete('2.87; 5.46').type, 'mots');
  assert.equal(analyserRequete('2.87 sabr').type, 'mots');
  assert.equal(analyserRequete('رحمن رحيم').type, 'mots');
});

const types = (l) => l.map((x) => `${x.type}:${x.cle}${x.ok ? '' : '!'}`);

test('repérage : références simples, plages, point ou deux-points ; « 3.2-5 » donne quatre versets', () => {
  const r = reperer('Voir 3.14, puis 39:17-18 et 3 : 2-5. Aussi 2.255.', { sourates: SOURATES });
  assert.deepEqual(types(r), ['verset:3.14', 'verset:39.17-18', 'verset:3.2-5', 'verset:2.255']);
  assert.deepEqual(r[2].refs, ['3:2', '3:3', '3:4', '3:5']);
  assert.deepEqual(r[1].refs, ['39:17', '39:18']);
});

test('repérage : « 3.14 % », les dates, les versions et les virgules décimales ne sont pas des versets', () => {
  const r = reperer('Le taux de 3.14 % n\'est pas un verset. Le 10.11.2024, version 1.2.3, prix 3,14 €, 5.2 °C, 2,255 fois.', { sourates: SOURATES });
  assert.deepEqual(types(r), []);
  assert.deepEqual(types(reperer('3.14', { sourates: SOURATES })), ['verset:3.14']);
});

test('repérage : une référence inexistante reste visible, marquée refusée', () => {
  const r = reperer('2.300 et 115.1 et 3.5-2 et 2.286 et 2.285', { sourates: SOURATES });
  assert.deepEqual(types(r), ['verset:2.300!', 'verset:115.1!', 'verset:3.5-2!', 'verset:2.286', 'verset:2.285']);
});

test('repérage : racines connues, mots, mots-clés #, sans doublon, dans l\'ordre du texte', () => {
  const r = reperer('Étudier عبد et حرر puis 39.17-18, #sabr, #صبر, عَبْدٌ, زززز, عبد encore.', { sourates: SOURATES, racines: RACINES });
  assert.deepEqual(types(r), ['racine:عبد', 'racine:حرر', 'verset:39.17-18', 'mot-cle:#sabr', 'mot-cle:#صبر', 'mot:عَبْدٌ', 'mot:زززز']);
  assert.equal(reperer('عبد', { sourates: SOURATES })[0].type, 'mot', 'sans la liste des racines : un mot');
});

test('repérage : une saisie qui commence par de l\'arabe garde ses références lisibles (clé en chiffres latins)', () => {
  const r = reperer('عبد 39.17-18', { sourates: SOURATES, racines: RACINES });
  assert.equal(r[1].cle, '39.17-18');
});
