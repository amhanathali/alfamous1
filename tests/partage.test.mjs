// Partager (src/js/partage-outils.js, 11 déc. 2026). npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { adresseComplete, liensPartage } from '../src/js/partage-outils.js';

test('adresse complète : application, page publique, adresse interne', () => {
  assert.equal(adresseComplete('https://atelier.alfamous.ca/', ''), 'https://atelier.alfamous.ca/');
  assert.equal(adresseComplete('https://atelier.alfamous.ca', '/articles/kofr/'), 'https://atelier.alfamous.ca/articles/kofr/');
  assert.equal(adresseComplete('https://atelier.alfamous.ca', '#/temoignage/abc'), 'https://atelier.alfamous.ca/#/temoignage/abc');
  assert.equal(adresseComplete('https://x.y', 'https://autre.site/p'), 'https://autre.site/p');
});

test('liens des services : adresse et titre encodés', () => {
  const l = liensPartage({ titre: 'Kofr & Chokr', url: 'https://a.b/#/x?y=1' });
  assert.deepEqual(l.map((x) => x.id), ['whatsapp', 'facebook', 'x', 'telegram', 'courriel']);
  assert.ok(l.every((x) => !/[ &]Chokr/.test(x.href)));
  assert.ok(l.find((x) => x.id === 'facebook').href.endsWith(encodeURIComponent('https://a.b/#/x?y=1')));
  assert.ok(l.find((x) => x.id === 'courriel').href.startsWith('mailto:?subject=Kofr%20%26%20Chokr'));
});
