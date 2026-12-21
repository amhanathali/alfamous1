// Suppression par paquets (src/js/suppression-lots.js). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decouper, supprimerEnLots } from '../src/js/suppression-lots.js';

const suite = (n) => Array.from({ length: n }, (_, i) => `r${i}`);

test('découpage : jamais plus que la taille, les rattachés d\'abord, le contenu dans le dernier envoi', () => {
  assert.deepEqual(decouper([], ['note']), [['note']]);
  assert.deepEqual(decouper(['a', 'b'], ['note']), [['a', 'b', 'note']]);
  assert.deepEqual(decouper(['a', 'b', 'c'], ['article', 'slug'], 3), [['a', 'b', 'c'], ['article', 'slug']]);
  const lots = decouper(suite(1201), ['note']);
  assert.deepEqual(lots.map((l) => l.length), [450, 450, 302]);
  assert.equal(lots.at(-1).at(-1), 'note');
  assert.deepEqual(decouper([], []), []);
});

test('envois l\'un après l\'autre ; un échec arrête avant le contenu', async () => {
  const envois = [];
  const F = { writeBatch: () => { const refs = []; return { delete: (r) => refs.push(r), commit: async () => { if (envois.length === 1) throw new Error('réseau'); envois.push(refs); } }; } };
  await assert.rejects(supprimerEnLots(null, F, suite(900), ['note']), /réseau/);
  assert.equal(envois.length, 1);
  assert.ok(!envois.flat().includes('note'));
});
