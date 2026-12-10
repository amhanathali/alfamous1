// Réunion des commentaires de versets aux interprétations, retrait des doublons (scripts/reunir-commentaires.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { planifier, reunirTextes, uidImport } from '../scripts/lib/reunir-commentaires.mjs';

const I = (cle, uid, nom, texte, x = {}) => ({ id: `${cle.replace(':', '-')}_${uid}`, cle, auteurUid: uid, auteurNom: nom, texte, creeLe: '2026-12-01', nbVersions: 1, masque: null, ...x });
const C = (id, type, cle, uid, nom, texte, creeLe = '2026-12-02', x = {}) => ({ id, type, cle, auteurUid: uid, auteurNom: nom, texte, creeLe, nbVersions: 1, masque: null, ...x });

test('textes réunis sans répétition', () => {
  assert.equal(reunirTextes(['a b', 'c', 'a  b', '']), 'a b\n\nc');
  assert.equal(reunirTextes(['b', 'a b c']), 'a b c');
  assert.equal(uidImport('Afrukh Ifereles'), 'import-afrukh-ifereles');
});

test('commentaires de versets : ajoutés à l\'interprétation de leur auteur, ou en font une', () => {
  const p = planifier({
    interpretations: [I('1:1', 'u', 'A', 'Texte'), I('1:2', 'u', 'A', 'Seul'), I('1:1', 'v', 'B', 'Autre')],
    commentaires: [C('c2', 'verset', '1:1', 'u', 'A', 'second', '2026-12-04'), C('c1', 'verset', '1:1', 'u', 'A', 'premier', '2026-12-03', { article: { titre: 'T' } }),
      C('c3', 'verset', '1:1', 'u', 'A', 'Texte', '2026-12-05', { article: { titre: 'X' } }), C('c4', 'verset', '2:1', null, 'C D', 'sans compte')],
  });
  assert.equal(p.interpretations.length, 2);
  const [a, b] = p.interpretations;
  assert.equal(a.texte, 'Texte\n\npremier\n(Tiré de l\'article « T »)\n\nsecond');
  assert.deepEqual([a.cible, a.commentaires.length, a.retirer.length], ['1-1_u', 3, 0]);
  assert.deepEqual([b.cible, b.base, b.nom, b.texte], ['2-1_import-c-d', null, 'C D', 'sans compte']);
});

test('rattachement au compte du même nom (seulement les auteurs demandés)', () => {
  const p = planifier({
    interpretations: [I('1:1', 'vieux', 'A', 'x'), I('1:2', 'vieux', 'B', 'y')],
    commentaires: [C('l1', 'lexique', 'k', null, 'A', 'z'), C('l2', 'lexique', 'k', 'neuf', 'A', 'z', '2026-12-09')],
    comptes: new Map([['A', 'neuf']]),
  });
  assert.deepEqual(p.interpretations.map((x) => [x.cible, x.retirer.map((d) => d.id)]), [['1-1_neuf', ['1-1_vieux']]]);
  assert.deepEqual(p.lexique.map((x) => [x.garder.id, x.uid, x.texte, x.supprimer.map((d) => d.id)]), [['l1', 'neuf', 'z', ['l2']]]);
});

test('lexique : doublons d\'un même compte réunis ; deux auteurs gardés ; masqué et trop long laissés', () => {
  const p = planifier({
    interpretations: [],
    commentaires: [C('a', 'lexique', 'k', 'u', 'A', ''), C('b', 'lexique', 'k', 'u', 'A', 'texte', '2026-12-03'), C('c', 'lexique', 'k', 'v', 'B', 'texte'),
      C('m', 'verset', '1:1', 'u', 'A', '', '2026-12-01', { masque: {} }),
      C('g1', 'verset', '1:2', 'u', 'A', 'x'.repeat(3000)), C('g2', 'verset', '1:2', 'u', 'A', 'y'.repeat(3000))],
  });
  assert.deepEqual(p.lexique.map((x) => [x.garder.id, x.texte, x.supprimer.length]), [['a', 'texte', 1]]);
  assert.deepEqual(p.ignores.map((x) => x.id).sort(), ['g1', 'g2', 'm']);
  assert.equal(p.interpretations.length, 0);
});

test('relancé : plus rien à faire', () => {
  const p = planifier({ interpretations: [I('1:1', 'u', 'A', 'x')], commentaires: [C('a', 'lexique', 'k', 'u', 'A', 'y'), C('b', 'article', 'k', 'u', 'A', 'y')] });
  assert.deepEqual([p.interpretations.length, p.lexique.length], [0, 0]);
});
