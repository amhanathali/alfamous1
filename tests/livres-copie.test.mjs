// Copie locale d'un chapitre de livre (src/js/livres-copie-outils.js, livres-copie-locale.js). npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleCopie, ecrireCopie, lireCopie, effacerCopie, copieAProposer, GARDE_COPIE_MS } from '../src/js/livres-copie-outils.js';

const faux = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('écrire, lire, effacer', () => {
  const s = faux(); const k = cleCopie('L1', 'c02');
  assert.equal(k, 'alfamousCopieChapitre:L1/c02');
  assert.equal(ecrireCopie(s, k, { travail: '<p>Bonjour</p>', titre: 'Un titre' }, 1000), true);
  assert.deepEqual(lireCopie(s, k, 2000), { travail: '<p>Bonjour</p>', titre: 'Un titre', t: 1000 });
  effacerCopie(s, k);
  assert.equal(lireCopie(s, k), null);
});
test('trop ancienne ou illisible : rien, et effacée', () => {
  const s = faux(); const k = cleCopie('L1', 'c02');
  ecrireCopie(s, k, { travail: 'x', titre: '' }, 0);
  assert.equal(lireCopie(s, k, GARDE_COPIE_MS + 1), null);
  assert.equal(s.getItem(k), null);
  s.setItem(k, '{pas du json'); assert.equal(lireCopie(s, k), null);
});
test('stockage plein : ecrireCopie rend false, jamais d\'erreur', () => {
  const plein = { getItem() { return null; }, setItem() { throw new Error('quota'); }, removeItem() {} };
  assert.equal(ecrireCopie(plein, 'k', { travail: 'x' }), false);
});
test('proposée seulement si elle diffère du chapitre enregistré et n\'est pas plus ancienne', () => {
  const chap = { travail: '<p>A</p>', titre: 'T' };
  assert.equal(copieAProposer(null, chap), false);
  assert.equal(copieAProposer({ travail: '<p>A</p>', titre: 'T', t: 5000 }, chap), false, 'identique');
  assert.equal(copieAProposer({ travail: '<p>A+</p>', titre: 'T', t: 5000 }, chap, 0), true, 'modifiée');
  assert.equal(copieAProposer({ travail: '<p>A+</p>', titre: 'T', t: 5000 }, chap, 9000), false, 'chapitre enregistré plus récemment');
  assert.equal(copieAProposer({ travail: '<p>A</p>', titre: 'Autre', t: 5000 }, chap, 0), true, 'titre changé');
});
test('branchement : livres.js équipe le chapitre et efface la copie après un enregistrement', () => {
  const l = readFileSync(new URL('../src/js/livres.js', import.meta.url), 'utf8');
  assert.match(l, /equiperCopieChapitre/); assert.match(l, /copieLocale\?\.effacer\(\)/);
  const m = readFileSync(new URL('../src/js/livres-copie-locale.js', import.meta.url), 'utf8');
  assert.match(m, /removeEventListener\('pagehide'/, 'un chapitre retiré de la page retire ses écouteurs');
});
