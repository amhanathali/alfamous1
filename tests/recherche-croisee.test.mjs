// Lot 2 bis (28 déc. 2026) : la recherche principale croise les termes. Références (verset, plage, série, sourate, page) par
// réunion, puis intersection avec les mots ou racines. Sans référence, ou avec des références seulement : rien ne change.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { analyserCroisee, separerReferences, libelleReferences, empreinteReferences, garderDans } from '../src/js/recherche-croisee-outils.js';
import { resoudreCroisee, versetsPermis } from '../src/js/recherche-croisee.js';
import { genreDeRequete, titreDeRequete, empreinteDeRequete } from '../src/js/projets-depart-outils.js';
import { secombine } from '../src/js/suggestions-outils.js';

const R = new Set(['جرم', 'سلم', 'شكر']);
const SOURATES = Array.from({ length: 114 }, (_, i) => ({ n: i + 1, versets: i === 1 ? 286 : i === 35 ? 83 : 120 }));
const PAGE_50 = [{ s: 3, v: 1 }, { s: 3, v: 2 }];
const pageDe = async (p) => (p === 50 ? PAGE_50 : []);

test('quand c\'est un croisement : références ET reste ; sinon rien ne change', () => {
  for (const q of ['2.87 5.46', 'سلم جرم', 'p 50', '36', '2:255', 'جرم']) assert.equal(analyserCroisee(q, R), null, q);
  for (const q of ['36 جرم', 'جرم 36', '2 36 جرم', 'p 50 جرم', '36 r:جرم']) assert.ok(analyserCroisee(q, R), q);
});

test('le type se déduit du reste : « 36 جرم » cherche la racine ; r: et m: sont respectés même après une référence', () => {
  assert.equal(analyserCroisee('36 جرم', R).analyse.type, 'racines');
  assert.equal(analyserCroisee('جرم 36', R).analyse.type, 'racines');
  assert.equal(analyserCroisee('36 r:جرم', R).analyse.type, 'racines');
  assert.equal(analyserCroisee('36 m:جرم', R).analyse.type, 'mots');
  assert.equal(analyserCroisee('36 ibrahim', R).analyse.langue, 'latin');
  assert.deepEqual(analyserCroisee('36 جرم', R).references, ['36']);
  assert.equal(analyserCroisee('36 جرم', R, { motsSeulement: true }).analyse.type, 'mots', 'mots entiers : comme la recherche principale');
});

