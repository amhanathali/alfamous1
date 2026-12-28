// Carte des thèmes : références séparées du reste de la saisie ; une réponse lente n'écrase pas la suivante (28 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { separerReferences } from '../src/js/themes-index.js';
import { resoudreTexte } from '../src/js/themes-resoudre.js';
import { creerOrdre } from '../src/js/themes-ordre.js';

test('références séparées du reste : verset, plage, sourate, avant ou après le mot', () => {
  assert.deepEqual(separerReferences('36 جرم'), { references: ['36'], reste: 'جرم' });
  assert.deepEqual(separerReferences('جرم 36'), { references: ['36'], reste: 'جرم' });
  assert.deepEqual(separerReferences('جرم + 11.84-95'), { references: ['11.84-95'], reste: 'جرم' });
  assert.deepEqual(separerReferences('11.84 - 95 جرم'), { references: ['11.84-95'], reste: 'جرم' });
  assert.deepEqual(separerReferences('2.87 5.46 جرم سلم'), { references: ['2.87', '5.46'], reste: 'جرم سلم' });
  assert.deepEqual(separerReferences('جرم'), { references: [], reste: 'جرم' });
  assert.deepEqual(separerReferences('p 50'), { references: [], reste: 'p 50' }, 'une page n\'est pas une référence');
  assert.deepEqual(separerReferences('r:جرم 36'), { references: ['36'], reste: 'r:جرم' });
});

// Un résolveur simulé : la sourate 36 a 83 versets ; جرم est dans 65 versets dont 36:59 (et 11:89, 2:1).
const jrm = ['36:59', '11:89', '2:1', ...Array.from({ length: 62 }, (_, i) => `7:${i + 1}`)];
const faux = async (q) => {
  if (q === '36') return { genre: 'sourate', refs: Array.from({ length: 83 }, (_, i) => `36:${i + 1}`) };
  if (q === '2.87') return { genre: 'verset', refs: ['2:87'] };
  if (q === '5.46') return { genre: 'verset', refs: ['5:46'] };
  if (q === 'جرم') return { genre: 'racine', refs: jrm };
  if (q === 'r:جرم') return { genre: 'racine', refs: jrm };
  if (q === 'inconnu') return { erreur: 'inconnu : racine inconnue.' };
  return { erreur: 'Je ne comprends pas cette recherche.' };
};

test('« 36 جرم » et « جرم 36 » donnent 36:59 seulement ; plusieurs références s\'additionnent puis se croisent', async () => {
  for (const q of ['36 جرم', 'جرم 36', 'جرم + 36']) assert.deepEqual((await resoudreTexte(q, faux)).refs, ['36:59'], q);
  assert.deepEqual((await resoudreTexte('2.87 5.46', faux)).refs.sort(), ['2:87', '5:46']);
  assert.equal((await resoudreTexte('2.87 36 جرم', faux)).erreur, undefined, 'les références s\'additionnent');
  assert.deepEqual((await resoudreTexte('2.87 36 جرم', faux)).refs, ['36:59']);
  assert.match((await resoudreTexte('2.87 جرم', faux)).erreur, /Aucun verset de 2\.87 ne contient جرم/);
});

test('une seule partie : comme avant ; erreur d\'une partie : dite telle quelle', async () => {
  assert.equal((await resoudreTexte('36', faux)).genre, 'sourate');
  assert.equal((await resoudreTexte('جرم', faux)).refs.length, 65);
  assert.match((await resoudreTexte('36 inconnu', faux)).erreur, /racine inconnue/);
  assert.match((await resoudreTexte('p 50', faux)).erreur, /ne comprends pas/);
});

test('ordre : une réponse lente n\'écrase pas la suivante (réponse retardée)', async () => {
  const ordre = creerOrdre(); const zone = { texte: '' };
  const vue = async (nom, delai) => { const ok = ordre.demarrer(); await new Promise((r) => setTimeout(r, delai)); if (!ok()) return; zone.texte = nom; };
  await Promise.all([vue('verset 11.89', 60), vue('Épreuve et ṣabr', 5)]);
  assert.equal(zone.texte, 'Épreuve et ṣabr', 'le résultat du verset, plus lent, n\'écrase pas la dernière recherche');
  await Promise.all([vue('a', 5), vue('b', 40), vue('c', 20)]);
  assert.equal(zone.texte, 'c');
});

test('themes.js : un seul compteur pour toutes les vues, vérifié après chaque attente', () => {
  const t = readFileSync(new URL('../src/js/themes.js', import.meta.url), 'utf8'); const c = readFileSync(new URL('../src/js/themes-croiser.js', import.meta.url), 'utf8');
  assert.match(t, /const ok = ordre\.demarrer\(\)/); assert.match(t, /vueChercher\(ctx, ok\)/); assert.match(t, /vueComparer\(ctx, pp, ok\)/); assert.match(t, /vueCriteres\(ctx, ok\)/);
  assert.match(t, /await resoudreTexte\(q\);\s*if \(!ok\(\)\) return;/);
  assert.match(c, /await resoudreTexte\(q\); if \(!ok\(\)\) return;/); assert.match(c, /\|\| !ok\(\)\) return;/);
  assert.doesNotMatch(c, /ctx\.suite/, 'plus de compteur à part');
});
