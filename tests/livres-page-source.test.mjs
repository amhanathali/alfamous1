// Page source (boîte de dépôt, alerte du 13 déc. 2026) : pages retrouvées par le texte, sources affichées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { reduire, ecrireSource, lireSource, localiser, sourcesAffichees } from '../src/js/livres-page-source-outils.js';
import { pagesDuPdf, pdfVersHtml, lignesDesPages } from '../src/js/livres-pdf.js';
import { pdfSynthese, PAGES_SCAN } from './livre-pdf-synthese.mjs';

test('sources : écriture, lecture, texte réduit', () => {
  assert.equal(ecrireSource(14, [0.1, 0.25, 0.9, 0.5]), '14|0.1,0.25,0.9,0.5');
  assert.equal(ecrireSource(3, null), '3'); assert.equal(ecrireSource(0, null), '');
  assert.deepEqual(lireSource('14|0.1,0.25,0.9,0.5'), { page: 14, cadre: [0.1, 0.25, 0.9, 0.5] });
  assert.deepEqual(lireSource('3'), { page: 3, cadre: null }); assert.equal(lireSource(''), null);
  assert.equal(reduire('Le bon sens, cha- cun l’a !'), 'lebonsenschacunla');
});

test('localiser : chaque bloc retrouvé à sa page, cadre comme à l\'import (PDF réel)', async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const pages of [await pagesDuPdf(pdfjs, new Uint8Array(pdfSynthese())), await pagesDuPdf(pdfjs, new Uint8Array(pdfSynthese({ scan: true })))]) {
    const html = pdfVersHtml(pages).html;
    const doc = new JSDOM(`<div>${html}</div>`).window.document;
    // Tous les blocs dans l'ordre (table des matières comprise), comme les blocs de l'Origine.
    const blocs = [...doc.body.firstChild.children].filter((b) => !b.matches('ol'));
    const s = localiser(lignesDesPages(pages), blocs.map((b) => b.textContent));
    blocs.forEach((b, i) => {
      if (!b.dataset.page) return;
      const x = lireSource(s[i]);
      assert.equal(x?.page, Number(b.dataset.page), b.textContent);
      b.dataset.cadre.split(',').map(Number).forEach((v, k) => assert.ok(Math.abs(v - x.cadre[k]) < 0.02, `${b.textContent} ${b.dataset.cadre} ${s[i]}`));
    });
  }
  assert.equal(PAGES_SCAN.length, 4);
});

test('localiser : bloc introuvable vide, la suite continue ; sourcesAffichees : data-page, puis Origine au même texte', () => {
  const L = (page, y, texte) => ({ page, texte, x: 72, droite: 500, y, taille: 10, pw: 612, ph: 792 });
  const lignes = [L(0, 700, 'Premier paragraphe du livre, assez long pour être'), L(0, 688, 'reconnu sans peine.'), L(1, 700, 'Second paragraphe, sur la page deux du document.')];
  const s = localiser(lignes, ['Premier paragraphe du livre, assez long pour être reconnu sans peine.', 'Rien de tout cela.', 'Second paragraphe, sur la page deux du document.']);
  assert.match(s[0], /^1\|/); assert.equal(s[1], ''); assert.match(s[2], /^2\|/);
  const aff = sourcesAffichees(
    [{ page: '7', cadre: '0.1,0.2,0.3,0.4', texte: 'x' }, { texte: 'Second paragraphe, sur la page deux du document, revu.' }, { texte: 'Ajouté à la main.' }],
    ['Premier…', 'Second paragraphe, sur la page deux du document.'], ['1', s[2]],
  );
  assert.equal(aff[0], '7|0.1,0.2,0.3,0.4'); assert.equal(aff[1], s[2]); assert.equal(aff[2], '');
});
