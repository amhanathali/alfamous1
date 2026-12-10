// Fichiers d'interprétations : nom de l'auteur à l'export, vérifié à l'import (10 déc. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { nomFichierAuteur, refusFichier, signeesAilleurs } from '../src/js/fichiers-auteur.js';

test('nom du fichier exporté : le nom de l\'auteur', () => {
  assert.equal(nomFichierAuteur('Amha Nathali', 'versets'), 'Amha Nathali - Versets.txt');
  assert.equal(nomFichierAuteur('Zoé  d\'Été / x', 'lexique'), 'Zoé d\'Été - x - Lexique.txt');
});

test('import : le fichier doit porter le nom exact de l\'auteur', () => {
  const r = (fichier, auteur = 'Amha Nathali', genre = 'versets', texte = '') => refusFichier({ fichier, auteur, genre, texte });
  for (const f of ['Amha Nathali.txt', 'Amha Nathali - Versets.txt', 'Amha Nathali - Versets (1).txt', 'Amha Nathali (2).TXT']) assert.equal(r(f), null, f);
  for (const f of ['Afrukh Ifereles.txt', 'amha nathali.txt', 'Amha.txt', 'Interpretations-Amha-Nathali.txt', 'Amha Nathali x.txt']) assert.match(r(f), /ne porte pas votre nom/, f);
  assert.match(r('Amha Nathali - Lexique.txt'), /fichier du lexique/);
  assert.equal(r('Élie (2).txt', 'Élie (2)'), null);
  assert.equal(r('Élie.txt', 'Élie'), null, 'accents décomposés (Mac)');
});

test('import : l\'en-tête du fichier est vérifié aussi', () => {
  const tete = (q, n) => `# ${q} de ${n} (Alfamous) — format tanzil\n1|1|x`;
  const r = (genre, texte) => refusFichier({ fichier: 'Amha Nathali.txt', auteur: 'Amha Nathali', genre, texte });
  assert.match(r('versets', tete('Interprétations', 'Afrukh Ifereles')), /Afrukh Ifereles/);
  assert.match(r('lexique', tete('Interprétations', 'Amha Nathali')), /de versets/);
  assert.equal(r('versets', tete('Interprétations', 'Amha Nathali')), null);
});

test('interprétations de même signature sous un autre compte', () => {
  const docs = [{ auteurNom: 'A', auteurUid: 'x' }, { auteurNom: 'A', auteurUid: null }, { auteurNom: 'A', auteurUid: 'moi' }, { auteurNom: 'B', auteurUid: 'y' }];
  assert.equal(signeesAilleurs(docs, 'A', 'moi').length, 2);
});
