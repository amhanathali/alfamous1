// Livres de travail : remarques ancrées (bulles) dans les chapitres — fonctions pures.
// Maquette docs/maquettes/livres-remarques.html, validée par l'auteur le 12 déc. 2026.
// Principe : une remarque n'est JAMAIS écrite dans le HTML du chapitre. Elle garde une « ancre » : la citation du passage,
// quelques caractères avant et après, et le numéro du bloc (paragraphe de premier niveau). À l'affichage, le passage est
// retrouvé dans le texte actuel et surligné par-dessus ; s'il a disparu, la remarque est « orpheline ».
// Le DOM est passé en paramètre (navigateur, ou jsdom dans les tests : tests/livres-remarques.test.mjs).

export const LIMITES_REMARQUES = {
  texte: 4000,          // caractères d'une remarque ou d'une réponse (comme les commentaires)
  citation: 1000,       // caractères du passage cité
  contexte: 40,         // caractères gardés avant et après la citation
  reponses: 100,        // réponses par remarque
  parChapitre: 999,     // numéros R1 à R999
};
export const STATUTS_REMARQUE = { ouverte: 'ouverte', resolue: 'résolue' };

// ---------- Blocs du chapitre ----------
// Blocs = éléments de premier niveau de la zone (sans la liste finale des notes) ; leur texte sert à l'ancrage.
export function blocsDe(racine) {
  return [...racine.children].filter((e) => !e.matches('ol.notes-chapitre'));
}
export function textesDesBlocs(doc, html) {
  const z = doc.createElement('div');
  z.innerHTML = String(html || '');
  return blocsDe(z).map((b) => b.textContent);
}

// ---------- Ancre ----------
// Ancre d'un passage : bloc, début et fin (en caractères dans le texte du bloc).
export function creerAncre(textes, bloc, debut, fin) {
  const t = textes[bloc] ?? '';
  const d = Math.max(0, Math.min(debut, t.length)); const f = Math.max(d, Math.min(fin, t.length));
  const n = LIMITES_REMARQUES.contexte;
  return {
    citation: t.slice(d, f).slice(0, LIMITES_REMARQUES.citation),
    avant: t.slice(Math.max(0, d - n), d),
    apres: t.slice(f, f + n),
    bloc,
  };
}
const suffixeCommun = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[a.length - 1 - k] === b[b.length - 1 - k]) k++; return k; };
const prefixeCommun = (a, b) => { let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++; return k; };

// Retrouve l'ancre dans les textes actuels : { bloc, debut, fin } ou null (orpheline).
// Toutes les occurrences de la citation sont notées (contexte avant + après) ; à égalité, la plus proche du bloc d'origine.
export function trouverAncre(textes, ancre) {
  const c = ancre?.citation;
  if (!c) return null;
  let meilleur = null;
  textes.forEach((t, b) => {
    let i = t.indexOf(c);
    while (i >= 0) {
      const score = suffixeCommun(t.slice(Math.max(0, i - ancre.avant.length), i), ancre.avant || '')
        + prefixeCommun(t.slice(i + c.length, i + c.length + (ancre.apres || '').length), ancre.apres || '')
        + (b === ancre.bloc ? 0.5 : 0);
      const distance = Math.abs(b - (ancre.bloc ?? 0));
      if (!meilleur || score > meilleur.score || (score === meilleur.score && distance < meilleur.distance)) meilleur = { bloc: b, debut: i, fin: i + c.length, score, distance };
      i = t.indexOf(c, i + 1);
    }
  });
  return meilleur && { bloc: meilleur.bloc, debut: meilleur.debut, fin: meilleur.fin };
}

