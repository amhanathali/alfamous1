// Livres de travail : export du livre recomposé en Word (.docx), sans perte pour ce qui n'a pas changé.
// Principe (maquette docs/maquettes/livres.html, 12 déc. 2026) :
// - on repart du fichier d'origine (styles, thème, pieds de page, page de titre, table des matières, images) ;
// - chaque paragraphe du chapitre resté identique à l'origine reprend son XML d'origine tel quel (mise en page, notes) ;
// - un paragraphe modifié ou ajouté est réécrit avec le style d'origine de sa classe (ws-<id>), gras, italique, notes ;
// - la table des matières est mise à jour par Word à l'ouverture (w:updateFields).
// Fonctions pures (DOM passé en paramètre), testées par tests/livres-docx.test.mjs ; zip lu par recitation-outils.js.
import { lireZip, extraireZip } from './recitation-outils.js';
import { stylesDuDocx, classeStyle, normaliserTitre } from './livres-outils.js';
import { trouverAncre } from './livres-remarques-outils.js';
import { obfusquerPolice } from './livres-versets.js';
import { ORIGINES_NOTE, origineNote, visAVis, genreAppel } from './livres-edition-outils.js';

// ---------- Zip ----------
export async function lirePaquet(blob) {
  const paquet = new Map();
  for (const e of await lireZip(blob)) {
    if (e.nom.endsWith('/')) continue;
    paquet.set(e.nom, new Uint8Array(await (await extraireZip(blob, e, 'application/octet-stream')).arrayBuffer()));
  }
  return paquet;
}
const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(octets) {
  let c = 0xffffffff;
  for (let i = 0; i < octets.length; i++) c = TABLE_CRC[(c ^ octets[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
// Zip « stocké » (sans compression : Word l'accepte) ; fichiers : [[nom, Uint8Array]], [Content_Types].xml d'abord.
export function ecrireZip(fichiers) {
  const enc = new TextEncoder();
  const locaux = []; const centraux = []; let pos = 0;
  const ordre = [...fichiers].sort((a, b) => (a[0] === '[Content_Types].xml' ? -1 : b[0] === '[Content_Types].xml' ? 1 : 0));
  for (const [nom, d] of ordre) {
    const n = enc.encode(nom); const crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint32(14, crc, true);
    h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, n.length, true);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint32(16, crc, true);
    c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, n.length, true); c.setUint32(42, pos, true);
    locaux.push(new Uint8Array(h.buffer), n, d); centraux.push(new Uint8Array(c.buffer), n);
    pos += 30 + n.length + d.length;
  }
  const tailleTable = centraux.reduce((s, x) => s + x.length, 0);
  const f = new DataView(new ArrayBuffer(22));
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, ordre.length, true); f.setUint16(10, ordre.length, true);
  f.setUint32(12, tailleTable, true); f.setUint32(16, pos, true);
  const parts = [...locaux, ...centraux, new Uint8Array(f.buffer)];
  const sortie = new Uint8Array(parts.reduce((s, x) => s + x.length, 0));
  let i = 0; for (const p of parts) { sortie.set(p, i); i += p.length; }
  return sortie;
}

// ---------- XML ----------
const ENTITES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const decoder = (t) => t.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (e) => ENTITES[e] ?? String.fromCodePoint(e[1] === '#' ? (e[2] === 'x' || e[2] === 'X' ? parseInt(e.slice(3, -1), 16) : parseInt(e.slice(2, -1), 10)) : 32));
export const xmlEchapper = (t) => String(t ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

// Enfants de premier niveau d'un fragment XML (chaînes), en suivant la profondeur des balises.
export function enfantsXml(xml) {
  const sortie = [];
  const re = /<(\/?)([\w:.-]+)([^>]*?)(\/?)>/g;
  let prof = 0; let debut = -1; let m;
  while ((m = re.exec(xml))) {
    if (m[2].startsWith('?') || m[0].startsWith('<!')) continue;
    if (m[1]) { prof--; if (prof === 0) { sortie.push(xml.slice(debut, re.lastIndex)); debut = -1; } } else if (m[4]) { if (prof === 0) sortie.push(m[0]); } else { if (prof === 0) debut = m.index; prof++; }
  }
  return sortie;
}
// Texte d'un élément Word (w:t seulement : ni codes de champ, ni texte supprimé).
export const texteXml = (xml) => [...String(xml).matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => decoder(m[1])).join('');
const nbImagesXml = (xml) => (String(xml).match(/<w:drawing\b|<v:imagedata\b/g) || []).length;
// Clé de rapprochement HTML ↔ XML : le texte sans aucun blanc, plus le nombre d'images.
export const cle = (texte, images) => `${String(texte).replace(/[\s  ​­]+/g, '')}|${images}`;
const styleDuParagraphe = (xml) => String(xml).match(/<w:pStyle w:val="([^"]+)"/)?.[1] || '';

