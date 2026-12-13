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
    const pw = pg.largeur || 612; const ph = pg.hauteur || 792;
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
      sortie.push({ page, texte, taille, x: Math.min(...l.items.map((i) => i.x)), droite: Math.max(...l.items.map((i) => i.x + i.largeur)), y: l.y, rtl, pw, ph });
    }
  });
  return sortie;
}

// ---------- 2. En-têtes, pieds de page, numéros de page ----------
const RE_NUMERO = /^[-–—(\s]*(\d{1,4}|[ivxlcdm]{1,7})[-–—)\s]*$/i;
const cleRepetee = (l) => `${l.taille}|` + l.texte.toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
const sansAccents = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const lettres = (t) => sansAccents(t).toUpperCase().replace(/[^A-Z]/g, '');
// Ligne surtout en capitales (titre courant, titre de partie).
const capitales = (t) => { const l = t.match(/\p{L}/gu) || []; return l.length >= 3 && l.filter((c) => c === c.toUpperCase() && c !== c.toLowerCase()).length / l.length >= 0.7; };
// Titre courant d'un livre scanné : « 4 DISCOURS DE LA MÉTHODE. », « DISCOURS DE LA MÉTHODE. 7 ».
const RE_TITRE_COURANT = /^(?:[•·\s]*\d{1,4}\s+\S.*|.*\S\s+\d{1,4}[.\s]*)$/;
export function sansEnTetes(lignes) {
  const parPage = new Map();
  for (const l of lignes) { if (!parPage.has(l.page)) parPage.set(l.page, []); parPage.get(l.page).push(l); }
  const nbPages = parPage.size;
  // Bords : première et dernière ligne de la page (en-tête, pied de page).
  const bords = (l) => { const p = parPage.get(l.page); return p[0] === l || p[p.length - 1] === l; };
  const compte = new Map(); const hauts = new Map();
  for (const p of parPage.values()) {
    const vus = new Set();
    for (const l of p) if (bords(l)) vus.add(cleRepetee(l));
    for (const k of vus) compte.set(k, (compte.get(k) || 0) + 1);
    // Titres courants approximatifs (OCR) : lettres seules de la 1re ligne en capitales.
    const k = capitales(p[0].texte) ? lettres(p[0].texte.replace(/\d+/g, '')) : '';
    if (k.length >= 6) hauts.set(k, (hauts.get(k) || 0) + 1);
  }
  const seuil = Math.max(3, Math.ceil(nbPages * 0.3));
  const courants = [...hauts].filter(([, n]) => n >= seuil).map(([k]) => k);
  const titreCourant = (l) => {
    if (parPage.get(l.page)[0] !== l || !capitales(l.texte)) return false;
    if (RE_TITRE_COURANT.test(l.texte.trim())) return true;
    const k = lettres(l.texte.replace(/\d+/g, ''));
    return courants.some((c) => (k.startsWith(c) || c.startsWith(k)) && Math.abs(k.length - c.length) <= 3);
  };
  return lignes.filter((l) => !(bords(l) && (RE_NUMERO.test(l.texte) || (nbPages >= 3 && compte.get(cleRepetee(l)) >= seuil) || titreCourant(l))));
}

