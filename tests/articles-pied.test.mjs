// Bas d'un article, lot 6 : racines et lexique, « À voir, à écouter », lien « a:adresse » des fiches de la Biblio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyserLiens, cibleLien, liensEnTexte } from '../src/js/biblio-outils.js';
import { liensRacines, liensLexique, cleLienArticle, fichesAVoir, MAX_FICHES } from '../src/js/articles-pied-outils.js';

test('lien d\'article d\'une fiche : « a:adresse » ou « article:adresse », adresse valide seulement', () => {
  assert.deepEqual(analyserLiens('a:mon-article · article:Autre-Article'), ['a:mon-article', 'a:autre-article']);
  assert.deepEqual(analyserLiens('2:153 · صبر · lexique:patience · a:abd-3'), ['2:153', 'r:صبر', 'l:patience', 'a:abd-3']);
  assert.deepEqual(analyserLiens('a:Pas Valide · a: · a:é · a:ab'), ['a:ab'], 'adresse illisible ou vide : lien écarté');
  assert.deepEqual(analyserLiens('a:x-y · a:x-y'), ['a:x-y']);
  assert.equal(analyserLiens(liensEnTexte(['a:mon-article', 'r:صبر', 'l:clé'])).join(), 'a:mon-article,r:صبر,l:clé', 'aller-retour de la saisie');
});

test('affichage d\'un lien d\'article : libellé « article », page de l\'article', () => {
  assert.deepEqual(cibleLien('a:mon-article'), { href: '#/article/mon-article', libelle: 'article', cle: 'mon-article', arabe: false });
  assert.equal(cibleLien('r:صبر').libelle, 'racine'); assert.equal(cibleLien('2:153').libelle, 'verset');
});

test('racines et lexique du bas d\'article : liens, doublons et vides écartés', () => {
  assert.deepEqual(liensRacines(['عبد', ' عبد ', '', null, 'ربب']).map((l) => l.texte), ['عبد', 'ربب']);
  assert.equal(liensRacines(['عبد'])[0].href, `#/q/${encodeURIComponent('r:عبد')}`);
  assert.equal(liensLexique(['حرر'])[0].href, `#/lexique/${encodeURIComponent('حرر')}`);
  assert.deepEqual(liensRacines(undefined), []); assert.deepEqual(liensLexique('pas une liste'), []);
});

test('clé du lien vers un article : seulement avec une adresse lisible', () => {
  assert.equal(cleLienArticle({ slug: 'mon-article' }), 'a:mon-article');
  assert.equal(cleLienArticle({ slug: null }), ''); assert.equal(cleLienArticle({ slug: 'Pas Valide' }), ''); assert.equal(cleLienArticle(null), '');
});

test('fiches à voir : publiées seulement, sans doublon, triées, bornées', () => {
  const f = (id, titre, statut = 'publiee', plus = {}) => ({ id, titre, statut, type: 'livre', resume: 'Un résumé. '.repeat(30), ...plus });
  const r = fichesAVoir([f('b', 'Zèbre'), f('a', 'Alpha'), f('p', 'Privée', 'privee'), f('q', 'Proposée', 'proposee'), f('m', 'Masquée', 'masquee'), f('r', 'Refusée', 'refusee'), f('a', 'Alpha'), null, f('c', '', 'publiee', { type: 'audio' })]);
  assert.deepEqual(r.map((x) => x.id), ['a', 'c', 'b']);
  assert.equal(r[1].titre, 'Sans titre'); assert.equal(r[1].type, 'Audio'); assert.equal(r[0].type, 'Livre');
  assert.ok(r[0].resume.length <= 181 && r[0].resume.endsWith('…'));
  assert.equal(fichesAVoir(Array.from({ length: 40 }, (_, i) => f(`x${i}`, `T${i}`))).length, MAX_FICHES);
  assert.deepEqual(fichesAVoir(undefined), []);
});

test('bas d\'article : requête sur les fiches publiées, index déclaré, aucune boîte du navigateur, quatre états', () => {
  const src = readFileSync(new URL('../src/js/articles-pied.js', import.meta.url), 'utf8');
  assert.ok(!/\b(alert|confirm|prompt)\s*\(/.test(src.replace(/\/\/.*$/gm, '')));
  assert.match(src, /where\('liens', 'array-contains', cle\)/); assert.match(src, /where\('statut', '==', 'publiee'\)/);
  assert.match(src, /Réessayer/); assert.match(src, /Chargement…/); assert.match(src, /zone\.remove\(\)/);
  const idx = JSON.parse(readFileSync(new URL('../firestore.indexes.json', import.meta.url), 'utf8')).indexes;
  assert.ok(idx.some((i) => i.collectionGroup === 'biblio' && i.fields.some((f) => f.fieldPath === 'liens' && f.arrayConfig === 'CONTAINS') && i.fields.some((f) => f.fieldPath === 'statut')), 'index biblio liens + statut');
  const page = readFileSync(new URL('../src/js/articles.js', import.meta.url), 'utf8');
  assert.match(page, /racinesLexiqueHtml\(a\)/); assert.match(page, /enLigne\(a\) \? aVoirHtml\(a\)/); assert.match(page, /chargerAVoir\(contenu, a\)/);
});
