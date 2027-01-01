// Lot final (1er janv. 2027) : « Ajouter à mon projet » depuis les quatre genres, filtre de versets tapable sur iPhone,
// un seul bouton principal sur « Interpréter » sans verset, avis à plusieurs actions et large sur téléphone.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');

test('les quatre genres offrent « Ajouter à mon projet »', () => {
  for (const [fichier, genre] of [['notes', 'note'], ['articles', 'article'], ['biblio', 'ressource'], ['lexique', 'lexique']]) {
    assert.match(lire(`js/${fichier}.js`), new RegExp(`htmlJoindre\\('${genre}'`), fichier);
  }
  assert.match(lire('js/app.js'), /initJoindre\(contenu\)/);
});

test('jamais un bouton principal ; une note privée reste hors du dossier, avec « Mettre dans le dossier » et « Annuler »', () => {
  const s = lire('js/projets-joindre.js');
  assert.match(s, /class="btn" data-joindre-ajouter>\+ Ajouter à mon projet</);
  assert.match(s, /joindreElement\(c\.projet, x\)/);
  assert.match(s, /Mettre dans le dossier/);
  assert.match(s, /texte: 'Annuler'/);
  assert.match(s, /monterNouveauProjet/, 'le formulaire « Nouveau projet » commun');
});

test('filtre de versets d’un projet : pas de clavier sans « : »', () => {
  assert.doesNotMatch(lire('js/projet-page.js'), /inputmode="numeric"/);
});

test('« Interpréter » sans verset : « Copier pour mon IA » cède la place à « Chercher les versets »', () => {
  assert.match(lire('js/atelier-sources.js'), /boutonDossier\(\)\?\.classList\.remove\('principal'\)/);
  assert.doesNotMatch(lire('js/atelier-dossier.js'), /button\.principal\[data-rassembler\]/);
});

test('avis : plusieurs actions, et toute la largeur sur téléphone', () => {
  assert.match(lire('js/avis.js'), /\[\]\.concat\(act \|\| \[\]\)/);
  assert.match(lire('css/app.css'), /\.avis \{ width: calc\(100% - 24px\)/);
});
