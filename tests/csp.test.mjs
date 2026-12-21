// En-têtes de sécurité (audit, lot E, 14 déc. 2026) : firebase.json, servis aussi par le serveur local. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scriptsEnLigne, empreinte, entetesCommuns } from '../scripts/lib/csp.mjs';

const en = entetesCommuns('.');

test('chaque script en ligne (application, pages des articles) est autorisé par son empreinte', () => {
  const csp = en['Content-Security-Policy'];
  for (const s of scriptsEnLigne('.')) {
    assert.ok(!s.texte.includes('${'), `${s.fichier} : script en ligne avec interpolation, empreinte impossible`);
    assert.ok(csp.includes(empreinte(s.texte)), `${s.fichier} : empreinte ${empreinte(s.texte)} absente de firebase.json (script modifié ?)`);
  }
});

test('en-têtes posés pour toutes les adresses', () => {
  assert.equal(en['X-Content-Type-Options'], 'nosniff');
  assert.equal(en['Referrer-Policy'], 'strict-origin-when-cross-origin');
  const csp = en['Content-Security-Policy'];
  assert.match(csp, /frame-ancestors 'self' https:\/\/\*\.alfamous\.ca$/);
  // Rien de permissif pour les scripts : ni 'unsafe-inline', ni 'unsafe-eval' (WebAssembly seul permis, pour pdf.js),
  // ni domaine extérieur.
  const scripts = csp.match(/script-src ([^;]+)/)[1];
  assert.match(scripts, /'wasm-unsafe-eval'/);
  assert.doesNotMatch(scripts.replace("'wasm-unsafe-eval'", ''), /unsafe|https?:/);
  assert.match(csp, /object-src 'none'/);
  // Les images collées (data:) et préparées (blob:) sont lues par fetch : sans ces deux sources, coller une image échoue.
  assert.match(csp, /connect-src 'self' data: blob: /);
});