// ---------- Coupe d'une section ----------
// textes : blocs de la section AVANT la coupe ; k : premier bloc de la seconde moitié ; remarques : [{ id, data }].
// Chaque remarque est retrouvée dans le texte entier (avec son contexte et son bloc), puis rangée du côté de son
// paragraphe : un mot présent dans les deux moitiés ne la retient plus à tort (essai de claude.ai, 13 déc. 2026).
// Orpheline (passage introuvable) : elle reste dans la section gardée. bloc = son numéro de bloc dans sa moitié.
// Retourne { partent, restent } (listes [{ id, data, bloc }]) ; partent = celles de la nouvelle section.
export function repartirRemarques(textes, k, remarques, nouvelleAvant = false) {
  const partent = []; const restent = [];
  for (const r of remarques) {
    const ici = trouverAncre(textes, r.data?.ancre);
    const premiere = ici ? ici.bloc < k : !nouvelleAvant; // orpheline : du côté gardé
    const bloc = ici ? (premiere ? ici.bloc : ici.bloc - k) : (r.data?.ancre?.bloc ?? 0);
    (premiere === nouvelleAvant ? partent : restent).push({ id: r.id, data: r.data, bloc });
  }
  return { partent, restent };
}

// ---------- DOM : texte ↔ positions ----------
// Range couvrant [debut, fin[ dans le texte d'un élément.
export function rangeDans(doc, el, debut, fin) {
  const r = doc.createRange();
  const marcheur = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */);
  let pos = 0; let n; let ouvert = false;
  while ((n = marcheur.nextNode())) {
    const l = n.nodeValue.length;
    if (!ouvert && debut <= pos + l) { r.setStart(n, debut - pos); ouvert = true; }
    if (ouvert && fin <= pos + l) { r.setEnd(n, fin - pos); return r; }
    pos += l;
  }
  if (!ouvert) return null;
  r.setEnd(el, el.childNodes.length);
  return r;
}
// Position (en caractères) d'un point (nœud, décalage) dans le texte d'un élément.
export function positionDans(doc, el, noeud, decalage) {
  const r = doc.createRange();
  r.setStart(el, 0);
  r.setEnd(noeud, decalage);
  return r.toString().length;
}
// Sélection (Range) dans la zone d'écriture → { bloc, debut, fin, coupee } ; null si vide ou hors zone.
// Une sélection qui déborde sur plusieurs blocs est ramenée à la fin du premier (coupee : vrai).
export function selectionVersPassage(doc, zone, range) {
  if (!range || range.collapsed || !zone.contains(range.commonAncestorContainer)) return null;
  const blocs = blocsDe(zone);
  const blocDe = (n) => { let x = n.nodeType === 1 ? n : n.parentNode; while (x && x.parentNode !== zone) x = x.parentNode; return x; };
  const b1 = blocDe(range.startContainer); const b2 = blocDe(range.endContainer);
  const i = blocs.indexOf(b1);
  if (i < 0) return null;
  const debut = positionDans(doc, b1, range.startContainer, range.startOffset);
  const fin = b2 === b1 ? positionDans(doc, b1, range.endContainer, range.endOffset) : b1.textContent.length;
  // Blancs en bord de sélection retirés (double-clic sur un mot, glisser imprécis).
  const t = b1.textContent;
  let d = debut; let f = fin;
  while (d < f && /\s/.test(t[d])) d++;
  while (f > d && /\s/.test(t[f - 1])) f--;
  if (f <= d) return null;
  return { bloc: i, debut: d, fin: f, coupee: b2 !== b1 };
}

// ---------- Ordre, compteurs ----------
// Remarques classées : orphelines d'abord (par numéro), puis dans l'ordre du texte.
export function classer(remarques, positions) {
  return [...remarques].sort((a, b) => {
    const pa = positions.get(a.id); const pb = positions.get(b.id);
    if (!pa || !pb) return (pa ? 1 : 0) - (pb ? 1 : 0) || a.numero - b.numero;
    return pa.bloc - pb.bloc || pa.debut - pb.debut || a.numero - b.numero;
  });
}
export const ouvertes = (remarques) => remarques.filter((r) => r.statut !== 'resolue').length;
export const prochainNumero = (n, remarques) => Math.max(Number(n) || 0, ...remarques.map((r) => r.numero || 0)) + 1;

// Bulles de la marge : position voulue (hauteur du passage) → position sans chevauchement (écart minimal).
export function placerBulles(voulues, hauteurs, ecart = 8) {
  const sortie = []; let bas = -Infinity;
  voulues.forEach((y, i) => { const p = Math.max(y, bas + ecart); sortie.push(p); bas = p + hauteurs[i]; });
  return sortie;
}

