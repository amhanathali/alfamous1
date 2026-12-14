// En-têtes de sécurité (audit, lot E, 14 déc. 2026) : firebase.json, servis aussi par le serveur local. npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scriptsEnLigne, empreinte, entetesCommuns } from '../scripts/lib/csp.mjs';

const en = entetesCommuns('.');

test('chaque script en ligne (application, pages des articles) est autorisé par son empreinte', () => {
  const csp = en['Content-Security-Policy-Report-Only'];
  for (const s of scriptsEnLigne('.')) {
    assert.ok(!s.texte.includes('${'), `${s.fichier} : script en ligne avec interpolation, empreinte impossible`);
    assert.ok(csp.includes(empreinte(s.texte)), `${s.fichier} : empreinte ${empreinte(s.texte)} absente de firebase.json (script modifié ?)`);
  }
});

test('en-têtes posés pour toutes les adresses', () => {
  assert.equal(en['X-Content-Type-Options'], 'nosniff');
  assert.equal(en['Referrer-Policy'], 'strict-origin-when-cross-origin');
  assert.match(en['Content-Security-Policy'], /^frame-ancestors 'self' https:\/\/\*\.alfamous\.ca$/);
  // Rien de permissif pour les scripts : ni 'unsafe-inline', ni 'unsafe-eval', ni domaine extérieur.
  const scripts = en['Content-Security-Policy-Report-Only'].match(/script-src ([^;]+)/)[1];
  assert.doesNotMatch(scripts, /unsafe|https?:/);
  assert.match(en['Content-Security-Policy-Report-Only'], /object-src 'none'/);
});
