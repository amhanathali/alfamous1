// Bouton « Installer Alfamous » : mode selon l'appareil, bandeau de l'accueil.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { modeInstallation, bandeauVisible, JOURS_PLUS_TARD } from '../src/js/installation-outils.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
test('mode selon l\'appareil', () => {
  assert.equal(modeInstallation({ ua: IPHONE, points: 5 }), 'ios');
  assert.equal(modeInstallation({ ua: IPHONE, installee: true }), 'installee');
  assert.equal(modeInstallation({ ua: `${IPHONE} [FBAN/FBIOS;FBAV/450]` }), 'ios-integre');
  assert.equal(modeInstallation({ ua: MAC, points: 5 }), 'ios'); // iPad
  assert.equal(modeInstallation({ ua: MAC }), '');
  assert.equal(modeInstallation({ ua: 'Mozilla/5.0 (Windows NT 10.0) Chrome/140', invitation: true }), 'native');
  assert.equal(modeInstallation({ ua: 'Mozilla/5.0 (Windows NT 10.0; rv:140.0) Firefox/140.0' }), '');
});
test('bandeau : accueil seulement, plus tard un mois, c\'est fait', () => {
  const t = 1e12; const jour = 86400000;
  assert.ok(bandeauVisible({ mode: 'ios', hash: '' }) && bandeauVisible({ mode: 'native', hash: '#/' }));
  assert.ok(!bandeauVisible({ mode: 'ios', hash: '#/lexique' }));
  assert.ok(!bandeauVisible({ mode: 'installee', hash: '' }) && !bandeauVisible({ mode: '', hash: '' }));
  assert.ok(!bandeauVisible({ mode: 'ios', refus: String(t), maintenant: t + jour }));
  assert.ok(bandeauVisible({ mode: 'ios', refus: String(t), maintenant: t + (JOURS_PLUS_TARD + 1) * jour }));
  assert.ok(!bandeauVisible({ mode: 'ios', refus: 'jamais' }) && bandeauVisible({ mode: 'native', refus: 'jamais' }));
});
