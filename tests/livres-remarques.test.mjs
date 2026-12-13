// Livres de travail : remarques ancrées (src/js/livres-remarques-outils.js) et commentaires Word à l'export
// (src/js/livres-docx.js). npm test. Livre de synthèse : tests/livre-synthese.mjs (aucun manuscrit dans le dépôt).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import mammoth from 'mammoth';
import { JSDOM } from 'jsdom';
import {
  creerAncre, trouverAncre, rangeDans, selectionVersPassage, textesDesBlocs, classer, ouvertes, prochainNumero, placerBulles,
  sectionDossier, lireReponses, commentairesDuDocx, remarquesDepuisWord, lireRemarquesClaude, trouverPassage, typeRemarque, repartirRemarques,
} from '../src/js/livres-remarques-outils.js';
import { stylesDuDocx, styleMap, analyserHtml, proposerDecoupage } from '../src/js/livres-outils.js';
import { lirePaquet, exporterLivre, ancrerCommentaires, poserA, sansCommentaires, texteXml } from '../src/js/livres-docx.js';
import { livreSynthese } from './livre-synthese.mjs';

const doc = new JSDOM('').window.document;
const dec = new TextDecoder();

test('ancre : créée, retrouvée après modification du texte, orpheline si le passage disparaît', () => {
  const textes = ['Premier paragraphe.', 'Le ciel et la terre, puis le ciel encore.', 'Fin.'];
  const a = creerAncre(textes, 1, 26, 33); // second « le ciel »
  assert.equal(a.citation, 'le ciel');
  assert.equal(a.avant, 'Le ciel et la terre, puis ');
  assert.deepEqual(trouverAncre(textes, a), { bloc: 1, debut: 26, fin: 33 });
  // Paragraphe ajouté avant, texte retouché autour : l'ancre suit la bonne occurrence (contexte).
  const apres = ['Nouveau début.', 'Premier paragraphe.', 'Le ciel et la terre, puis le ciel encore !', 'Fin.'];
  assert.deepEqual(trouverAncre(apres, a), { bloc: 2, debut: 26, fin: 33 });
  // Passage supprimé : orpheline.
  assert.equal(trouverAncre(['Premier paragraphe.', 'La terre seule.'], a), null);
  assert.equal(trouverAncre(textes, { citation: '' }), null);
});

test('DOM : sélection → passage, passage → Range (zone d\'écriture)', () => {
  const zone = doc.createElement('div');
  zone.innerHTML = '<p>Un <b>mot</b> ici.</p><p class="ws-Dialogue">— Pourquoi chercher ?</p><ol class="notes-chapitre"><li>note</li></ol>';
  doc.body.append(zone);
  const p2 = zone.children[1];
  const r = rangeDans(doc, p2, 2, 10);
  assert.equal(r.toString(), 'Pourquoi');
  const pass = selectionVersPassage(doc, zone, r);
  assert.deepEqual(pass, { bloc: 1, debut: 2, fin: 10, coupee: false });
  // À cheval sur deux paragraphes : ramenée à la fin du premier ; blancs de bord retirés.
  const r2 = doc.createRange(); r2.setStart(zone.children[0].querySelector('b').firstChild, 0); r2.setEnd(p2.firstChild, 3);
  assert.deepEqual(selectionVersPassage(doc, zone, r2), { bloc: 0, debut: 3, fin: 11, coupee: true });
  const vide = doc.createRange(); vide.setStart(p2.firstChild, 2); vide.collapse(true);
  assert.equal(selectionVersPassage(doc, zone, vide), null);
  assert.deepEqual(textesDesBlocs(doc, zone.innerHTML), ['Un mot ici.', '— Pourquoi chercher ?']);
  zone.remove();
});

test('ordre, compteurs, numéros, bulles sans chevauchement', () => {
  const rs = [{ id: 'a', numero: 3 }, { id: 'b', numero: 1, statut: 'resolue' }, { id: 'c', numero: 2 }];
  const pos = new Map([['a', { bloc: 2, debut: 0 }], ['b', { bloc: 0, debut: 5 }]]);
  assert.deepEqual(classer(rs, pos).map((r) => r.id), ['c', 'b', 'a']); // orpheline d'abord
  assert.equal(ouvertes(rs), 2);
  assert.equal(prochainNumero(5, rs), 6); // jamais réutilisé, même après suppression
  assert.equal(prochainNumero(0, rs), 4);
  assert.deepEqual(placerBulles([0, 10, 200], [50, 50, 50]), [0, 58, 200]);
});

