import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fonctionsModifiees } from '../scripts/lib/fonctions-modifiees.mjs';

const ent = "import { a } from './outils.js';\nimport { b } from './lire.js';\nconst x = 1;\n";
const idx = (bloc2 = 'return 2;') => `${ent}export const un = onCall(() => { return a(); });\nexport const deux = onCall(() => { ${bloc2} b(); });\nexport const trois = onCall(() => 3);\n`;
const textes = { 'functions/index.js': idx(), 'functions/outils.js': "export const a = 1;", 'functions/lire.js': "import { a } from './outils.js';\nexport const b = a;", 'functions/autre.js': 'export const z = 1;' };

test('--rapide : seule la fonction dont le texte change', () => {
  assert.deepEqual(fonctionsModifiees(['functions/index.js'], { ...textes, 'functions/index.js': idx('return 9;') }, idx()), ['deux']);
});
test('--rapide : un fichier d\'aide touche ses utilisateurs, y compris par un fichier intermédiaire', () => {
  assert.deepEqual(fonctionsModifiees(['functions/outils.js'], textes, idx()), ['un', 'deux']);
  assert.deepEqual(fonctionsModifiees(['functions/lire.js'], textes, idx()), ['deux']);
});
test('--rapide : doute (en-tête, suppression, package.json, rien trouvé) → null = tout', () => {
  assert.equal(fonctionsModifiees(['functions/index.js'], { ...textes, 'functions/index.js': idx().replace('const x = 1;', 'const x = 2;') }, idx()), null);
  assert.equal(fonctionsModifiees(['functions/index.js'], { ...textes, 'functions/index.js': idx().replace(/export const trois.*\n/, '') }, idx()), null);
  assert.equal(fonctionsModifiees(['functions/package.json'], textes, idx()), null);
  assert.equal(fonctionsModifiees(['functions/autre.js'], textes, idx()), null);
});
test('--rapide : fin de ligne CRLF sans effet', () => {
  assert.deepEqual(fonctionsModifiees(['functions/index.js'], { ...textes, 'functions/index.js': idx('return 9;').replace(/\n/g, '\r\n') }, idx()), ['deux']);
});
