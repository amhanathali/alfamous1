// Livres de travail : découpage d'un .docx et export sans perte (src/js/livres-outils.js, livres-docx.js). npm test
// Livre de synthèse (tests/livre-synthese.mjs) ; si le livre d'essai de l'auteur est présent sur la machine
// (hors dépôt : LIVRE_ESSAI ou ~/Desktop/alfamous1-essais/livres/), il est vérifié aussi.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import mammoth from 'mammoth';
import { JSDOM } from 'jsdom';
import {
  stylesDuDocx, styleMap, analyserHtml, proposerDecoupage, niveauPropose, controleTdm, typeParDefaut, compterMots,
  fusionnerAvecSuivant, couperAvant, deplacer, texteDuChapitre, emplacementLibre,
  estHorsTexte, numerotation, voisinsDe, motsClesDeSection, presentationDeSection, sectionsDeLaFiche, ficheInitiale, ficheEnTexte, LIMITES_FICHE,
} from '../src/js/livres-outils.js';
import { lirePaquet, exporterLivre, enfantsXml, texteXml, crc32 } from '../src/js/livres-docx.js';
import { livreSynthese, TITRES_SYNTHESE } from './livre-synthese.mjs';

const doc = new JSDOM('').window.document;
async function importer(octets) {
  const paquet = await lirePaquet(new Blob([octets]));
  const sm = styleMap(stylesDuDocx(new TextDecoder().decode(paquet.get('word/styles.xml'))));
  const r = await mammoth.convertToHtml({ buffer: Buffer.from(octets) }, { styleMap: sm, convertImage: mammoth.images.imgElement(async () => ({ src: 'x' })) });
  const analyse = analyserHtml(doc, r.value);
  return { paquet, analyse, unites: proposerDecoupage(doc, analyse) };
}
const enChapitres = (unites) => unites.map((u) => ({ titre: u.titre, titreOrigine: u.titre, partie: u.partie, origine: u.html, travail: u.html }));

test('styles : titres, table des matières, styles de l\'auteur', () => {
  const st = stylesDuDocx('<w:style w:type="paragraph" w:styleId="Titre1"><w:name w:val="heading 1"/></w:style><w:style w:type="paragraph" w:styleId="TM2"><w:name w:val="toc 2"/></w:style><w:style w:type="paragraph" w:styleId="Dialogue"><w:name w:val="Dialogue"/></w:style><w:style w:type="paragraph" w:styleId="Normal"><w:name w:val="Normal"/></w:style>');
  assert.deepEqual(styleMap(st), ["p[style-name='heading 1'] => h1:fresh", "p[style-name='toc 2'] => p.tdm.tdm2:fresh", "p[style-name='Dialogue'] => p.ws-Dialogue:fresh"]);
});

test('types proposés, mots', () => {
  assert.equal(typeParDefaut('Mots clés'), 'horstexte');
  assert.equal(typeParDefaut('Résumé'), 'horstexte');
  assert.equal(typeParDefaut('Quatrième de couverture'), 'horstexte');
  assert.equal(typeParDefaut('À propos de l’auteur'), 'horstexte');
  assert.equal(typeParDefaut('Remerciements'), 'liminaire');
  assert.equal(typeParDefaut('Bibliographie '), 'annexe');
  assert.equal(typeParDefaut('Le libre arbitre'), 'chapitre');
  assert.equal(compterMots('L’âme est l’essence — de la vie !'), 6);
  assert.equal(compterMots('قُلْ هُوَ اللَّهُ أَحَدٌ'), 4);
});

test('contrôle par la table des matières', () => {
  const ok = controleTdm(['Table des matières\tiii', 'Introduction\t6', 'Lis et vois !\t62'], ['Introduction', 'Lis et vois !']);
  assert.equal(ok.ok, true); assert.equal(ok.entrees, 2);
  const ecart = controleTdm(['Introduction\t6', 'Le libre arbitre\t42'], ['Introduction', 'Épilogue']);
  assert.deepEqual(ecart.manquants, ['Le libre arbitre']);
  assert.deepEqual(ecart.enTrop, ['Épilogue']);
  assert.equal(controleTdm([], ['A']).sansTdm, true);
});

