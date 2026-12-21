import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adressesMots, FUSIONS } from '../src/js/mots-audio-outils.js';

const numeros = (a) => a.map((u) => Number(u.slice(-7, -4)));
const mots = (s) => JSON.parse(readFileSync(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url))).versets;

test('adresses : fichiers numérotés à la suite, signes de pause ou non', () => {
  assert.equal(adressesMots(1, 1, 4)[0], 'https://audio.qurancdn.com/wbw/001_001_001.mp3');
  assert.deepEqual(numeros(adressesMots(2, 2, mots(2)[2].length)), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(numeros(adressesMots(36, 52, mots(36)[52].length)), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
});

test('deux mots réunis chez eux : un seul son pour les deux, les suivants décalés', () => {
  for (const [cle, i] of Object.entries(FUSIONS)) {
    const [s, v] = cle.split(':').map(Number);
    const a = numeros(adressesMots(s, v, mots(s)[v].length));
    assert.equal(a[i], a[i + 1], cle);
    assert.equal(a.at(-1), mots(s)[v].length - 1, cle);
  }
});
