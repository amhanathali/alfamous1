// Lot B (31 déc. 2026) : après une recherche, « Ajouter à un projet » est sur la ligne de résumé, pas caché dans « Choisir… ».
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('recherche à onglets (mots, plusieurs racines, page d’une racine) : le bouton de projet va sur la ligne de résumé', () => {
  assert.match(lire('js/app.js'), /if \(enOnglets \|\| choisirDans\) sortirProjet\(choisirDans \|\| zone\.querySelector\('#o-choisir'\), contenu\.querySelector\('\.titre-res \.resume'\)\);/);
});

test('un seul bouton, déplacé et toujours lié à sa liste ; la barre des autres listes le garde', () => {
  const s = lire('js/selection.js');
  assert.match(s, /export function sortirProjet/);
  assert.match(s, /hote\.dataset\.selListe = liste\.dataset\.selListe/);
  assert.match(s, /hote\.append\(zone\)/, 'déplacé, pas copié');
  assert.match(s, /querySelectorAll\('\[data-sel-liste\]'\)/, 'mis à jour où qu’il soit');
  assert.match(s, /<span class="sel-projet" data-proj-zone><\/span>/);
});

test('l’ampoule des résultats dit où est le bouton', () => {
  assert.match(lire('js/resultats.js'), /<b>Ajouter à un projet<\/b>, sur la ligne de cette ampoule \(membres\)/);
});
