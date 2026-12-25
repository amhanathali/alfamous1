// Suppression de son compte : vérifications et réécriture des signatures (functions/suppression.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { validerNom } from '../functions/noms-outils.js';
import { signatureHtml } from '../src/js/profil-outils.js';

test('« Ancien membre » : nom réservé, signature sans lien', () => {
  assert.throws(() => validerNom('ancien  Membre'), { code: 'invalid-argument' });
  assert.doesNotMatch(signatureHtml('Ancien membre', 'u1'), /<a/);
  assert.match(signatureHtml('Amina', 'u1'), /<a/);
});

test('demande : connecté, mot de passe récent, pas un admin', async () => {
  const { verifierSuppression } = await import('../functions/suppression.js');
  const t = 1_800_000_000;
  const auth = (token) => ({ uid: 'u', token: { auth_time: t - 60, ...token } });
  assert.equal(verifierSuppression(auth(), t * 1000), 'u');
  assert.throws(() => verifierSuppression(null), { code: 'unauthenticated' });
  assert.throws(() => verifierSuppression(auth({ niveau: 3 }), t * 1000), { code: 'failed-precondition' });
  assert.throws(() => verifierSuppression(auth({ auth_time: t - 3600 }), t * 1000), /mot de passe/);
});

test('ce qui est privé ; le nom reste réservé au même courriel vérifié', async () => {
  const { estPrive } = await import('../functions/suppression.js');
  const { empreinteCourriel, peutReprendre } = await import('../functions/noms-outils.js');
  assert.deepEqual([estPrive('notes', { publie: false }), estPrive('notes', { publie: true }), estPrive('articles', { statut: 'retire' }), estPrive('commentaires', {})], [true, false, false, false]);
  const r = { empreinte: empreinteCourriel('A@x.ca') };
  assert.deepEqual([peutReprendre(r, { courriel: 'a@x.ca', verifie: true }), peutReprendre(r, { courriel: 'a@x.ca', verifie: false }), peutReprendre(r, { courriel: 'b@x.ca', verifie: true }), peutReprendre(r, {})], [true, false, false, false]);
});

test('hypothèses partagées : effaçables avec le compte, repérées par leur champ uid', async () => {
  const { EFFACABLES } = await import('../functions/suppression.js');
  assert.ok(EFFACABLES.includes('hypotheses'));
});
