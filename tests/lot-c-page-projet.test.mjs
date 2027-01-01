// Lot C « vues et parcours » (31 déc. 2026) : la page d'un projet montre l'étape suivante, sans cul-de-sac.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { etapeProjet, adresseChercher } from '../src/js/projets-etape-outils.js';

const src = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');

test('un seul bouton principal : l’étape suivante, selon le type et l’état', () => {
  const e = (type, x = {}) => etapeProjet({ type, vide: false, ...x });
  for (const t of ['exploration', 'mot', 'verset', 'article', 'contenu']) assert.equal(e(t, { vide: true }), 'recherche', t);
  assert.equal(e('exploration'), ''); assert.equal(e('mot'), 'interpreter'); assert.equal(e('verset'), 'interpreter');
  assert.equal(e('article'), 'dossier'); assert.equal(e('article', { article: true, vide: true }), 'article');
  assert.equal(e('livre', { vide: true }), 'livre'); assert.equal(e('livre', { resultat: true }), 'voir');
  assert.equal(e('contenu'), 'deposer');
  for (const t of ['mot', 'verset', 'contenu']) assert.equal(e(t, { resultat: true }), 'voir', t);
  assert.doesNotMatch(src('projet-page.js'), /btn principal[^"]*" data-proj-(interpreter|dossier)/);
});

test('« Chercher les versets » : la recherche, le verset ou la racine du projet, sinon l’accueil', () => {
  assert.equal(adresseChercher({ recherches: [{ cle: '#/q/2' }] }), '#/q/2');
  assert.equal(adresseChercher({ recherches: [], question: { racine: 'سلم' } }), `#/q/${encodeURIComponent('r:سلم')}`);
  assert.equal(adresseChercher({ recherches: [], question: { ref: '2:153' } }), '#/q/2%3A153');
  assert.equal(adresseChercher({ recherches: [], question: {} }), '#/');
});

test('sans verset : une carte en haut ; en lecture : archiver et supprimer, toujours confirmés ; rattacher', () => {
  assert.match(src('atelier-sources.js'), /n’a pas encore de verset/);
  assert.match(src('projet-page.js'), /data-lect-archiver/); assert.match(src('projet-page.js'), /data-lect-supprimer/);
  assert.doesNotMatch(src('projet-page.js'), /archiverProjet\(/);
  assert.match(src('projet-page.js'), /Rattacher une interprétation déjà publiée/);
  assert.match(src('projets-etape.js'), /F\.where\('auteurUid', '==', session\.utilisateur\.uid\)/);
});
