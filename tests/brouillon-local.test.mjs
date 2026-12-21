// Brouillon local des champs d'écriture (src/js/brouillon-local.js, 20 déc. 2026). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleBrouillon, ecrireBrouillon, lireBrouillon, effacerBrouillon, purgerBrouillons, ageBrouillon, GARDE_MS, PREFIXE, TAILLE_MAX } from '../src/js/brouillon-local.js';

const faux = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k),
    get length() { return m.size; }, key: (i) => [...m.keys()][i] };
};

test('clé : page sans paramètres + champ', () => {
  assert.equal(cleBrouillon('#/article/sabr?q=x', 'commentaire'), `${PREFIXE}#/article/sabr|commentaire`);
  assert.equal(cleBrouillon('', 'reponse'), `${PREFIXE}#/|reponse`);
});

test('écrire puis lire ; un texte vide efface', () => {
  const s = faux(); const c = cleBrouillon('#/a', 'x');
  ecrireBrouillon(s, c, 'Bonjour', 1000);
  assert.deepEqual(lireBrouillon(s, c, 2000), { texte: 'Bonjour', le: 1000 });
  ecrireBrouillon(s, c, '   ', 3000);
  assert.equal(lireBrouillon(s, c, 3000), null);
  assert.equal(s.length, 0);
});

test('plus de 7 jours : oublié et effacé', () => {
  const s = faux(); const c = cleBrouillon('#/a', 'x');
  ecrireBrouillon(s, c, 'vieux', 0);
  assert.equal(lireBrouillon(s, c, GARDE_MS - 1)?.texte, 'vieux');
  assert.equal(lireBrouillon(s, c, GARDE_MS + 1), null);
  assert.equal(s.length, 0);
});

test('contenu illisible ou stockage en panne : jamais d\'erreur', () => {
  const s = faux(); const c = cleBrouillon('#/a', 'x');
  s.setItem(c, '{pas du json');
  assert.equal(lireBrouillon(s, c), null);
  const casse = { getItem() { throw new Error('non'); }, setItem() { throw new Error('non'); }, removeItem() { throw new Error('non'); } };
  assert.doesNotThrow(() => { ecrireBrouillon(casse, c, 'x'); lireBrouillon(casse, c); effacerBrouillon(casse, c); });
});

test('taille limitée', () => {
  const s = faux(); const c = cleBrouillon('#/a', 'x');
  ecrireBrouillon(s, c, 'a'.repeat(TAILLE_MAX + 50), 1);
  assert.equal(lireBrouillon(s, c, 2).texte.length, TAILLE_MAX);
});

test('purge : seuls les vieux brouillons de l\'application partent', () => {
  const s = faux();
  ecrireBrouillon(s, cleBrouillon('#/a', 'x'), 'vieux', 0);
  ecrireBrouillon(s, cleBrouillon('#/b', 'x'), 'neuf', GARDE_MS);
  s.setItem('autre', 'garde');
  purgerBrouillons(s, GARDE_MS + 5);
  assert.equal(s.getItem('autre'), 'garde');
  assert.equal(lireBrouillon(s, cleBrouillon('#/a', 'x'), GARDE_MS + 5), null);
  assert.equal(lireBrouillon(s, cleBrouillon('#/b', 'x'), GARDE_MS + 5)?.texte, 'neuf');
});

test('âge en français', () => {
  const t = 10_000_000_000;
  assert.equal(ageBrouillon(t, t + 20000), 'à l\'instant');
  assert.equal(ageBrouillon(t, t + 12 * 60000), 'il y a 12 min');
  assert.equal(ageBrouillon(t, t + 3 * 3600000), 'il y a 3 h');
  assert.equal(ageBrouillon(t, t + 2 * 86400000), 'il y a 2 jours');
});
