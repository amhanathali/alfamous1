// Remplacement « DigneDeFoi.info » → « blog.alfamous.ca », puis « DigneDeFoi » → « Blog » (scripts/remplacer-texte.mjs). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { remplacer, CHAMPS_ADRESSE } from '../scripts/remplacer-texte.mjs';

test('domaine puis nom, toutes casses', () => {
  assert.equal(remplacer('<strong>DigneDeFoi.info</strong> — Les'), '<strong>blog.alfamous.ca</strong> — Les');
  assert.equal(remplacer('le blog dignedefoi.info. Ma'), 'le blog blog.alfamous.ca. Ma');
  assert.equal(remplacer('<strong>#DigneDeFoi</strong>'), '<strong>#Blog</strong>');
  assert.equal(remplacer('méthodologie, isnad, DigneDeFoi </div>'), 'méthodologie, isnad, Blog </div>');
});

test('adresses et classes gardées', () => {
  assert.equal(remplacer('https://blog.alfamous.ca/2026/02/dignedefoi.html'), 'https://blog.alfamous.ca/2026/02/dignedefoi.html');
  assert.equal(remplacer('<article class="article-digneDeFoi">'), '<article class="article-digneDeFoi">');
  assert.ok(CHAMPS_ADRESSE.test('slug') && CHAMPS_ADRESSE.test('import.url') && !CHAMPS_ADRESSE.test('corps'));
});
