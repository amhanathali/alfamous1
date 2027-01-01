// Livres : blocs verset arabe + traduction (src/js/livres-versets.js) et leur export Word (src/js/livres-docx.js).
// npm test. Livre de synthèse : tests/livre-synthese.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import { JSDOM } from 'jsdom';
import { blocVersetLivre, classeCitation, citationsSansArabe, doublerCitations, versetsDuChapitre, obfusquerPolice } from '../src/js/livres-versets.js';
import { stylesDuDocx, styleMap, analyserHtml, proposerDecoupage } from '../src/js/livres-outils.js';
import { lirePaquet, exporterLivre } from '../src/js/livres-docx.js';
import { livreSynthese } from './livre-synthese.mjs';

const doc = new JSDOM('').window.document;
const dec = new TextDecoder(); const enc = new TextEncoder();
const SOURATES = [{ n: 2, versets: 286 }, { n: 7, versets: 206 }, { n: 112, versets: 4 }];
const AR = 'قُلْ هُوَ ٱللَّهُ أَحَدٌ';
const zoneDe = (html) => { const z = doc.createElement('div'); z.innerHTML = html; return z; };

test('bloc verset : arabe des données, puis traduction suivie de « (s.v) », classe de citation du livre', () => {
  assert.equal(blocVersetLivre('112:1', AR, '  Dis : Il est Dieu, Un. ', 'ws-Quote'),
    `<div class="verset-bloc" data-ref="112:1"><p class="ar" dir="rtl" lang="ar">${AR}</p><p class="ws-Quote">Dis : Il est Dieu, Un. (112.1)</p></div><p></p>`);
  assert.match(blocVersetLivre('2:255', 'x', ''), /<p class="ws-Citation">Interprétation… \(2\.255\)<\/p>/);
  assert.match(blocVersetLivre('2:255', '<b>', '"a" & b'), /<p class="ar"[^>]*>&lt;b&gt;<\/p><p class="ws-Citation">&quot;a&quot; &amp; b/);
  assert.equal(classeCitation(zoneDe('<p class="ws-Normal">x</p><p class="ws-Quote">y</p>')), 'ws-Quote');
  assert.equal(classeCitation(zoneDe('<p>x</p>')), 'ws-Citation');
});

test('doubler les versets : citations « (s.v) » sans arabe repérées, rangées dans un bloc ; le reste intact', () => {
  const z = zoneDe([
    '<p>Texte (2.255) qui n\'est pas une citation.</p>',
    '<p class="ws-Citation">« Dis : Il est Dieu, Un. » (112.1).</p>',
    `<div class="verset-bloc"><p class="ar" dir="rtl" lang="ar">${AR}</p><p class="ws-Citation">Déjà doublé (112.1)</p></div>`,
    `<p class="ar" dir="rtl" lang="ar">${AR}</p><p class="ws-Citation">Arabe juste au-dessus (112.1)</p>`,
    '<p class="ws-Citation">Référence inexistante (7.999)</p>',
    '<p class="ws-Citation">Section 2.1 au milieu, pas à la fin.</p>',
    '<p class="ws-Citation">Deux-points accepté (7:179)</p>',
  ].join(''));
  const t = citationsSansArabe(z, SOURATES);
  assert.deepEqual(t.map((x) => x.ref), ['112:1', '7:179']);
  const avant = z.querySelector('p').outerHTML;
  assert.equal(doublerCitations(doc, [{ ...t[0], ar: AR }, { ...t[1], ar: '' }]), 1); // sans arabe : rien
  const bloc = t[0].p.parentElement;
  assert.ok(bloc.matches('div.verset-bloc[data-ref="112:1"]'));
  assert.equal(bloc.children[0].outerHTML, `<p class="ar" dir="rtl" lang="ar">${AR}</p>`);
  assert.equal(bloc.children[1].textContent, '« Dis : Il est Dieu, Un. » (112.1).'); // traduction inchangée
  assert.equal(z.querySelector('p').outerHTML, avant);
  assert.deepEqual(citationsSansArabe(z, SOURATES).map((x) => x.ref), ['7:179']);
});

test('versets du chapitre : blocs (data-ref) puis références du texte, sans les notes ni les numéros de section', () => {
  const z = zoneDe(`<div class="verset-bloc" data-ref="112:1"><p class="ar">${AR}</p><p class="ws-Citation">… (112.1)</p></div>
    <p>Voir le verset 2.255 et la section 2.1 ; aussi (7:179).</p><p>Fin<sup data-note="1">1</sup>.</p>
    <ol class="notes-chapitre"><li data-note="1">Comparer 7:180.</li></ol>`);
  assert.deepEqual(versetsDuChapitre(z, SOURATES), ['112:1', '2:255', '7:179']);
});

