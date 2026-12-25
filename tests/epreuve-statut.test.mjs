import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chiffresEpreuve, peutEtreEprouve, fabriquerEpreuve, phraseStatut, apresModification } from '../src/js/epreuve-statut-outils.js';

const corps = (tient, resiste, nsp = '') => `SENS ÉPROUVÉ : un sens\nTIENT : ${tient}\nRÉSISTE : ${resiste}\nNE SAIS PAS : ${nsp}\nLES PLUS FAIBLES : aucun\nAVIS : GARDER\nSENS PRÉCISÉ : aucun`;
const depot = (refs, etudies = 0) => ({ refs, etudies, racine: 'سلم' });

test('chiffres : tous classés → total = étudiés = classés, les références qui résistent sont gardées', () => {
  const refs = ['2:1', '2:2', '2:3'];
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '2:2', '2:3') }, depot(refs, 2));
  assert.equal(ch.total, 5); assert.equal(ch.etudies, 5); assert.equal(ch.classes, 5);
  assert.deepEqual(ch.resistent, ['2:2']);
  assert.ok(peutEtreEprouve(ch));
});
test('chiffres : versets manquants → éprouvé impossible', () => {
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '', '') }, depot(['2:1', '2:2', '2:3'], 0));
  assert.equal(ch.total, 3); assert.equal(ch.etudies, 1); assert.equal(peutEtreEprouve(ch), false);
  assert.equal(fabriquerEpreuve(ch, { eprouve: true, par: 'Nora', le: 'T' }).statut, 'provisoire');
});
test('chiffres : dépôt inconnu ou autre bloc → rien', () => {
  assert.equal(chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('', '') }, null), null);
  assert.equal(chiffresEpreuve({ type: 'LEXIQUE', corps: '' }, depot(['2:1'])), null);
});
test('versets hors dossier : jamais comptés ni gardés', () => {
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '9:9') }, depot(['2:1', '2:2']));
  assert.equal(ch.etudies, 1); assert.deepEqual(ch.resistent, []);
});
test('éprouvé déclaré quand tout est classé', () => {
  const ch = { total: 4, etudies: 4, classes: 4, resistent: [] };
  const e = fabriquerEpreuve(ch, { eprouve: true, par: 'Nora', le: new Date(2026, 11, 25) });
  assert.equal(e.statut, 'eprouve'); assert.equal(e.par, 'Nora');
  assert.equal(phraseStatut(e), 'éprouvé par Nora, le 25 déc. · 4 versets');
});
test('provisoire : phrase avec les chiffres', () => {
  const e = fabriquerEpreuve({ total: 127, etudies: 47, classes: 47, resistent: ['2:1', '3:4'] }, { par: 'Nora', le: null });
  assert.equal(phraseStatut(e), 'provisoire · 47 versets étudiés sur 127 · 2 références résistent');
  assert.equal(phraseStatut(null), '');
});
test('un « éprouvé » aux chiffres incomplets s\'affiche provisoire', () => {
  assert.match(phraseStatut({ statut: 'eprouve', total: 10, etudies: 9, classes: 9, resistent: [], par: 'X' }), /^provisoire/);
});
test('texte modifié : l\'éprouvé tombe, le provisoire reste', () => {
  assert.equal(apresModification({ statut: 'eprouve' }), null);
  assert.deepEqual(apresModification({ statut: 'provisoire', total: 1 }), { statut: 'provisoire', total: 1 });
  assert.equal(apresModification(undefined), null);
});