// ---------- Titres reconnus par motif (livres scannés : la couche OCR n'a pas de vraies tailles) ----------
// « INTRODUCTION. », « PREMIÈRE PARTIE. », « TROISIÈME. PARTIE., », « CHAPITRE IV », « LIVRE PREMIER »…
const ORDINAUX = 'PREMIER|PREMIERE|DEUXIEME|SECOND|SECONDE|TROISIEME|QUATRIEME|CINQUIEME|SIXIEME|SEPTIEME|HUITIEME|NEUVIEME|DIXIEME|ONZIEME|DOUZIEME|DERNIER|DERNIERE';
const RE_MOTIF_SEUL = /^(INTRODUCTION|PREFACE|AVANT PROPOS|AVERTISSEMENT|PROLOGUE|EPILOGUE|CONCLUSION|NOTES?|APPENDICE|ANNEXES?|POSTFACE|DEDICACE)$/;
const RE_MOTIF_PARTIE = new RegExp(`^(?:(?:${ORDINAUX}) (PARTIE|LIVRE|CHAPITRE|SECTION)|(PARTIE|LIVRE|CHAPITRE|SECTION) (?:[IVXLC]+|\\d{1,3}|${ORDINAUX}|UNIQUE)(?: .{0,60})?)$`);
// Ligne → { niveau provisoire (1 : partie, livre, introduction… ; 2 : chapitre, section), texte propre } ou null.
export function titreParMotif(texte) {
  const t = String(texte).trim();
  if (t.length > 90 || !capitales(t)) return null;
  const propre = t.replace(/[.,;:~■•*'’"«»_]+/g, ' ').replace(/\s+/g, ' ').trim();
  const n = sansAccents(propre).toUpperCase().replace(/-/g, ' ');
  const m = RE_MOTIF_PARTIE.exec(n);
  if (!RE_MOTIF_SEUL.test(n) && !m) return null;
  const genre = m ? (m[1] || m[2]) : '';
  const joli = propre.charAt(0) + propre.slice(1).toLowerCase().replace(/\b([ivxlc]+)\b$/, (x) => x.toUpperCase());
  return { niveau: /CHAPITRE|SECTION/.test(genre) ? 2 : 1, texte: joli };
}

// ---------- Notes de bas de page ----------
// Bloc en bas de page, après un blanc, dont chaque note commence par une marque (*, ', ¹, 1, (1), a)) que l'on retrouve
// comme appel dans le texte de la page. La note est rangée au format de mammoth (comme une note Word) ; l'appel devient
// un repère \u0001n\u0001 dans la ligne, changé en lien à la fin.
const RE_MARQUE = /^(\*{1,3}|['’]|[¹²³⁴⁵⁶⁷⁸⁹]|\(\d{1,2}\)|\d{1,2}[.)]?|[a-z]\))\s+(?=\S)/;
const echapperRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function extraireNotes(lignes, corps, interligne) {
  const notes = []; const garder = new Set(lignes);
  const parPage = new Map();
  for (const l of lignes) { if (!parPage.has(l.page)) parPage.set(l.page, []); parPage.get(l.page).push(l); }
  for (const p of parPage.values()) {
    if (p.length < 3) continue;
    // Dernier grand blanc de la page, dans son tiers bas.
    let debut = -1;
    for (let i = p.length - 1; i > 0; i--) {
      if (p[i - 1].y - p[i].y > interligne * 1.5 && p.length - i <= Math.max(3, p.length / 3)) { debut = i; break; }
    }
    if (debut < 0 || !RE_MARQUE.test(p[debut].texte)) continue;
    const bloc = p.slice(debut); const corpsPage = p.slice(0, debut);
    const parNote = [];
    for (const l of bloc) {
      const m = RE_MARQUE.exec(l.texte);
      if (m && (l === bloc[0] || l.x <= bloc[0].x + corps)) parNote.push({ marque: m[1].replace(/[.)]$/, '').replace(/^\((\d+)\)$/, '$1'), lignes: [l.texte.slice(m[0].length)] });
      else if (parNote.length) parNote[parNote.length - 1].lignes.push(l.texte);
    }
    // Chaque note doit avoir son appel dans le texte de la page : collé au mot, ou après une espace (« poêle * »).
    const trouvees = parNote.map((n) => {
      const re = new RegExp(`(?<=[\\p{L}\\p{N}.,;:!?»)\\]])\\s?${echapperRe(n.marque)}(?![\\p{L}\\p{N}])`, 'u');
      for (let i = corpsPage.length - 1; i >= 0; i--) {
        if (re.test(corpsPage[i].texte)) return { n, l: corpsPage[i], re };
      }
      return null;
    });
    if (!trouvees.length || trouvees.some((x) => !x)) continue;
    for (const { n, l, re } of trouvees) {
      const id = notes.length + 1;
      l.texte = l.texte.replace(re, `\u0001${id}\u0001`);
      notes.push({ id, texte: n.lignes.join(' ').replace(/([a-zà-öø-ÿ])- ([a-zà-öø-ÿ])/g, '$1$2').replace(/\s+/g, ' ').trim() });
    }
    for (const l of bloc) garder.delete(l);
  }
  return { lignes: lignes.filter((l) => garder.has(l)), notes };
}

// ---------- Césures de fin de ligne ----------
// Avec tiret (« specta- / teur ») ou sans (l'OCR le perd : « mouve / ment », « cha / cun »). Sans dictionnaire, le livre
// lui-même sert de lexique : on recolle si le mot entier apparaît ailleurs au milieu d'une ligne, ou si aucun des deux
// morceaux n'y apparaît seul (ce ne sont pas des mots). Un trait d'union gardé si le mot composé existe (« elle-même »).
const SECONDS_COMPOSES = new Set(['même', 'mêmes', 'ci', 'là', 'il', 'elle', 'ils', 'elles', 'on', 'je', 'tu', 'nous', 'vous', 'le', 'la', 'les', 'moi', 'toi', 'lui', 'y', 'en', 't']);
// Mots courants, toujours tenus pour des mots entiers (jamais des morceaux).
const MOTS_COURANTS = new Set(('a à au aux avec ce ces cet cette comme dans de des du elle en entre est et être eu il ils je la le les leur lui mais me même mes moi mon ne ni nous on ou où par pas peu plus pour qu que qui sa sans se ses si son sont sur ta te tes toi ton tous tout toute toutes tu un une vos votre vous y '
  + 'ai as avait avons avez ont été fait faire bien ainsi alors aussi autre autres car cela celui chose choses dont donc encore fort jamais lors moins point quand quelque rien seul seule sous tant tel telle temps toujours très trop vers voir non oui').split(' '));
function lexiqueInterieur(lignes) {
  const n = new Map();
  for (const l of lignes) {
    const mots = l.texte.toLowerCase().match(/\p{L}+/gu) || [];
    for (const m of mots.slice(1, -1)) n.set(m, (n.get(m) || 0) + 1);
  }
  n.taille = [...n.values()].reduce((s, x) => s + x, 0);
  return n;
}
function recoudre(gauche, droite, lex) {
  const ma = /(\p{L}+)(-?)$/u.exec(gauche); const mb = /^(\p{Ll}+)/u.exec(droite);
  if (/['’]$/.test(gauche)) return gauche + droite; // « l' » en fin de ligne
  if (!ma || !mb) return `${gauche} ${droite}`;
  const a = ma[1].toLowerCase(); const b = mb[1];
  if (ma[2]) {
    if (lex.get(`${a}-${b}`) || SECONDS_COMPOSES.has(b)) return gauche + droite;
    return gauche.slice(0, -1) + droite;
  }
  const connu = (m) => lex.get(m) || MOTS_COURANTS.has(m);
  // « Aucun des deux morceaux n'est un mot » : seulement avec assez de texte pour servir de lexique.
  // Et un début de mot court, en minuscules, inconnu du livre (« imi / tant », « pré / supposent »).
  if (lex.get(a + b) || (lex.taille >= 2000 && !connu(a) && (!connu(b) || (a.length <= 4 && /^\p{Ll}/u.test(ma[1]))) && (a + b).length >= 4)) return gauche + droite;
  return `${gauche} ${droite}`;
}

// ---------- 3 à 5. Titres, paragraphes, table des matières, notes → HTML ----------
const RE_TDM_LIGNE = /^(.{2,}?)(?:\s*[.…·_]{3,}\s*|\s+)(\d{1,4}|[ivxlcdm]{1,7})$/i;
const RE_TDM_TITRE = /^(table des mati[eè]res|sommaire|contents|table of contents)$/i;
const FIN_PHRASE = /[.!?…:»"”)]$/;
const PARASITES = /[~■□▪]/g;
export function pdfVersHtml(pages) {
  let lignes = sansEnTetes(lignesDesPages(pages));
  for (const l of lignes) l.texte = l.texte.replace(PARASITES, '').replace(/\s+/g, ' ').trim();
  lignes = lignes.filter((l) => l.texte);
  if (!lignes.length) return { html: '', corps: 0, titres: 0, lignes: 0, notes: 0, motif: false };
  // Taille du texte courant : la plus fréquente, pondérée par le nombre de caractères.
  const poids = new Map();
  for (const l of lignes) poids.set(l.taille, (poids.get(l.taille) || 0) + l.texte.length);
  const corps = [...poids].sort((a, b) => b[1] - a[1])[0][0];
  const titreDeTaille = (l) => l.taille >= corps * 1.12 && l.texte.length <= 150 && !/[,;]$/.test(l.texte);
  // Page de titre : sur la 1re page, une ligne plus grande que tous les titres des autres pages n'est pas un niveau de titre.
  const maxAilleurs = Math.max(0, ...lignes.filter((l) => l.page > lignes[0].page && titreDeTaille(l)).map((l) => l.taille));
  const estTitreTaille = (l) => titreDeTaille(l) && !(l.page === lignes[0].page && maxAilleurs && l.taille > maxAilleurs);
  const tailles = [...new Set(lignes.filter(estTitreTaille).map((l) => l.taille))].sort((a, b) => b - a);
  // Aucun titre par la taille (PDF scanné, couche OCR) : titres reconnus par motif.
  const motif = !tailles.length;
  const parMotif = new Map();
  if (motif) for (const l of lignes) { const t = titreParMotif(l.texte); if (t) parMotif.set(l, t); }
  const avecParties = [...parMotif.values()].some((t) => /^(.*partie|.*livre|partie|livre)\b/i.test(t.texte));
  const titreDe = (l) => {
    if (!motif) return estTitreTaille(l) ? { niveau: Math.min(3, tailles.indexOf(l.taille) + 1), texte: l.texte } : null;
    const t = parMotif.get(l);
    return t ? { niveau: t.niveau === 2 && !avecParties ? 1 : t.niveau, texte: t.texte } : null;
  };
  // Mesures du texte courant : marge gauche, largeur de ligne, interligne.
  const courantes = lignes.filter((l) => l.taille === corps && !l.rtl);
  const marge = mediane(courantes.map((l) => l.x));
  const largeur = mediane(courantes.map((l) => l.droite - l.x));
  const ecarts = [];
  for (let i = 1; i < lignes.length; i++) if (lignes[i].page === lignes[i - 1].page && lignes[i].taille === corps && lignes[i - 1].taille === corps) ecarts.push(lignes[i - 1].y - lignes[i].y);
  const interligne = mediane(ecarts.filter((e) => e > 0)) || corps * 1.2;
  const ex = extraireNotes(lignes, corps, interligne);
  lignes = ex.lignes;
  const lex = lexiqueInterieur(lignes);

  const blocs = []; let cour = null; let dansTdm = false; let prec = null;
  // Page source (maquette livres-pdf-suite.html, vue 3) : page du début du bloc, et cadre de ses lignes sur cette page.
  const etendre = (b, l) => {
    if (b.page === undefined) b.page = l.page;
    if (l.page !== b.page) return;
    const c = b.cadre ||= { g: l.x, d: l.droite, h: l.y + l.taille, b: l.y - l.taille * 0.3, pw: l.pw, ph: l.ph };
    c.g = Math.min(c.g, l.x); c.d = Math.max(c.d, l.droite); c.h = Math.max(c.h, l.y + l.taille); c.b = Math.min(c.b, l.y - l.taille * 0.3);
  };
  const fermer = () => { if (cour) blocs.push(cour); cour = null; };
  for (const l of lignes) {
    const t = titreDe(l);
    if (t) {
      // Titre sur plusieurs lignes : même taille, même page, lignes qui se suivent.
      if (!motif && cour?.titre === t.niveau && prec && prec.page === l.page && prec.taille === l.taille && prec.y - l.y < l.taille * 2) { cour.texte += ` ${l.texte}`; etendre(cour, l); prec = l; continue; }
      fermer();
      cour = { titre: t.niveau, texte: t.texte };
      etendre(cour, l);
      dansTdm = RE_TDM_TITRE.test(t.texte.trim());
      prec = l; continue;
    }
    if (RE_TDM_TITRE.test(l.texte.trim())) { fermer(); blocs.push({ titre: 0, texte: l.texte }); dansTdm = true; prec = l; continue; }
    const tdm = RE_TDM_LIGNE.exec(l.texte);
    if (tdm && (dansTdm || /[.…·_]{3,}/.test(l.texte))) { fermer(); blocs.push({ tdm: true, texte: l.texte.replace(/\s*[.…·_]{3,}\s*/, ' ') }); prec = l; continue; }
    dansTdm = false;
    const suite = cour && !cour.titre && prec && !cour.rtl === !l.rtl && (() => {
      const memePage = prec.page === l.page;
      if (Math.abs(prec.taille - l.taille) > 1) return false;
      // Phrase non finie suivie d'une minuscule : même paragraphe, même au changement de page (scan : marges paires
      // et impaires différentes, la 1re ligne d'une page passait pour un retrait ; « à voya » / « ger … »).
      if (!prec.rtl && !l.rtl && /^\p{Ll}/u.test(l.texte) && !FIN_PHRASE.test(prec.texte)) return true;
      if (memePage && prec.y - l.y > interligne * 1.6) return false;            // blanc entre deux paragraphes
      if (!l.rtl && l.x > marge + corps * 0.8 && l.x - marge < largeur / 3) return false; // retrait de première ligne
      if (!prec.rtl && FIN_PHRASE.test(prec.texte) && prec.droite - prec.x < largeur * 0.8) return false; // ligne courte finie
      if (Math.abs(prec.taille - l.taille) > 1) return false;
      return true;
    })();
    if (suite) cour.texte = l.rtl ? `${cour.texte} ${l.texte}` : recoudre(cour.texte, l.texte, lex);
    else { fermer(); cour = { titre: 0, texte: l.texte, rtl: l.rtl }; }
    etendre(cour, l);
    prec = l;
  }
  fermer();
  // Appels de note : repère \u0001n\u0001 → lien au format de mammoth ; notes en fin de document.
  const appels = (t) => t.replace(/\s?\u0001(\d+)\u0001/g, (_, n) => `<sup><a href="#footnote-${n}" id="footnote-ref-${n}">[${n}]</a></sup>`);
  // data-page : page du PDF (1 = première) ; data-cadre : gauche, haut, droite, bas, en fraction de la page (0 à 1).
  const f = (v) => Math.min(1, Math.max(0, v)).toFixed(3).replace(/\.?0+$/, '') || '0';
  const source = (b) => (b.page === undefined ? '' : ` data-page="${b.page + 1}"${b.cadre ? ` data-cadre="${[b.cadre.g / b.cadre.pw, 1 - b.cadre.h / b.cadre.ph, b.cadre.d / b.cadre.pw, 1 - b.cadre.b / b.cadre.ph].map(f).join(',')}"` : ''}`);
  let html = blocs.map((b) => {
    const t = appels(echapper(b.texte.trim()));
    if (b.tdm) return `<p class="tdm">${t}</p>`;
    if (b.titre) return `<h${b.titre}${source(b)}>${t}</h${b.titre}>`;
    return b.rtl ? `<p dir="rtl" lang="ar"${source(b)}>${t}</p>` : `<p${source(b)}>${t}</p>`;
  }).join('\n');
  if (ex.notes.length) html += `\n<ol>${ex.notes.map((n) => `<li id="footnote-${n.id}"><p>${echapper(n.texte)} <a href="#footnote-ref-${n.id}">↑</a></p></li>`).join('')}</ol>`;
  return { html, corps, titres: blocs.filter((b) => b.titre).length, lignes: lignes.length, notes: ex.notes.length, motif };
}

// ---------- Lecture du PDF (navigateur) ----------
let pdfjsPret = null;
// Dossier des décodeurs d'images (JBIG2, JPEG 2000) : à passer à getDocument (wasmUrl) pour dessiner une page scannée.
export const WASM_PDFJS = new URL('../vendor/pdfjs/wasm/', import.meta.url).href;
export async function chargerPdfjs() {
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
    const [vx0, vy0, vx1, vy1] = page.view;
    pages.push({
      largeur: vx1 - vx0, hauteur: vy1 - vy0,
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
