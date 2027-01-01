// Lot A « vues et parcours » (31 déc. 2026) : on n'entre dans un projet que par un geste clair, et chaque ajout le nomme.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { etatVide, choisir, decocher, toutChoisir, cloner, defaire } from '../src/js/selection-etat.js';

const src = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');

test('« Annuler » : le geste seul est défait, un choix fait depuis reste', () => {
  const etat = etatVide(); choisir(etat, '2:1');
  const avant = cloner(etat); toutChoisir(etat, ['2:1', '2:2', '2:3'], 'q'); const apres = cloner(etat);
  decocher(etat, '2:3'); choisir(etat, '3:1');
  defaire(etat, avant, apres);
  assert.deepEqual(Object.keys(etat.refs).sort(), ['2:1', '2:3', '3:1']);
  assert.equal(etat.refs['2:3'].s, 'ecarte'); assert.deepEqual(etat.autoActif, {});
});

test('ouvrir la page d’un projet le montre en lecture : seul un geste fait entrer', () => {
  assert.doesNotMatch(src('projet-page.js'), /entrerProjet\(m\[1\]/);
  assert.match(src('projet-page.js'), /data-lect-travailler/);
  assert.match(src('barre-projet.js'), /!\(await entrerProjet\(id\)\)/, 'choisir dans la barre : on entre');
});

test('le nom est dit : à l’entrée, à chaque ajout, dans la barre, avant de retirer', () => {
  assert.match(src('projets.js'), /if \(change && !muet\) avis\(`Tu travailles dans/);
  assert.match(src('selection.js'), /gardé dans' : 'écarté de'/);
  assert.match(src('barre-projet.js'), /Tu travailles dans<\/small>/); assert.match(src('barre-projet.js'), /data-bp-quitter/);
  assert.match(src('selection.js'), /Quitter sans rien retirer/);
});
