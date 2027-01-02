// Page « Consignes » : identifiant, comparaison avant/après, contrôle d'une mise à jour.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idConsigne, comparer, nbChangements, verifierMiseAJour, ordreSuivant } from '../src/js/consignes-version-outils.js';

test('identifiant sans accents, 40 caractères au plus', () => {
  assert.equal(idConsigne('Étudier un mot ou une racine'), 'etudier-un-mot-ou-une-racine');
  assert.equal(idConsigne('M’aider à publier'), 'm-aider-a-publier');
  assert.equal(idConsigne(' ??? '), '');
  assert.ok(idConsigne('a'.repeat(80)).length <= 40);
});

test('comparaison avant/après : lignes ajoutées, retirées, communes', () => {
  const c = comparer('a\nb\nc', 'a\nc\nd');
  assert.deepEqual(c.map((x) => x.t + x.texte), ['=a', '-b', '=c', '+d']);
  assert.deepEqual(nbChangements(c), { ajoutes: 1, retires: 1 });
  assert.deepEqual(nbChangements(comparer('x', 'x')), { ajoutes: 0, retires: 0 });
});

test('mise à jour : raison requise, genre pour une consigne neuve, nom déjà pris, taille', () => {
  const ok = { texte: 'x', titre: 'Titre', raison: 'Plus clair' };
  assert.equal(verifierMiseAJour(ok), '');
  assert.match(verifierMiseAJour({ ...ok, raison: ' ' }), /pourquoi/);
  assert.match(verifierMiseAJour({ ...ok, texte: ' ' }), /vide/);
  assert.match(verifierMiseAJour({ ...ok, texte: 'x'.repeat(10001) }), /trop longue/);
  assert.match(verifierMiseAJour({ ...ok, titre: '' }), /titre/);
  const neuve = { ...ok, raison: '', neuve: true, id: 'titre', genre: 'tache' };
  assert.equal(verifierMiseAJour(neuve), '');
  assert.match(verifierMiseAJour({ ...neuve, genre: 'autre' }), /genre/);
  assert.match(verifierMiseAJour({ ...neuve, id: '' }), /lettres/);
  assert.match(verifierMiseAJour({ ...neuve, idPris: true }), /déjà/);
  assert.equal(ordreSuivant([{ genre: 'texte', ordre: 3 }], 'texte'), 4);
});
