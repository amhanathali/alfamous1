// Atelier de posts : lecture d'un fichier déposé (contrôles purs) et règles de l'écran (classe propre, composants communs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { verifierFichier, verifierTexte, titreDuFichier, extensionDe, POIDS_MAX_ATELIER } from '../src/js/atelier-fichier.js';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const fichier = (name, size = 1000) => ({ name, size });

test('verifierFichier : Word, PDF, texte et Markdown acceptés ; .doc, autres formats, vide et trop lourd refusés avec une phrase', () => {
  for (const n of ['a.docx', 'A.PDF', 'b.txt', 'c.md']) assert.equal(verifierFichier(fichier(n)), null, n);
  assert.match(verifierFichier(fichier('vieux.doc')), /\.docx/);
  assert.match(verifierFichier(fichier('photo.png')), /n’est pas lu/);
  assert.match(verifierFichier(fichier('sans-extension')), /n’est pas lu/);
  assert.match(verifierFichier(fichier('vide.txt', 0)), /vide/);
  assert.match(verifierFichier(fichier('gros.pdf', POIDS_MAX_ATELIER + 1)), /trop lourd/);
  assert.equal(verifierFichier(fichier('limite.pdf', POIDS_MAX_ATELIER)), null);
});

test('verifierTexte : texte vide refusé, texte trop long refusé sans être coupé, sinon repris tel quel', () => {
  assert.match(verifierTexte('  \n ', 100).erreur, /aucun texte/);
  const trop = verifierTexte('a'.repeat(101), 100);
  assert.match(trop.erreur, /101 caractères/);
  assert.equal(trop.texte, undefined, 'rien n’est repris quand le texte dépasse la limite');
  assert.equal(verifierTexte('a'.repeat(100), 100).texte.length, 100);
  assert.equal(verifierTexte('un\r\ndeux\r\n', 100).texte, 'un\ndeux');
});

test('titreDuFichier et extensionDe', () => {
  assert.equal(titreDuFichier('mon-article_v2.docx'), 'mon article v2');
  assert.equal(titreDuFichier('x'.repeat(300) + '.pdf').length, 200);
  assert.equal(extensionDe('A.B.Docx'), 'docx');
  assert.equal(extensionDe('rien'), '');
});

test('l’Atelier de posts a sa propre classe : .atelier (grille des éditeurs Notes, Articles, Livres) n’est plus employée', () => {
  const js = lire('src/js/atelier.js');
  assert.ok(!/class="atelier"|\.atelier['"\s)]/.test(js.replace(/\.atelier-posts/g, '')), 'atelier.js ne doit pas employer la classe .atelier');
  const css = lire('src/css/app.css');
  const apres = css.slice(css.indexOf('/* Atelier de posts (admin)'));
  assert.ok(/\.atelier-posts label/.test(apres) && !/(^|\n)\.atelier (label|textarea|input)/.test(apres), 'les règles de champs passent sous .atelier-posts');
});

test('toute classe employée par l’Atelier a une règle (ou est un composant commun) ; plus de « chip » ni de <details> maison', () => {
  const js = lire('src/js/atelier.js') + lire('src/js/atelier-source.js') + lire('src/js/atelier-video.js');
  assert.ok(!/class="[^"]*\bchip\b/.test(js), 'la classe chip n’a aucune règle : employer .filtres ou .btn');
  assert.ok(!/<details/.test(js), 'ampoule : ampouleTitre ou data-aide, jamais un <details> maison');
  const css = lire('src/css/app.css');
  const propres = [...js.matchAll(/class="(atelier-[a-z-]+)/g)].map((m) => m[1]);
  for (const c of new Set(propres)) assert.ok(new RegExp(`\\.${c}\\b`).test(css), `.${c} sans règle dans app.css`);
});

test('champs de l’Atelier : chaque champ de saisie porte un name (éditeur commun, brouillon) ou data-aide="non" s’il est dans une page du script', () => {
  const js = lire('src/js/atelier.js') + lire('src/js/atelier-video.js');
  const champs = [...js.matchAll(/<(input type="(?:text|number)"|textarea|select)([^>]*)>/g)];
  assert.ok(champs.length >= 12);
  for (const [t, , attrs] of champs.map((m) => [m[0], m[1], m[2]])) {
    assert.ok(/\bname="/.test(attrs) || /data-aide="non"/.test(attrs), `champ sans name : ${t.slice(0, 80)}`);
  }
  assert.match(js, /name="texte" data-aide="atelier-source"/);
});

test('les textes d’aide des champs de l’Atelier existent', () => {
  const aides = lire('src/js/aides-outils.js');
  for (const k of ['atelier-titre', 'atelier-source', 'atelier-pages', 'atelier-signature', 'atelier-script']) assert.match(aides, new RegExp(`'${k}':`), k);
});

test('la zone de dépôt est commune : Biblio et Atelier passent par depot-fichier.js, sans copie du glisser-déposer', () => {
  for (const f of ['src/js/biblio.js', 'src/js/atelier.js']) {
    const js = lire(f);
    assert.match(js, /depot-fichier\.js/, f);
    assert.ok(!/addEventListener\('dragover'/.test(js), `${f} ne redéfinit pas le glisser-déposer`);
  }
});

test('l’écran Texte offre les deux voies : copie gratuite expliquée, traitement automatique payant, avec progression et Annuler', () => {
  const js = lire('src/js/atelier-source.js') + lire('src/js/atelier.js');
  assert.match(js, /data-copier-demande/);
  assert.match(js, /data-auto/);
  assert.match(js, /data-annuler-auto/);
  assert.match(js, /Gratuit, avec ton abonnement Claude/);
  assert.match(js, /Automatique, payant/);
  const etapes = js.match(/const AIDE_VOIES = `[\s\S]*?`;/)[0];
  assert.equal((etapes.match(/<li>/g) || []).length, 4, 'la procédure gratuite compte 4 étapes');
  assert.match(etapes, /claude\.ai/);
  assert.match(etapes, /3 · Script/);
});

test('atelier.js reste sous 400 lignes (sorti : atelier-source.js, atelier-fichier.js)', () => {
  assert.ok(lire('src/js/atelier.js').split('\n').length <= 400);
});
