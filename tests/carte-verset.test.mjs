// Règle : un verset s'affiche par la carte commune (carte-verset.js), compacte dans les listes, complète sur « Détails ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
const carte = lire('js/carte-verset.js');
const compacte = carte.slice(carte.indexOf('export function carteCompacte'), carte.indexOf('export async function cartesCompactes'));

test('compacte : choisir, référence en « 2:152 », sourate, arabe, écouter, Détails ; rien d’autre à charger', () => {
  assert.match(compacte, /\$\{choisir \? caseChoisir\(cle\) : ''\}\$\{refEtSourate\(s, x \|\| \{ v \}\)\}/);
  assert.match(compacte, /class="ar" lang="ar"/);
  assert.match(compacte, /boutonEcouter\(s, v\)/);
  assert.match(compacte, /data-details aria-expanded="false"/);
  assert.match(carte, /href="\$\{lienRequete\(`\$\{s\}:\$\{x\.v\}`\)\}">\$\{s\}:\$\{x\.v\}<\/a>/, 'la référence ouvre la recherche');
  assert.doesNotMatch(compacte, /rangeesHtml|compteurHtml|piedVerset|data-verset-theme|data-ref=/, 'aucune lecture de plus sur une longue liste');
});

test('« Détails » ouvre la carte de la recherche, « Réduire » revient à la compacte', () => {
  assert.match(carte, /carteVerset\(s, x, mots, null, false, \{ reductible: true, choisir \}\)/);
  assert.match(carte, /carteCompacte\(s, v, x, \{ choisir \}\)/, '« Réduire » ne fait pas réapparaître « Choisir »');
  assert.match(carte, /data-reduire aria-expanded="true">Réduire/);
  assert.match(lire('js/app.js'), /initCartesVerset\(contenu\)/);
  assert.match(lire('js/articles-liens.js'), /\.verset\[data-cle\]:not\(\.compacte\)/);
});

test('« Choisir » reste sur la ligne de sa case, même sous la règle des formulaires de la Carte des thèmes', () => {
  assert.match(lire('css/resultats.css'), /\.verset label\.choisir \{ display: inline-flex; margin: 0; \}/);
});

test('un seul code de carte : la recherche et les trois listes de la Carte des thèmes', () => {
  assert.match(lire('js/app.js'), /import \{ carteVerset, [^}]*\} from '\.\/carte-verset\.js'/);
  assert.doesNotMatch(lire('js/app.js'), /function carteVerset/);
  for (const f of ['themes-liste', 'themes-resultat', 'themes-table']) {
    const t = lire(`js/${f}.js`);
    assert.match(t, /from '\.\/carte-verset\.js'/, f);
    assert.doesNotMatch(t, /croiser-ar|caseChoisir|lang="ar"|<article/, `${f} : pas de ligne de verset à part`);
  }
});

// Lot 2 des vues (1er janv. 2027) : croisement, page d'un projet, idées. Autour de la carte, chaque page garde son action.
test('croisement, page d’un projet et idées : la carte commune', () => {
  for (const f of ['croiser', 'croiser-verset', 'projet-page', 'idees']) assert.match(lire(`js/${f}.js`), /carteCompacte\(s, /, f);
  assert.doesNotMatch(lire('js/projet-page.js'), /class="ar proj-ar"/);
  for (const f of ['projet-page', 'idees']) assert.match(lire(`js/${f}.js`), /choisir: false/, f);
  assert.match(lire('js/croiser-outils.js'), /page: x\.page/, 'la page du mushaf suit le verset');
});
