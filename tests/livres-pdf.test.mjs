// Import PDF des livres (12 déc. 2026) : lignes, en-têtes retirés, titres par la taille, paragraphes recousus, table des
// matières ; découpage identique à Word ; modèle Word vierge accepté par l'export. Lecture réelle par pdf.js (Node).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { lignesDesPages, sansEnTetes, pdfVersHtml, pagesDuPdf, modeleDocx } from '../src/js/livres-pdf.js';
import { analyserHtml, niveauPropose, proposerDecoupage, controleTdm } from '../src/js/livres-outils.js';
import { lirePaquet, exporterLivre, texteXml } from '../src/js/livres-docx.js';
import { pdfSynthese } from './livre-pdf-synthese.mjs';

const { document } = new JSDOM('<!doctype html><body></body>').window;
const it = (str, x, y, taille = 12) => ({ str, x, y, largeur: str.length * taille * 0.5, taille });

test('lignes : morceaux réunis, espaces d\'après les écarts, arabe de droite à gauche', () => {
  const l = lignesDesPages([{ items: [it('Bon', 72, 700), it('jour', 90, 700.3), it('monde', 130, 700), it('Suite', 72, 685)] }]);
  assert.deepEqual(l.map((x) => x.texte), ['Bonjour monde', 'Suite']);
  const ar = lignesDesPages([{ items: [it('هُوَ', 200, 500), it('قُلْ', 260, 500)] }]);
  assert.equal(ar[0].texte, 'قُلْ هُوَ');
  assert.equal(ar[0].rtl, true);
});

test('en-têtes répétés et numéros de page retirés ; un titre de même texte mais plus grand gardé', () => {
  const pages = [1, 2, 3, 4].map((n) => ({ items: [it('Mon livre', 72, 760, 9), ...(n === 1 ? [it('Mon livre', 72, 650, 28)] : []), it(`Texte ${n}.`, 72, 600), it(String(n), 300, 40, 9)] }));
  const l = sansEnTetes(lignesDesPages(pages));
  assert.deepEqual(l.map((x) => x.texte), ['Mon livre', 'Texte 1.', 'Texte 2.', 'Texte 3.', 'Texte 4.']);
  assert.equal(l[0].taille, 28);
});

test('PDF réel (pdf.js) → titres, paragraphes, table des matières → même découpage que Word', async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const pages = await pagesDuPdf(pdfjs, new Uint8Array(pdfSynthese()));
  assert.equal(pages.length, 5);
  const brut = pdfVersHtml(pages);
  // Page source : chaque paragraphe et titre garde sa page du PDF et son cadre (fractions de la page).
  assert.match(brut.html, /<h1 data-page="3" data-cadre="[\d.]+,[\d.]+,[\d.]+,[\d.]+">Introduction<\/h1>/);
  const cadre = brut.html.match(/<p data-page="3" data-cadre="([^"]+)">Un deuxième/)[1].split(',').map(Number);
  assert.ok(cadre[0] > 0.1 && cadre[0] < 0.2 && cadre[1] > 0.15 && cadre[1] < cadre[3] && cadre[3] < 0.3, String(cadre));
  assert.match(brut.html, /<h2 data-page="4"[^>]*>Chapitre un<\/h2>/);
  const r = { ...brut, html: brut.html.replace(/ data-(page|cadre)="[^"]*"/g, '') };
  assert.doesNotMatch(r.html, /<h\d>Un livre/); // page de titre : pas un niveau de titre
  assert.match(r.html, /<p>Un livre d’essai<\/p>/);
  assert.match(r.html, /<h1>Introduction<\/h1>/);
  assert.match(r.html, /<h2>Chapitre un<\/h2>/);
  assert.match(r.html, /<p class="tdm">Introduction 3<\/p>/);
  assert.match(r.html, /<p>Ce livre commence ici, sur une première ligne assez longue pour continuer sur la suivante sans retour, comme un vrai spectateur le verrait\.<\/p>/);
  assert.match(r.html, /<p>Un deuxième paragraphe commence par un retrait\.<\/p>\n<p>Un troisième après un blanc\.<\/p>/);
  assert.equal((r.html.match(/Un livre d’essai/g) || []).length, 1, 'en-tête répété retiré');
  assert.doesNotMatch(r.html, /<p>[2-5]<\/p>/);
  const a = analyserHtml(document, r.html);
  const ctl = controleTdm(a.tdm, a.titres.map((t) => t.texte));
  assert.ok(ctl.ok, JSON.stringify(ctl));
  const niveau = niveauPropose(a);
  assert.equal(niveau, 2);
  const u = proposerDecoupage(document, a, niveau);
  assert.deepEqual(u.map((x) => x.titre), ['Introduction', 'Chapitre un', 'Chapitre deux', 'Épilogue']);
});