// ---------- Commentaires Word (remarques ancrées, maquette docs/maquettes/livres-remarques.html) ----------
// Commentaires du fichier d'origine retirés du XML repris : ils sont devenus des remarques à l'import, et le livre propre
// n'en contient aucun.
export const sansCommentaires = (xml) => String(xml)
  .replace(/<w:commentRange(?:Start|End)\b[^>]*\/>/g, '')
  .replace(/<w:r\b[^>]*>(?:(?!<\/w:r>)[\s\S])*?<w:commentReference\b[^>]*\/>(?:(?!<\/w:r>)[\s\S])*?<\/w:r>/g, '');
// Pose un balisage à une position du texte (w:t) d'un paragraphe, en coupant le run si besoin.
// fin : vrai pour une fin de plage (la position appartient au texte qui précède).
export function poserA(pXml, position, balisage, fin = false) {
  const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g;
  let pos = 0; let m;
  while ((m = re.exec(pXml))) {
    const l = decoder(m[1]).length;
    if (fin ? position <= pos + l : position < pos + l) {
      const k = position - pos;
      const debutRun = Math.max(pXml.lastIndexOf('<w:r>', m.index), pXml.lastIndexOf('<w:r ', m.index));
      const finRun = pXml.indexOf('</w:r>', m.index) + 6;
      if (debutRun < 0 || finRun < 6) return pXml;
      if (k <= 0) return pXml.slice(0, debutRun) + balisage + pXml.slice(debutRun);
      if (k >= l) return pXml.slice(0, finRun) + balisage + pXml.slice(finRun);
      const texte = decoder(m[1]);
      const rpr = pXml.slice(debutRun, m.index).match(/<w:rPr>[\s\S]*?<\/w:rPr>/)?.[0] || '';
      return `${pXml.slice(0, m.index)}<w:t xml:space="preserve">${xmlEchapper(texte.slice(0, k))}</w:t></w:r>${balisage}<w:r>${rpr}<w:t xml:space="preserve">${xmlEchapper(texte.slice(k))}</w:t>${pXml.slice(m.index + m[0].length)}`;
    }
    pos += l;
  }
  // Paragraphe sans texte (ou position au-delà) : au début (début de plage) ou à la fin (fin de plage).
  if (fin) return pXml.replace(/<\/w:p>\s*$/, `${balisage}</w:p>`);
  const ppr = pXml.match(/^<w:p\b[^>]*>(?:<w:pPr>[\s\S]*?<\/w:pPr>)?/)?.[0] || '';
  return ppr ? ppr + balisage + pXml.slice(ppr.length) : pXml;
}
// Ancre une liste d'identifiants de commentaires sur le passage cité du 1er paragraphe d'un fragment XML
// (paragraphe entier si la citation n'y est pas).
export function ancrerCommentaires(xml, citation, ids) {
  const m = String(xml).match(/<w:p\b[\s\S]*?<\/w:p>/);
  if (!m || !ids.length) return xml;
  let p = m[0];
  const texte = texteXml(p);
  let d = citation ? texte.indexOf(citation) : -1;
  let f = d >= 0 ? d + citation.length : texte.length;
  if (d < 0) d = 0;
  if (f <= d) f = texte.length;
  p = poserA(p, f, ids.map((id) => `<w:commentRangeEnd w:id="${id}"/>`).join('') + ids.map((id) => `<w:r><w:commentReference w:id="${id}"/></w:r>`).join(''), true);
  p = poserA(p, d, ids.map((id) => `<w:commentRangeStart w:id="${id}"/>`).join(''));
  return xml.slice(0, m.index) + p + xml.slice(m.index + m[0].length);
}
const isoWord = (ms) => new Date(Number.isFinite(ms) ? ms : Date.now()).toISOString().replace(/\.\d{3}Z$/, 'Z');
const initiales = (nom) => String(nom || '?').split(/\s+/).filter(Boolean).map((x) => x[0]).join('').slice(0, 4).toUpperCase() || '?';
const paraId = (n) => (0x10000000 + n).toString(16).toUpperCase();
// Racine vide d'une partie XML (même élément racine, plus d'enfant).
const racineVide = (xml) => { const m = String(xml).match(/^([\s\S]*?)<([\w:]+)\b([^>]*?)\/?>/); return m ? `${m[1]}<${m[2]}${m[3]}></${m[2]}>` : xml; };

// ---------- HTML ----------
// Bloc d'un chapitre (élément de premier niveau) rendu comparable : sans dir, blancs réduits.
const canon = (el) => el.outerHTML.replace(/\sdir="[^"]*"/g, '').replace(/\s+/g, ' ');
function blocsHtml(doc, html) {
  const z = doc.createElement('div');
  z.innerHTML = String(html || '');
  const notes = new Map();
  const ol = [...z.children].find((e) => e.matches('ol.notes-chapitre'));
  if (ol) { for (const li of ol.children) notes.set(li.getAttribute('data-note'), li); ol.remove(); }
  return { blocs: [...z.children], notes };
}
const texteBloc = (el) => { const c = el.cloneNode(true); c.querySelectorAll('sup[data-note]').forEach((s) => s.remove()); return c.textContent; };

