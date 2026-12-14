// Lot F de l'audit : la liste blanche des types de fichiers est la même dans l'application (TYPES_FICHIER) et dans
// storage.rules (typeAccepte), sinon l'application accepterait un fichier que Storage refuse, ou l'inverse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MOTIF_TYPES } from '../src/js/notes-riches-outils.js';

test('storage.rules et notes-riches-outils.js : même liste blanche de types', () => {
  const regles = readFileSync(new URL('../storage.rules', import.meta.url), 'utf8');
  const m = regles.match(/function typeAccepte\(\) \{\s*return request\.resource\.contentType\.matches\('([^']+)'\);/);
  assert.ok(m, 'typeAccepte() introuvable dans storage.rules');
  assert.equal(m[1].replace(/\\\\/g, '\\'), MOTIF_TYPES);
});
