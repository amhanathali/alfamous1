// Tests des fonctions pures des témoignages : npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  signature, identite, verifierTemoignage, texteEnParagraphes, extrait, ancienContenuEnTexte, surlignerDans,
  cheminsSuppressionTemoignage,
} from '../src/js/temoignages-outils.js';

test('signature : « Anonyme » si le nom est masqué', () => {
  assert.equal(signature({ anonyme: true, auteurNom: '' }), 'Anonyme');
  assert.equal(signature({ anonyme: false, auteurNom: 'Sadia' }), 'Sadia');
});

test('identite : un témoignage anonyme ne porte ni compte ni nom', () => {
  assert.deepEqual(identite(true, 'u1', 'Nom'), { anonyme: true, auteurUid: null, auteurNom: '' });
  assert.deepEqual(identite(false, 'u1', 'Nom'), { anonyme: false, auteurUid: 'u1', auteurNom: 'Nom' });
});

test('verifierTemoignage : titre requis, 40 caractères au moins', () => {
  assert.match(verifierTemoignage({ titre: '', texte: 'x'.repeat(50) }), /titre/);
  assert.match(verifierTemoignage({ titre: 'T', texte: 'court' }), /court/);
  assert.equal(verifierTemoignage({ titre: 'T', texte: 'x'.repeat(40) }), '');
});

test('texteEnParagraphes : échappé, paragraphes, sauts de ligne, liens https', () => {
  assert.equal(texteEnParagraphes('a <b>\nc\n\nd'), '<p>a &lt;b&gt;<br>c</p><p>d</p>');
  assert.equal(texteEnParagraphes('voir https://exemple.ca/x.'), '<p>voir <a href="https://exemple.ca/x" target="_blank" rel="noopener noreferrer">https://exemple.ca/x</a>.</p>');
  assert.ok(!texteEnParagraphes('"><script>').includes('<script>'));
});

test('extrait : coupé à un mot, avec points de suspension', () => {
  assert.equal(extrait('un deux trois', 8), 'un deux…');
  assert.equal(extrait('court'), 'court');
});

test('ancienContenuEnTexte : <br>, liens, entités', () => {
  assert.equal(ancienContenuEnTexte('Ligne 1 <br>Ligne 2<br><br>Para &amp; fin&nbsp;!'), 'Ligne 1\nLigne 2\n\nPara & fin !');
  assert.equal(ancienContenuEnTexte('<a href="https://x.ca" target="_blank">https://x.ca</a>'), 'https://x.ca');
  assert.equal(ancienContenuEnTexte('<a href="https://x.ca">site</a>'), 'site (https://x.ca)');
  assert.equal(ancienContenuEnTexte('Texte brut\n\nsuite'), 'Texte brut\n\nsuite');
});
test('extrait : commence près du terme filtré trouvé loin dans le texte', () => {
  const t = `${'mot '.repeat(80)}cible et la suite`;
  const e = extrait(t, 180, 'CIBLE');
  assert.ok(e.startsWith('…') && e.includes('cible'));
  assert.equal(extrait('cible au début', 180, 'cible'), 'cible au début');
});

test('surlignerDans : <mark> sur chaque occurrence, sans majuscules, balises et liens intacts', async () => {
  const { JSDOM } = await import('jsdom');
  const { document } = new JSDOM('<div id="r"><p>La Peur, <a href="https://peur.ca">la peur</a> &amp; moi</p></div>').window;
  const r = document.querySelector('#r');
  const premier = surlignerDans(r, 'peur');
  assert.equal(r.querySelectorAll('mark.surligne-filtre').length, 2);
  assert.equal(premier.textContent, 'Peur');
  assert.equal(r.querySelector('a').getAttribute('href'), 'https://peur.ca');
  assert.equal(r.textContent, 'La Peur, la peur & moi');
  assert.equal(surlignerDans(r, ''), null);
  assert.equal(surlignerDans(r, 'a.b'), null, 'caractères spéciaux pris à la lettre');
});

test('suppression : documents privés désignés par leur nom, jamais lus en liste (lot A, 13 déc. 2026)', () => {
  assert.deepEqual(cheminsSuppressionTemoignage('t1', ['1', '2']), [
    'temoignages/t1/versions/1', 'temoignages/t1/versions/2', 'temoignages/t1/prive/auteur', 'temoignages/t1/prive/texte', 'temoignages/t1',
  ]);
  assert.deepEqual(cheminsSuppressionTemoignage('t1', [], { parAuteur: true }), ['temoignages/t1/prive/auteur', 'temoignages/t1']);
});
