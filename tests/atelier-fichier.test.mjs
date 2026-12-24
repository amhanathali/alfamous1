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

test('l’Atelier d’interprétation a sa propre classe : .atelier (grille des éditeurs Notes, Articles, Livres) n’est plus employée', () => {
  const js = lire('src/js/atelier.js') + lire('src/js/atelier-sources.js');
  assert.ok(!/class="atelier"|\.atelier['"\s)]/.test(js.replace(/\.atelier-interp/g, '')), 'l’atelier ne doit pas employer la classe .atelier');
  const css = lire('src/css/app.css');
  const apres = css.slice(css.indexOf('/* Atelier d\'interprétation (admin)'));
  assert.ok(/\.atelier-interp label/.test(apres) && !/(^|\n)\.atelier (label|textarea|input)/.test(apres), 'les règles de champs passent sous .atelier-interp');
});

test('toute classe employée par l’Atelier a une règle ; plus de « chip » ; seul <details> permis : le bloc « Comment ça marche »', () => {
  const js = lire('src/js/atelier.js') + lire('src/js/atelier-source.js') + lire('src/js/atelier-sources.js');
  assert.ok(!/class="[^"]*\bchip\b/.test(js), 'la classe chip n’a aucune règle : employer .filtres ou .btn');
  assert.ok(!/<details(?! class="atelier-comment")/.test(js), 'ampoule : ampouleTitre ou data-aide, jamais un <details> maison');
  const css = lire('src/css/app.css');
  const propres = [...js.matchAll(/class="(atelier-[a-z-]+)/g)].map((m) => m[1]);
  for (const c of new Set(propres)) assert.ok(new RegExp(`\\.${c}\\b`).test(css), `.${c} sans règle dans app.css`);
});

test('champs de l’Atelier : chaque champ de saisie porte un name (éditeur commun, brouillon) ou data-aide="non"', () => {
  const js = lire('src/js/atelier.js') + lire('src/js/atelier-sources.js');
  const champs = [...js.matchAll(/<(input type="(?:text|number|url|search)"|textarea|select)([^>]*)>/g)];
  assert.ok(champs.length >= 4);
  for (const m of champs) assert.ok(/\bname="/.test(m[2]) || /data-aide="non"/.test(m[2]) || /data-filtre-source/.test(m[2]), `champ sans name : ${m[0].slice(0, 80)}`);
  assert.match(js, /name="texte" data-aide="atelier-source"/);
});

test('les textes d’aide des champs de l’Atelier existent', () => {
  const aides = lire('src/js/aides-outils.js');
  for (const k of ['atelier-titre', 'atelier-source', 'atelier-adresse']) assert.match(aides, new RegExp(`'${k}':`), k);
});

test('la zone de dépôt est commune : Biblio et Atelier passent par depot-fichier.js, sans copie du glisser-déposer', () => {
  for (const f of ['src/js/biblio.js', 'src/js/atelier.js']) {
    const js = lire(f);
    assert.match(js, /depot-fichier\.js/, f);
    assert.ok(!/addEventListener\('dragover'/.test(js), `${f} ne redéfinit pas le glisser-déposer`);
  }
});

test('la page explique l’atelier sans ouvrir l’ampoule : devise visible, bloc « Comment ça marche » replié, ce que l’atelier ne fait pas', () => {
  const js = lire('src/js/atelier.js');
  assert.match(js, /Tu choisis, Alfamous rassemble, ton IA étudie avec toi, tu publies\./);
  assert.match(js, /<details class="atelier-comment"><summary>Comment ça marche<\/summary>/);
  assert.ok(!/<details[^>]* open/.test(js), 'le bloc est replié par défaut');
  assert.match(js, /Ce que l’atelier ne fait pas/);
  assert.equal((js.match(/<li><b>Tu /g) || []).length + (js.match(/<li><b>Alfamous rassemble/g) || []).length, 4, 'quatre étapes');
});

test('atelier.js reste sous 400 lignes', () => {
  assert.ok(lire('src/js/atelier.js').split('\n').length <= 400);
});
