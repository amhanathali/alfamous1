// Tests de scripts/lib/composants.mjs : seuls les composants touchés sont mis en ligne.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { composantsModifies } from '../scripts/lib/composants.mjs';

test('une modification du site ne déploie que Hosting', () => {
  assert.deepEqual(composantsModifies(['src/js/accueil.js']), ['hosting']);
  assert.deepEqual(composantsModifies(['donnees/texte/001.json']), ['hosting']);
});

test('les règles Firestore ne déploient que Firestore', () => {
  assert.deepEqual(composantsModifies(['firestore.rules']), ['firestore']);
  assert.deepEqual(composantsModifies(['firestore.indexes.json']), ['firestore']);
});

test('les règles Storage et le CORS ne déploient que Storage', () => {
  assert.deepEqual(composantsModifies(['storage.rules']), ['storage']);
  assert.deepEqual(composantsModifies(['stockage-cors.json']), ['storage']);
});

test('les Cloud Functions ne déploient que Functions', () => {
  assert.deepEqual(composantsModifies(['functions/index.js']), ['functions']);
});

test('firebase.json touche tous les composants', () => {
  assert.deepEqual(composantsModifies(['firebase.json']), ['hosting', 'firestore', 'storage', 'functions']);
});

test('la documentation, les tests et GitHub ne déploient rien', () => {
  assert.deepEqual(composantsModifies(['CHANGELOG.md', 'docs/ARTICLES.md', 'tests/x.test.mjs', '.github/workflows/tests.yml']), []);
});

test('les scripts locaux ne déploient rien, sauf ceux qui construisent le site', () => {
  assert.deepEqual(composantsModifies(['scripts/importer.mjs']), []);
  assert.deepEqual(composantsModifies(['scripts/construire.mjs']), ['hosting']);
  assert.deepEqual(composantsModifies(['scripts/lib/vendor.mjs']), ['hosting']);
});

test('un fichier inconnu déploie le site par prudence ; les chemins Windows sont acceptés', () => {
  assert.deepEqual(composantsModifies(['inconnu.bin']), ['hosting']);
  assert.deepEqual(composantsModifies(['functions\\index.js', 'src\\x.js']), ['hosting', 'functions']);
});

test('plusieurs composants sont rendus dans un ordre stable', () => {
  assert.deepEqual(composantsModifies(['functions/a.js', 'firestore.rules', 'src/a.js']), ['hosting', 'firestore', 'functions']);
});