test('modèle Word vierge : styles Titre 1 à 3, export du livre entièrement réécrit', async () => {
  const paquet = await lirePaquet(new Blob([modeleDocx()]));
  assert.match(new TextDecoder().decode(paquet.get('word/styles.xml')), /w:val="heading 2"/);
  const { octets, bilan } = await exporterLivre({ doc: document, paquet, niveau: 1, chapitres: [{ titre: 'Introduction', titreOrigine: 'Introduction', travail: '<p>Bonjour.</p>', type: 'chapitre' }] });
  const sortie = await lirePaquet(new Blob([octets]));
  const xml = new TextDecoder().decode(sortie.get('word/document.xml'));
  assert.match(texteXml(xml), /IntroductionBonjour\./);
  assert.match(xml, /<w:pStyle w:val="Titre1"\/>/);
  assert.equal(bilan.repris, 0);
});

test('PDF scanné : titres par motif, titres courants, césures sans tiret, note de bas de page, parasites', async () => {
  const { titreParMotif } = await import('../src/js/livres-pdf.js');
  assert.deepEqual(titreParMotif('TROISIÈME. PARTIE.,'), { niveau: 1, texte: 'Troisième partie' });
  assert.deepEqual(titreParMotif('INTRODUCTION.'), { niveau: 1, texte: 'Introduction' });
  assert.deepEqual(titreParMotif('CHAPITRE IV'), { niveau: 2, texte: 'Chapitre IV' });
  assert.equal(titreParMotif('DISCOURS DE LA MÉTHODE'), null);
  assert.equal(titreParMotif('La première partie du livre'), null); // pas en capitales
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const brut = pdfVersHtml(await pagesDuPdf(pdfjs, new Uint8Array(pdfSynthese({ scan: true }))));
  const r = { ...brut, html: brut.html.replace(/ data-(page|cadre)="[^"]*"/g, '') };
  assert.equal(r.motif, true);
  assert.equal(r.notes, 1);
  assert.deepEqual([...r.html.matchAll(/<h(\d)>([^<]+)</g)].map((m) => `${m[1]}:${m[2]}`), ['1:Introduction', '1:Première partie', '1:Troisième partie']);
  assert.doesNotMatch(r.html, /DISCOURS|MÉTHOD/);
  assert.match(r.html, /vers le vrai et le mouvement de la raison sans détour ni retour inutile<sup><a href="#footnote-1" id="footnote-ref-1">\[1\]<\/a><\/sup>\.<\/p>/);
  assert.match(r.html, /car chacun pense en être bien pourvu/);
  assert.match(r.html, /<p>Fin du texte\.<\/p>/);
  assert.match(r.html, /<li id="footnote-1"><p>Note de l’éditeur sur ce passage\./);
  // Découpage : note rangée dans son chapitre ; la page Google (avant le 1er titre) n'est pas un chapitre.
  const a = analyserHtml(document, r.html);
  const u = proposerDecoupage(document, a, niveauPropose(a));
  assert.deepEqual(u.map((x) => x.titre), ['Introduction', 'Première partie', 'Troisième partie']);
  assert.match(u[0].html, /<sup data-note="1"[^>]*>1<\/sup>/);
  assert.match(u[0].html, /<ol class="notes-chapitre"><li data-note="1"[^>]*><p>Note de l’éditeur/);
});
