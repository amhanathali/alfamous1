// Livres de travail : export du livre recomposé en Word (.docx), sans perte pour ce qui n'a pas changé.
// Principe (maquette docs/maquettes/livres.html, 12 déc. 2026) :
// - on repart du fichier d'origine (styles, thème, pieds de page, page de titre, table des matières, images) ;
// - chaque paragraphe du chapitre resté identique à l'origine reprend son XML d'origine tel quel (mise en page, notes) ;
// - un paragraphe modifié ou ajouté est réécrit avec le style d'origine de sa classe (ws-<id>), gras, italique, notes ;
// - la table des matières est mise à jour par Word à l'ouverture (w:updateFields).
// Fonctions pures (DOM passé en paramètre), testées par tests/livres-docx.test.mjs ; zip lu par recitation-outils.js.
import { lireZip, extraireZip } from './recitation-outils.js';
import { stylesDuDocx, classeStyle, normaliserTitre } from './livres-outils.js';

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
//   partie, origine, travail }] dans l'ordre voulu, image(src) → Promise<{ octets, type, largeur, hauteur }> }
// Retourne { octets (Uint8Array du .docx), bilan : { repris, reecrits, notes, images } }.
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
  const niveauDe = new Map(styles.map((s) => { const m = s.nom.match(/^(?:heading|titre)\s*([1-6])$/i); return [s.id, m ? Number(m[1]) : 0]; }));

  // Corps d'origine : page de garde (avant le 1er chapitre) gardée telle quelle ; le reste sert de réserve de paragraphes.
  const ouvre = docXml.indexOf('<w:body>'); const ferme = docXml.lastIndexOf('</w:body>');
  const enfants = enfantsXml(docXml.slice(ouvre + 8, ferme));
  const sectFinal = enfants.length && enfants[enfants.length - 1].startsWith('<w:sectPr') ? enfants.pop() : '';
  const infos = enfants.map((x) => ({ xml: x, niveau: x.startsWith('<w:p') ? niveauDe.get(styleDuParagraphe(x)) || 0 : 0, texte: texteXml(x), images: nbImagesXml(x) }));
  const premier = chapitres[0];
  const cherche = (t) => infos.findIndex((x) => x.niveau && normaliserTitre(x.texte) === normaliserTitre(t));
  let debut = premier ? cherche(premier.partie && niveau === 2 ? premier.partie : (premier.titreOrigine || premier.titre)) : -1;
  if (debut < 0) debut = infos.findIndex((x) => x.niveau && !/^(table des mati|sommaire|contents)/i.test(normaliserTitre(x.texte)) && x.texte.trim());
  if (debut < 0) debut = infos.length;
  const garde = infos.slice(0, debut).map((x) => x.xml).join('');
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
    reserve.get(k).push({ xml: x.xml, suite });
  }
  const prendre = (k) => reserve.get(k)?.shift() || null;

  // Notes : celles d'origine restent (le XML repris y renvoie) ; les nouvelles sont ajoutées après.
  let notesFin = lire('word/endnotes.xml'); let notesBas = lire('word/footnotes.xml');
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
        const rpr = [fmt.b && '<w:b/><w:bCs/>', fmt.i && '<w:i/><w:iCs/>', fmt.u && '<w:u w:val="single"/>', fmt.s && '<w:strike/>', fmt.sup && '<w:vertAlign w:val="superscript"/>', fmt.sub && '<w:vertAlign w:val="subscript"/>', ARABE.test(n.nodeValue) && '<w:rtl/>'].filter(Boolean).join('');
        x += `<w:r>${rpr ? `<w:rPr>${rpr}</w:rPr>` : ''}<w:t xml:space="preserve">${xmlEchapper(n.nodeValue)}</w:t></w:r>`;
        continue;
      }
      if (n.nodeType !== 1) continue;
      const t = n.tagName.toLowerCase();
      if (t === 'br') { x += '<w:r><w:br/></w:r>'; continue; }
      if (t === 'img') { const r = await relImage(n); if (r) { x += dessin(r); bilan.images++; } continue; }
      if (t === 'sup' && n.hasAttribute('data-note')) {
        const li = chapNotes.get(n.getAttribute('data-note'));
        const bas = n.getAttribute('data-genre') === 'bas' && notesBas;
        const contenuNote = li ? await paragraphesNote(li, bas ? idTexteBas : idTexteFin, chapNotes, bilan) : '<w:p/>';
        if (bas) {
          const id = idBas++;
          nouvellesBas.push(`<w:footnote w:id="${id}">${contenuNote}</w:footnote>`);
          x += `<w:r><w:rPr>${idAppelBas ? `<w:rStyle w:val="${idAppelBas}"/>` : '<w:vertAlign w:val="superscript"/>'}</w:rPr><w:footnoteReference w:id="${id}"/></w:r>`;
        } else if (notesFin) {
          const id = idFin++;
          nouvellesFin.push(`<w:endnote w:id="${id}">${contenuNote}</w:endnote>`);
          x += `<w:r><w:rPr>${idAppelFin ? `<w:rStyle w:val="${idAppelFin}"/>` : '<w:vertAlign w:val="superscript"/>'}</w:rPr><w:endnoteReference w:id="${id}"/></w:r>`;
        } else x += `<w:r><w:t xml:space="preserve"> (${xmlEchapper(li?.textContent.trim() || '')})</w:t></w:r>`; // livre sans notes de fin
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
  const paragraphe = async (el, styleId, chapNotes, bilan, prefixe = '') => {
    const ppr = [styleId && `<w:pStyle w:val="${styleId}"/>`, premierFort(el.textContent) && '<w:bidi/>', alignement(el)].filter(Boolean).join('');
    return `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${prefixe ? `<w:r><w:t xml:space="preserve">${xmlEchapper(prefixe)}</w:t></w:r>` : ''}${await runs(el, {}, chapNotes, bilan)}</w:p>`;
  };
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
    if (t === 'div' || t === 'figure' || t === 'section') {
      const enf = [...el.children];
      if (!enf.length) return paragraphe(el, '', chapNotes, bilan);
      let x = ''; for (const e of enf) x += await blocVersXml(e, chapNotes, bilan); return x;
    }
    return paragraphe(el, '', chapNotes, bilan);
  }

  // ---------- Recomposition ----------
  const bilan = { repris: 0, reecrits: 0, notes: 0, images: 0 };
  let corps = '';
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
    if (!(c.partie && c.titre === c.partie)) corps += titre(c.titre, n); // texte d'introduction d'une partie : sans 2e titre
    const origine = blocsHtml(doc, c.origine);
    const travail = blocsHtml(doc, c.travail ?? c.origine);
    const intacts = new Map();
    for (const b of origine.blocs) { const k = canon(b); intacts.set(k, (intacts.get(k) || 0) + 1); }
    const noteChangee = (k) => (origine.notes.get(k)?.innerHTML || null) !== (travail.notes.get(k)?.innerHTML || null);
    for (const b of travail.blocs) {
      const k = canon(b);
      const notesDuBloc = [...b.querySelectorAll('sup[data-note]')].map((s) => s.getAttribute('data-note'));
      if (intacts.get(k) && !notesDuBloc.some(noteChangee)) {
        const r = prendre((/^H[1-6]$/.test(b.tagName) ? `h${niveauInterne(b.tagName)}:` : '') + cle(texteBloc(b), b.querySelectorAll('img').length));
        if (r) { intacts.set(k, intacts.get(k) - 1); corps += r.xml + r.suite; bilan.repris++; continue; }
      }
      corps += await blocVersXml(b, travail.notes, bilan);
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
  if (nouvellesFin.length) sortie.set('word/endnotes.xml', enc.encode(notesFin.replace('</w:endnotes>', `${nouvellesFin.join('')}</w:endnotes>`)));
  if (nouvellesBas.length) sortie.set('word/footnotes.xml', enc.encode(notesBas.replace('</w:footnotes>', `${nouvellesBas.join('')}</w:footnotes>`)));
  for (const [chemin, octets] of nouveaux) sortie.set(chemin, octets);
  sortie.set('word/_rels/document.xml.rels', enc.encode(rels));
  sortie.set('[Content_Types].xml', enc.encode(types));
  const reglages = lire('word/settings.xml');
  if (reglages && !reglages.includes('<w:updateFields')) sortie.set('word/settings.xml', enc.encode(reglages.replace(/(<w:settings\b[^>]*>)/, '$1<w:updateFields w:val="true"/>')));
  return { octets: ecrireZip([...sortie]), bilan };
}
