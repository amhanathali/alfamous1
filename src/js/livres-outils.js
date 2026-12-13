// Livres de travail (Biblio › Livres, maquette docs/maquettes/livres.html, validée le 12 déc. 2026) : fonctions pures.
// - Word (.docx) → HTML par mammoth.js (styles de l'auteur gardés en classes « ws-<id du style> »), puis découpage
//   selon les titres (Titre 1 / Titre 2), contrôlé par la table des matières, qui n'est pas importée comme contenu.
// - Les notes (de fin et de bas de page) sont rangées dans leur chapitre ; les lignes arabes ne sont jamais retouchées.
// Le DOM est passé en paramètre (navigateur, ou jsdom dans les tests : tests/livres-outils.test.mjs).

export const LIMITES_LIVRES = {
  livres: 3,                       // livres de travail par membre (identifiants <uid>_1 à <uid>_3, firestore.rules)
  fichier: 10 * 1024 * 1024,       // fichier Word d'origine
  pdf: 60 * 1024 * 1024,           // PDF importé (lu dans le navigateur, jamais envoyé)
  chapitres: 300,
  chapitre: 400000,                // caractères de HTML par version (origine, travail)
  titre: 200,
  regles: 4000,
  versions: 20,                    // versions gardées par chapitre dans l'historique
};
// Hors texte (maquette docs/maquettes/livres-hors-texte.html, validée le 12 déc. 2026) : visible et modifiable, mais absent de
// l'export Word, de la numérotation et des voisins ; sert la fiche de publication (Mots clés, Résumé…).
export const TYPES_CHAPITRE = { liminaire: 'Liminaire', chapitre: 'Chapitre', annexe: 'Annexe', horstexte: 'Hors texte' };
export const STATUTS_CHAPITRE = { brut: 'Brut', revision: 'En révision', valide: 'Validé' };

// ---------- Styles du fichier Word ----------
// styles.xml → [{ id, nom, type }] (type : paragraph, character, table, numbering).
export function stylesDuDocx(xml) {
  const styles = [];
  for (const m of String(xml || '').matchAll(/<w:style\b([^>]*)>([\s\S]*?)<\/w:style>/g)) {
    const id = m[1].match(/w:styleId="([^"]+)"/)?.[1];
    const type = m[1].match(/w:type="([^"]+)"/)?.[1] || 'paragraph';
    const nom = m[2].match(/<w:name w:val="([^"]+)"/)?.[1] || id;
    if (id) styles.push({ id, nom, type });
  }
  return styles;
}
const NIVEAU_TITRE = (nom) => { const m = String(nom).match(/^(?:heading|titre)\s*([1-6])$/i); return m ? Number(m[1]) : 0; };
const NIVEAU_TDM = (nom) => { const m = String(nom).match(/^(?:toc|tm|table des matières)\s*([1-9])$/i); return m ? Number(m[1]) : 0; };
export const classeStyle = (id) => `ws-${String(id).replace(/[^A-Za-z0-9_-]/g, '')}`;

