// Hauteur des champs de rédaction : src/js/taille-editeur.js (réduite le 20 déc. 2026). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { tailleEditeur } from '../src/js/taille-editeur.js';

const grand = { ligne: 24, marge: 18, ecran: 900 };
const tel = { ligne: 24, marge: 18, ecran: 800 };

test('champ court : de 4 à 8 lignes, au plus 35 % de l\'écran', () => {
  assert.deepEqual(tailleEditeur(grand), { min: 4 * 24 + 18, max: 8 * 24 + 18 });
  assert.deepEqual(tailleEditeur(tel), { min: 114, max: 210 });
});
test('éditeur long : de 6 lignes à 45 % de l\'écran', () => {
  assert.deepEqual(tailleEditeur({ ...grand, long: true }), { min: 6 * 24 + 18, max: 405 });
  assert.deepEqual(tailleEditeur({ ...tel, long: true }), { min: 162, max: 360 });
});
test('petit écran : jamais plus haut que 30 % pour le minimum, max ≥ min', () => {
  const t = tailleEditeur({ ...tel, ecran: 400 });
  assert.equal(t.min, 114); assert.ok(t.max >= t.min);
  const l = tailleEditeur({ ...tel, ecran: 400, long: true });
  assert.equal(l.min, 120); assert.equal(l.max, 180);
});