// ---------- Export ----------
// o : { doc, paquet (Map chemin → Uint8Array du .docx d'origine), niveau (1 | 2), chapitres : [{ titre, titreOrigine,
//   partie, origine, travail, remarques? }] dans l'ordre voulu, image(src) → Promise<{ octets, type, largeur, hauteur }>,
//   commentaires (vrai : version de relecture, les remarques deviennent des commentaires Word ; faux : livre propre) }
// remarques : [{ numero, ancre, texte, nom, quand (ms), statut, reponses: [{ nom, texte, quand }] }].
// Retourne { octets (Uint8Array du .docx), bilan : { repris, reecrits, notes, images, commentaires } }.
export async function exporterLivre(o) {
  const { doc, paquet, niveau = 2, chapitres } = o;
  const dec = new TextDecoder(); const enc = new TextEncoder();
  const lire = (p) => (paquet.has(p) ? dec.decode(paquet.get(p)) : '');
  const docXml = lire('word/document.xml');
  if (!docXml) throw new Error('Fichier d\'origine illisible (word/document.xml absent).');
  const styles = stylesDuDocx(lire('word/styles.xml'));
  const parNom = (re) => styles.find((s) => re.test(s.nom))?.id;
  const titreId = (n) => parNom(new RegExp(`^(heading|titre)\\s*${n}$`, 'i')) || `Heading${n}`;
  const classeVersId = new Map(styles.filter((s) => s.type === 'paragraph').map((s) => [classeStyle(s.id), s.id]));
  const idCitation = parNom(/^(quote|citation)$/i);
  const idListe = parNom(/^(list paragraph|paragraphe de liste)$/i);
  const idAppelFin = parNom(/^endnote reference$/i); const idTexteFin = parNom(/^endnote text$/i);
  const idAppelBas = parNom(/^footnote reference$/i); const idTexteBas = parNom(/^footnote text$/i);
  // Taille du texte courant (demi-points) : style Normal, sinon valeurs par défaut du document, sinon 12 pt.
  const stylesXml = lire('word/styles.xml');
  const tailleDe = (x) => Number(String(x || '').match(/<w:sz w:val="(\d+)"/)?.[1]) || 0;
  const base = tailleDe(stylesXml.match(/<w:style\b[^>]*w:default="1"[^>]*>[\s\S]*?<\/w:style>/)?.[0]) || tailleDe(stylesXml.match(/<w:docDefaults>[\s\S]*?<\/w:docDefaults>/)?.[0]) || 24;
  const POLICE_AR = 'Amiri';
  let arabeUtilise = false;
  const niveauDe = new Map(styles.map((s) => { const m = s.nom.match(/^(?:heading|titre)\s*([1-6])$/i); return [s.id, m ? Number(m[1]) : 0]; }));

  // Corps d'origine : page de garde (avant le 1er chapitre) gardée telle quelle ; le reste sert de réserve de paragraphes.
  const ouvre = docXml.indexOf('<w:body>'); const ferme = docXml.lastIndexOf('</w:body>');
  const enfants = enfantsXml(docXml.slice(ouvre + 8, ferme));
  const sectFinal = enfants.length && enfants[enfants.length - 1].startsWith('<w:sectPr') ? enfants.pop() : '';
  const infos = enfants.map((x) => ({ xml: x, niveau: x.startsWith('<w:p') ? niveauDe.get(styleDuParagraphe(x)) || 0 : 0, texte: texteXml(x), images: nbImagesXml(x) }));
  // Page de garde : jusqu'à la 1re section du livre, même si elle n'est pas exportée (hors texte : o.premier).
  const premier = o.premier || chapitres[0];
  const cherche = (t) => infos.findIndex((x) => x.niveau && normaliserTitre(x.texte) === normaliserTitre(t));
  let debut = premier ? cherche(premier.partie && niveau === 2 ? premier.partie : (premier.titreOrigine || premier.titre)) : -1;
  if (debut < 0) debut = infos.findIndex((x) => x.niveau && !/^(table des mati|sommaire|contents)/i.test(normaliserTitre(x.texte)) && x.texte.trim());
  if (debut < 0) debut = infos.length;
  const garde = sansCommentaires(infos.slice(0, debut).map((x) => x.xml).join(''));
  // Réserve : clé → file de { xml, suite } (suite : paragraphes vides, sauts de page, signets qui suivent).
  const reserve = new Map();
  for (let i = debut; i < infos.length; i++) {
    const x = infos[i];
    const vide = !x.texte.replace(/[\s ]+/g, '') && !x.images;
    if (vide) continue;
    let suite = ''; let j = i + 1;
    while (j < infos.length && !infos[j].texte.replace(/[\s ]+/g, '') && !infos[j].images) suite += infos[j++].xml;
    const k = (x.niveau ? `h${x.niveau}:` : '') + cle(x.texte, x.images);
    if (!reserve.has(k)) reserve.set(k, []);
    reserve.get(k).push({ xml: sansCommentaires(x.xml), suite: sansCommentaires(suite) });
  }
  const prendre = (k) => reserve.get(k)?.shift() || null;

  // Notes : celles d'origine restent (le XML repris y renvoie) ; les nouvelles sont ajoutées après.
  let notesFin = lire('word/endnotes.xml'); let notesBas = lire('word/footnotes.xml');
  // Fichier sans notes de fin (modèle d'un livre importé d'un PDF) : la partie est créée, les notes restent des notes.
  const notesFinCreees = !notesFin; const notesBasCreees = !notesBas;
  if (notesBasCreees) notesBas = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:footnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:footnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:footnote><w:footnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:footnote></w:footnotes>';
  if (notesFinCreees) notesFin = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:endnotes xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:endnote w:type="separator" w:id="-1"><w:p><w:r><w:separator/></w:r></w:p></w:endnote><w:endnote w:type="continuationSeparator" w:id="0"><w:p><w:r><w:continuationSeparator/></w:r></w:p></w:endnote></w:endnotes>';
  const prochainId = (xml) => Math.max(0, ...[...String(xml).matchAll(/<w:(?:end|foot)note\b[^>]*w:id="(-?\d+)"/g)].map((m) => Number(m[1]))) + 1;
  let idFin = prochainId(notesFin); let idBas = prochainId(notesBas);
  const nouvellesFin = []; const nouvellesBas = [];

  // Images : celles d'origine gardent leur relation ; les nouvelles deviennent word/media/livre-N.ext.
  let rels = lire('word/_rels/document.xml.rels');
  let types = lire('[Content_Types].xml');
  const relParCible = new Map([...rels.matchAll(/<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)].map((m) => [`word/${m[2].replace(/^\.?\//, '')}`, m[1]]));
  let nRel = 1000; let nImg = 0; let nDessin = 5000;
  const nouveaux = new Map();
  async function relImage(img) {
    const media = img.getAttribute('data-media');
    if (media && relParCible.has(media)) {
      const octets = paquet.get(media);
      return { rel: relParCible.get(media), largeur: Number(img.getAttribute('data-l')) || 0, hauteur: Number(img.getAttribute('data-h')) || 0, octets };
    }
    const src = img.getAttribute('src') || '';
    if (!src || !o.image) return null;
    const im = await o.image(src).catch(() => null);
    if (!im?.octets) return null;
    const ext = /png/.test(im.type) ? 'png' : /gif/.test(im.type) ? 'gif' : 'jpeg';
    const chemin = `word/media/livre-${++nImg}.${ext}`;
    const rel = `rIdLivre${++nRel}`;
    nouveaux.set(chemin, im.octets);
    rels = rels.replace('</Relationships>', `<Relationship Id="${rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/livre-${nImg}.${ext}"/></Relationships>`);
    if (!new RegExp(`Extension="${ext}"`, 'i').test(types)) types = types.replace('<Default ', `<Default Extension="${ext}" ContentType="image/${ext}"/><Default `);
    return { rel, largeur: im.largeur, hauteur: im.hauteur };
  }
  const dessin = ({ rel, largeur, hauteur }) => {
    const l = Math.max(1, largeur || 600); const h = Math.max(1, hauteur || 400);
    const max = 5.9 * 914400; const cx = Math.round(Math.min(max, l * 9525)); const cy = Math.round(cx * (h / l));
    const id = ++nDessin;
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Image ${id}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${id}" name="Image ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  };

  // Titre à l'intérieur d'un chapitre : son niveau d'origine, jamais celui d'un chapitre ou d'une partie.
  const niveauInterne = (balise) => Math.min(6, Math.max(Number(String(balise)[1]), niveau + 1));
  // ---------- HTML → paragraphes Word ----------
  const ARABE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;
  const premierFort = (t) => { const m = String(t).match(/[A-Za-zÀ-ɏ؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/); return m ? ARABE.test(m[0]) : false; };
  async function runs(noeud, fmt, chapNotes, bilan) {
    let x = '';
    for (const n of noeud.childNodes) {
      if (n.nodeType === 3) {
        if (!n.nodeValue) continue;
        // Ordre du schéma (CT_RPr) : rFonts, b, i, strike, sz, u, vertAlign, rtl.
        const rpr = [fmt.polices, fmt.b && '<w:b/><w:bCs/>', fmt.i && '<w:i/><w:iCs/>', fmt.s && '<w:strike/>', fmt.taille, fmt.u && '<w:u w:val="single"/>', fmt.sup && '<w:vertAlign w:val="superscript"/>', fmt.sub && '<w:vertAlign w:val="subscript"/>', ARABE.test(n.nodeValue) && '<w:rtl/>'].filter(Boolean).join('');
        x += `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xmlEchapper(n.nodeValue)}</w:t></w:r>`;
        continue;
      }
      if (n.nodeType !== 1) continue;
      const t = n.tagName.toLowerCase();
      if (t === 'br') { x += '<w:r><w:br/></w:r>'; continue; }
      if (t === 'img') { const r = await relImage(n); if (r) { x += dessin(r); bilan.images++; } continue; }
      if (t === 'sup' && n.hasAttribute('data-note')) {
        const li = chapNotes.get(n.getAttribute('data-note'));
        const bas = genreAppel(n, li) === 'bas'; // bas de page par défaut ; « fin » : note de fin
        const contenuNote = li ? await paragraphesNote(avecMention(li), bas ? idTexteBas : idTexteFin, chapNotes, bilan) : '<w:p/>';
        if (bas) {
          const id = idBas++;
          nouvellesBas.push(`<w:footnote w:id="${id}">${contenuNote}</w:footnote>`);
          x += `<w:r><w:rPr>${idAppelBas ? `<w:rStyle w:val="${idAppelBas}"/>` : '<w:vertAlign w:val="superscript"/>'}</w:rPr><w:footnoteReference w:id="${id}"/></w:r>`;
        } else {
          const id = idFin++;
          nouvellesFin.push(`<w:endnote w:id="${id}">${contenuNote}</w:endnote>`);
          x += `<w:r><w:rPr>${idAppelFin ? `<w:rStyle w:val="${idAppelFin}"/>` : '<w:vertAlign w:val="superscript"/>'}</w:rPr><w:endnoteReference w:id="${id}"/></w:r>`;
        }
        bilan.notes++;
        continue;
      }
      const f = { ...fmt };
      if (t === 'b' || t === 'strong') f.b = true;
      if (t === 'i' || t === 'em') f.i = true;
      if (t === 'u') f.u = true;
      if (t === 's' || t === 'del' || t === 'strike') f.s = true;
      if (t === 'sup') f.sup = true;
      if (t === 'sub') f.sub = true;
      x += await runs(n, f, chapNotes, bilan);
    }
    return x;
  }
  const alignement = (el) => { const a = (el.getAttribute?.('style') || '').match(/text-align:\s*(center|right|left|justify)/)?.[1]; return a ? `<w:jc w:val="${{ center: 'center', right: 'right', left: 'left', justify: 'both' }[a]}"/>` : ''; };
  // o (blocs verset) : { garder (keepNext), espace (spacing, ind), polices, taille (rFonts, sz/szCs de chaque segment) }.
  // Ordre du schéma (CT_PPr) : pStyle, keepNext, bidi, spacing, ind, jc.
  const paragraphe = async (el, styleId, chapNotes, bilan, prefixe = '', o = {}) => {
    const ppr = [styleId && `<w:pStyle w:val="${styleId}"/>`, o.garder && '<w:keepNext/>', premierFort(el.textContent) && '<w:bidi/>', o.espace, alignement(el)].filter(Boolean).join('');
    return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${prefixe ? `<w:r><w:t xml:space="preserve">${xmlEchapper(prefixe)}</w:t></w:r>` : ''}${await runs(el, { polices: o.polices, taille: o.taille }, chapNotes, bilan)}</w:p>`;
  };
  // Bloc verset (livres-versets.js) : arabe à droite en Amiri (police incorporée), 1,25 fois le texte courant ; puis la
  // traduction en style Citation, 0,95 fois, sans retrait — mêmes proportions qu'à l'écran.
  const demi = (f) => Math.round(base * f);
  async function blocVerset(el, chapNotes, bilan) {
    let x = '';
    for (const p of el.children) {
      if (p.matches('.ar, [lang="ar"]')) {
        arabeUtilise = true;
        x += await paragraphe(p, '', chapNotes, bilan, '', { garder: true, espace: '<w:spacing w:before="120" w:after="40" w:line="360" w:lineRule="auto"/>',
          polices: `<w:rFonts w:ascii="${POLICE_AR}" w:hAnsi="${POLICE_AR}" w:cs="${POLICE_AR}"/>`, taille: `<w:sz w:val="${demi(1.25)}"/><w:szCs w:val="${demi(1.25)}"/>` });
      } else {
        const classe = [...p.classList].find((c) => classeVersId.has(c));
        x += await paragraphe(p, classe ? classeVersId.get(classe) : idCitation, chapNotes, bilan, '', { espace: '<w:spacing w:before="0" w:after="160"/><w:ind w:left="0" w:right="0" w:firstLine="0"/>',
          taille: `<w:sz w:val="${demi(0.95)}"/><w:szCs w:val="${demi(0.95)}"/>` });
      }
    }
    return x;
  }
  // Note de l'édition source ou de la présente édition : sa mention, « (N.d.É.) », à la fin de son texte.
  function avecMention(li) {
    const m = ORIGINES_NOTE[origineNote(li)].mention;
    if (!m) return li;
    const c = li.cloneNode(true);
    const ps = [...c.children].filter((e) => /^(P|DIV)$/.test(e.tagName));
    (ps.at(-1) || c).append(doc.createTextNode(` ${m}`));
    return c;
  }
  async function paragraphesNote(li, styleId, chapNotes, bilan) {
    const ps = [...li.children].filter((e) => /^(P|DIV)$/.test(e.tagName));
    if (!ps.length) return paragraphe(li, styleId, chapNotes, bilan);
    let x = ''; for (const p of ps) x += await paragraphe(p, styleId, chapNotes, bilan); return x;
  }
  async function blocVersXml(el, chapNotes, bilan) {
    const t = el.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) return paragraphe(el, titreId(niveauInterne(t)), chapNotes, bilan);
    if (t === 'p') {
      const classe = [...el.classList].find((c) => classeVersId.has(c));
      return paragraphe(el, classe ? classeVersId.get(classe) : '', chapNotes, bilan);
    }
    if (t === 'blockquote') {
      const ps = [...el.children].filter((e) => e.tagName === 'P');
      if (!ps.length) return paragraphe(el, idCitation, chapNotes, bilan);
      let x = ''; for (const p of ps) x += await paragraphe(p, idCitation, chapNotes, bilan); return x;
    }
    if (t === 'ul' || t === 'ol') {
      let x = ''; let n = 0;
      for (const li of el.children) x += await paragraphe(li, idListe, chapNotes, bilan, t === 'ol' ? `${++n}. ` : '• ');
      return x;
    }
    if (t === 'hr') return '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:t>***</w:t></w:r></w:p>';
    if (t === 'table') {
      let x = '<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/></w:tblPr>';
      for (const tr of el.querySelectorAll('tr')) {
        x += '<w:tr>';
        for (const td of tr.children) x += `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${await paragraphe(td, '', chapNotes, bilan)}</w:tc>`;
        x += '</w:tr>';
      }
      return `${x}</w:tbl><w:p/>`;
    }
    if (t === 'div' && el.classList.contains('verset-bloc')) return blocVerset(el, chapNotes, bilan);
    if (t === 'div' || t === 'figure' || t === 'section') {
      const enf = [...el.children];
      if (!enf.length) return paragraphe(el, '', chapNotes, bilan);
      let x = ''; for (const e of enf) x += await blocVersXml(e, chapNotes, bilan); return x;
    }
    return paragraphe(el, '', chapNotes, bilan);
  }

  // ---------- Commentaires ----------
  // Chaque remarque devient un commentaire Word ; chaque réponse, un commentaire de la même plage relié à son parent.
  const commentaires = []; // { id, nom, quand, texte, para, parent, fait }
  let nCom = 0;
  const filCommentaires = (r) => {
    const ids = [];
    const racine = { id: nCom++, nom: r.nom, quand: r.quand, texte: `R${r.numero} — ${r.texte}`, para: paraId(commentaires.length), parent: null, fait: r.statut === 'resolue' };
    commentaires.push(racine); ids.push(racine.id);
    for (const x of r.reponses || []) { const c = { id: nCom++, nom: x.nom, quand: x.quand, texte: x.texte, para: paraId(commentaires.length), parent: racine.para, fait: racine.fait }; commentaires.push(c); ids.push(c.id); }
    return ids;
  };

  // ---------- Vis-à-vis ----------
  const cellule = (x) => `<w:tc><w:tcPr><w:tcW w:w="2500" w:type="pct"/></w:tcPr>${x || '<w:p/>'}</w:tc>`;
  // Le titre de la section ouvre le tableau (ligne sur deux colonnes, style Titre : il reste dans le volet de navigation)
  // et se répète avec l'en-tête des colonnes en haut de chaque page.
  async function tableauVis(c, origine, travail, bilan, titreSection = '', n = 1) {
    const v = visAVis(doc, c.origine, c.travail ?? c.origine);
    const [gauche, droite] = o.libellesVis || ['Texte d\'origine', 'Version d\'aujourd\'hui'];
    const entete = (t) => `<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:bCs/></w:rPr><w:t xml:space="preserve">${xmlEchapper(t)}</w:t></w:r></w:p>`;
    const bord = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/>`).join('');
    let x = `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${bord}</w:tblBorders><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>`;
    if (titreSection) x += `<w:tr><w:trPr><w:cantSplit/><w:tblHeader/></w:trPr><w:tc><w:tcPr><w:tcW w:w="5000" w:type="pct"/><w:gridSpan w:val="2"/></w:tcPr><w:p><w:pPr><w:pStyle w:val="${titreId(n)}"/><w:keepNext/></w:pPr><w:r><w:t xml:space="preserve">${xmlEchapper(titreSection)}</w:t></w:r></w:p></w:tc></w:tr>`;
    x += `<w:tr><w:trPr><w:tblHeader/></w:trPr>${cellule(entete(gauche))}${cellule(entete(droite))}</w:tr>`;
    for (const l of v.lignes) {
      const g = l.o ? await blocVersXml(l.o, origine.notes, bilan) : '';
      const d = l.t ? await blocVersXml(l.t, travail.notes, bilan) : '';
      x += `<w:tr><w:trPr><w:cantSplit/></w:trPr>${cellule(g)}${cellule(d)}</w:tr>`;
      bilan.reecrits++;
    }
    return `${x}</w:tbl><w:p/>`;
  }
  // Page de titre (livre sans page de garde, ex. importé d'un PDF) : titre, sous-titre, auteur, puis saut de page.
  const pageTitre = (p) => {
    const ligne = (t, rpr, avant = 0) => (t ? `<w:p><w:pPr><w:spacing w:before="${avant}" w:after="240"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr>${rpr}</w:rPr><w:t xml:space="preserve">${xmlEchapper(t)}</w:t></w:r></w:p>` : '');
    return ligne(p.titre, '<w:b/><w:bCs/><w:sz w:val="56"/><w:szCs w:val="56"/>', 2400) + ligne(p.sousTitre, '<w:i/><w:iCs/><w:sz w:val="30"/><w:szCs w:val="30"/>')
      + ligne(p.auteur, '<w:sz w:val="28"/><w:szCs w:val="28"/>', 720) + '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
  };

  // ---------- Recomposition ----------
  const bilan = { repris: 0, reecrits: 0, notes: 0, images: 0, commentaires: 0 };
  let corps = o.pageTitre?.titre && !texteXml(garde).trim() ? pageTitre(o.pageTitre) : '';
  let partieCourante = null;
  const titre = (texte, n) => {
    const r = prendre(`h${n}:${cle(texte, 0)}`);
    if (r) { bilan.repris++; return r.xml + r.suite; }
    bilan.reecrits++;
    return `<w:p><w:pPr><w:pStyle w:val="${titreId(n)}"/></w:pPr><w:r><w:t xml:space="preserve">${xmlEchapper(texte)}</w:t></w:r></w:p>`;
  };
  for (const c of chapitres) {
    if (niveau === 2 && c.partie && c.partie !== partieCourante) corps += titre(c.partie, 1);
    partieCourante = c.partie || null;
    const n = niveau === 2 && c.partie ? 2 : 1;
    const origine = blocsHtml(doc, c.origine);
    const travail = blocsHtml(doc, c.travail ?? c.origine);
    // Remarques du chapitre rangées par bloc ; orphelines (passage disparu) sur le titre du chapitre.
    const parBloc = new Map(); const orphelines = [];
    if (o.commentaires && c.remarques?.length) {
      const textes = travail.blocs.map((b) => b.textContent);
      for (const r of [...c.remarques].sort((a, b) => a.numero - b.numero)) {
        const p = trouverAncre(textes, r.ancre);
        if (!p) { orphelines.push(r); continue; }
        if (!parBloc.has(p.bloc)) parBloc.set(p.bloc, []);
        parBloc.get(p.bloc).push(r);
      }
    }
    const avecCommentaires = (xml, liste, entier = false) => {
      let x = xml;
      for (const r of liste || []) { x = ancrerCommentaires(x, entier ? '' : r.ancre?.citation, filCommentaires(r)); bilan.commentaires++; }
      return x;
    };
    const sansTitre = c.partie && c.titre === c.partie; // texte d'introduction d'une partie : sans 2e titre
    // Vis-à-vis (texte d'un autre auteur) : tableau de deux colonnes, original à gauche, version d'aujourd'hui à droite,
    // ouvert par le titre de la section.
    if (o.visAVis) { corps += await tableauVis(c, origine, travail, bilan, sansTitre ? '' : c.titre, n); continue; }
    if (!sansTitre) corps += avecCommentaires(titre(c.titre, n), orphelines, true);
    else if (orphelines.length) corps += avecCommentaires('<w:p></w:p>', orphelines, true);
    const intacts = new Map();
    for (const b of origine.blocs) { const k = canon(b); intacts.set(k, (intacts.get(k) || 0) + 1); }
    const noteChangee = (k) => (origine.notes.get(k)?.outerHTML || null) !== (travail.notes.get(k)?.outerHTML || null); // data-source compris
    for (const [ib, b] of travail.blocs.entries()) {
      const k = canon(b);
      const notesDuBloc = [...b.querySelectorAll('sup[data-note]')].map((s) => s.getAttribute('data-note'));
      if (intacts.get(k) && !notesDuBloc.some(noteChangee)) {
        const r = prendre((/^H[1-6]$/.test(b.tagName) ? `h${niveauInterne(b.tagName)}:` : '') + cle(texteBloc(b), b.querySelectorAll('img').length));
        if (r) { intacts.set(k, intacts.get(k) - 1); corps += avecCommentaires(r.xml, parBloc.get(ib)) + r.suite; bilan.repris++; continue; }
      }
      corps += avecCommentaires(await blocVersXml(b, travail.notes, bilan), parBloc.get(ib));
      bilan.reecrits++;
    }
  }

  // ---------- Paquet ----------
  let racine = docXml.slice(0, ouvre);
  for (const [ns, uri] of [['wp', 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'], ['r', 'http://schemas.openxmlformats.org/officeDocument/2006/relationships']]) {
    if (!racine.includes(`xmlns:${ns}=`)) racine = racine.replace('<w:document ', `<w:document xmlns:${ns}="${uri}" `);
  }
  const sortie = new Map(paquet);
  sortie.set('word/document.xml', enc.encode(`${racine}<w:body>${garde}${corps}${sectFinal}</w:body></w:document>`));
  if (nouvellesFin.length) {
    sortie.set('word/endnotes.xml', enc.encode(notesFin.replace('</w:endnotes>', `${nouvellesFin.join('')}</w:endnotes>`)));
    if (notesFinCreees) {
      rels = rels.replace('</Relationships>', `<Relationship Id="rIdLivre${++nRel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/endnotes" Target="endnotes.xml"/></Relationships>`);
      if (!types.includes('PartName="/word/endnotes.xml"')) types = types.replace('</Types>', '<Override PartName="/word/endnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.endnotes+xml"/></Types>');
    }
  }
  if (nouvellesBas.length) {
    sortie.set('word/footnotes.xml', enc.encode(notesBas.replace('</w:footnotes>', `${nouvellesBas.join('')}</w:footnotes>`)));
    if (notesBasCreees) {
      rels = rels.replace('</Relationships>', `<Relationship Id="rIdLivre${++nRel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footnotes" Target="footnotes.xml"/></Relationships>`);
      if (!types.includes('PartName="/word/footnotes.xml"')) types = types.replace('</Types>', '<Override PartName="/word/footnotes.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footnotes+xml"/></Types>');
    }
  }
  for (const [chemin, octets] of nouveaux) sortie.set(chemin, octets);
  // Parties de commentaires : celles d'origine vidées (leurs marques ont été retirées du texte), les nôtres écrites.
  const NS_W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const cibleRel = (type) => { for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) if (m[0].includes(`Type="${type}"`)) return m[0].match(/Target="([^"]+)"/)?.[1]; return null; };
  for (const [p, octets] of paquet) if (/^word\/comments(Extended|Ids|Extensible)?\.xml$/.test(p)) sortie.set(p, enc.encode(racineVide(dec.decode(octets))));
  if (commentaires.length) {
    const parties = [
      ['http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments', 'comments.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:comments xmlns:w="${NS_W}" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml">${commentaires.map((x) => `<w:comment w:id="${x.id}" w:author="${xmlEchapper(x.nom || 'Auteur')}" w:date="${isoWord(x.quand)}" w:initials="${xmlEchapper(initiales(x.nom))}">${String(x.texte || '').split(/\n/).map((l, i, t) => `<w:p${i === t.length - 1 ? ` w14:paraId="${x.para}"` : ''}>${i === 0 ? '<w:r><w:annotationRef/></w:r>' : ''}<w:r><w:t xml:space="preserve">${xmlEchapper(l)}</w:t></w:r></w:p>`).join('')}</w:comment>`).join('')}</w:comments>`],
      ['http://schemas.microsoft.com/office/2011/relationships/commentsExtended', 'commentsExtended.xml', 'application/vnd.openxmlformats-officedocument.wordprocessingml.commentsExtended+xml',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w15:commentsEx xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml">${commentaires.map((x) => `<w15:commentEx w15:paraId="${x.para}"${x.parent ? ` w15:paraIdParent="${x.parent}"` : ''} w15:done="${x.fait ? 1 : 0}"/>`).join('')}</w15:commentsEx>`],
    ];
    for (const [type, nom, ct, xml] of parties) {
      let cible = cibleRel(type);
      if (!cible) { cible = nom; rels = rels.replace('</Relationships>', `<Relationship Id="rIdLivre${++nRel}" Type="${type}" Target="${nom}"/></Relationships>`); }
      const chemin = `word/${cible.replace(/^\.?\//, '').replace(/^word\//, '')}`;
      sortie.set(chemin, enc.encode(xml));
      if (!types.includes(`PartName="/${chemin}"`)) types = types.replace('</Types>', `<Override PartName="/${chemin}" ContentType="${ct}"/></Types>`);
    }
  }
  // Police arabe incorporée (seulement si un bloc verset a été réécrit et que la police est fournie).
  const tableXml = lire('word/fontTable.xml');
  if (arabeUtilise && o.policeArabe && tableXml && !/<w:font w:name="Amiri"[^>]*>[\s\S]*?<w:embedRegular/.test(tableXml)) {
    const guid = `{${(o.guid || crypto.randomUUID()).toUpperCase()}}`;
    const relsTable = lire('word/_rels/fontTable.xml.rels') || '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    sortie.set('word/fonts/livre-amiri.odttf', obfusquerPolice(o.policeArabe, guid));
    sortie.set('word/_rels/fontTable.xml.rels', enc.encode(relsTable.replace('</Relationships>', '<Relationship Id="rIdLivreAmiri" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/font" Target="fonts/livre-amiri.odttf"/></Relationships>')));
    let t = tableXml.replace(/<w:font w:name="Amiri"[^>]*\/>|<w:font w:name="Amiri"[^>]*>[\s\S]*?<\/w:font>/, '');
    if (!/<w:fonts\b[^>]*xmlns:r=/.test(t)) t = t.replace('<w:fonts ', '<w:fonts xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
    t = t.replace('</w:fonts>', `<w:font w:name="Amiri"><w:charset w:val="B2"/><w:family w:val="auto"/><w:pitch w:val="variable"/><w:embedRegular r:id="rIdLivreAmiri" w:fontKey="${guid}"/></w:font></w:fonts>`);
    sortie.set('word/fontTable.xml', enc.encode(t));
    if (!/Extension="odttf"/i.test(types)) types = types.replace('<Default ', '<Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Default ');
  }
  sortie.set('word/_rels/document.xml.rels', enc.encode(rels));
  sortie.set('[Content_Types].xml', enc.encode(types));
  const reglages = lire('word/settings.xml');
  if (reglages && !reglages.includes('<w:updateFields')) sortie.set('word/settings.xml', enc.encode(reglages.replace(/(<w:settings\b[^>]*>)/, '$1<w:updateFields w:val="true"/>')));
  return { octets: ecrireZip([...sortie]), bilan };
}