test('police incorporée : obfuscation ECMA-376 (clé = GUID lu à l\'envers), réversible', () => {
  const police = Uint8Array.from({ length: 40 }, (_, i) => i);
  const guid = '{00112233-4455-6677-8899-AABBCCDDEEFF}';
  const o = obfusquerPolice(police, guid);
  assert.equal(o[0], 0 ^ 0xff); assert.equal(o[1], 1 ^ 0xee); assert.equal(o[15], 15 ^ 0x00); assert.equal(o[16], 16 ^ 0xff);
  assert.equal(o[32], 32); // au-delà de 32 octets : inchangé
  assert.deepEqual([...obfusquerPolice(o, guid)], [...police]);
  assert.equal(police[0], 0); // l'original n'est pas modifié
  assert.throws(() => obfusquerPolice(police, 'pas-un-guid'));
});

test('export Word : bloc verset → arabe à droite en Amiri (1,25 ×), traduction en Citation (0,95 ×, sans retrait), police incorporée', async () => {
  const octets = livreSynthese();
  const paquet = await lirePaquet(new Blob([octets]));
  const sm = styleMap(stylesDuDocx(dec.decode(paquet.get('word/styles.xml'))));
  const r = await mammoth.convertToHtml({ buffer: Buffer.from(octets) }, { styleMap: sm });
  const unites = proposerDecoupage(doc, analyserHtml(doc, r.value));
  const chapitres = unites.map((u) => ({ titre: u.titre, titreOrigine: u.titre, partie: u.partie, origine: u.html, travail: u.html }));
  chapitres[0].travail += blocVersetLivre('112:1', AR, 'Dis : Il est Dieu, Un.', 'ws-Citation');
  paquet.set('word/fontTable.xml', enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:fonts xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:font w:name="Calibri"/></w:fonts>'));
  const police = Uint8Array.from([0, 1, 0, 0, ...Array(60).fill(7)]);
  const guid = '00112233-4455-6677-8899-aabbccddeeff';
  const sortie = await lirePaquet(new Blob([(await exporterLivre({ doc, paquet, niveau: 2, chapitres, policeArabe: police, guid })).octets]));
  const d = dec.decode(sortie.get('word/document.xml'));
  const pAr = d.match(/<w:p>(?:(?!<\/w:p>).)*قُلْ(?:(?!<\/w:p>).)*<\/w:p>/)?.[0];
  assert.ok(pAr, 'paragraphe arabe');
  assert.match(pAr, /^<w:p><w:pPr><w:keepNext\/><w:bidi\/><w:spacing [^>]*\/><\/w:pPr>/); // ordre du schéma
  assert.match(pAr, /<w:rPr><w:rFonts w:ascii="Amiri" w:hAnsi="Amiri" w:cs="Amiri"\/><w:sz w:val="30"\/><w:szCs w:val="30"\/><w:rtl\/><\/w:rPr>/); // 12 pt × 1,25
  const pTr = d.match(/<w:p>(?:(?!<\/w:p>).)*Dis : Il est Dieu, Un\. \(112\.1\)(?:(?!<\/w:p>).)*<\/w:p>/)?.[0];
  assert.match(pTr, /<w:pStyle w:val="Citation"\/><w:spacing [^>]*\/><w:ind w:left="0" w:right="0" w:firstLine="0"\/>/);
  assert.match(pTr, /<w:sz w:val="23"\/><w:szCs w:val="23"\/>/);
  assert.ok(d.indexOf(pAr) < d.indexOf(pTr), 'arabe puis traduction');
  // Police : table des polices, relation, fichier obfusqué, type de contenu.
  const table = dec.decode(sortie.get('word/fontTable.xml'));
  assert.match(table, /<w:fonts xmlns:r="[^"]+" /);
  assert.match(table, /<w:font w:name="Amiri">.*<w:embedRegular r:id="rIdLivreAmiri" w:fontKey="\{00112233-4455-6677-8899-AABBCCDDEEFF\}"\/><\/w:font><\/w:fonts>$/);
  assert.match(dec.decode(sortie.get('word/_rels/fontTable.xml.rels')), /Id="rIdLivreAmiri"[^>]*Target="fonts\/livre-amiri\.odttf"/);
  assert.deepEqual([...obfusquerPolice(sortie.get('word/fonts/livre-amiri.odttf'), guid)], [...police]);
  assert.match(dec.decode(sortie.get('[Content_Types].xml')), /Extension="odttf" ContentType="application\/vnd\.openxmlformats-officedocument\.obfuscatedFont"/);
  // Sans bloc verset : aucune police ajoutée.
  const sans = await lirePaquet(new Blob([(await exporterLivre({ doc, paquet, niveau: 2, chapitres: chapitres.map((c, i) => (i ? c : { ...c, travail: c.origine })), policeArabe: police })).octets]));
  assert.equal(sans.has('word/fonts/livre-amiri.odttf'), false);
});
