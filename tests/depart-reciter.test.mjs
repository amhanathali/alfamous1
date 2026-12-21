// Départ du bouton Réciter quand le champ ne désigne aucun passage (21 déc. 2026) : dernier verset lu, sinon 1:1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { departParDefaut } from '../src/js/lecteur-outils.js';

const nb = [0, 7, 286, 200]; // sourates 1, 2 et 3 (les autres : 286 par prudence)

test('Réciter : rien lu → 1:1', () => {
  assert.deepEqual(departParDefaut('', nb), { s: 1, v: 1, reprise: false });
  assert.deepEqual(departParDefaut(null, nb), { s: 1, v: 1, reprise: false });
});

test('Réciter : dernier verset lu valide → reprise à ce verset', () => {
  assert.deepEqual(departParDefaut('2:255', nb), { s: 2, v: 255, reprise: true });
  assert.deepEqual(departParDefaut(' 36:12 ', nb), { s: 36, v: 12, reprise: true });
});

test('Réciter : valeur gardée invalide (hors limites, texte) → 1:1', () => {
  for (const x of ['0:1', '115:1', '1:8', '1:0', 'abc', '2.255', '2:255:1', '{}']) assert.equal(departParDefaut(x, nb).reprise, false, x);
});
