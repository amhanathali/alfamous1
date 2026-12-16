// Tests de la reconnaissance de langue d'un texte (voix de l'appareil) : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { langueDuTexte } from '../src/js/langue-texte.js';

test('arabe : reconnu aux caractères arabes, voyelles comprises', () => {
  assert.equal(langueDuTexte('بِسْمِ'), 'ar');
  assert.equal(langueDuTexte('بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ'), 'ar');
});

test('français : accents, mots courants ; par défaut le français', () => {
  assert.equal(langueDuTexte('Le choix est donc simple'), 'fr');
  assert.equal(langueDuTexte('être'), 'fr');
  assert.equal(langueDuTexte('kitab'), 'fr', 'mot latin sans indice : français par défaut');
  assert.equal(langueDuTexte(''), 'fr');
  assert.equal(langueDuTexte('  '), 'fr');
});

test('anglais : mots courants anglais', () => {
  assert.equal(langueDuTexte('the book of the mind and the heart'), 'en');
  assert.equal(langueDuTexte('It is not the end'), 'en');
});

test('mélange : l\'arabe l\'emporte s\'il est majoritaire', () => {
  assert.equal(langueDuTexte('Le mot بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ'), 'ar');
});
