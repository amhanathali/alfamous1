// Ménage de Storage (lot F de l'audit, constat S4) : quels dossiers sont examinés, lesquels sont orphelins.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dossierDe, dossiersAExaminer, estOrphelin, GARDE_JOURS } from '../functions/menage-stockage-outils.js';

const JOUR = 24 * 3600e3;
const MAINTENANT = Date.parse('2026-12-14T12:00:00Z');
const vieux = MAINTENANT - (GARDE_JOURS + 1) * JOUR;

test('dossierDe : document qui justifie chaque dossier', () => {
  assert.deepEqual(dossierDe('notes/u1/n9/images/a.png'), { prefixe: 'notes/u1/n9/', doc: 'notes/n9', champ: 'auteurUid', uid: 'u1' });
  assert.equal(dossierDe('biblio/u1/f2/livre.pdf').doc, 'biblio/f2');
  assert.equal(dossierDe('livres/u1/u1_2/source.pdf').doc, 'livresTravail/u1_2');
  assert.equal(dossierDe('livres/u1/u1_2/images/x.png').livreValide, true);
  assert.equal(dossierDe('livres/u1/u2_1/source.pdf').livreValide, false);
  assert.equal(dossierDe('articles/a1/images/x.png').doc, 'articles/a1');
  assert.equal(dossierDe('sons/ar_1.mp3'), null);
  assert.equal(dossierDe('notes/u1/a.png'), null); // pas de dossier de note : pas touché
});

test('dossiersAExaminer : un dossier par note, et seulement si tous ses fichiers sont anciens', () => {
  const fichiers = [
    { name: 'notes/u1/n1/images/a.png', updated: new Date(vieux).toISOString() },
    { name: 'notes/u1/n1/fichiers/b.pdf', updated: vieux },
    { name: 'notes/u1/n2/images/a.png', updated: vieux },
    { name: 'notes/u1/n2/images/b.png', updated: MAINTENANT - JOUR }, // note en cours : gardée
    { name: 'notes/u1/n3/images/a.png', updated: 'illisible' },
    { name: 'sons/ar_1.mp3', updated: vieux },
  ];
  assert.deepEqual(dossiersAExaminer(fichiers, MAINTENANT).map((d) => d.prefixe), ['notes/u1/n1/']);
});

test('estOrphelin : document absent, ou d\'un autre auteur', () => {
  const note = dossierDe('notes/u1/n1/images/a.png');
  assert.equal(estOrphelin(note, null), true);
  assert.equal(estOrphelin(note, { auteurUid: 'u2' }), true);
  assert.equal(estOrphelin(note, { auteurUid: 'u1' }), false);
  assert.equal(estOrphelin(dossierDe('articles/a1/images/x.png'), { auteurUid: 'qui que ce soit' }), false);
  assert.equal(estOrphelin(dossierDe('livres/u1/u2_1/source.pdf'), { titre: 'x' }), true);
  assert.equal(estOrphelin(dossierDe('biblio/u1/f1/a.pdf'), { proposeParUid: 'u1' }), false);
});