// Correspondances de mammoth : titres → h1…h6, table des matières → p.tdm, autres styles de paragraphe → p.ws-<id>.
export function styleMap(styles) {
  const lignes = [];
  for (const s of styles.filter((x) => x.type === 'paragraph')) {
    const nom = s.nom.replace(/'/g, "\\'");
    const n = NIVEAU_TITRE(s.nom);
    const t = NIVEAU_TDM(s.nom);
    if (n) lignes.push(`p[style-name='${nom}'] => h${n}:fresh`);
    else if (t) lignes.push(`p[style-name='${nom}'] => p.tdm.tdm${t}:fresh`);
    else if (!/^normal$/i.test(s.nom) && classeStyle(s.id) !== 'ws-') lignes.push(`p[style-name='${nom}'] => p.${classeStyle(s.id)}:fresh`);
  }
  return lignes;
}

// ---------- Textes ----------
export const compterMots = (t) => (String(t || '').match(/[\p{L}\p{N}\p{M}]+(?:['’-][\p{L}\p{N}\p{M}]+)*/gu) || []).length;
export const normaliserTitre = (t) => String(t || '').normalize('NFC').replace(/[\s  ]+/g, ' ').trim().toLowerCase();
const RE_TDM_TITRE = /^(table des mati[eè]res|sommaire|contents|table of contents)$/i;

// Type proposé selon le titre (modifiable dans l'écran de validation).
export function typeParDefaut(titre) {
  const t = normaliserTitre(titre);
  if (/^(mots[ -]cl[ée]s|r[ée]sum[ée]|quatri[èe]me de couverture|[àa] propos de l['’]auteur)/.test(t)) return 'horstexte';
  if (/^(pr[ée]face|avant-propos|d[ée]dicace|remerciements|[ée]pigraphe|note de l['’]auteur)/.test(t)) return 'liminaire';
  if (/^(bibliographie|notes?|annexes?|index|glossaire|lexique|sources|r[ée]f[ée]rences|table des)/.test(t)) return 'annexe';
  return 'chapitre';
}

// ---------- Contrôle par la table des matières ----------
// tdm : textes des entrées (« Introduction\t6 ») ; titres : textes des titres trouvés dans le texte.
// Une entrée correspond à un titre si elle commence par lui et que le reste n'est qu'un numéro de page.
export function controleTdm(tdm, titres) {
  const t = titres.map(normaliserTitre);
  const pris = new Set();
  const manquants = [];
  for (const e of tdm) {
    const n = normaliserTitre(e);
    if (!n || RE_TDM_TITRE.test(n.replace(/[\s.…·-]*([0-9]+|[ivxlcdm]+)?$/i, ''))) continue; // vide, ou la table elle-même
    const i = t.findIndex((x, k) => !pris.has(k) && x && n.startsWith(x) && /^[\s.…·-]*([0-9]+|[ivxlcdm]+)?$/i.test(n.slice(x.length)));
    if (i < 0) manquants.push(String(e).replace(/[\t ]+([0-9]+|[ivxlcdm]+)\s*$/i, '').trim());
    else pris.add(i);
  }
  const enTrop = titres.filter((x, k) => !pris.has(k) && !RE_TDM_TITRE.test(normaliserTitre(x)));
  const entrees = tdm.filter((e) => { const n = normaliserTitre(e); return n && !RE_TDM_TITRE.test(n.replace(/[\s.…·-]*([0-9]+|[ivxlcdm]+)?$/i, '')); }).length;
  return { ok: entrees > 0 && !manquants.length && !enTrop.length, entrees, manquants, enTrop, sansTdm: !tdm.length };
}

// ---------- Analyse du HTML de mammoth ----------
// doc : un Document (pour créer les nœuds). Retourne :
//   { blocs: [{ el, titre: n | 0, texte }], tdm: [texte], titres: [{ niveau, texte, i }], notes: Map(id → html), garde: nb de blocs avant le 1er titre }
export function analyserHtml(doc, html) {
  const racine = doc.createElement('div');
  racine.innerHTML = html;
  // Notes en fin de document (mammoth : <ol><li id="endnote-1">… <a href="#endnote-ref-1">↑</a></li></ol>).
  const notes = new Map();
  for (const li of [...racine.querySelectorAll('li[id^="endnote-"], li[id^="footnote-"]')]) {
    li.querySelectorAll('a[href^="#endnote-ref-"], a[href^="#footnote-ref-"]').forEach((a) => a.remove());
    // Paragraphes restés vides (le lien « ↑ » de mammoth était seul) et blancs de fin retirés.
    li.querySelectorAll('p').forEach((x) => { if (!x.textContent.trim() && !x.querySelector('img')) x.remove(); });
    li.querySelectorAll('p').forEach((x) => { const t = x.lastChild; if (t?.nodeType === 3) t.nodeValue = t.nodeValue.replace(/\s+$/, ''); const f = x.firstChild; if (f?.nodeType === 3) f.nodeValue = f.nodeValue.replace(/^\s+/, ''); });
    notes.set(li.id, li.innerHTML.trim());
    const ol = li.parentElement;
    li.remove();
    if (ol && !ol.children.length) ol.remove();
  }
  // Ancres vides des titres (<a id="_Toc…"></a>) : sans utilité ici.
  racine.querySelectorAll('a[id]:not([href])').forEach((a) => { if (!a.textContent.trim()) a.remove(); });
  const blocs = [];
  const tdm = [];
  let dansTdm = false;
  for (const el of [...racine.children]) {
    const niveau = /^H[1-6]$/.test(el.tagName) ? Number(el.tagName[1]) : 0;
    const texte = el.textContent.replace(/\s+/g, ' ').trim();
    if (el.classList?.contains('tdm')) { tdm.push(el.textContent.replace(/ /g, ' ').trim()); dansTdm = false; continue; }
    if (niveau && RE_TDM_TITRE.test(normaliserTitre(texte))) { dansTdm = true; continue; } // titre « Table des matières »
    if (dansTdm && !texte && !el.querySelector('img')) continue;
    dansTdm = false;
    if (niveau && !texte) continue; // titre vide
    blocs.push({ el, titre: niveau, texte });
  }
  const titres = blocs.map((b, i) => ({ niveau: b.titre, texte: b.texte, i })).filter((x) => x.niveau);
  const garde = blocs.findIndex((b) => b.titre);
  return { blocs, tdm, titres, notes, garde: garde < 0 ? blocs.length : garde };
}

// Niveau des chapitres proposé : 2 si le livre a des parties (Titre 1) contenant des Titre 2, sinon 1.
export function niveauPropose(analyse) {
  const n1 = analyse.titres.filter((t) => t.niveau === 1).length;
  const n2 = analyse.titres.filter((t) => t.niveau === 2).length;
  return n1 && n2 ? 2 : n1 ? 1 : n2 ? 2 : 1;
}

// HTML d'une suite de blocs, avec ses notes rangées en fin de chapitre : appel <sup data-note="k">k</sup>,
// note <li data-note="k">. k : numéro de la note dans tout le livre (ordre d'apparition), gardé tel quel à l'export.
function htmlAvecNotes(doc, blocs, analyse, compteur) {
  const zone = doc.createElement('div');
  for (const b of blocs) zone.append(b.el.cloneNode(true));
  const appels = [];
  for (const a of [...zone.querySelectorAll('a[href^="#endnote-"], a[href^="#footnote-"]')]) {
    const id = a.getAttribute('href').slice(1);
    if (!analyse.notes.has(id)) continue;
    const k = ++compteur.n;
    const sup = a.closest('sup') || a;
    const s = doc.createElement('sup');
    s.setAttribute('data-note', String(k));
    s.setAttribute('data-genre', id.startsWith('foot') ? 'bas' : 'fin');
    s.textContent = String(k);
    sup.replaceWith(s);
    appels.push({ k, id });
  }
  let html = zone.innerHTML;
  if (appels.length) {
    html += `<ol class="notes-chapitre">${appels.map(({ k, id }) => `<li data-note="${k}" data-genre="${id.startsWith('foot') ? 'bas' : 'fin'}">${analyse.notes.get(id)}</li>`).join('')}</ol>`;
  }
  return html;
}

// Découpage proposé. niveau : 1 (un chapitre par Titre 1) ou 2 (un chapitre par Titre 2, les Titre 1 qui en contiennent
// deviennent des parties). Retourne [{ titre, type, partie, html, mots, debut }]. Le texte d'un Titre 1 placé avant son
// premier Titre 2 devient un chapitre « titre de la partie » (rien ne se perd).
export function proposerDecoupage(doc, analyse, niveau = niveauPropose(analyse)) {
  const { blocs } = analyse;
  const unites = [];
  const compteur = { n: 0 };
  let partie = null;
  let courant = null;
  const fermer = () => {
    if (!courant) return;
    const html = htmlAvecNotes(doc, courant.blocs, analyse, compteur);
    const texte = courant.blocs.map((b) => b.el.textContent).join(' ');
    const sansCorps = !courant.blocs.length;
    unites.push({
      titre: courant.titre, type: typeParDefaut(courant.titre), partie: courant.partie, html,
      mots: compterMots(texte), debut: texte.replace(/\s+/g, ' ').trim().slice(0, 140), vide: sansCorps && !/<img/i.test(html),
    });
    courant = null;
  };
  const debut = analyse.garde;
  for (let i = debut; i < blocs.length; i++) {
    const b = blocs[i];
    if (b.titre && b.titre < niveau) {
      // Titre de partie (niveau 2 seulement) : il regroupe les Titre 2 qui le suivent ; sans Titre 2, c'est un chapitre.
      fermer();
      const suivant = blocs.slice(i + 1).find((x) => x.titre && x.titre <= niveau);
      if (suivant && suivant.titre === niveau) {
        partie = b.texte;
        const corps = [];
        let j = i + 1;
        while (j < blocs.length && !(blocs[j].titre && blocs[j].titre <= niveau)) corps.push(blocs[j++]);
        if (corps.some((x) => x.texte || x.el.querySelector('img'))) { courant = { titre: b.texte, partie, blocs: corps }; fermer(); }
        i = j - 1;
      } else { partie = null; courant = { titre: b.texte, partie: null, blocs: [] }; }
      continue;
    }
    if (b.titre === niveau) { fermer(); courant = { titre: b.texte, partie, blocs: [] }; continue; }
    if (!courant) courant = { titre: 'Début', partie, blocs: [] };
    courant.blocs.push(b);
  }
  fermer();
  return unites;
}

// ---------- Retouches de l'écran de validation (tableau d'unités, copie retournée) ----------
export function fusionnerAvecSuivant(unites, i) {
  if (i < 0 || i >= unites.length - 1) return unites;
  const a = unites[i]; const b = unites[i + 1];
  const titreB = b.titre && b.titre !== a.titre ? `<h3>${echapperHtml(b.titre)}</h3>` : '';
  const fusion = { ...a, html: `${sansNotes(a.html)}${titreB}${sansNotes(b.html)}${notesDe(a.html, b.html)}`, mots: a.mots + b.mots, vide: a.vide && b.vide };
  return [...unites.slice(0, i), fusion, ...unites.slice(i + 2)];
}
// Coupe l'unité i avant son bloc n° k (enfant de premier niveau de son HTML) ; le nouveau chapitre prend le titre donné.
export function couperAvant(doc, unites, i, k, titre) {
  const u = unites[i];
  if (!u) return unites;
  const z = doc.createElement('div');
  z.innerHTML = sansNotes(u.html);
  const enfants = [...z.children];
  if (k <= 0 || k >= enfants.length) return unites;
  const html1 = enfants.slice(0, k).map((e) => e.outerHTML).join('');
  const html2 = enfants.slice(k).map((e) => e.outerHTML).join('');
  const notes = notesListe(doc, u.html);
  const t1 = textDe(doc, html1); const t2 = textDe(doc, html2);
  const avecNotes = (h) => { const ks = [...h.matchAll(/data-note="(\d+)"/g)].map((m) => m[1]); const li = notes.filter((n) => ks.includes(n.k)); return li.length ? `${h}<ol class="notes-chapitre">${li.map((n) => n.html).join('')}</ol>` : h; };
  const a = { ...u, html: avecNotes(html1), mots: compterMots(t1) };
  const b = { ...u, titre: titre || `${u.titre} (suite)`, type: 'chapitre', html: avecNotes(html2), mots: compterMots(t2), debut: t2.replace(/\s+/g, ' ').trim().slice(0, 140) };
  return [...unites.slice(0, i), a, b, ...unites.slice(i + 1)];
}
export function deplacer(unites, i, sens) {
  const j = i + sens;
  if (i < 0 || j < 0 || i >= unites.length || j >= unites.length) return unites;
  const copie = unites.slice();
  [copie[i], copie[j]] = [copie[j], copie[i]];
  return copie;
}
const echapperHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RE_NOTES = /<ol class="notes-chapitre">([\s\S]*?)<\/ol>$/;
const sansNotes = (h) => String(h || '').replace(RE_NOTES, '');
const notesDe = (...hs) => { const li = hs.map((h) => String(h || '').match(RE_NOTES)?.[1] || '').join(''); return li ? `<ol class="notes-chapitre">${li}</ol>` : ''; };
function notesListe(doc, h) {
  const m = String(h || '').match(RE_NOTES);
  if (!m) return [];
  const z = doc.createElement('ol'); z.innerHTML = m[1];
  return [...z.children].map((li) => ({ k: li.getAttribute('data-note'), html: li.outerHTML }));
}
function textDe(doc, h) { const z = doc.createElement('div'); z.innerHTML = h; return z.textContent; }

// Texte d'un chapitre (pour compter, chercher, résumer) : sans balises ni appels de notes.
export function texteDuChapitre(doc, html) {
  const z = doc.createElement('div');
  z.innerHTML = String(html || '');
  z.querySelectorAll('sup[data-note]').forEach((s) => s.remove());
  return z.textContent.replace(/\s+/g, ' ').trim();
}

// Identifiant d'un livre de travail : <uid>_<1..3> (au plus 3 livres par membre, vérifié par les règles).
export function emplacementLibre(uid, pris) {
  for (let n = 1; n <= LIMITES_LIVRES.livres; n++) if (!pris.includes(`${uid}_${n}`)) return `${uid}_${n}`;
  return null;
}
export const idChapitre = (n) => `c${String(n).padStart(3, '0')}`;

// ---------- Sections hors texte, numérotation, voisins ----------
export const estHorsTexte = (c) => c?.type === 'horstexte';
// Numéro de chaque chapitre (type « chapitre » seulement) : Map id → n ; total : nombre de chapitres numérotés.
export function numerotation(chapitres) {
  const n = new Map(); let k = 0;
  for (const c of chapitres) if (c.type === 'chapitre') n.set(c.id, ++k);
  return { numeros: n, total: k };
}
// Sections voisines de la i-ième : précédente et suivante, en sautant les sections hors texte (sauf avecHors).
export function voisinsDe(chapitres, i, avecHors = false) {
  const ok = (c) => avecHors || !estHorsTexte(c);
  let p = null; let s = null;
  for (let k = i - 1; k >= 0; k--) if (ok(chapitres[k])) { p = chapitres[k]; break; }
  for (let k = i + 1; k < chapitres.length; k++) if (ok(chapitres[k])) { s = chapitres[k]; break; }
  return [p, s];
}

// ---------- Fiche de publication ----------
// Limites réglables (valeurs par défaut prises pour KDP au 12 déc. 2026 ; jamais imposées : un dépassement est signalé).
export const LIMITES_FICHE = { cases: 7, caracteres: 50, presentation: 4000, categories: 3 };
export const FORMATS_ISBN = { broche: 'Broché', relie: 'Relié', numerique: 'Numérique' };
const texteBrut = (doc, html) => { const z = doc.createElement('div'); z.innerHTML = String(html || ''); z.querySelectorAll('ol.notes-chapitre').forEach((x) => x.remove()); return z; };
// Mots clés d'une section : séparés par « ; », une virgule ou une ligne (paragraphes, éléments de liste).
export function motsClesDeSection(doc, html) {
  const z = texteBrut(doc, html);
  const lignes = [...z.querySelectorAll('p, li, h1, h2, h3, h4')].map((x) => x.textContent);
  const brut = lignes.length ? lignes : [z.textContent];
  return brut.flatMap((l) => l.split(/[;,\n•·]/)).map((m) => m.replace(/\s+/g, ' ').replace(/^[-–—*\s]+|[.\s]+$/g, '').trim()).filter(Boolean);
}
// Présentation : paragraphes de la section, séparés par une ligne vide.
export function presentationDeSection(doc, html) {
  const z = texteBrut(doc, html);
  const ps = [...z.querySelectorAll('p, li, h1, h2, h3, h4, blockquote')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return (ps.length ? ps : [z.textContent.replace(/\s+/g, ' ').trim()]).join('\n\n');
}
// Sections hors texte qui alimentent la fiche : « Mots clés » et « Résumé » (ou « Quatrième de couverture »).
export function sectionsDeLaFiche(chapitres) {
  const t = (c) => normaliserTitre(c.titre);
  const ht = chapitres.filter(estHorsTexte);
  return {
    motsCles: ht.find((c) => /^mots[ -]cl[ée]s/.test(t(c))) || null,
    presentation: ht.find((c) => /^r[ée]sum[ée]/.test(t(c))) || ht.find((c) => /^quatri[èe]me de couverture/.test(t(c))) || null,
  };
}
// Fiche complète : valeurs enregistrées, sinon reprises des sections (première ouverture).
export function ficheInitiale(doc, fiche, chapitres) {
  const s = sectionsDeLaFiche(chapitres);
  const limites = { ...LIMITES_FICHE, ...(fiche?.limites || {}) };
  const html = (c) => (c ? (c.travail ?? c.origine) : '');
  const mc = fiche?.motsCles?.length ? fiche.motsCles : s.motsCles ? motsClesDeSection(doc, html(s.motsCles)) : [];
  return {
    motsCles: Array.from({ length: Math.max(limites.cases, mc.length) }, (_, i) => mc[i] || ''),
    presentation: fiche?.presentation ?? (s.presentation ? presentationDeSection(doc, html(s.presentation)) : ''),
    categories: Array.from({ length: Math.max(limites.categories, fiche?.categories?.length || 0) }, (_, i) => fiche?.categories?.[i] || ''),
    isbn: { broche: '', relie: '', numerique: '', ...(fiche?.isbn || {}) },
    limites,
  };
}
// Fiche en texte, prête à coller (KDP ou autre).
export function ficheEnTexte(titre, f) {
  const mc = f.motsCles.filter((m) => m.trim());
  const L = [`Fiche de publication — ${titre}`, '', 'Mots clés :', ...mc.map((m, i) => `${i + 1}. ${m}`), '', 'Présentation :', f.presentation || '—', '',
    'Catégories :', ...(f.categories.filter((c) => c.trim()).map((c) => `- ${c}`)), '', 'ISBN :',
    ...Object.entries(FORMATS_ISBN).map(([k, l]) => `${l} : ${f.isbn[k] || '—'}`)];
  return L.join('\n');
}
