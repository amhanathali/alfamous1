// Carte des thèmes : index des clés, étiquettes de thème, adresses des critères (28 déc. 2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from '../src/js/themes-outils.js';
import { indexCarte, nomsDeLaCarte, trouverNom, decouperSaisie, adresseCarteDepuis, lireCriteres, adresseCriteres, effectifs, versRecherchePrincipale } from '../src/js/themes-index.js';

const lu = T.lireFichierCarte(readFileSync(new URL('../scripts/lib/carte-themes-v1.txt', import.meta.url), 'utf8'));
const c = T.construireCarte(lu);
const ibrahim = Object.entries(c.themes).find(([, t]) => t.nom === 'Ibrāhīm')?.[0];

test('index : chaque thème et chaque grand thème, avec son genre, son libellé et son adresse', () => {
  const i = indexCarte(c);
  assert.equal(i.filter((x) => x.genre === 'theme').length, Object.keys(c.themes).length);
  assert.equal(i.filter((x) => x.genre === 'grand').length, Object.keys(c.grands).length);
  const x = i.find((y) => y.code === ibrahim);
  assert.deepEqual([x.genre, x.cle, x.libelle, x.adresse], ['theme', 'Ibrāhīm', 'thème', `#/themes?theme=${ibrahim}`]);
  assert.equal(nomsDeLaCarte(c).themes.length, Object.keys(c.themes).length);
});

test('un nom complet, accents ignorés, est un thème ; une partie de nom reste un mot', () => {
  assert.equal(trouverNom(c, 'ibrahim')?.code, ibrahim);
  assert.equal(trouverNom(c, 'Ibrāhīm')?.code, ibrahim);
  assert.equal(trouverNom(c, 'jour'), null);
  assert.deepEqual(decouperSaisie(c, 'Ibrahim + جرم'), { criteres: [{ genre: 'theme', code: ibrahim, texte: 'Ibrāhīm' }], reste: 'جرم' });
  assert.deepEqual(decouperSaisie(c, 'جرم سلم'), { criteres: [], reste: 'جرم سلم' });
  const long = Object.values(c.themes).find((t) => /\s/.test(t.nom));
  assert.equal(decouperSaisie(c, `${long.nom} + جرم`).criteres[0]?.texte, long.nom, 'un nom à plusieurs mots est pris en entier');
});

test('de la recherche principale à la carte : adresse avec thèmes, texte ; sans thème, juste le texte', () => {
  assert.equal(adresseCarteDepuis(c, 'Ibrahim + جرم'), `#/themes?q=${encodeURIComponent('جرم')}&t=${ibrahim}`);
  assert.equal(adresseCarteDepuis(c, 'جرم'), `#/themes?q=${encodeURIComponent('جرم')}`);
  assert.equal(adresseCarteDepuis(c, ''), '#/themes');
});

test('adresses : anciennes (?q=, ?croiser=, ?racine=) et nouvelles (?t=, ?g=) lues pareil ; Retour rend les critères', () => {
  const P = (s) => new URLSearchParams(s);
  assert.deepEqual(lireCriteres(P('q=11.89'), c), { criteres: [], texte: '11.89' });
  assert.deepEqual(lireCriteres(P(`croiser=${ibrahim}&racine=${encodeURIComponent('جرم')}`), c), { criteres: [{ genre: 'theme', code: ibrahim, texte: 'Ibrāhīm' }], texte: 'جرم' });
  assert.deepEqual(lireCriteres(P(`t=${ibrahim},inconnu`), c).criteres.map((x) => x.code), [ibrahim]);
  const l = lireCriteres(P(`q=${encodeURIComponent('2')}&t=${ibrahim}`), c);
  assert.equal(adresseCriteres(l.criteres, l.texte), `#/themes?q=2&t=${ibrahim}`);
  assert.equal(adresseCriteres([], ''), '#/themes');
});

test('critères effectifs : thèmes, grands thèmes ; les mots (étiquettes) et le champ forment un seul texte', () => {
  const r = effectifs([{ genre: 'theme', code: 'a', texte: 'A' }, { genre: 'grand', code: 'G', texte: 'Gg' }, { genre: 'texte', code: 'b', texte: 'Ibrāhīm' }], ' جرم ');
  assert.deepEqual(r, { codes: ['a'], grands: ['G'], texte: 'Ibrāhīm جرم' });
});

test('de la carte à la recherche principale : les thèmes ne passent pas, on les dit', () => {
  assert.deepEqual(versRecherchePrincipale([{ genre: 'theme', texte: 'Ibrāhīm' }], 'جرم'), { requete: 'جرم', laisses: ['Ibrāhīm'] });
});

test('croiser : sourate 2 et Ibrāhīm donnent des passages de la sourate 2 ; un grand thème restreint aussi', () => {
  const refs = Array.from({ length: 286 }, (_, i) => `2:${i + 1}`);
  const r = T.croiserThemes(c, [ibrahim], refs);
  assert.ok(r.length >= 1 && r.every((x) => x.passage.s === 2));
  assert.ok(r.map((x) => `${x.passage.de}-${x.passage.a}`).includes('124-129'));
  const g = c.themes[ibrahim].grand;
  assert.ok(T.croiserThemes(c, [], null, [g]).length > 0);
  assert.deepEqual(T.croiserThemes(c, [ibrahim], null, ['inconnu']), []);
});
