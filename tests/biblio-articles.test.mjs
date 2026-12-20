// Fiches automatiques des articles dans la bibliothèque (functions/biblio-articles-outils.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idFicheArticle, ficheDepuisArticle, liensDeLArticle, actionFiche } from '../functions/biblio-articles-outils.js';
import { evenement } from '../functions/annonces-outils.js';

const date = (s) => new Date(s);
const article = (extra = {}) => ({
  titre: 'La patience', resume: 'Un résumé.', auteurUid: 'u1', auteurNom: 'Amha', statut: 'publie', slug: 'la-patience',
  publieLe: date('2026-11-20T12:00:00Z'), republieLe: null, versets: ['2:153', '2:155'], racines: ['صبر'], lexique: ['patience'], ...extra,
});

test('identifiant de la fiche : art_ + identifiant de l\'article', () => {
  assert.equal(idFicheArticle('abc123'), 'art_abc123');
});

test('article publié : fiche publique « auto », type article, lien vers l\'article par son adresse', () => {
  const f = ficheDepuisArticle('abc', article());
  assert.equal(f.origine, 'auto');
  assert.equal(f.type, 'article');
  assert.equal(f.statut, 'publiee');
  assert.equal(f.cible, '#/article/la-patience');
  assert.equal(f.articleId, 'abc');
  assert.equal(f.titre, 'La patience');
  assert.equal(f.auteurs, 'Amha');
  assert.equal(f.annee, '2026');
  assert.equal(f.proposeParUid, 'u1');
  assert.deepEqual(f.liens, ['2:153', '2:155', 'r:صبر', 'l:patience']);
  assert.equal(f.creeLe.getTime(), date('2026-11-20T12:00:00Z').getTime(), 'la date de la fiche est celle de la publication');
});

test('sans adresse (article « en attente » jamais publié) : lien par l\'identifiant', () => {
  assert.equal(ficheDepuisArticle('abc', article({ slug: null, statut: 'attente' })).cible, '#/article/abc');
});

test('article brouillon, retiré ou masqué : pas de fiche', () => {
  for (const statut of ['brouillon', 'retire', 'masque']) assert.equal(ficheDepuisArticle('abc', article({ statut })), null, statut);
  assert.equal(ficheDepuisArticle('abc', null), null);
});

test('liens de la fiche : sans doublon, vides ignorés, 20 au plus', () => {
  assert.deepEqual(liensDeLArticle({ versets: ['2:1', '2:1', ' '], racines: ['', 'كتب'], lexique: [] }), ['2:1', 'r:كتب']);
  assert.equal(liensDeLArticle({ versets: Array.from({ length: 50 }, (_, i) => `2:${i + 1}`) }).length, 20);
});

test('actions : publication → écrire ; modification d\'un article publié → écrire ; retrait, masque, suppression → supprimer', () => {
  assert.ok(actionFiche('a', article({ statut: 'brouillon' }), article()).ecrire);
  assert.ok(actionFiche('a', article(), article({ titre: 'Autre' })).ecrire);
  assert.deepEqual(actionFiche('a', article(), article({ statut: 'retire' })), { supprimer: true });
  assert.deepEqual(actionFiche('a', article(), article({ statut: 'masque' })), { supprimer: true });
  assert.deepEqual(actionFiche('a', article(), null), { supprimer: true });
});

test('actions : un brouillon qui change ne fait rien', () => {
  assert.equal(actionFiche('a', article({ statut: 'brouillon' }), article({ statut: 'brouillon', titre: 'x' })), null);
  assert.equal(actionFiche('a', null, article({ statut: 'brouillon' })), null);
});

test('annonces : la création d\'une fiche automatique n\'annonce rien (l\'article a la sienne)', () => {
  const fiche = ficheDepuisArticle('abc', article());
  assert.equal(evenement('biblio', null, fiche), null);
  assert.equal(evenement('biblio', null, { ...fiche, origine: 'proposee' }), 'nouveau', 'une vraie fiche reste annoncée');
});
