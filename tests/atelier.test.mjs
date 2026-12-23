// Atelier de posts : fonctions pures (src/js/atelier-outils.js), avec les vraies données de la sourate 39.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  lireRef, verifierRef, analyserScript, typerPages, extraitArabe, blocage, demandeFabrication, liensDuScript, titreDuPost, nomPage,
  octetsDeBase64, LIMITES_ATELIER, promptPourClaude, htmlEnTexte, sourceEnregistree,
} from '../src/js/atelier-outils.js';

const lire = (f) => JSON.parse(readFileSync(new URL(`../donnees/${f}`, import.meta.url), 'utf8'));
const SOURATES = lire('sourates.json');
const S39 = lire('texte/039.json').versets;

test('lireRef et verifierRef : « 39:17 » ou « 39.17 » ; 1:99, sourate 115 et texte libre refusés avec un message', () => {
  assert.deepEqual(lireRef(' 39 : 17 '), { s: 39, v: 17 });
  assert.deepEqual(lireRef('39.17'), { s: 39, v: 17 });
  assert.equal(lireRef('39'), null);
  assert.equal(verifierRef('39:17', SOURATES), '');
  assert.equal(verifierRef('39:75', SOURATES), '');
  assert.match(verifierRef('39:76', SOURATES), /compte 75 versets/);
  assert.match(verifierRef('1:99', SOURATES), /compte 7 versets/);
  assert.match(verifierRef('115:1', SOURATES), /n'existe pas/);
  assert.match(verifierRef('abc', SOURATES), /Je ne comprends pas/);
});

test('analyserScript : une page par paragraphe, couverture et fin, verset et référence en fin de page', () => {
  const pages = analyserScript(`Et si ʿabd ne voulait pas dire « esclave » ?

Tout le monde suit quelqu'un.

Verset 39:17-39:18
Annonce la bonne nouvelle à Mes ʿibād,
ceux qui écoutent la parole.

À l'inverse, Moïse reproche à Pharaon (26:22)

Et toi, qui suis-tu ?`);
  assert.deepEqual(pages.map((p) => p.t), ['couv', 'texte', 'verset', 'texte', 'fin']);
  assert.deepEqual([pages[2].de, pages[2].a], ['39:17', '39:18']);
  assert.equal(pages[2].fr, 'Annonce la bonne nouvelle à Mes ʿibād, ceux qui écoutent la parole.');
  assert.equal(pages[2].valide, false, 'la traduction n\'est jamais validée d\'office');
  assert.equal(pages[3].texte, 'À l\'inverse, Moïse reproche à Pharaon');
  assert.equal(pages[3].ref, '26:22');
});

test('analyserScript : formes du verset (39:17-18, 2:255, français sur la même ligne), retours Windows, texte vide', () => {
  const v = (t) => analyserScript(t)[0];
  assert.deepEqual([v('Verset 39:17-18\nx').de, v('Verset 39:17-18\nx').a], ['39:17', '39:18']);
  assert.deepEqual([v('Verset 2:255 Dieu').de, v('Verset 2:255 Dieu').a, v('Verset 2:255 Dieu').fr], ['2:255', '2:255', 'Dieu']);
  assert.equal(analyserScript('Un\r\n\r\nDeux').length, 2);
  assert.deepEqual(analyserScript('  \n\n '), []);
  assert.deepEqual(typerPages([{ t: 'texte', texte: 'seule' }]).map((p) => p.t), ['couv']);
});

test('extraitArabe : l\'extrait 39:17-18 du script est copié des données, mots entiers, dans l\'ordre', () => {
  const mots17 = S39.find((x) => x.v === 17).ar.split(' ');
  const mots18 = S39.find((x) => x.v === 18).ar.split(' ');
  const fin = mots18.findIndex((w) => w.startsWith('أَحْسَن')) + 1;
  const { ar } = extraitArabe(S39, '39:17', '39:18', mots17.length - 1, fin);
  assert.equal(ar, [...mots17.slice(-2), ...mots18.slice(0, fin)].join(' '));
  assert.ok(ar.startsWith(mots17.slice(-2).join(' ')) && ar.endsWith(mots18[fin - 1]), 'de « فبشر عباد » à « أحسنه »');
  assert.equal(mots17.slice(-2).length, 2);
  assert.equal(extraitArabe(S39, '39:17', '39:17').ar, S39.find((x) => x.v === 17).ar, 'verset entier sans numéros de mots');
  assert.equal(extraitArabe(S39, '39:17', '39:18').ar, `${S39[16].ar} ${S39[17].ar}`, 'deux versets entiers');
});

test('extraitArabe : refus clairs, jamais d\'arabe inventé', () => {
  assert.match(extraitArabe(S39, '39:99', '39:99').erreur, /introuvable/);
  assert.match(extraitArabe(S39, '38:1', '39:2').erreur, /même sourate/);
  assert.match(extraitArabe(S39, '39:18', '39:17').erreur, /avant/);
  assert.match(extraitArabe(S39, '39:1', '39:7').erreur, /5 versets au plus/);
  assert.match(extraitArabe(S39, '39:17', '39:17', 50, '').erreur, /hors du verset/);
  assert.match(extraitArabe(S39, '39:17', '39:17', 3, 2).erreur, /hors du verset/);
  assert.match(extraitArabe(S39, 'x', 'y').erreur, /invalide/);
});

test('blocage : valider la traduction est obligatoire ; référence fausse, arabe absent ou texte vide bloquent', () => {
  const ar = extraitArabe(S39, '39:17', '39:18', 7, 4);
  const extraits = { 1: ar };
  const verset = { t: 'verset', de: '39:17', a: '39:18', fr: 'Annonce.', valide: false };
  const base = [{ t: 'couv', texte: 'Accroche' }, verset];
  assert.match(blocage(base, SOURATES, extraits), /valide d'abord la traduction/);
  assert.equal(blocage([base[0], { ...verset, valide: true }], SOURATES, extraits), '');
  assert.match(blocage([base[0], { ...verset, valide: true, de: '1:99', a: '1:99' }], SOURATES, extraits), /Page 2 : .*7 versets/);
  assert.match(blocage([base[0], { ...verset, valide: true }], SOURATES, {}), /pas encore chargé/);
  assert.match(blocage([base[0], { ...verset, valide: true, fr: ' ' }], SOURATES, extraits), /traduction française/);
  assert.match(blocage([{ t: 'couv', texte: ' ' }], SOURATES), /Page 1 : le texte est vide/);
  assert.match(blocage([{ t: 'couv', texte: 'x', ref: '26:999' }], SOURATES), /Page 1 : .*227 versets/);
  assert.match(blocage([], SOURATES), /vide/);
  assert.match(blocage(Array.from({ length: 11 }, () => ({ t: 'texte', texte: 'x' })), SOURATES), /10 pages au plus/);
  assert.match(blocage([{ t: 'texte', texte: 'x'.repeat(LIMITES_ATELIER.texte + 1) }], SOURATES), /500 caractères/);
});

test('demandeFabrication : l\'arabe vient des extraits, le français est celui de l\'auteur ; modèle et format sûrs', () => {
  const ar = extraitArabe(S39, '39:17', '39:17').ar;
  const d = demandeFabrication({
    pages: [{ t: 'couv', texte: ' Accroche ' }, { t: 'verset', de: '39.17', a: '', fr: ' Mon français ', valide: true }, { t: 'fin', texte: 'Fin', ref: '26:22' }],
    extraits: { 1: { ar } }, modele: 'inconnu', signature: ' Moi ', format: 'autre',
  });
  assert.deepEqual(d.pages[0], { t: 'couv', texte: 'Accroche' });
  assert.deepEqual(d.pages[1], { t: 'verset', de: '39:17', a: '39:17', ar, fr: 'Mon français' });
  assert.deepEqual(d.pages[2], { t: 'fin', texte: 'Fin', ref: '26:22' });
  assert.deepEqual([d.modele, d.signature, d.format], ['carte-brune', 'Moi', 'carrousel']);
  assert.equal(demandeFabrication({ pages: [], extraits: {}, modele: 'nuit', format: 'image' }).format, 'image');
});

test('liensDuScript : chaque verset cité, du premier au dernier, sans doublon ; format image = couverture seulement', () => {
  const pages = [{ t: 'couv', texte: 'x' }, { t: 'verset', de: '39:17', a: '39:19', fr: 'y' }, { t: 'texte', texte: 'z', ref: '26:22' }, { t: 'fin', texte: 'f', ref: '39:18' }];
  assert.deepEqual(liensDuScript(pages), ['39:17', '39:18', '39:19', '26:22']);
  assert.deepEqual(liensDuScript(pages, 'image'), []);
  assert.deepEqual(liensDuScript([{ t: 'verset', de: '1:1', a: '2:2', fr: 'y' }]), [], 'versets de deux sourates : aucun lien inventé');
  assert.equal(liensDuScript(Array.from({ length: 10 }, (_, i) => ({ t: 'verset', de: '2:1', a: `2:${Math.min(5, i + 1)}`, fr: 'y' }))).length, 5);
});

test('titre, nom de page et décodage base64', () => {
  assert.equal(titreDuPost('  Mon post ', []), 'Mon post');
  assert.equal(titreDuPost('', [{ texte: 'Et si ?' }]), 'Et si ?');
  assert.equal(titreDuPost('', []), 'Post');
  assert.equal(titreDuPost('x'.repeat(300), []).length, LIMITES_ATELIER.titre);
  assert.equal(nomPage(0), 'p01.png');
  assert.equal(nomPage(9), 'p10.png');
  assert.deepEqual([...octetsDeBase64(Buffer.from('PNG!').toString('base64'))], [80, 78, 71, 33]);
});

test('promptPourClaude : consignes, titre et texte, pages bornées', () => {
  const p = promptPourClaude({ titre: 'ʿAbd', texte: 'Un texte.', nbPages: 99 });
  assert.match(p, /carrousel de 10 pages/);
  assert.match(p, /Titre : ʿAbd/);
  assert.match(p, /ne tape JAMAIS le texte arabe/);
  assert.ok(p.endsWith('Un texte.'));
  assert.match(promptPourClaude({ nbPages: 1 }), /1 page à partir/);
});

test('htmlEnTexte : un paragraphe par bloc, entités décodées, scripts retirés', () => {
  const t = htmlEnTexte('<h1>Titre</h1><p>Un&nbsp;texte &laquo;&nbsp;cité&nbsp;&raquo;.</p><script>x()</script><ul><li>a</li><li>b &amp; c</li></ul>');
  assert.equal(t, 'Titre\n\nUn texte « cité ».\n\na\n\nb & c');
  assert.equal(htmlEnTexte(null), '');
  assert.equal(htmlEnTexte('x'.repeat(70000)).length, LIMITES_ATELIER.source);
});

test('sourceEnregistree : article et note gardent leur id, une page web garde son adresse, le reste est « texte »', () => {
  assert.deepEqual(sourceEnregistree({ type: 'article', ref: 'abc' }), { type: 'article', ref: 'abc' });
  assert.deepEqual(sourceEnregistree({ type: 'note', ref: 'n1' }), { type: 'note', ref: 'n1' });
  assert.deepEqual(sourceEnregistree({ type: 'lien', ref: 'https://exemple.com/a' }), { type: 'texte', ref: 'https://exemple.com/a' });
  assert.deepEqual(sourceEnregistree({ type: 'texte', ref: 'x' }), { type: 'texte', ref: '' });
  assert.deepEqual(sourceEnregistree(null), { type: 'texte', ref: '' });
});
