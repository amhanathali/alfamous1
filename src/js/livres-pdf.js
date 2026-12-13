// Livres de travail : import d'un PDF (demande de l'auteur, 12 déc. 2026).
// Un PDF ne garde ni styles ni paragraphes : seulement des morceaux de texte placés sur la page. On les remet en ordre :
//   1. morceaux → lignes (même hauteur sur la page), lignes → texte (espaces d'après les écarts) ;
//   2. en-têtes et pieds de page répétés, numéros de page : retirés ;
//   3. titres : lignes courtes nettement plus grandes que le texte courant (la plus grande taille → Titre 1, etc.) ;
//   4. paragraphes : lignes recousues (césure « -» retirée), coupées sur un blanc, un retrait ou une ligne courte finie ;
//   5. table des matières : lignes « titre ....... 12 » marquées comme telle (contrôle du découpage).
// Le HTML obtenu passe par le même découpage que Word (livres-outils.js : analyserHtml, proposerDecoupage).
// Le fichier Word d'origine dont l'export a besoin est un modèle vierge (modeleDocx) : tout le texte y est réécrit.
// Lecture : pdf.js (Mozilla, licence Apache-2.0), servi par l'application (vendor/pdfjs), chargé à la demande.
// Fonctions pures testées : tests/livres-pdf.test.mjs.
import { ecrireZip } from './livres-docx.js';