test('livre de synthèse : découpage conforme, notes rangées, arabe intact', async () => {
  const { analyse, unites } = await importer(livreSynthese());
  assert.equal(niveauPropose(analyse), 2);
  assert.equal(controleTdm(analyse.tdm, analyse.titres.map((t) => t.texte)).ok, true);
  assert.deepEqual(unites.map((u) => u.titre), TITRES_SYNTHESE);
  assert.deepEqual(unites.map((u) => u.partie), [null, 'Partie 1 : Chercher', 'Partie 1 : Chercher', 'Partie 2 : Voir', null]);
  assert.ok(!unites.some((u) => /Table des matières|Copyright/.test(u.html)), 'ni page de garde ni table des matières');
  assert.match(unites[0].html, /<sup data-note="1" data-genre="fin">1<\/sup>/);
  assert.match(unites[0].html, /<ol class="notes-chapitre"><li data-note="1" data-genre="fin"><p[^>]*>Première note\.<\/p><\/li><\/ol>$/);
  assert.match(unites[1].html, /<p class="ws-Dialogue">— Pourquoi chercher \?<\/p>/);
  assert.match(unites[1].html, /<p class="ws-Citation">/);
  assert.ok(unites[1].html.includes('قُلْ هُوَ اللَّهُ أَحَدٌ'));
  assert.match(unites[2].html, /<strong>Gras<\/strong>/);
  assert.match(unites[2].html, /data-note="2"/);
  // Niveau 1 : les parties deviennent des chapitres (avec leurs Titre 2 dedans).
  const n1 = proposerDecoupage(doc, analyse, 1);
  assert.deepEqual(n1.map((u) => u.titre), ['Introduction', 'Partie 1 : Chercher', 'Partie 2 : Voir', 'Épilogue']);
  assert.match(n1[1].html, /<h2>Le premier pas<\/h2>/);
});

test('retouches : fusionner, couper, déplacer', async () => {
  const { unites } = await importer(livreSynthese());
  const f = fusionnerAvecSuivant(unites, 1);
  assert.equal(f.length, 4);
  assert.match(f[1].html, /<h3>Le second pas<\/h3>/);
  assert.equal((f[1].html.match(/notes-chapitre/g) || []).length, 1);
  const c = couperAvant(doc, unites, 1, 2, 'Nouveau');
  assert.deepEqual(c.slice(1, 3).map((u) => u.titre), ['Le premier pas', 'Nouveau']);
  assert.match(c[2].html, /^<p class="ws-Citation">/);
  assert.deepEqual(deplacer(unites, 0, 1).slice(0, 2).map((u) => u.titre), ['Le premier pas', 'Introduction']);
  assert.equal(deplacer(unites, 0, -1), unites);
});

test('export : rien de changé → tout repris tel quel ; changement → réécrit, relu à l\'identique', async () => {
  const { paquet, unites } = await importer(livreSynthese());
  const chapitres = enChapitres(unites);
  const intact = await exporterLivre({ doc, paquet, niveau: 2, chapitres });
  assert.equal(intact.bilan.reecrits, 0);
  // Modifications : un mot ajouté (avec la note 1 dans le même paragraphe), une note changée, un chapitre renommé.
  chapitres[0].travail = chapitres[0].travail.replace('Ce livre commence ici', 'Ce livre commence vraiment ici').replace('Première note.', 'Première note, revue.');
  chapitres[4].titre = 'Épilogue (revu)';
  const { octets, bilan } = await exporterLivre({ doc, paquet, niveau: 2, chapitres });
  assert.ok(bilan.reecrits >= 2 && bilan.notes === 1, JSON.stringify(bilan));
  const relu = await importer(octets);
  assert.deepEqual(relu.unites.map((u) => u.titre), ['Introduction', 'Le premier pas', 'Le second pas', 'Voir les signes', 'Épilogue (revu)']);
  for (let i = 0; i < chapitres.length; i++) assert.equal(texteDuChapitre(doc, relu.unites[i].html), texteDuChapitre(doc, chapitres[i].travail), chapitres[i].titre);
  assert.match(relu.unites[0].html, /Première note, revue\./);
  // Page de garde et table des matières reprises, mise à jour des champs demandée à Word.
  const p2 = await lirePaquet(new Blob([octets]));
  const d = new TextDecoder().decode(p2.get('word/document.xml'));
  assert.ok(d.includes('Copyright © 2026 Essai') && d.includes('w:val="TM2"'));
  assert.match(new TextDecoder().decode(p2.get('word/settings.xml')), /<w:updateFields w:val="true"\/>/);
});

test('hors texte : numérotation et voisins sans les sections hors texte', () => {
  const ch = [{ id: 'a', type: 'horstexte' }, { id: 'b', type: 'liminaire' }, { id: 'c', type: 'chapitre' }, { id: 'd', type: 'horstexte' }, { id: 'e', type: 'chapitre' }, { id: 'f', type: 'annexe' }];
  const { numeros, total } = numerotation(ch);
  assert.equal(total, 2); assert.equal(numeros.get('c'), 1); assert.equal(numeros.get('e'), 2); assert.equal(numeros.get('a'), undefined);
  assert.ok(estHorsTexte(ch[0]) && !estHorsTexte(ch[1]));
  assert.deepEqual(voisinsDe(ch, 2).map((x) => x?.id), ['b', 'e']);
  assert.deepEqual(voisinsDe(ch, 2, true).map((x) => x?.id), ['b', 'd']);
  assert.deepEqual(voisinsDe(ch, 1).map((x) => x?.id), [undefined, 'c']);
});