test('Dossier pour IA : remarques ouvertes avec passage et paragraphe ; réponses de Claude relues', () => {
  const textes = ['Intro.', 'Le ciel et la terre.'];
  const rs = [
    { numero: 1, ancre: creerAncre(textes, 1, 0, 7), texte: 'Trop vague ?', nom: 'Amha Nathali', statut: 'ouverte', reponses: [{ nom: 'Claude', texte: 'Préciser.' }] },
    { numero: 2, ancre: { citation: 'disparu', avant: '', apres: '', bloc: 0 }, texte: 'Source ?', nom: 'Amha Nathali', statut: 'ouverte' },
    { numero: 3, ancre: creerAncre(textes, 0, 0, 5), texte: 'Réglé', nom: 'Amha Nathali', statut: 'resolue' },
  ];
  const s = sectionDossier(rs, textes);
  assert.match(s, /## Remarques ouvertes sur ce chapitre \(2\)/);
  assert.match(s, /\[R1\] Passage : « Le ciel » \(paragraphe 2\)/);
  assert.match(s, /Claude : Préciser\./);
  assert.match(s, /\[R2\] Passage : « disparu » \(passage supprimé du texte actuel\)/);
  assert.doesNotMatch(s, /R3/);
  assert.match(s, /Réponses aux remarques :\n\[R1\] …\n\[R2\] …$/);
  assert.equal(sectionDossier([rs[2]], textes), '');

  const reponse = `Voici le chapitre :\n\`\`\`html\n<p>[R9] ceci est dans le texte</p>\n\`\`\`\n\n**Réponses aux remarques :**\n[R1] Coupe faite après « ciel ».\nSuite sur deux lignes.\n- [R2] : La source est…\n[R7] Hors chapitre.\n[R3] …`;
  assert.deepEqual(lireReponses(reponse), [
    { numero: 1, texte: 'Coupe faite après « ciel ».\nSuite sur deux lignes.' },
    { numero: 2, texte: 'La source est…' },
    { numero: 7, texte: 'Hors chapitre.' },
  ]);
  assert.deepEqual(lireReponses('aucun bloc'), []);
});

test('Remarques de Claude : bloc lu (types, guillemets, lignes suivantes) ; passage retrouvé malgré apostrophes, espaces, accents', () => {
  const t = `Chapitre corrigé dans l'application.

Réponses aux remarques :
[R1] Fait.

**Remarques de Claude :**
[N1] [Changé] « l’esprit des gens » : « des hommes » → « des gens », plus inclusif.
Deuxième ligne de la remarque.
[N2] « ne peut pas » : [Question] Faut-il garder la négation ?
- [N3] “Le laminage” : [À vérifier] Source du mot.
[N4] « passage absent » : Rien.
[N5] Sans guillemets ni deux-points
[N6] « vide » : …
[R2] Ceci n'est pas une remarque de Claude.`;
  const n = lireRemarquesClaude(t);
  assert.deepEqual(n.map((x) => [x.code, x.type, x.citation]), [
    ['N1', 'change', 'l’esprit des gens'], ['N2', 'question', 'ne peut pas'], ['N3', 'verifier', 'Le laminage'],
    ['N4', null, 'passage absent'], ['N5', null, ''],
  ]);
  assert.equal(n[0].texte, '« des hommes » → « des gens », plus inclusif.\nDeuxième ligne de la remarque.');
  assert.equal(n[4].texte, 'Sans guillemets ni deux-points');
  // Le bloc des remarques ne se mélange pas aux réponses, et inversement.
  assert.deepEqual(lireReponses(t).map((r) => [r.numero, r.texte]), [[1, 'Fait.'], [2, 'Ceci n\'est pas une remarque de Claude.']]);
  assert.deepEqual(lireReponses(`Réponses aux remarques :\n[R1] Oui.\n\nRemarques de Claude :\n[N1] « a » : b`).map((r) => r.texte), ['Oui.']);
  assert.equal(typeRemarque('a verifier'), 'verifier');
  assert.equal(typeRemarque('CHANGÉ'), 'change');
  assert.equal(typeRemarque('Note'), null);

  const textes = ['Intro.', 'Le\u00a0laminage de l\'esprit des gens… ne peut pas durer.', 'Le laminage encore.'];
  assert.deepEqual(trouverPassage(textes, 'Le laminage'), { bloc: 2, debut: 0, fin: 11 }); // forme exacte d'abord
  const p = trouverPassage(textes, 'l’esprit des gens... ne peut');
  assert.equal(textes[p.bloc].slice(p.debut, p.fin), 'l\'esprit des gens… ne peut');
  const q = trouverPassage(textes, 'le laminage de L’ESPRIT');
  assert.equal(textes[q.bloc].slice(q.debut, q.fin), 'Le\u00a0laminage de l\'esprit');
  assert.equal(trouverPassage(['Été déjà là.'], 'ete deja')?.fin, 8);
  assert.equal(trouverPassage(textes, 'absent'), null);
  assert.equal(trouverPassage(textes, ''), null);
  // Le type part dans le Dossier suivant, avec les réponses de l'auteur.
  const s = sectionDossier([{ numero: 4, ancre: creerAncre(textes, 0, 0, 5), texte: 'Pourquoi ?', nom: 'Claude', par: 'claude', type: 'question', statut: 'ouverte', reponses: [{ nom: 'Amha Nathali', texte: 'Parce que.' }] }], textes);
  assert.match(s, /Claude \[Question\] : Pourquoi \?\n {2}Amha Nathali : Parce que\./);
});

async function importer(octets) {
  const paquet = await lirePaquet(new Blob([octets]));
  const sm = styleMap(stylesDuDocx(dec.decode(paquet.get('word/styles.xml'))));
  const r = await mammoth.convertToHtml({ buffer: Buffer.from(octets) }, { styleMap: sm, convertImage: mammoth.images.imgElement(async () => ({ src: 'x' })) });
  const unites = proposerDecoupage(doc, analyserHtml(doc, r.value));
  return { paquet, unites };
}

test('commentaires Word : lus avec leur passage et leur fil, rangés dans le bon chapitre', async () => {
  const { paquet, unites } = await importer(livreSynthese({ commentaires: true }));
  assert.ok(!unites.some((u) => /Préciser quel ciel/.test(u.html)), 'les commentaires n\'entrent pas dans le texte');
  const coms = commentairesDuDocx(dec.decode(paquet.get('word/document.xml')), dec.decode(paquet.get('word/comments.xml')), dec.decode(paquet.get('word/commentsExtended.xml')));
  assert.equal(coms.length, 2);
  assert.deepEqual({ ...coms[0], date: undefined }, { id: '0', auteur: 'Relecteur', date: undefined, texte: 'Préciser quel ciel.', citation: 'le ciel', avant: 'Regarde ', apres: ' et la terre.', parent: null, fait: false });
  assert.equal(coms[1].parent, '0');
  const textes = unites.map((u) => textesDesBlocs(doc, u.html));
  const par = remarquesDepuisWord(coms, textes);
  const i = unites.findIndex((u) => u.titre === 'Voir les signes');
  assert.deepEqual([...par.keys()], [i]);
  const [r] = par.get(i);
  assert.equal(r.numero, 1); assert.equal(r.nom, 'Relecteur'); assert.equal(r.par, 'word'); assert.equal(r.statut, 'ouverte');
  assert.equal(r.ancre.citation, 'le ciel');
  assert.ok(trouverAncre(textes[i], r.ancre));
  assert.deepEqual(r.reponses.map((x) => [x.nom, x.texte]), [['Amha Nathali', 'Le ciel visible.']]);
});

test('XML : balise posée au bon endroit, run coupé, anciens commentaires retirés', () => {
  const p = '<w:p><w:r><w:rPr><w:i/></w:rPr><w:t>Regarde le ciel</w:t></w:r><w:r><w:t xml:space="preserve"> et la terre.</w:t></w:r></w:p>';
  const x = ancrerCommentaires(p, 'le ciel et', [4]);
  assert.equal(texteXml(x), 'Regarde le ciel et la terre.');
  assert.match(x, /<w:t xml:space="preserve">Regarde <\/w:t><\/w:r><w:commentRangeStart w:id="4"\/><w:r><w:rPr><w:i\/><\/w:rPr><w:t xml:space="preserve">le ciel<\/w:t>/);
  assert.match(x, /<w:t xml:space="preserve"> et<\/w:t><\/w:r><w:commentRangeEnd w:id="4"\/><w:r><w:commentReference w:id="4"\/><\/w:r><w:r><w:t xml:space="preserve"> la terre\.<\/w:t>/);
  // Citation absente : tout le paragraphe.
  const y = ancrerCommentaires(p, 'introuvable', [1]);
  assert.match(y, /^<w:p><w:commentRangeStart w:id="1"\/><w:r>/);
  assert.match(y, /<w:commentRangeEnd w:id="1"\/><w:r><w:commentReference w:id="1"\/><\/w:r><\/w:p>$/);
  assert.equal(poserA('<w:p><w:pPr><w:jc w:val="center"/></w:pPr></w:p>', 0, '<X/>'), '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><X/></w:p>');
  assert.equal(sansCommentaires('<w:p><w:commentRangeStart w:id="0"/><w:r><w:t>a</w:t></w:r><w:commentRangeEnd w:id="0"/><w:r><w:rPr/><w:commentReference w:id="0"/></w:r></w:p>'), '<w:p><w:r><w:t>a</w:t></w:r></w:p>');
});

test('export : livre propre sans commentaire ; version de relecture avec commentaires Word et fil', async () => {
  const { paquet, unites } = await importer(livreSynthese({ commentaires: true }));
  const chapitres = unites.map((u) => ({ titre: u.titre, titreOrigine: u.titre, partie: u.partie, origine: u.html, travail: u.html }));
  const i = chapitres.findIndex((c) => c.titre === 'Voir les signes');
  const textes = textesDesBlocs(doc, chapitres[i].travail);
  chapitres[i].remarques = [
    { numero: 1, ancre: creerAncre(textes, 0, 8, 15), texte: 'Quel ciel ?', nom: 'Amha Nathali', quand: Date.UTC(2026, 11, 12, 14, 2), statut: 'ouverte', reponses: [{ nom: 'Claude', texte: 'Le ciel visible.\nDeux lignes.', quand: Date.UTC(2026, 11, 12, 15, 10) }] },
    { numero: 2, ancre: { citation: 'passage supprimé', avant: '', apres: '', bloc: 0 }, texte: 'Orpheline', nom: 'Amha Nathali', quand: Date.UTC(2026, 11, 12), statut: 'resolue', reponses: [] },
  ];

  const propre = await lirePaquet(new Blob([(await exporterLivre({ doc, paquet, niveau: 2, chapitres })).octets]));
  const docPropre = dec.decode(propre.get('word/document.xml'));
  assert.doesNotMatch(docPropre, /comment(RangeStart|RangeEnd|Reference)/, 'aucune marque de commentaire dans le livre propre');
  assert.doesNotMatch(dec.decode(propre.get('word/comments.xml')), /<w:comment\b/, 'anciens commentaires du manuscrit vidés');
  assert.match(texteXml(docPropre), /Regarde le ciel et la terre\./);

  const { octets, bilan } = await exporterLivre({ doc, paquet, niveau: 2, chapitres, commentaires: true });
  assert.equal(bilan.commentaires, 2);
  const sortie = await lirePaquet(new Blob([octets]));
  const d = dec.decode(sortie.get('word/document.xml'));
  assert.equal(texteXml(d), texteXml(docPropre), 'le texte exporté est le même : aucune remarque n\'y entre');
  // R2 orpheline (id 0) sur le titre du chapitre ; R1 et sa réponse (ids 1 et 2) sur « le ciel » (paragraphe repris tel quel).
  assert.match(d, /<w:pStyle w:val="Titre2"\/><\/w:pPr><w:commentRangeStart w:id="0"\/><w:r><w:t xml:space="preserve">Voir les signes<\/w:t><\/w:r><w:commentRangeEnd w:id="0"\/>/);
  assert.match(d, /Regarde <\/w:t><\/w:r><w:commentRangeStart w:id="1"\/><w:commentRangeStart w:id="2"\/><w:r><w:t>le ciel<\/w:t><\/w:r><w:commentRangeEnd w:id="1"\/><w:commentRangeEnd w:id="2"\/>/);
  const c = dec.decode(sortie.get('word/comments.xml'));
  assert.match(c, /<w:comment w:id="0" w:author="Amha Nathali"[^>]*>.*R2 — Orpheline/);
  assert.match(c, /<w:comment w:id="1" w:author="Amha Nathali" w:date="2026-12-12T14:02:00Z" w:initials="AN">.*R1 — Quel ciel \?/);
  assert.match(c, /<w:comment w:id="2" w:author="Claude"[^>]*>.*Le ciel visible\..*Deux lignes\./);
  assert.doesNotMatch(c, /Préciser quel ciel/, 'les commentaires d\'origine ne reviennent pas (ils sont devenus des remarques)');
  const ext = dec.decode(sortie.get('word/commentsExtended.xml'));
  assert.match(ext, /w15:paraId="10000000" w15:done="1"/);
  assert.match(ext, /w15:paraId="10000002" w15:paraIdParent="10000001" w15:done="0"/);
  assert.match(dec.decode(sortie.get('word/_rels/document.xml.rels')), /relationships\/comments" Target="comments.xml"/);
  assert.match(dec.decode(sortie.get('word/_rels/document.xml.rels')), /commentsExtended" Target="commentsExtended.xml"/);
  assert.match(dec.decode(sortie.get('[Content_Types].xml')), /PartName="\/word\/commentsExtended.xml"/);
  // Relu par mammoth : le texte est intact.
  const relu = await mammoth.extractRawText({ buffer: Buffer.from(octets) });
  assert.match(relu.value, /Regarde le ciel et la terre\./);
});

// Essai de claude.ai (13 déc. 2026, 15 h 35) : le mot ancré revenait dans les deux moitiés, la remarque restait sur place.
test('coupe : chaque remarque suit son paragraphe, même si le mot revient dans l\'autre moitié', () => {
  const textes = ['Un livre jetable pour tester.', 'Encore jetable, à tester.', 'Ce livre jetable sert à tester.', 'Fin jetable.'];
  const r = (id, bloc, debut, fin) => ({ id, data: { ancre: creerAncre(textes, bloc, debut, fin), numero: Number(id.slice(1)) } });
  const rs = [r('r1', 1, 7, 14), r('r2', 0, 8, 15), r('r3', 2, 9, 16), r('r4', 3, 4, 11)];
  // « Le début » (nouvelle section avant) coupé avant le paragraphe 3 (k = 2) : r1 et r2 partent, r3 et r4 restent (blocs 0 et 1).
  const debut = repartirRemarques(textes, 2, rs, true);
  assert.deepEqual(debut.partent.map((x) => [x.id, x.bloc]), [['r1', 1], ['r2', 0]]);
  assert.deepEqual(debut.restent.map((x) => [x.id, x.bloc]), [['r3', 0], ['r4', 1]]);
  // « La suite » à partir du paragraphe 4 (k = 3) : seule r4 part (bloc 0 de la nouvelle section).
  const suite = repartirRemarques(textes, 3, rs, false);
  assert.deepEqual(suite.partent.map((x) => [x.id, x.bloc]), [['r4', 0]]);
  assert.deepEqual(suite.restent.map((x) => x.id), ['r1', 'r2', 'r3']);
  // Orpheline : elle reste dans la section gardée, dans les deux sens.
  const o = { id: 'r9', data: { ancre: { citation: 'disparu', avant: '', apres: '', bloc: 1 } } };
  assert.deepEqual(repartirRemarques(textes, 2, [o], true).restent.map((x) => x.id), ['r9']);
  assert.deepEqual(repartirRemarques(textes, 2, [o], false).restent.map((x) => x.id), ['r9']);
});
