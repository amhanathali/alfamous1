import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adressesMots, FUSIONS } from '../src/js/mots-audio-outils.js';
import { SAUTS } from '../src/js/mots-audio-table.js';

const numeros = (a) => a.map((u) => Number(u.slice(-7, -4)));
const mots = (s) => JSON.parse(readFileSync(new URL(`../donnees/mots/${String(s).padStart(3, '0')}.json`, import.meta.url))).versets;

test('adresses : rangs des signes de pause sautés', () => {
  assert.equal(adressesMots(1, 1, 4, SAUTS)[0], 'https://audio.qurancdn.com/wbw/001_001_001.mp3');
  assert.deepEqual(numeros(adressesMots(2, 2, mots(2)[2].length, SAUTS)), [1, 2, 3, 4, 6, 8, 9]);
});

test('deux mots réunis chez eux : un seul son pour les deux, les suivants décalés', () => {
  for (const [cle, i] of Object.entries(FUSIONS)) {
    const [s, v] = cle.split(':').map(Number);
    const a = adressesMots(s, v, mots(s)[v].length, SAUTS);
    assert.equal(a.length, mots(s)[v].length, cle);
    assert.equal(a[i], a[i + 1], cle);
    assert.equal(new Set(a).size, a.length - 1, cle);
  }
  assert.deepEqual(numeros(adressesMots(13, 37, mots(13)[37].length, SAUTS)).slice(7, 9), [9, 9]);
});

test('36:52 : seul le septième mot est sans son', () => {
  const a = adressesMots(36, 52, mots(36)[52].length, SAUTS);
  assert.deepEqual(a.flatMap((u, i) => (u ? [] : [i])), [6]);
  assert.equal(numeros([a[5], a[7]]).join(), '6,9');
});

test('table : chaque entrée désigne un verset connu', () => {
  for (const cle of Object.keys(SAUTS)) {
    const [s, v] = cle.split(':').map(Number);
    assert.ok(mots(s)[v]?.length, cle);
  }
});
