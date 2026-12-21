// Minification à la construction (scripts/lib/minifier.mjs). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { minifier } from '../scripts/lib/minifier.mjs';

test('fichiers compactés à leur place : exports, imports et texte arabe conservés', async () => {
  const d = mkdtempSync(join(tmpdir(), 'alfamous-min-'));
  try {
    mkdirSync(join(d, 'js')); mkdirSync(join(d, 'css'));
    writeFileSync(join(d, 'package.json'), '{"type":"module"}');
    writeFileSync(join(d, 'js', 'a.js'), '// commentaire\nexport const mot = \'صلو\';\n');
    writeFileSync(join(d, 'js', 'b.js'), 'import { mot } from \'./a.js\';\nexport function doubler() {\n  const resultat = mot + mot;\n  return resultat;\n}\n');
    writeFileSync(join(d, 'css', 'app.css'), '/* commentaire */\n.a {\n  color: red;\n}\n');
    const { avant, apres } = minifier(d);
    assert.ok(apres > 0 && avant > 0);
    assert.match(readFileSync(join(d, 'js', 'a.js'), 'utf8'), /صلو/);
    assert.doesNotMatch(readFileSync(join(d, 'css', 'app.css'), 'utf8'), /commentaire/);
    assert.equal((await import(pathToFileURL(join(d, 'js', 'b.js')).href)).doubler(), 'صلوصلو');
  } finally { rmSync(d, { recursive: true, force: true }); }
});
