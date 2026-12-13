// Livres : édition après l'import et texte d'un autre auteur (13 déc. 2026) — fonctions pures.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import {
  normaliserOeuvre, ligneOeuvre, couperChapitre, ordresApresInsertion, ordresApresRetrait, idLibre, visAVis, noteSurEdition, origineNote,
} from '../src/js/livres-edition-outils.js';

const doc = new JSDOM('').window.document;

test('oeuvre : normalisée, ligne d\'en-tête', () => {
  assert.equal(normaliserOeuvre(null), null);
  assert.deepEqual(normaliserOeuvre({ auteur: ' René Descartes ', edition: 'Hachette, 1856', domainePublic: 1 }), { auteur: 'René Descartes', edition: 'Hachette, 1856', domainePublic: true });
  assert.equal(normaliserOeuvre({ auteur: 'x'.repeat(500) }).auteur.length, 200);
  assert.equal(ligneOeuvre({ auteur: 'René Descartes', edition: 'Hachette, 1856', domainePublic: true }), 'Texte de René Descartes · édition source : Hachette, 1856 · domaine public');
  assert.equal(ligneOeuvre({ auteur: 'X', edition: '', domainePublic: false }), 'Texte de X · droits à vérifier');
});

const ORIGINE = '<p>Si ce discours semble trop long.</p><p>Le bon sens est la chose du monde<sup data-note="1">1</sup>.</p><p>Car chacun pense en être bien pourvu.</p><ol class="notes-chapitre"><li data-note="1">Note un.</li></ol>';

test('couper : origine coupée au même paragraphe, notes et pages suivent', () => {
  const travail = '<p><i>Si ce discours semble trop long à lire d\'une traite.</i></p><p>Le bon sens est la chose du monde<sup data-note="1">1</sup>.</p><p>Car chacun pense en être bien pourvu.</p><ol class="notes-chapitre"><li data-note="1" data-source="edition">Note un.</li></ol>';
  const r = couperChapitre(doc, { origine: ORIGINE, travail, sources: ['2|a', '2|b', '3|c'] }, 1, true);
  assert.ok(r.origineCoupee);
  assert.equal(r.premier.origine, '<p>Si ce discours semble trop long.</p>');
  assert.match(r.second.origine, /^<p>Le bon sens[\s\S]*<ol class="notes-chapitre"><li data-note="1">Note un.<\/li><\/ol>$/);
  assert.deepEqual(r.premier.sources, ['2|a']); assert.deepEqual(r.second.sources, ['2|b', '3|c']);
  assert.match(r.premier.travail, /^<p><i>Si ce discours/); assert.doesNotMatch(r.premier.travail, /notes-chapitre/);
  assert.match(r.second.travail, /data-source="edition"/);
  assert.equal(couperChapitre(doc, { origine: ORIGINE, travail }, 0), null);
  assert.equal(couperChapitre(doc, { origine: ORIGINE, travail }, 3), null);
});

test('couper : paragraphe introuvable dans l\'origine → origine entière avec la section gardée', () => {
  const travail = '<p>Tout autre texte.</p><p>Encore un autre.</p>';
  const apres = couperChapitre(doc, { origine: ORIGINE, travail, sources: ['1'] }, 1, false);
  assert.equal(apres.origineCoupee, false);
  assert.equal(apres.premier.origine, ORIGINE); assert.deepEqual(apres.premier.sources, ['1']);
  assert.equal(apres.second.origine, ''); assert.deepEqual(apres.second.sources, []);
  const avant = couperChapitre(doc, { origine: ORIGINE, travail }, 1, true);
  assert.equal(avant.premier.origine, ''); assert.equal(avant.second.origine, ORIGINE);
  // Coupe retrouvée par la fin de la première moitié (bloc k réécrit).
  const t2 = '<p>Si ce discours semble trop long.</p><p>Le bon sens, réécrit.</p><p>Car chacun.</p>';
  assert.equal(couperChapitre(doc, { origine: ORIGINE, travail: t2 }, 1).premier.origine, '<p>Si ce discours semble trop long.</p>');
});

test('ordres, identifiant libre', () => {
  const cs = [{ id: 'c001', ordre: 0 }, { id: 'c002', ordre: 1 }, { id: 'c003', ordre: 2 }];
  assert.deepEqual([...ordresApresInsertion(cs, 1)], [['c002', 2], ['c003', 3]]);
  assert.deepEqual([...ordresApresInsertion(cs, 3)], []);
  assert.deepEqual([...ordresApresRetrait(cs, 'c001')], [['c002', 0], ['c003', 1]]);
  assert.equal(idLibre(cs), 'c004');
  assert.equal(idLibre([{ id: 'c003' }], 3), 'c001');
  assert.equal(idLibre([{ id: 'c001' }, { id: 'c002' }, { id: 'c003' }], 3), null);
});

