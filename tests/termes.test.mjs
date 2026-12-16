// Tests du menu des termes (commandes selon le terme) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commandesTerme, versArabeRecherche, SELECTION_MAX } from '../src/js/termes-outils.js';

const acts = (t, o) => commandesTerme(t, o).map((c) => c.act);

test('mot d\'un verset : écouter, rechercher, fiche, racine, enregistrer (membre), copier', () => {
  assert.deepEqual(acts('بِسْمِ', { ref: '1:1:0', membre: true }), ['copier', 'chercher', 'racine', 'ecouter', 'fiche', 'enregistrer']);
  assert.deepEqual(acts('بِسْمِ', { ref: '1:1:0' }), ['copier', 'chercher', 'racine', 'ecouter', 'fiche'], 'visiteur : pas d\'enregistrement');
  assert.deepEqual(acts('بِسْمِ'), ['copier', 'chercher', 'ecouter'], 'mot hors verset : ni fiche ni racine');
  assert.equal(commandesTerme('بِسْمِ', { ref: '1:1:0' }).find((c) => c.act === 'racine').libelle, '🔍 Racine', 'racine pas encore lue : libellé de repli');
  assert.equal(commandesTerme('بِسْمِ', { ref: '1:1:0', racine: 'سمو' }).find((c) => c.act === 'racine').libelle, '🔍 سمو');
  assert.equal(commandesTerme('Le choix est donc simple').find((c) => c.act === 'chercher').libelle, '🔍 Le choix est…', 'expression tronquée à 12 caractères');
});

test('syllabe arabe : fiche du son ; plusieurs mots : rechercher ces mots', () => {
  assert.deepEqual(acts('بَ', { membre: true }), ['copier', 'ecouter', 'son', 'enregistrer']);
  assert.equal(commandesTerme('بِسْمِ ٱللَّهِ').find((c) => c.act === 'chercher').libelle, '🔍 بِسْمِ ٱللَّ…', 'loupe + expression tronquée');
});

test('latin : rechercher, et chercher en arabe sans les voyelles', () => {
  assert.deepEqual(acts('kitab'), ['copier', 'chercher', 'ecouter', 'chercher-ar']);
  assert.equal(versArabeRecherche('kitab'), 'كتب');
  assert.equal(versArabeRecherche('rahma'), 'رحم');
  assert.match(commandesTerme('kitab').find((c) => c.act === 'chercher-ar').libelle, /كتب/);
  assert.deepEqual(commandesTerme('  '), []);
});

test("long passage : jusqu'à 500 caractères, Écouter, Rechercher ces mots, Copier ; au-delà, pas de menu", () => {
  const long = 'إِنَّا هَدَيْنَـٰهُ ٱلسَّبِيلَ إِمَّا شَاكِرًا وَإِمَّا كَفُورًا';
  assert.ok([...long].length > 40);
  assert.deepEqual(acts(long, { membre: true }), ['copier', 'chercher', 'ecouter']);
  assert.deepEqual(acts("Le choix est donc simple : montrer ce que l'on a reçu, ou le couvrir.", { membre: true }), ['copier', 'chercher', 'ecouter']);
  assert.ok(acts('x'.repeat(40), { membre: true }).includes('enregistrer'), '40 caractères : menu complet');
  assert.deepEqual(acts('mot '.repeat(125).trim()), ['copier', 'chercher', 'ecouter'], '499 caractères');
  assert.deepEqual(acts('x'.repeat(SELECTION_MAX)), ['copier', 'chercher', 'ecouter'], '500 caractères');
  assert.deepEqual(acts('x'.repeat(SELECTION_MAX + 1)), [], '501 caractères : pas de menu');
});
