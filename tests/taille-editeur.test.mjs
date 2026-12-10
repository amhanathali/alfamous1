// Hauteur des champs de rédaction : src/js/taille-editeur.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { tailleEditeur } from '../src/js/taille-editeur.js';

const grand = { largeur: 800, ligne: 24, car: 8, marge: 18, ecran: 900 };
const tel = { largeur: 290, ligne: 24, car: 8, marge: 18, ecran: 800 };

test('champ court : 500 caractères au moins, 1 000 au plus', () => {
  assert.deepEqual(tailleEditeur(grand), { min: 6 * 24 + 18, max: 11 * 24 + 18 });
  const t = tailleEditeur(tel);
  assert.equal(t.min, 16 * 24 + 18 > 400 ? 400 : 16 * 24 + 18);
  assert.equal(t.max, 560);
});
test('éditeur long : jusqu\'à 70 % de l\'écran', () => {
  assert.deepEqual(tailleEditeur({ ...grand, long: true }), { min: 11 * 24 + 18, max: 630 });
});
test('petit écran : jamais plus haut que l\'écran, max ≥ min', () => {
  const t = tailleEditeur({ ...tel, ecran: 400 });
  assert.equal(t.min, 200); assert.equal(t.max, 280);
});
