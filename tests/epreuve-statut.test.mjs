import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chiffresEpreuve, peutEtreEprouve, toutClasse, fabriquerEpreuve, phraseStatut, apresModification, RESISTENT_MAX } from '../src/js/epreuve-statut-outils.js';

const corps = (tient, resiste, nsp = '') => `SENS ÉPROUVÉ : un sens\nTIENT : ${tient}\nRÉSISTE : ${resiste}\nNE SAIS PAS : ${nsp}\nLES PLUS FAIBLES : aucun\nAVIS : GARDER\nSENS PRÉCISÉ : aucun`;
const depot = (refs, etudies = 0) => ({ refs, etudies, racine: 'سلم' });

test('chiffres : tous classés → total = étudiés = classés, les références qui résistent sont gardées', () => {
  const refs = ['2:1', '2:2', '2:3'];
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '2:2', '2:3') }, depot(refs, 2));
  assert.equal(ch.total, 5); assert.equal(ch.etudies, 5); assert.equal(ch.classes, 5);
  assert.deepEqual(ch.resistent, ['2:2']);
  assert.equal(ch.nbResistent, 1); assert.equal(ch.nbNeSaisPas, 1);
  assert.ok(toutClasse(ch)); assert.equal(peutEtreEprouve(ch), false); // une référence résiste, une est indécise
});
test('chiffres : versets manquants → éprouvé impossible', () => {
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '', '') }, depot(['2:1', '2:2', '2:3'], 0));
  assert.equal(ch.total, 3); assert.equal(ch.etudies, 1); assert.equal(peutEtreEprouve(ch), false);
  assert.equal(fabriquerEpreuve(ch, { confirme: true, par: 'Nora', le: 'T' }).statut, 'provisoire');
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
  const ch = { total: 4, etudies: 4, classes: 4, resistent: [], nbResistent: 0, nbNeSaisPas: 0, sens: 'la paix' };
  const e = fabriquerEpreuve(ch, { confirme: true, par: 'Nora', le: new Date(2026, 11, 25) });
  assert.equal(e.sens, 'la paix');
  assert.equal(e.statut, 'eprouve'); assert.equal(e.par, 'Nora');
  assert.equal(phraseStatut(e), 'éprouvé par Nora, le 25 déc. · 4 versets');
});
test('provisoire : phrase avec les chiffres', () => {
  const e = fabriquerEpreuve({ total: 127, etudies: 47, classes: 47, resistent: ['2:1', '3:4'] }, { par: 'Nora', le: null });
  assert.equal(e.sens, undefined); // sans confirmation du membre, aucun sens n'est enregistré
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

test("des versets résistent : « mis à l'épreuve », jamais « éprouvé » (correction 2)", () => {
  const ch = { total: 127, etudies: 127, classes: 127, resistent: ['2:1'], nbResistent: 35, nbNeSaisPas: 0, sens: 'x' };
  const e = fabriquerEpreuve(ch, { confirme: true, par: 'Nora', le: new Date(2026, 11, 25) });
  assert.equal(e.statut, 'mise');
  assert.equal(phraseStatut(e), "mis à l'épreuve par Nora, le 25 déc. · 35 versets sur 127 résistent");
  assert.doesNotMatch(phraseStatut({ ...e, statut: 'eprouve' }), /^éprouvé/); // même un « éprouvé » mal écrit ne s'affiche pas ainsi
});
test('des versets indécis : mis à l\'épreuve aussi', () => {
  const ch = { total: 10, etudies: 10, classes: 10, resistent: [], nbResistent: 0, nbNeSaisPas: 3 };
  const e = fabriquerEpreuve(ch, { confirme: true, par: 'Nora', le: null });
  assert.equal(e.statut, 'mise'); assert.match(phraseStatut(e), /3 ne se décident pas/);
});
test('le vrai nombre qui résiste est gardé au-delà de la liste coupée à 60 (correction 3)', () => {
  const refs = Array.from({ length: 100 }, (_, i) => `2:${i + 1}`);
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('', refs.join(', ')) }, depot(refs));
  assert.equal(ch.resistent.length, RESISTENT_MAX); assert.equal(ch.nbResistent, 100);
  const e = fabriquerEpreuve(ch, { confirme: true, par: 'N', le: null });
  assert.equal(e.nbResistent, 100); assert.match(phraseStatut(e), /100 versets sur 100 résistent/);
});
test('le sens éprouvé est lu dans le bloc et gardé (400 caractères au plus) (correction 1)', () => {
  const ch = chiffresEpreuve({ type: 'ÉPREUVE', corps: corps('2:1', '').replace('SENS ÉPROUVÉ : un sens', `SENS ÉPROUVÉ : ${'a'.repeat(500)}`) }, depot(['2:1']));
  assert.equal(ch.sens.length, 400);
  assert.equal(fabriquerEpreuve(ch, { confirme: false, par: 'N', le: null }).sens, undefined);
});
test('garde : la fenêtre du statut montre les deux textes et exige la case « C\'est bien le sens que j\'ai éprouvé »', async () => {
  const { readFileSync } = await import('node:fs');
  const w = readFileSync(new URL('../src/js/retour-ia-statut.js', import.meta.url), 'utf8');
  assert.match(w, /Ton interprétation publiée/); assert.match(w, /Sens éprouvé/);
  assert.match(w, /C’est bien le sens que j’ai éprouvé/); assert.match(w, /data-statut-ok disabled/);
});

test('tout est classé mais pas encore confirmé : « 65 versets classés sur 65 », pas « étudiés » (détail du 26 déc.)', () => {
  const e = fabriquerEpreuve({ total: 65, etudies: 65, classes: 65, resistent: [], nbResistent: 0, nbNeSaisPas: 0 }, { par: 'N', le: null });
  assert.equal(e.statut, 'provisoire');
  assert.equal(phraseStatut(e), 'provisoire · 65 versets classés sur 65');
});