const ARABE = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const echapper = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const arrondi = (n) => Math.round(n * 2) / 2;
const mediane = (l) => { if (!l.length) return 0; const s = [...l].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

// ---------- 1. Lignes ----------
// pages : [{ items: [{ str, x, y, largeur, taille }] }] (y : du bas de la page vers le haut, comme dans le PDF).
// Retourne [{ page, texte, taille, x, droite, y, rtl }] dans l'ordre de lecture.
export function lignesDesPages(pages) {
  const sortie = [];
  pages.forEach((pg, page) => {
    const items = pg.items.filter((it) => it.str && it.taille > 0);
    const lignes = [];
    for (const it of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const l = lignes.find((x) => Math.abs(x.y - it.y) < Math.min(x.taille, it.taille) * 0.5);
      if (l) l.items.push(it); else lignes.push({ y: it.y, taille: it.taille, items: [it] });
    }
    lignes.sort((a, b) => b.y - a.y);
    for (const l of lignes) {
      const brut = l.items.map((i) => i.str).join('');
      const rtl = (brut.match(ARABE) || []).length > brut.replace(/\s/g, '').length / 2;
      const ordre = [...l.items].sort((a, b) => (rtl ? b.x - a.x : a.x - b.x));
      let texte = ''; let bout = null;
      for (const it of ordre) {
        if (bout !== null) {
          const ecart = rtl ? bout - (it.x + it.largeur) : it.x - bout;
          if (ecart > it.taille * 0.15 && !/\s$/.test(texte) && !/^\s/.test(it.str)) texte += ' ';
        }
        texte += it.str;
        bout = rtl ? it.x : it.x + it.largeur;
      }
      texte = texte.replace(/[\s ]+/g, ' ').trim();
      if (!texte) continue;
      // Taille de la ligne : celle de la majorité de ses caractères.
      const poids = new Map();
      for (const it of l.items) poids.set(arrondi(it.taille), (poids.get(arrondi(it.taille)) || 0) + it.str.length);
      const taille = [...poids].sort((a, b) => b[1] - a[1])[0][0];
      sortie.push({ page, texte, taille, x: Math.min(...l.items.map((i) => i.x)), droite: Math.max(...l.items.map((i) => i.x + i.largeur)), y: l.y, rtl });
    }
  });
  return sortie;
}

// ---------- 2. En-têtes, pieds de page, numéros de page ----------
const RE_NUMERO = /^[-–—(\s]*(\d{1,4}|[ivxlcdm]{1,7})[-–—)\s]*$/i;
const cleRepetee = (l) => `${l.taille}|` + l.texte.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
export function sansEnTetes(lignes) {
  const parPage = new Map();
  for (const l of lignes) { if (!parPage.has(l.page)) parPage.set(l.page, []); parPage.get(l.page).push(l); }
  const nbPages = parPage.size;
  // Bords : première et dernière ligne de la page (en-tête, pied de page).
  const bords = (l) => { const p = parPage.get(l.page); return p[0] === l || p[p.length - 1] === l; };
  const compte = new Map();
  for (const p of parPage.values()) {
    const vus = new Set();
    for (const l of p) if (bords(l)) vus.add(cleRepetee(l));
    for (const k of vus) compte.set(k, (compte.get(k) || 0) + 1);
  }
  const seuil = Math.max(3, Math.ceil(nbPages * 0.3));
  return lignes.filter((l) => !(bords(l) && (RE_NUMERO.test(l.texte) || (nbPages >= 3 && compte.get(cleRepetee(l)) >= seuil))));
}

// ---------- 3 à 5. Titres, paragraphes, table des matières → HTML ----------
const RE_TDM_LIGNE = /^(.{2,}?)(?:\s*[.…·_]{3,}\s*|\s+)(\d{1,4}|[ivxlcdm]{1,7})$/i;
const RE_TDM_TITRE = /^(table des mati[eè]res|sommaire|contents|table of contents)$/i;
const FIN_PHRASE = /[.!?…:»"”)]$/;
export function pdfVersHtml(pages) {
  const lignes = sansEnTetes(lignesDesPages(pages));
  if (!lignes.length) return { html: '', corps: 0, titres: 0, lignes: 0 };
  // Taille du texte courant : la plus fréquente, pondérée par le nombre de caractères.
  const poids = new Map();
  for (const l of lignes) poids.set(l.taille, (poids.get(l.taille) || 0) + l.texte.length);
  const corps = [...poids].sort((a, b) => b[1] - a[1])[0][0];
  const titreDeTaille = (l) => l.taille >= corps * 1.12 && l.texte.length <= 150 && !/[,;]$/.test(l.texte);
  // Page de titre : sur la 1re page, une ligne plus grande que tous les titres des autres pages n'est pas un niveau de titre.
  const maxAilleurs = Math.max(0, ...lignes.filter((l) => l.page > lignes[0].page && titreDeTaille(l)).map((l) => l.taille));
  const estTitre = (l) => titreDeTaille(l) && !(l.page === lignes[0].page && maxAilleurs && l.taille > maxAilleurs);
  const tailles = [...new Set(lignes.filter(estTitre).map((l) => l.taille))].sort((a, b) => b - a);
  const niveauDe = (t) => Math.min(3, tailles.indexOf(t) + 1);
  // Mesures du texte courant : marge gauche, largeur de ligne, interligne.
  const courantes = lignes.filter((l) => l.taille === corps && !l.rtl);
  const marge = mediane(courantes.map((l) => l.x));
  const largeur = mediane(courantes.map((l) => l.droite - l.x));
  const ecarts = [];
  for (let i = 1; i < lignes.length; i++) if (lignes[i].page === lignes[i - 1].page && lignes[i].taille === corps && lignes[i - 1].taille === corps) ecarts.push(lignes[i - 1].y - lignes[i].y);
  const interligne = mediane(ecarts.filter((e) => e > 0)) || corps * 1.2;

  const blocs = []; let cour = null; let dansTdm = false; let prec = null;
  const fermer = () => { if (cour) blocs.push(cour); cour = null; };
  for (const l of lignes) {
    if (estTitre(l)) {
      const n = niveauDe(l.taille);
      // Titre sur plusieurs lignes : même taille, même page, lignes qui se suivent.
      if (cour?.titre === n && prec && prec.page === l.page && prec.taille === l.taille && prec.y - l.y < l.taille * 2) { cour.texte += ` ${l.texte}`; prec = l; continue; }
      fermer();
      cour = { titre: n, texte: l.texte };
      dansTdm = RE_TDM_TITRE.test(l.texte.trim());
      prec = l; continue;
    }
    if (RE_TDM_TITRE.test(l.texte.trim())) { fermer(); blocs.push({ titre: 0, texte: l.texte }); dansTdm = true; prec = l; continue; }
    const tdm = RE_TDM_LIGNE.exec(l.texte);
    if (tdm && (dansTdm || /[.…·_]{3,}/.test(l.texte))) { fermer(); blocs.push({ tdm: true, texte: l.texte.replace(/\s*[.…·_]{3,}\s*/, ' ') }); prec = l; continue; }
    dansTdm = false;
    const suite = cour && !cour.titre && prec && !cour.rtl === !l.rtl && (() => {
      const memePage = prec.page === l.page;
      if (memePage && prec.y - l.y > interligne * 1.6) return false;            // blanc entre deux paragraphes
      if (!l.rtl && l.x > marge + corps * 0.8 && l.x - marge < largeur / 3) return false; // retrait de première ligne
      if (!prec.rtl && FIN_PHRASE.test(prec.texte) && prec.droite - prec.x < largeur * 0.8) return false; // ligne courte finie
      if (Math.abs(prec.taille - l.taille) > 1) return false;
      return true;
    })();
    if (suite) {
      // Césure de fin de ligne : « specta- » + « teur » → « spectateur ».
      if (/[a-zà-öø-ÿ]-$/.test(cour.texte) && /^[a-zà-öø-ÿ]/.test(l.texte)) cour.texte = cour.texte.slice(0, -1) + l.texte;
      else cour.texte += ` ${l.texte}`;
    } else { fermer(); cour = { titre: 0, texte: l.texte, rtl: l.rtl }; }
    prec = l;
  }
  fermer();
  const html = blocs.map((b) => {
    const t = echapper(b.texte.trim());
    if (b.tdm) return `<p class="tdm">${t}</p>`;
    if (b.titre) return `<h${b.titre}>${t}</h${b.titre}>`;
    return b.rtl ? `<p dir="rtl" lang="ar">${t}</p>` : `<p>${t}</p>`;
  }).join('\n');
  return { html, corps, titres: blocs.filter((b) => b.titre).length, lignes: lignes.length };
}

// ---------- Lecture du PDF (navigateur) ----------
let pdfjsPret = null;
async function chargerPdfjs() {
  if (!pdfjsPret) {
    pdfjsPret = import(new URL('../vendor/pdfjs/pdf.min.js', import.meta.url).href).then((m) => {
      m.GlobalWorkerOptions.workerSrc = new URL('../vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;
      return m;
    }).catch((e) => { pdfjsPret = null; throw new Error(`Lecteur PDF introuvable (vendor/pdfjs) : ${e.message}`); });
  }
  return pdfjsPret;
}
// Morceaux de texte de chaque page (pdfjs : module pdf.js, navigateur ou Node) → pages pour pdfVersHtml.
export async function pagesDuPdf(pdfjs, octets, surAvancer) {
  const tache = pdfjs.getDocument({ data: octets, isEvalSupported: false });
  const pdf = await tache.promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const contenu = await page.getTextContent();
    pages.push({
      items: contenu.items.filter((it) => typeof it.str === 'string').map((it) => ({
        str: it.str, x: it.transform[4], y: it.transform[5], largeur: it.width || 0,
        taille: Math.hypot(it.transform[2], it.transform[3]) || it.height || 0,
      })),
    });
    page.cleanup();
    surAvancer?.(i, pdf.numPages);
  }
  await tache.destroy();
  return pages;
}
// Fichier PDF → { html, pages, corps, titres } ; surAvancer(page, total) pour suivre la lecture.
export async function lirePdf(fichier, surAvancer) {
  const pages = await pagesDuPdf(await chargerPdfjs(), new Uint8Array(await fichier.arrayBuffer()), surAvancer);
  const r = pdfVersHtml(pages);
  if (!r.html) throw new Error('ce PDF ne contient pas de texte (page scannée ?) : il faudrait d\'abord une reconnaissance de caractères');
  return { ...r, pages: pages.length };
}

// ---------- Modèle Word vierge (fichier « d'origine » d'un livre importé d'un PDF) ----------
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
const style = (id, nom, extra = '') => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nom}"/>${extra}</w:style>`;
const titre = (n, taille) => style(`Titre${n}`, `heading ${n}`, `<w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="${480 - n * 120}" w:after="120"/><w:outlineLvl w:val="${n - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${taille}"/></w:rPr>`);
export function modeleDocx() {
  const enc = new TextEncoder();
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Georgia" w:hAnsi="Georgia" w:cs="Amiri"/><w:sz w:val="24"/><w:lang w:val="fr-CA" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>`
    + `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="both"/></w:pPr><w:rPr><w:sz w:val="24"/></w:rPr></w:style>`
    + titre(1, 36) + titre(2, 30) + titre(3, 26)
    + style('Citation', 'Quote', '<w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:ind w:left="567" w:right="567"/></w:pPr><w:rPr><w:i/></w:rPr>')
    + style('Paragraphedeliste', 'List Paragraph', '<w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="720"/></w:pPr>')
    + style('TM1', 'toc 1', '<w:basedOn w:val="Normal"/>') + style('TM2', 'toc 2', '<w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="240"/></w:pPr>')
    + '</w:styles>';
  const fichiers = new Map([
    ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'],
    ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ${W}><w:body><w:sectPr><w:pgSz w:w="8640" w:h="12960"/><w:pgMar w:top="1080" w:right="1080" w:bottom="1080" w:left="1080" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ['word/styles.xml', styles],
  ]);
  return ecrireZip(new Map([...fichiers].map(([k, v]) => [k, enc.encode(v)])));
}
