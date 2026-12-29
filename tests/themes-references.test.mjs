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
  assert.deepEqual(separerReferences('p 50'), { references: ['p 50'], reste: '' }, 'une page est une référence (lot 2 bis)');
  assert.deepEqual(separerReferences('p 50 جرم'), { references: ['p 50'], reste: 'جرم' });
  assert.deepEqual(separerReferences('جرم page50'), { references: ['p 50'], reste: 'جرم' });
  assert.deepEqual(separerReferences('r:جرم 36'), { references: ['36'], reste: 'r:جرم' });
});

// Carte : plusieurs références sans reste se réunissent en série ; le reste (croisement) est celui de la recherche principale.
const refsFausses = async (liste) => {
  const refs = new Set();
  for (const r of liste) { if (r === '2.87') refs.add('2:87'); else if (r === '5.46') refs.add('5:46'); else if (r === 'p 50') ['2:20', '2:21'].forEach((x) => refs.add(x)); else return { erreur: `${r} ?` }; }
  return { refs, libelle: liste.join(' + ') };
};
const autre = async (q) => ({ q, genre: 'racine', refs: ['9:9'], titre: 'Racine جرم dans ...' });

test('carte : plusieurs références sans reste se réunissent ; une seule partie ou un croisement : resoudreRequete décide', async () => {
  assert.deepEqual((await resoudreTexte('2.87 5.46', autre, refsFausses)).refs.sort(), ['2:87', '5:46']);
  assert.deepEqual((await resoudreTexte('p 50 2.87', autre, refsFausses)).refs.sort(), ['2:20', '2:21', '2:87']);
  assert.match((await resoudreTexte('2.87 9.99', autre, refsFausses)).erreur, /9\.99/);
  for (const q of ['36', 'جرم', '36 جرم', 'p 50 جرم']) assert.equal((await resoudreTexte(q, autre, refsFausses)).genre, 'racine', `${q} : délégué`);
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
  assert.match(t, /const ok = ordre\.demarrer\(\)/); assert.match(t, /vueChercher\(ctx, ok\)/); assert.match(t, /vueComparer\(ctx, ok\)/); assert.match(t, /vueCriteres\(ctx, ok\)/);
  assert.match(t, /await resoudreTexte\(q\);\s*if \(!ok\(\)\) return;/);
  assert.match(c, /await resoudreTexte\(q\); if \(!ok\(\)\) return;/); assert.match(c, /resoudreRequete\(y\)\]\); if \(!ok\(\)\) return;/);
  assert.doesNotMatch(c, /ctx\.suite/, 'plus de compteur à part');
});
