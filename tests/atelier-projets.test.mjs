// Page « Mes projets » et sous-page « Interpréter » (31 déc. 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { vueDeLAdresse, filtresParType, projetsVus, adresseTitre, adressePage, changerGenre, genreDeProjet, GENRES } from '../src/js/atelier-projets-outils.js';

const src = (f) => readFileSync(new URL(`../src/js/${f}`, import.meta.url), 'utf8');
const p = (id, type, titre) => ({ id, projet: { type, titre, recherches: [], refs: {}, question: null } });
const liste = [p('a', 'mot', 'La racine سلم'), p('b', 'verset', 'Verset 68.35'), p('c', 'article', 'Un article')];

test('adresses : « ?projets » ouvre la liste ; seul, ?projet= et ?article= ouvrent « Interpréter »', () => {
  assert.equal(vueDeLAdresse('#/atelier?projets'), 'projets');
  for (const h of ['#/atelier', '#/atelier?projet=x', '#/atelier?article=y']) assert.equal(vueDeLAdresse(h), 'interpreter');
});

test('filtres avec leur nombre, recherche, et où mène un titre', () => {
  assert.deepEqual(filtresParType(liste).map((x) => `${x[1]} ${x[2]}`), ['Tous 3', 'Exploration 0', 'Mot 1', 'Verset 1', 'Article 1', 'Livre 0', 'Contenu 0']);
  assert.deepEqual(projetsVus(liste, 'mot', '').map((x) => x.id), ['a']);
  assert.deepEqual(projetsVus(liste, 'tous', 'article').map((x) => x.id), ['c']);
  assert.deepEqual(projetsVus(liste, 'verset', 'سلم'), []);
  for (const t of ['mot', 'verset']) assert.equal(adresseTitre('z', t), '#/atelier?projet=z');
  for (const t of ['exploration', 'article', 'livre', 'contenu']) assert.equal(adresseTitre('z', t), adressePage('z'));
});

test('changer de puce n’efface jamais une saisie ni sa source', () => {
  const vide = () => ({ type: 'texte' });
  const etat = { genre: 'texte', garde: {}, texte: 'mon texte', source: { type: 'note', ref: 'n1' } };
  assert.ok(changerGenre(etat, 'verset', vide));
  assert.equal(etat.texte, ''); assert.equal(etat.source.type, 'texte');
  etat.texte = '68.35';
  changerGenre(etat, 'texte', vide);
  assert.equal(etat.texte, 'mon texte'); assert.equal(etat.source.ref, 'n1');
  changerGenre(etat, 'verset', vide);
  assert.equal(etat.texte, '68.35');
  assert.equal(changerGenre(etat, 'autre', vide), false);
  assert.deepEqual(GENRES.map((g) => g[1]), ['Racine', 'Mot', 'Verset', 'Un texte']);
  assert.equal(genreDeProjet('verset', null, ''), 'verset'); assert.equal(genreDeProjet('mot', null, 'سلم'), 'mot'); assert.equal(genreDeProjet('exploration', null, 'سلم'), 'racine');
});

test('câblage : deux sous-onglets, liste compacte, bouton ↗ libellé, titre isolé, « Mes recherches » disparu', () => {
  const a = src('atelier.js'); const l = src('atelier-projets.js'); const s = src('atelier-sources.js');
  assert.match(a, /<h1>Mes projets<\/h1>/); assert.match(a, /1\. Que veux-tu étudier \?/);
  assert.match(l, /aria-label="Ouvrir la page du projet"/); assert.match(l, /bdiArabe\(echapper\(titreProjet\(projet\)/);
  assert.match(l, /Réessayer/); assert.match(l, /Chargement…/); assert.match(l, /\+ Nouveau/); assert.match(l, /monterNouveauProjet/);
  for (const f of [a, l, s, src('croiser-verset.js')]) assert.ok(!/['>]Mes recherches|› Mes recherches/.test(f));
});

test('fiche d’un projet : titre avec crayon, choix du résultat, lignes repliables gardées ouvertes, fil jusqu’au titre', async () => {
  const f = src('projet-page.js');
  for (const c of ['recherches', 'versets', 'articles', 'dossier', 'plus']) assert.ok(new RegExp(`bloc\\('${c}'|data-proj-bloc="${c}"`).test(f), c);
  assert.match(src('projets-elements.js'), /data-proj-bloc="elements"/);
  assert.match(f, /Que veux-tu produire \?/); assert.match(f, /Résultat attendu/); assert.match(f, /aria-label="Renommer"/);
  for (const g of ['data-proj-ecrire', 'data-proj-quitter', 'data-proj-archiver', 'data-proj-supprimer', 'boutonContenu(p)', 'carteResultat(p', 'carteArticle(p)']) assert.ok(f.includes(g), g);
  assert.match(f, /rouvrir\(contenu, ouverts\)/);
  const { arianeHtml } = await import('../src/js/services.js');
  assert.match(arianeHtml('#/projet/abc', 1, null, 'Mon titre'), /Écrire et créer<\/button> › <a href="#\/atelier\?projets">Mes projets<\/a> › <span aria-current="page">Mon titre/);
});
