// Projet de type Article (lot B des types de projet) : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { articleDe, titreProjetDArticle, doitCreerProjet, fusionnerContexte, requeteDeRecherche, entreesProposees, contexteDeChoix } from '../src/js/projets-article-outils.js';
import { choixTypeHtml } from '../src/js/projets-types.js';
import { normaliserProjet } from '../src/js/projets-outils.js';

const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('le lien vers l’article ; un résultat d’un autre genre n’en est pas un', () => {
  assert.equal(articleDe(normaliserProjet({ auteurUid: 'u', titre: 't', type: 'article', resultat: { genre: 'article', id: 'a1' } })), 'a1');
  assert.equal(articleDe({ resultat: { genre: 'mot', id: 'x' } }), '');
  assert.equal(articleDe(null), '');
});
test('un seul titre : celui de l’article, à la longueur d’un titre de projet', () => {
  assert.equal(titreProjetDArticle('  Mon article '), 'Mon article');
  assert.equal(titreProjetDArticle(''), 'Sans titre');
  assert.equal(titreProjetDArticle('x'.repeat(200)).length, 120);
});
test('article existant : projet à la première modification par son auteur, jamais pour un autre ni deux fois', () => {
  assert.equal(doitCreerProjet({ estAuteur: true, modifie: true }), true);
  assert.equal(doitCreerProjet({ estAuteur: true, modifie: false }), false, 'enregistrer sans rien changer');
  assert.equal(doitCreerProjet({ estAuteur: false, modifie: true }), false, 'administrateur sur l’article d’un autre');
  assert.equal(doitCreerProjet({ lien: 'p1', estAuteur: true, modifie: true }), false, 'déjà lié, même si le projet a été supprimé');
});
test('ajout au contexte : rien n’est cité, pas de doublon, un verset déjà cité le reste', () => {
  const c = { versets: [{ ref: '1:1', cite: true, note: 'n' }], sources: [{ titre: 's' }] };
  fusionnerContexte(c, { versets: ['1:1', '2:5'], lexique: ['صوم', 'صوم'] });
  assert.deepEqual(c.versets, [{ ref: '1:1', cite: true, note: 'n' }, { ref: '2:5', cite: false, note: '' }]);
  assert.deepEqual(c.lexique, ['صوم']);
  assert.equal(c.sources.length, 1);
});
test('« Écrire à partir de ce projet » : rien de cité, les articles liés sont des sources privées (jamais publiées)', () => {
  const recherches = [{ type: 'racine', racine: 'سلم', cle: 'croiser:سلم' }, { type: 'texte', q: 'r:جرم', cle: '#/q/x' }, { type: 'liste', cle: '#/q/2%3A5' }, { type: 'liste', cle: 'page:3' }];
  const c = contexteDeChoix({ versets: ['2:5'], recherches, lexique: ['سلم'], articles: [{ titre: 'A', adresse: '#/article/a' }] }, 'https://x');
  assert.deepEqual(c.versets, [{ ref: '2:5', cite: false, note: '' }]);
  assert.deepEqual(c.recherches.map((r) => r.q), ['r:سلم', 'r:جرم', '2:5']);
  assert.deepEqual(c.racines, ['سلم']);
  assert.deepEqual(c.sources, [{ titre: 'A', url: 'https://x/#/article/a', note: 'Article lié', publique: false }]);
  assert.equal('liens' in c, false, 'aucun « article lié » publié en bas de page');
  assert.equal(requeteDeRecherche({ type: 'liste', cle: '#/q/%E0%A4%A' }), '', 'adresse abîmée : rien');
});
test('entrées proposées : seulement les racines et mots du projet qui ont une entrée', () => {
  const p = { recherches: [{ type: 'racine', racine: 'سلم' }, { type: 'texte', q: 'r:جرم m:مجرمين' }] };
  assert.deepEqual(entreesProposees(p, ['سلم', 'مجرمين', 'صوم']), ['سلم', 'مجرمين']);
});
test('type Article : offert seulement à qui peut écrire', () => {
  assert.doesNotMatch(choixTypeHtml(), /value="article"/);
  assert.match(choixTypeHtml('article', { article: true }), /value="article" checked/);
});
test('l’éditeur : entrer dans le projet est un geste, jamais automatique ; les confirmations disent que l’article reste', () => {
  const module = src('src/js/projets-article.js');
  assert.match(module, /data-ed-entrer>Travailler sur ce projet/);
  assert.doesNotMatch(src('src/js/articles.js'), /entrerProjet/);
  assert.match(src('src/js/projet-page.js'), /ARTICLE_GARDE/);
  assert.match(module, /Supprimer aussi son projet/);
  assert.match(src('src/js/articles.js'), /contexte, majLe: ts, majPar: uid, \.\.\.\(projet \? \{ projet: projet\.id \} : \{\}\)/, 'depuis une note aussi');
});