// ---------- Dossier pour IA ----------
const uneLigne = (t) => String(t || '').replace(/\s+/g, ' ').trim();
const dateDe = (q) => { const d = q?.toDate ? q.toDate() : typeof q === 'number' ? new Date(q) : q instanceof Date ? q : null; return d ? d.toLocaleDateString('fr-CA', { day: 'numeric', month: 'short' }) : ''; };
// Section « Remarques ouvertes » du Dossier d'un chapitre ; textes = textes des blocs du texte envoyé.
export function sectionDossier(remarques, textes) {
  const ouv = remarques.filter((r) => r.statut !== 'resolue').sort((a, b) => a.numero - b.numero);
  if (!ouv.length) return '';
  const L = [`## Remarques ouvertes sur ce chapitre (${ouv.length})`,
    'Ces remarques ne font PAS partie du texte : ne les recopie pas dans le chapitre. Réponds à chacune à la toute fin de ta réponse,',
    'dans le bloc « Réponses aux remarques », une ligne [Rn] par remarque (tu peux continuer sur les lignes suivantes).'];
  for (const r of ouv) {
    const p = trouverAncre(textes, r.ancre);
    L.push('', `[R${r.numero}] Passage : « ${uneLigne(r.ancre?.citation)} »${p ? ` (paragraphe ${p.bloc + 1})` : ' (passage supprimé du texte actuel)'}`);
    L.push(`  ${r.nom || 'Auteur'}${dateDe(r.creeLe) ? `, ${dateDe(r.creeLe)}` : ''}${r.type && TYPES_REMARQUE[r.type] ? ` [${TYPES_REMARQUE[r.type]}]` : ''} : ${uneLigne(r.texte)}`);
    for (const x of r.reponses || []) L.push(`  ${x.nom || 'Auteur'}${dateDe(x.quand) ? `, ${dateDe(x.quand)}` : ''} : ${uneLigne(x.texte)}`);
  }
  L.push('', 'Format attendu, à la toute fin :', 'Réponses aux remarques :', ...ouv.map((r) => `[R${r.numero}] …`));
  return L.join('\n');
}