test('vis-à-vis : paragraphes en regard, recalés sur un début identique', () => {
  const travail = '<p>Le bon sens est la chose du monde la mieux partagée.</p><p>Nouveau paragraphe ajouté.</p><p>Car chacun pense en être bien pourvu.</p>';
  const v = visAVis(doc, ORIGINE, travail);
  const l = v.lignes.map((x) => [x.o?.textContent.slice(0, 12) || '', x.t?.textContent.slice(0, 12) || '']);
  assert.deepEqual(l, [['Si ce discou', ''], ['Le bon sens ', 'Le bon sens '], ['', 'Nouveau para'], ['Car chacun p', 'Car chacun p']]);
  assert.equal(v.notesO.length, 1); assert.equal(v.notesT.length, 0);
  // Texte entièrement réécrit : paragraphe pour paragraphe, dans l'ordre.
  const w = visAVis(doc, ORIGINE, '<p>A.</p><p>B.</p><p>C.</p><p>D.</p>').lignes.map((x) => [x.o ? 1 : 0, x.t?.textContent || '']);
  assert.deepEqual(w, [[1, 'A.'], [1, 'B.'], [1, 'C.'], [0, 'D.']]);
});

test('note sur cette édition, origine d\'une note', () => {
  const h = noteSurEdition({ titre: 'Discours de la méthode', oeuvre: { auteur: 'René Descartes', edition: 'l\'édition Hachette de 1856' } });
  assert.match(h, /^<p><i>Discours de la méthode<\/i> est un texte de René Descartes\. Cette édition en propose une version en français d'aujourd'hui, établie à partir de l'édition Hachette de 1856\.<\/p>/);
  assert.match(h, /\(N\.d\.É\.\)/);
  const z = doc.createElement('ol'); z.innerHTML = '<li data-note="1" data-source="edition">a</li><li data-note="2">b</li><li data-note="3" data-source="x">c</li>';
  assert.deepEqual([...z.children].map(origineNote), ['edition', 'auteur', 'auteur']);
});

// ---------- Export Word : page de titre, notes N.d.É., vis-à-vis ----------
import { modeleDocx } from '../src/js/livres-pdf.js';
import { lirePaquet, exporterLivre, texteXml } from '../src/js/livres-docx.js';

test('export : page de titre (livre sans page de garde), note de la présente édition, vis-à-vis en deux colonnes', async () => {
  const paquet = await lirePaquet(new Blob([modeleDocx()]));
  const chap = {
    titre: 'Première partie', titreOrigine: 'PREMIÈRE PARTIE.', type: 'chapitre',
    origine: '<p>Le bon sens est la chose du monde la mieux partagée<sup data-note="1">1</sup>.</p><p>Car chacun pense en être bien pourvu.</p><ol class="notes-chapitre"><li data-note="1">Note ancienne.</li></ol>',
    travail: '<p>Le bon sens est la chose du monde la mieux partagée<sup data-note="1">1</sup>.</p><p>Chacun pense en effet en avoir assez.</p><ol class="notes-chapitre"><li data-note="1" data-source="edition">Partagée : répartie.</li></ol>',
  };
  const lire = async (o) => { const s = await lirePaquet(new Blob([(await exporterLivre({ doc, paquet, niveau: 1, chapitres: [chap], ...o })).octets])); const d = new TextDecoder(); return { xml: d.decode(s.get('word/document.xml')), notes: d.decode(s.get('word/endnotes.xml') || new Uint8Array()) }; };
  const propre = await lire({ pageTitre: { titre: 'Discours de la méthode', sousTitre: 'pour bien conduire sa raison', auteur: 'René Descartes' } });
  assert.match(texteXml(propre.xml), /^Discours de la méthodepour bien conduire sa raisonRené DescartesPremière partieLe bon sens/);
  assert.match(propre.xml, /<w:br w:type="page"\/>/);
  assert.match(texteXml(propre.notes), /Partagée : répartie\. \(N\.d\.É\.\)/);
  assert.doesNotMatch(propre.xml, /<w:tbl>/);
  const vis = await lire({ visAVis: true });
  assert.equal((vis.xml.match(/<w:tr>/g) || []).length, 3); // en-tête + 2 lignes
  assert.match(texteXml(vis.xml), /Texte d'origineVersion d'aujourd'hui.*Car chacun pense en être bien pourvu\.Chacun pense en effet en avoir assez\./);
  assert.doesNotMatch(texteXml(vis.xml), /^Discours/); // sans pageTitre : rien
});