test('fiche de publication : reprise des sections, limites, texte', () => {
  const ch = [
    { id: 'a', type: 'horstexte', titre: 'Mots clés', travail: '<p>Dieu ; raison, foi</p><p>juste pour tester</p>' },
    { id: 'b', type: 'horstexte', titre: 'Résumé', travail: '<p>Premier paragraphe.</p><p>Second   paragraphe.</p>' },
    { id: 'c', type: 'chapitre', titre: 'Mots clés du chapitre', travail: '<p>x</p>' },
  ];
  assert.deepEqual(motsClesDeSection(doc, ch[0].travail), ['Dieu', 'raison', 'foi', 'juste pour tester']);
  assert.equal(presentationDeSection(doc, ch[1].travail), 'Premier paragraphe.\n\nSecond paragraphe.');
  assert.equal(sectionsDeLaFiche(ch).motsCles.id, 'a');
  const f = ficheInitiale(doc, null, ch);
  assert.equal(f.motsCles.length, LIMITES_FICHE.cases); assert.equal(f.motsCles[0], 'Dieu'); assert.equal(f.motsCles[4], '');
  assert.equal(f.categories.length, 3); assert.deepEqual(f.isbn, { broche: '', relie: '', numerique: '' });
  // Fiche enregistrée : elle prime ; limites gardées.
  const g = ficheInitiale(doc, { motsCles: ['a'], presentation: 'P', categories: ['C'], isbn: { broche: '978' }, limites: { cases: 2, caracteres: 50, presentation: 10, categories: 1 } }, ch);
  assert.deepEqual(g.motsCles, ['a', '']); assert.equal(g.presentation, 'P'); assert.deepEqual(g.categories, ['C']); assert.equal(g.isbn.broche, '978');
  const t = ficheEnTexte('Mon livre', g);
  assert.match(t, /Fiche de publication — Mon livre/); assert.match(t, /1\. a/); assert.match(t, /Broché : 978/); assert.match(t, /Relié : —/);
});

test('export : sections hors texte exclues, page de garde intacte', async () => {
  const { paquet, unites } = await importer(livreSynthese());
  const chapitres = enChapitres(unites);
  chapitres[0].type = 'horstexte';
  const { octets } = await exporterLivre({ doc, paquet, niveau: 2, chapitres: chapitres.filter((c) => !estHorsTexte(c)), premier: chapitres[0] });
  const relu = await importer(octets);
  assert.deepEqual(relu.unites.map((u) => u.titre), ['Le premier pas', 'Le second pas', 'Voir les signes', 'Épilogue']);
  const d = new TextDecoder().decode((await lirePaquet(new Blob([octets]))).get('word/document.xml'));
  assert.ok(d.includes('Copyright © 2026 Essai') && !d.includes('Ce livre commence ici'));
});

test('outils XML et zip', () => {
  assert.deepEqual(enfantsXml('<w:p><w:r><w:t>a</w:t></w:r></w:p><w:bookmarkStart w:id="1"/><w:tbl><w:tr/></w:tbl>'),
    ['<w:p><w:r><w:t>a</w:t></w:r></w:p>', '<w:bookmarkStart w:id="1"/>', '<w:tbl><w:tr/></w:tbl>']);
  assert.equal(texteXml('<w:r><w:t xml:space="preserve">L&apos;âme </w:t><w:instrText>TOC</w:instrText><w:t>&amp; la vie</w:t></w:r>'), 'L\'âme & la vie');
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  assert.equal(emplacementLibre('u', ['u_1', 'u_3']), 'u_2');
  assert.equal(emplacementLibre('u', ['u_1', 'u_2', 'u_3']), null);
});

// Livre d'essai de l'auteur (hors dépôt) : 18 entrées conformes à la table des matières, export sans perte.
const ESSAI = process.env.LIVRE_ESSAI || join(homedir(), 'Desktop', 'alfamous1-essais', 'livres', 'Comment savoir Dieu (5).docx');
test('livre d\'essai de l\'auteur (si présent sur la machine)', { skip: !existsSync(ESSAI) && 'fichier absent' }, async () => {
  const octets = readFileSync(ESSAI);
  const { paquet, analyse, unites } = await importer(octets);
  assert.equal(controleTdm(analyse.tdm, analyse.titres.map((t) => t.texte)).ok, true);
  assert.equal(unites.length, 18);
  assert.deepEqual(unites.map((u) => u.type).join(','), 'horstexte,horstexte,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,chapitre,annexe,annexe');
  const chapitres = enChapitres(unites);
  const { octets: sortie, bilan } = await exporterLivre({ doc, paquet, niveau: 2, chapitres });
  assert.equal(bilan.reecrits, 0, JSON.stringify(bilan));
  const relu = await importer(sortie);
  assert.equal(relu.unites.length, 18);
  for (let i = 0; i < 18; i++) assert.equal(texteDuChapitre(doc, relu.unites[i].html), texteDuChapitre(doc, chapitres[i].travail));
});