test('références permises : sourate, verset, plage, page ; une référence impossible est dite', async () => {
  const v = async (l) => versetsPermis(l, SOURATES, pageDe);
  assert.equal((await v(['36'])).refs.size, 83);
  assert.equal((await v(['2', '36'])).refs.size, 286 + 83, 'plusieurs références : réunion');
  assert.equal((await v(['2.87', '5.46'])).refs.size, 2);
  assert.equal((await v(['3.1-2'])).refs.size, 2);
  assert.deepEqual([...(await v(['p 50'])).refs], ['3:1', '3:2']);
  assert.match((await v(['300'])).erreur, /La sourate 300 n'existe pas/);
  assert.match((await v(['2.999'])).erreur, /compte 286 versets/);
  assert.match((await v(['36', '115'])).erreur, /115/, 'une seule mauvaise suffit : jamais ignorée');
  assert.match((await v(['p 700'])).erreur, /La page 700/);
});

// Résolveur simulé : جرم est dans 36:59, 11:89 et 2:1 ; les références viennent de versetsPermis.
const deps = {
  racines: R,
  simple: async (reste) => (reste === 'جرم' || reste === 'r:جرم' ? { refs: ['36:59', '11:89', '2:1', '3:1'] } : reste === 'inconnu' ? { erreur: 'inconnu : racine inconnue.' } : { refs: [] }),
  references: (l) => versetsPermis(l, SOURATES, pageDe),
};
const croiser = (q) => { const c = analyserCroisee(q, R); return c ? resoudreCroisee(c, q, {}, deps) : null; };

test('« 36 جرم » et « جرم 36 » : 36:59 seulement ; « 2 36 جرم » : réunion des sourates ; « p 50 جرم » ; « 36 r:جرم »', async () => {
  assert.deepEqual((await croiser('36 جرم')).refs, ['36:59']);
  assert.deepEqual((await croiser('جرم 36')).refs, ['36:59']);
  assert.deepEqual((await croiser('2 36 جرم')).refs.sort(), ['2:1', '36:59']);
  assert.deepEqual((await croiser('p 50 جرم')).refs, ['3:1']);
  assert.deepEqual((await croiser('36 r:جرم')).refs, ['36:59']);
  assert.deepEqual((await croiser('2.87 36 جرم')).refs, ['36:59'], 'versets et sourate : réunion, puis croisement');
});

test('aucun résultat, référence impossible, reste en erreur : dits, jamais en silence', async () => {
  assert.match((await croiser('5 جرم')).erreur, /Aucun verset ne contient جرم dans la sourate 5/);
  assert.match((await croiser('300 جرم')).erreur, /La sourate 300 n'existe pas/);
  assert.match((await croiser('2.999 جرم')).erreur, /compte 286 versets/);
  assert.match((await croiser('36 inconnu')).erreur, /racine inconnue/);
});

test('sans référence ou références seules : analyse inchangée (Atelier, titres, empreintes)', () => {
  assert.equal(genreDeRequete('سلم جرم', R).genre, 'racines');
  assert.equal(genreDeRequete('2.87 5.46', R).genre, 'versets');
  assert.equal(genreDeRequete('p 50', R).genre, 'page');
  assert.equal(genreDeRequete('36', R).genre, 'sourate');
  assert.equal(empreinteDeRequete('سلم جرم', R), 'r:جرم+سلم');
});

test('une recherche déjà gardée change de sens : « 36 جرم » était des mots, c\'est un croisement', () => {
  assert.equal(genreDeRequete('36 جرم', R).genre, 'croisement');
  assert.equal(titreDeRequete('36 جرم', R), 'Racine جرم dans la sourate 36');
  assert.equal(empreinteDeRequete('36 جرم', R), empreinteDeRequete('جرم 36', R), 'écrite autrement : même empreinte');
  assert.equal(empreinteDeRequete('2.87 جرم', R), empreinteDeRequete('2:87 جرم', R));
  assert.notEqual(empreinteDeRequete('36 جرم', R), empreinteDeRequete('جرم', R));
  assert.equal(titreDeRequete('p 50 جرم', R), 'Racine جرم dans la page 50');
});

test('libellés, empreintes de références, filtre', () => {
  assert.equal(libelleReferences(['36']), 'la sourate 36');
  assert.equal(libelleReferences(['p 50']), 'la page 50');
  assert.equal(libelleReferences(['2.87']), 'le verset 2:87');
  assert.equal(libelleReferences(['2.87', '36']), '2:87 + sourate 36');
  assert.equal(empreinteReferences(['2.87', '2:87', 'p 50']), '2:87+p 50');
  assert.deepEqual(garderDans([{ s: 36, v: 59 }, { s: 2, v: 1 }], new Set(['36:59'])), [{ s: 36, v: 59 }]);
  assert.equal(garderDans([{ s: 1, v: 1 }], null).length, 1);
});

test('la liste de suggestions : une récente de références se croise avec un mot, un « m: » garde son mot', () => {
  assert.equal(secombine('36', 'جرم 36', R), true);
  assert.equal(secombine('p 50', 'جرم p 50', R), true);
  assert.equal(secombine('m:شكر', '36 m:شكر', R), true, 'après une référence : m: reste des mots');
  assert.equal(secombine('m:شكر', 'جرم m:شكر', R), true, 'mixte : le « m: » garde son terme comme mot');
});

test('le champ principal : un seul point de vérité, résultats filtrés, messages dits, titre « dans … »', () => {
  const a = readFileSync(new URL('../src/js/app.js', import.meta.url), 'utf8');
  assert.match(a, /analyserCroisee\(q, racines, sens\)/);
  assert.match(a, /async function vueCroisee\(c\)/);
  assert.match(a, /versetsDesReferences\(c\.references\)/);
  assert.match(a, /videCroise\(rs\)/);
  assert.match(a, /dansRefs\(rs\)/);
  assert.match(a, /Chercher \$\{echapper\(rs\.reste\)\} dans tout le Coran/);
  const t = readFileSync(new URL('../src/js/themes-index.js', import.meta.url), 'utf8');
  assert.match(t, /export \{ separerReferences \} from '\.\/recherche-croisee-outils\.js'/, 'la carte réutilise le même séparateur');
});
