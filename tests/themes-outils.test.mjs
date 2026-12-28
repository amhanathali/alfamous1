import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
const lu = T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8'));
const S = JSON.parse(readFileSync(new URL('../donnees/sourates.json', import.meta.url))); const nb = Object.fromEntries(S.map((x) => [x.n, x.versets]));
const codes = new Set(Object.keys(lu.themes)); const c = T.construireCarte(lu);
const deRacine = (R) => S.flatMap(({ n }) => JSON.parse(readFileSync(new URL(`../donnees/texte/${String(n).padStart(3, '0')}.json`, import.meta.url))).versets.filter((v) => v.racines.includes(R)).map((v) => `${n}:${v.v}`));
test('carte de départ : tout verset a un passage, et un seul', () => {
  assert.deepEqual(lu.erreurs, []); assert.equal(Object.keys(lu.sourates).length, 114); assert.equal(codes.size, 59);
  for (const s in lu.sourates) assert.deepEqual(T.verifierLigne(lu.sourates[s], nb[s], codes), [], `sourate ${s}`);
  assert.equal(c.total, 6236); assert.equal(c.passages.length, 1458);
});
test('une ligne fautive est refusée en clair', () => {
  assert.match(T.verifierLigne('1-3 lou;5-7 dua', 7, codes)[0], /sans passage/); assert.match(T.verifierLigne('1-4 lou;4-7 dua', 7, codes)[0], /deux fois/);
  assert.match(T.verifierLigne('1-7 zzz', 7, codes)[0], /inconnu/); assert.match(T.verifierLigne('1-6 lou', 7, codes)[0], /s'arrête à 6/); assert.match(T.verifierLigne('1-7', 7, codes)[0], /sans thème/);
});
test('verset, sourate, racine', () => {
  const v = T.themeDuVerset(c, '11.89'); assert.equal(v.principal, 'shu'); assert.deepEqual([v.passage.de, v.passage.a], [84, 95]); assert.equal(v.avant.a, 83); assert.equal(v.ailleurs.length, 4);
  assert.equal(T.themeDuVerset(c, '11.124'), null); assert.equal(T.themeDuVerset(c, 'abc'), null);
  assert.equal(T.themesDeSourate(c, 12)[0].code, 'yus');
  const j = T.themesDesRefs(c, deRacine('جرم')); assert.equal(j[0].code, 'jou'); assert.equal(j[0].refs.length, 20);
});
test('croiser et comparer', () => {
  assert.ok(T.croiserThemes(c, ['ibr', 'pri']).every((x) => x.passage.themes.includes('ibr') && x.passage.themes.includes('pri')));
  assert.equal(T.croiserThemes(c, ['jou'], deRacine('جرم')).flatMap((x) => x.refs).length, 20);
  const k = T.comparerListes(c, deRacine('سلم'), deRacine('جرم')); assert.ok(k.communs.length > 5); assert.ok(k.seulA.every((x) => !k.communs.some((y) => y.code === x.code)));
});
test('corriger : couper, fusionner, déplacer une borne, changer les thèmes', () => {
  const p = T.lireLigne('1-4 lou jou;5-7 dua'); const ok = (x) => assert.deepEqual(T.verifierLigne(T.ecrireLigne(x), 7, codes), []);
  ok(T.couper(p, 3)); assert.equal(T.couper(p, 5), null); ok(T.fusionner(p, 0)); assert.equal(T.fusionner(p, 1), null);
  ok(T.deplacerBorne(p, 1, 4)); assert.equal(T.deplacerBorne(p, 1, 1), null); assert.equal(T.deplacerBorne(p, 0, 2), null);
  assert.equal(T.changerThemes(p, 0, []), null); assert.equal(T.ecrireLigne(p), '1-4 lou jou;5-7 dua');
});
test('thème propre à un verset', () => {
  const d = T.construireCarte({ ...lu, versets: { '36:33': ['mor'] } }); assert.deepEqual(d.themesDe(36, 33), ['sub', 'mor']); assert.deepEqual(d.themesDe(36, 34), ['sub']);
  assert.equal(d.refsTheme.get('mor').size, c.refsTheme.get('mor').size + 1);
});
test('exporter puis importer : aucun changement ; import partiel : seulement ce qui change', () => {
  assert.deepEqual(T.planImport(lu, T.lireFichierCarte(T.ecrireFichierCarte(lu)), nb), { erreurs: [], sourates: [], relu: [], ignorees: [], grands: [], themes: [], versets: [] });
  const p = T.planImport(lu, T.lireFichierCarte('S|1|1-7 lou\nV|36:33|mor'), nb); assert.equal(p.sourates.length, 1); assert.deepEqual(p.versets, ['36:33']);
  assert.ok(T.planImport(lu, T.lireFichierCarte('S|1|1-8 lou'), nb).erreurs.length); assert.ok(T.lireFichierCarte('bonjour').erreurs.length);
});
test('bloc du dossier : dit que c\'est un avis', () => { const b = T.blocThemes(c, ['11:89', '7:85']); assert.match(b, /pas une preuve/); assert.match(b, /11\.89/); });
