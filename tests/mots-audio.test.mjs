import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adressesMots, VERSETS_EXCLUS } from '../src/js/mots-audio-outils.js';
import { SAUTS } from '../src/js/mots-audio-table.js';

const numeros = (a) => a.map((u) => Number(u.slice(-7, -4)));
const mots = (s) => JSON.parse(readFileSync(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url))).versets;

test('adresses : rangs des signes de pause sautés', () => {
  assert.equal(adressesMots(1, 1, 4, SAUTS)[0], 'https://audio.qurancdn.com/wbw/001_001_001.mp3');
  assert.deepEqual(numeros(adressesMots(2, 2, mots(2)[2].length, SAUTS)), [1, 2, 3, 4, 6, 8, 9]);
});

test('versets à découpe différente : aucune adresse', () => {
  for (const cle of VERSETS_EXCLUS) {
    const [s, v] = cle.split(':').map(Number);
    assert.equal(adressesMots(s, v, mots(s)[v].length, SAUTS), null, cle);
  }
});

test('table : chaque entrée désigne un verset connu', () => {
  for (const cle of Object.keys(SAUTS)) {
    const [s, v] = cle.split(':').map(Number);
    assert.ok(mots(s)[v]?.length, cle);
  }
});