// Lit le bloc « Réponses aux remarques » d'une réponse d'IA : [{ numero, texte }] (le reste du texte est ignoré).
export function lireReponses(texte) {
  const t = String(texte || '').replace(/\r\n?/g, '\n');
  const marques = [...t.matchAll(/^[#>*_\s]*R[ée]ponses aux remarques\s*[:：]?[*_\s]*$/gimu)];
  const debut = marques.length ? marques[marques.length - 1].index + marques[marques.length - 1][0].length : -1;
  const corps = debut >= 0 ? t.slice(debut) : t;
  const sortie = []; let cour = null;
  for (const ligne of corps.split('\n')) {
    const m = ligne.match(/^\s*(?:[-*]\s*)?\**\[\s*R\s*(\d{1,3})\s*\]\**\s*[:：.—–-]?\s*(.*)$/i);
    if (m) { cour = { numero: Number(m[1]), texte: m[2] }; sortie.push(cour); continue; }
    if (/^\s*```/.test(ligne) || /^#{1,6}\s/.test(ligne) || ENTETE_REMARQUES_CLAUDE.test(ligne) || LIGNE_N.test(ligne)) { cour = null; continue; }
    if (cour) cour.texte += `\n${ligne}`;
  }
  return sortie.map((r) => ({ numero: r.numero, texte: r.texte.replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITES_REMARQUES.texte) }))
    .filter((r) => r.texte && r.texte !== '…' && r.texte !== '...');
}

// ---------- Remarques créées par Claude (bloc « Remarques de Claude ») ----------
// Demande de la boîte de dépôt du 12 déc. 2026 : Claude corrige le chapitre, puis explique ses changements et pose ses
// questions en remarques ancrées, signées « Claude ». Format collé :
//   Remarques de Claude :
//   [N1] [Question] « passage exact du chapitre » : texte de la remarque (peut continuer sur les lignes suivantes)
// Le type est facultatif ([Changé], [Question], [À vérifier]) et peut aussi venir juste après les deux-points.
export const TYPES_REMARQUE = { change: 'Changé', question: 'Question', verifier: 'À vérifier' };
const ENTETE_REMARQUES_CLAUDE = /^[#>*_\s]*Remarques de Claude\s*[:：]?[*_\s]*$/iu;
const ENTETE_REPONSES = /^[#>*_\s]*R[ée]ponses aux remarques\s*[:：]?[*_\s]*$/iu;
const LIGNE_N = /^\s*(?:[-*]\s*)?\**\[\s*N\s*\d{1,3}\s*\]/i;
const sansAccents = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '');
// Type écrit entre crochets → clé de TYPES_REMARQUE (null si inconnu).
export function typeRemarque(mot) {
  const m = sansAccents(String(mot || '')).toLowerCase().replace(/[\s  ]+/g, ' ').trim();
  if (/^change(e|s|ment)?$/.test(m) || m === 'modifie' || m === 'corrige') return 'change';
  if (/^questions?$/.test(m)) return 'question';
  if (/^a verifier$/.test(m) || m === 'verifier') return 'verifier';
  return null;
}
const TYPE_DEVANT = /^\[\s*([^\]]{1,20})\s*\]\s*/;
// Lit le bloc : [{ code: 'N1', type, citation, texte }] (le reste du texte, dont le bloc « Réponses aux remarques », est ignoré).
export function lireRemarquesClaude(texte) {
  const t = String(texte || '').replace(/\r\n?/g, '\n');
  const lignes = t.split('\n');
  const sortie = []; let cour = null;
  for (const ligne of lignes) {
    const m = ligne.match(/^\s*(?:[-*]\s*)?\**\[\s*N\s*(\d{1,3})\s*\]\**\s*(.*)$/i);
    if (m) { cour = { code: `N${Number(m[1])}`, brut: m[2] }; sortie.push(cour); continue; }
    if (/^\s*```/.test(ligne) || /^#{1,6}\s/.test(ligne) || ENTETE_REPONSES.test(ligne) || ENTETE_REMARQUES_CLAUDE.test(ligne) || /^\s*(?:[-*]\s*)?\**\[\s*R\s*\d{1,3}\s*\]/i.test(ligne)) { cour = null; continue; }
    if (cour) cour.brut += `\n${ligne}`;
  }
  return sortie.map((x) => {
    let reste = x.brut.trim();
    let type = null;
    const t1 = reste.match(TYPE_DEVANT);
    if (t1 && typeRemarque(t1[1])) { type = typeRemarque(t1[1]); reste = reste.slice(t1[0].length); }
    // Passage entre guillemets (« », “ ” ou " "), suivi de deux-points (ou d'un tiret).
    const g = reste.match(/^(?:«[\s  ]*([\s\S]+?)[\s  ]*»|“([\s\S]+?)”|"([\s\S]+?)")\s*[:：—–-]\s*/);
    const citation = g ? (g[1] ?? g[2] ?? g[3]).replace(/\s+/g, ' ').trim() : '';
    if (g) reste = reste.slice(g[0].length);
    const t2 = reste.match(TYPE_DEVANT);
    if (!type && t2 && typeRemarque(t2[1])) { type = typeRemarque(t2[1]); reste = reste.slice(t2[0].length); }
    return { code: x.code, type, citation: citation.slice(0, LIMITES_REMARQUES.citation), texte: reste.replace(/\n{3,}/g, '\n\n').trim().slice(0, LIMITES_REMARQUES.texte) };
  }).filter((x) => x.texte && x.texte !== '…' && x.texte !== '...');
}

// Texte « normalisé » pour retrouver un passage cité par Claude : apostrophes et guillemets typographiques, espaces
// insécables, tirets, accents et casse ramenés à une forme simple. Chaque caractère gardé note sa place d'origine.
function normaliser(t) {
  let n = ''; const pos = [];
  let blanc = false;
  for (let i = 0; i < t.length; i++) {
    let ch = t[i];
    if (/[\s   ​]/.test(ch)) { if (!blanc && n.length) { n += ' '; pos.push(i); } blanc = true; continue; }
    blanc = false;
    if (/[’‘ʼ´`′]/.test(ch)) ch = "'";
    else if (/[«»“”„″]/.test(ch)) ch = '"';
    else if (/[–—‑‒−]/.test(ch)) ch = '-';
    else if (ch === '…') ch = '...';
    else ch = sansAccents(ch).toLowerCase();
    for (const c of ch) { n += c; pos.push(i); }
  }
  if (n.endsWith(' ')) { n = n.slice(0, -1); pos.pop(); }
  return { n, pos };
}
// Première occurrence d'un passage dans les textes des blocs : { bloc, debut, fin } ou null.
// D'abord la forme exacte, puis la forme normalisée (guillemets autour du passage tolérés).
export function trouverPassage(textes, citation) {
  const c = String(citation || '').trim();
  if (!c) return null;
  for (let b = 0; b < textes.length; b++) { const i = textes[b].indexOf(c); if (i >= 0) return { bloc: b, debut: i, fin: i + c.length }; }
  const cn = normaliser(c).n.replace(/^"\s?|\s?"$/g, '');
  if (!cn) return null;
  for (let b = 0; b < textes.length; b++) {
    const { n, pos } = normaliser(textes[b]);
    const i = n.indexOf(cn);
    if (i >= 0) return { bloc: b, debut: pos[i], fin: pos[i + cn.length - 1] + 1 };
  }
  return null;
}

// ---------- Commentaires Word ----------
const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
const dec = (t) => String(t).replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-f]+);/gi, (e) => ENT[e] ?? String.fromCodePoint(e[1] === '#' ? (/x/i.test(e[2]) ? parseInt(e.slice(3, -1), 16) : parseInt(e.slice(2, -1), 10)) : 32));
const attr = (x, nom) => x.match(new RegExp(`\\b${nom}="([^"]*)"`))?.[1];
const textePar = (xml) => [...String(xml).matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)].map((p) => [...p[0].matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)].map((m) => dec(m[1])).join('')).join('\n');

// Commentaires d'un .docx : [{ id, auteur, date (ms), texte, citation, avant, apres, parent (id du commentaire parent | null), fait }].
// documentXml, commentsXml, extendedXml : chaînes (word/document.xml, word/comments.xml, word/commentsExtended.xml).
export function commentairesDuDocx(documentXml, commentsXml, extendedXml = '') {
  if (!commentsXml) return [];
  const coms = [...String(commentsXml).matchAll(/<w:comment\b([^>]*)>([\s\S]*?)<\/w:comment>/g)].map((m) => ({
    id: attr(m[1], 'w:id'), auteur: dec(attr(m[1], 'w:author') || ''), date: Date.parse(attr(m[1], 'w:date') || '') || null,
    texte: textePar(m[2]).trim(), paraId: [...m[2].matchAll(/w14:paraId="([0-9A-Fa-f]+)"/g)].pop()?.[1] || null,
  }));
  // Fils (Word 2013+) : commentsExtended relie le dernier paragraphe d'une réponse à celui de son parent.
  const parentDe = new Map(); const fait = new Map();
  for (const m of String(extendedXml).matchAll(/<w15:commentEx\b([^>]*)\/?>/g)) {
    const p = attr(m[1], 'w15:paraId'); const pp = attr(m[1], 'w15:paraIdParent');
    if (pp) parentDe.set(p, pp);
    fait.set(p, attr(m[1], 'w15:done') === '1');
  }
  const idParPara = new Map(coms.map((c) => [c.paraId, c.id]));
  // Texte couvert par chaque commentaire : parcours du corps, texte accumulé par paragraphe.
  const corps = String(documentXml);
  const plages = new Map(); // id → { citation, avant, apres }
  const ouverts = new Map(); // id → { texte cité en cours, avant }
  for (const p of corps.matchAll(/<w:p\b[\s\S]*?<\/w:p>/g)) {
    let texteP = '';
    const debuts = new Map();
    for (const e of p[0].matchAll(/<w:commentRangeStart\b[^>]*w:id="([^"]+)"[^>]*\/>|<w:commentRangeEnd\b[^>]*w:id="([^"]+)"[^>]*\/>|<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:(?:tab|br)\b[^>]*\/>/g)) {
      if (e[1]) { debuts.set(e[1], texteP.length); if (!ouverts.has(e[1])) ouverts.set(e[1], { morceaux: [], avant: null }); continue; }
      if (e[2]) {
        const o = ouverts.get(e[2]);
        if (o) {
          const d = debuts.has(e[2]) ? debuts.get(e[2]) : 0;
          o.morceaux.push(texteP.slice(d));
          if (o.avant === null) o.avant = texteP.slice(Math.max(0, d - LIMITES_REMARQUES.contexte), d);
          plages.set(e[2], { citation: o.morceaux.join(' ').trim(), avant: o.avant, finP: texteP.length, pTexte: () => texteP });
          ouverts.delete(e[2]);
        }
        continue;
      }
      texteP += e[3] !== undefined ? dec(e[3]) : ' ';
    }
    // Plages qui continuent au paragraphe suivant : on garde le morceau de ce paragraphe.
    for (const [id, o] of ouverts) {
      const d = debuts.has(id) ? debuts.get(id) : 0;
      if (o.avant === null) o.avant = texteP.slice(Math.max(0, d - LIMITES_REMARQUES.contexte), d);
      o.morceaux.push(texteP.slice(d));
    }
    for (const [, pl] of plages) if (pl.pTexte && pl.apres === undefined) { pl.apres = pl.pTexte().slice(pl.finP, pl.finP + LIMITES_REMARQUES.contexte); delete pl.pTexte; delete pl.finP; }
  }
  return coms.map((c) => {
    const pl = plages.get(c.id) || {};
    const pp = c.paraId ? parentDe.get(c.paraId) : null;
    return { id: c.id, auteur: c.auteur, date: c.date, texte: c.texte, citation: (pl.citation || '').slice(0, LIMITES_REMARQUES.citation), avant: pl.avant || '', apres: pl.apres || '', parent: pp ? idParPara.get(pp) || null : null, fait: !!fait.get(c.paraId) };
  });
}

// Commentaires Word → remarques par chapitre. textesParChapitre : [[textes des blocs]] ; retourne Map(index du chapitre → [remarque]).
// Une réponse (parent) rejoint le fil de son commentaire ; un commentaire introuvable dans le texte va au 1er chapitre, orphelin.
export function remarquesDepuisWord(commentaires, textesParChapitre) {
  const sortie = new Map(); const parId = new Map();
  for (const c of commentaires.filter((x) => !x.parent)) {
    let ou = -1; let pos = null;
    if (c.citation) {
      for (let i = 0; i < textesParChapitre.length && ou < 0; i++) {
        const p = trouverAncre(textesParChapitre[i], { citation: c.citation, avant: c.avant, apres: c.apres, bloc: 0 });
        if (p) { ou = i; pos = p; }
      }
    }
    const i = ou < 0 ? 0 : ou;
    if (!sortie.has(i)) sortie.set(i, []);
    const r = {
      numero: sortie.get(i).length + 1,
      ancre: pos ? creerAncre(textesParChapitre[i], pos.bloc, pos.debut, pos.fin) : { citation: c.citation || '(commentaire Word sans passage)', avant: c.avant, apres: c.apres, bloc: 0 },
      texte: c.texte.slice(0, LIMITES_REMARQUES.texte) || '(commentaire vide)', par: 'word', nom: c.auteur || 'Word',
      statut: c.fait ? 'resolue' : 'ouverte', quand: c.date, reponses: [],
    };
    sortie.get(i).push(r); parId.set(c.id, r);
  }
  for (const c of commentaires.filter((x) => x.parent)) {
    const r = parId.get(c.parent);
    if (r && r.reponses.length < LIMITES_REMARQUES.reponses) r.reponses.push({ par: 'word', nom: c.auteur || 'Word', texte: c.texte.slice(0, LIMITES_REMARQUES.texte), quand: c.date });
  }
  return sortie;
}
