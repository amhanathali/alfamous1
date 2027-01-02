// Carte des thèmes du Coran : calculs purs (sans DOM ni Firebase), testés par tests/themes-outils.test.mjs.
// Un passage = une suite de versets d'une sourate, avec un à trois thèmes ; le premier est le thème principal.
// Une sourate s'écrit sur une ligne : « 1-4 lou jou;5-7 dua » (bornes, puis codes des thèmes).
// Un verset peut avoir en plus des thèmes à lui : versets = { '36:33': ['mor'] }.
// Un thème range les versets : c'est un avis signé, jamais une preuve du sens d'un mot.
export const MAX_THEMES = 3; // thèmes d'un passage
export const MAX_PROPRES = 6; // thèmes propres à un seul verset (en plus de ceux de son passage)
export const MAX_DESC = 300; // description facultative d'un thème ou d'un grand thème
const cle = (s, v) => `${s}:${v}`;
// Un grand thème s'écrit « Nom » (comme avant) ou { nom, desc } ; un thème { nom, grand, desc? }. Tout le code passe par ces fonctions.
export const nomGrand = (c, g) => { const x = c?.grands?.[g]; return (typeof x === 'string' ? x : x?.nom) || ''; };
export const descGrand = (c, g) => { const x = c?.grands?.[g]; return x && typeof x === 'object' ? String(x.desc || '') : ''; };
export const descTheme = (c, code) => String(c?.themes?.[code]?.desc || '');
const grandEcrit = (nom, desc) => (desc ? { nom, desc } : nom);
// Un import sans description n'efface pas celle qui existe : la description lue l'emporte seulement si elle est écrite.
export const fusionGrand = (avant, lu) => { const nom = typeof lu === 'string' ? lu : lu.nom; return grandEcrit(nom, (typeof lu === 'object' && lu.desc) || (avant && typeof avant === 'object' && avant.desc) || ''); };
export const fusionTheme = (avant, lu) => { const r = { nom: lu.nom, grand: lu.grand }; const d = lu.desc || avant?.desc; if (d) r.desc = d; return r; };
// Comparaison qui ignore l'ordre des clés (Firestore range les champs d'une fiche par ordre alphabétique).
const stable = (x) => JSON.stringify(x ?? null, (_, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
export const egalCarte = (a, b) => stable(a) === stable(b);
const paire = (ref) => { const m = /^\s*(\d{1,3})\s*[:.]\s*(\d{1,3})\s*$/.exec(ref || ''); return m ? [Number(m[1]), Number(m[2])] : null; };

// ---------- Ligne d'une sourate ----------
export function lireLigne(ligne) {
  return String(ligne || '').split(';').map((x) => x.trim()).filter(Boolean).map((x) => {
    const [bornes, ...themes] = x.split(/\s+/); const [de, a = de] = bornes.split('-').map(Number);
    return { de, a, themes };
  });
}
export const ecrireLigne = (passages) => passages.map((p) => `${p.de === p.a ? p.de : `${p.de}-${p.a}`} ${p.themes.join(' ')}`).join(';');

// Erreurs d'une ligne, en clair ; liste vide = tout verset a un passage, et un seul.
export function verifierLigne(ligne, nbVersets, codes) {
  const erreurs = []; let attendu = 1;
  for (const p of lireLigne(ligne)) {
    const nom = `${p.de}-${p.a}`;
    if (!Number.isInteger(p.de) || !Number.isInteger(p.a) || p.a < p.de) { erreurs.push(`Bornes illisibles : ${nom}`); return erreurs; }
    if (p.de !== attendu) erreurs.push(p.de > attendu ? `Versets sans passage avant ${p.de} (attendu ${attendu})` : `Versets comptés deux fois à partir de ${p.de}`);
    attendu = p.a + 1;
    if (!p.themes.length) erreurs.push(`Passage ${nom} sans thème`);
    if (p.themes.length > MAX_THEMES) erreurs.push(`Passage ${nom} : ${MAX_THEMES} thèmes au plus`);
    if (new Set(p.themes).size !== p.themes.length) erreurs.push(`Passage ${nom} : thème en double`);
    for (const t of p.themes) if (!codes.has(t)) erreurs.push(`Passage ${nom} : thème inconnu « ${t} »`);
  }
  if (attendu !== nbVersets + 1) erreurs.push(`La sourate a ${nbVersets} versets, le découpage s'arrête à ${attendu - 1}`);
  return erreurs;
}

// ---------- Corriger ---------- (chaque fonction rend une nouvelle liste ; null = geste impossible)
export function couper(passages, v) { // v devient le premier verset d'un nouveau passage
  const i = passages.findIndex((p) => v > p.de && v <= p.a); if (i < 0) return null;
  const p = passages[i];
  return [...passages.slice(0, i), { ...p, a: v - 1 }, { de: v, a: p.a, themes: [...p.themes] }, ...passages.slice(i + 1)];
}
export function fusionner(passages, i) { // réunit le passage i et le suivant ; garde les thèmes du premier, puis complète
  const p = passages[i]; const q = passages[i + 1]; if (!p || !q) return null;
  return [...passages.slice(0, i), { de: p.de, a: q.a, themes: [...new Set([...p.themes, ...q.themes])].slice(0, MAX_THEMES) }, ...passages.slice(i + 2)];
}
export function deplacerBorne(passages, i, v) { // le passage i commence à v ; le précédent s'arrête juste avant
  const p = passages[i]; const avant = passages[i - 1]; if (!p || !avant || v <= avant.de || v > p.a) return null;
  return passages.map((x, j) => (j === i - 1 ? { ...x, a: v - 1 } : j === i ? { ...x, de: v } : x));
}
export function changerThemes(passages, i, themes) {
  const t = [...new Set(themes)]; if (!passages[i] || !t.length || t.length > MAX_THEMES) return null;
  return passages.map((x, j) => (j === i ? { ...x, themes: t } : x));
}

// ---------- Interroger ----------
// carte = { grands: {A: nom}, themes: {code: {nom, grand}}, sourates: {'1': ligne}, versets: {'36:33': [codes]} }
export function construireCarte(carte) {
  const passages = []; const parSourate = new Map(); const parTheme = new Map(); const refsTheme = new Map(); let total = 0;
  for (const s of Object.keys(carte.sourates).map(Number).sort((a, b) => a - b)) {
    parSourate.set(s, []);
    for (const p of lireLigne(carte.sourates[s])) {
      const x = { s, ...p }; passages.push(x); parSourate.get(s).push(x); total += p.a - p.de + 1;
      for (const t of p.themes) { if (!parTheme.has(t)) parTheme.set(t, []); parTheme.get(t).push(x); }
    }
  }
  const propres = carte.versets || {};
  const passageDe = (s, v) => (parSourate.get(s) || []).find((p) => v >= p.de && v <= p.a) || null;
  const themesDe = (s, v) => { const p = passageDe(s, v); return p ? [...new Set([...p.themes, ...(propres[cle(s, v)] || [])])] : []; };
  const ajouter = (t, ref) => { if (!refsTheme.has(t)) refsTheme.set(t, new Set()); refsTheme.get(t).add(ref); };
  for (const p of passages) for (let v = p.de; v <= p.a; v++) for (const t of themesDe(p.s, v)) ajouter(t, cle(p.s, v));
  return { ...carte, passages, parSourate, parTheme, refsTheme, total, propres, passageDe, themesDe };
}

export function themeDuVerset(c, ref) {
  const r = paire(ref); const p = r && c.passageDe(...r); if (!p) return null;
  const liste = c.parSourate.get(p.s); const i = liste.indexOf(p);
  return { ref: cle(...r), passage: p, principal: p.themes[0], autres: p.themes.slice(1), propres: c.propres[cle(...r)] || [],
    avant: liste[i - 1] || null, apres: liste[i + 1] || null, ailleurs: c.parTheme.get(p.themes[0]).filter((x) => x !== p) };
}
export function themesDeSourate(c, s) {
  const n = new Map();
  for (const p of c.parSourate.get(Number(s)) || []) for (let v = p.de; v <= p.a; v++) for (const t of c.themesDe(p.s, v)) n.set(t, (n.get(t) || 0) + 1);
  return [...n].map(([code, versets]) => ({ code, versets })).sort((a, b) => b.versets - a.versets);
}
// Thèmes d'une liste de versets (une racine, une recherche, un projet). fois : 1 = ni plus ni moins que dans tout le Coran.
export function themesDesRefs(c, refs) {
  const n = new Map(); let vus = 0;
  for (const ref of new Set(refs)) { const r = paire(ref); const l = r ? c.themesDe(...r) : []; if (!l.length) continue; vus++; for (const t of l) { if (!n.has(t)) n.set(t, []); n.get(t).push(cle(...r)); } }
  return [...n].map(([code, l]) => ({ code, refs: l, fois: (l.length / vus) / (c.refsTheme.get(code).size / c.total) }))
    .sort((a, b) => b.refs.length - a.refs.length || b.fois - a.fois);
}
// Versets qui ont tous les thèmes demandés, rangés par passage ; refs (facultatif) : seulement parmi ceux-là (ex. une racine).
export function croiserThemes(c, codes, refs = null, grands = []) {
  const dans = refs ? new Set(refs.map((r) => { const p = paire(r); return p ? cle(...p) : r; })) : null; const sortie = [];
  for (const p of c.passages) {
    const l = []; for (let v = p.de; v <= p.a; v++) { const t = c.themesDe(p.s, v); if (codes.every((x) => t.includes(x)) && grands.every((g) => t.some((x) => c.themes[x]?.grand === g)) && (!dans || dans.has(cle(p.s, v)))) l.push(cle(p.s, v)); }
    if (l.length) sortie.push({ passage: p, refs: l });
  }
  return sortie;
}
// Deux racines (ou deux listes) : thèmes communs et propres à chacune.
export function comparerListes(c, refsA, refsB) {
  const A = new Map(themesDesRefs(c, refsA).map((x) => [x.code, x])); const B = new Map(themesDesRefs(c, refsB).map((x) => [x.code, x]));
  const communs = [...A.keys()].filter((t) => B.has(t)).map((code) => ({ code, a: A.get(code), b: B.get(code) }))
    .sort((x, y) => Math.min(y.a.fois, y.b.fois) * Math.min(y.a.refs.length, y.b.refs.length) - Math.min(x.a.fois, x.b.fois) * Math.min(x.a.refs.length, x.b.refs.length));
  return { communs, seulA: [...A.values()].filter((x) => !B.has(x.code)), seulB: [...B.values()].filter((x) => !A.has(x.code)) };
}

// ---------- Fichier de la carte (exporter, importer) ----------
// # commentaire ; G|A|Nom ; T|A|cre|Nom ; S|1|1-4 lou jou;5-7 dua ; V|36:33|mor ; R|1-114|lu (état de lecture : lu ou debut, jamais valide)
const ETATS_IMPORT = ['lu', 'debut'];
function sourates(spec) { // « 1-114 » ou « 2,5-7 » -> [1…] ; null si illisible
  const out = [];
  for (const part of String(spec || '').split(',')) {
    const m = /^\s*(\d{1,3})\s*(?:-\s*(\d{1,3}))?\s*$/.exec(part); if (!m) return null;
    const a = Number(m[1]); const b = m[2] ? Number(m[2]) : a; if (a < 1 || b > 114 || b < a) return null;
    for (let n = a; n <= b; n++) out.push(n);
  }
  return out;
}
export function lireFichierCarte(texte) {
  const r = { grands: {}, themes: {}, sourates: {}, versets: {}, relu: {}, erreurs: [] };
  String(texte || '').split(/\r?\n/).forEach((l, i) => {
    if (!l.trim() || l.startsWith('#')) return;
    const [g, a, ...x] = l.split('|').map((z) => z.trim()); const mal = (m) => r.erreurs.push(`Ligne ${i + 1} : ${m}`);
    const desc = (debut) => { const d = x.slice(debut).join('|').trim(); if (d.length > MAX_DESC) mal(`description de plus de ${MAX_DESC} caractères`); return d; };
    if (g === 'G' && a && x[0]) { const d = desc(1); r.grands[a] = d ? { nom: x[0], desc: d } : x[0]; }
    else if (g === 'T' && a && /^[a-z]{3}$/.test(x[0] || '') && x[1]) { const d = desc(2); r.themes[x[0]] = d ? { nom: x[1], grand: a, desc: d } : { nom: x[1], grand: a }; }
    else if (g === 'S' && Number(a) >= 1 && Number(a) <= 114 && x[0]) { if (r.sourates[Number(a)]) mal(`sourate ${a} en double`); r.sourates[Number(a)] = x[0]; }
    else if (g === 'V' && paire(a)) r.versets[cle(...paire(a))] = (x[0] || '').split(/\s+/).filter(Boolean);
    else if (g === 'R') {
      const l = sourates(a); const etat = x[0];
      if (!l) mal('sourates illisibles'); else if (etat === 'valide') mal('« valide » ne s\'écrit pas par import'); else if (!ETATS_IMPORT.includes(etat)) mal('état de lecture inconnu (lu ou debut)');
      else for (const n of l) { if (n in r.relu) mal(`état de la sourate ${n} en double`); r.relu[n] = etat; }
    } else mal('illisible');
  });
  return r;
}
export function ecrireFichierCarte(c) {
  return [...Object.keys(c.grands).map((k) => `G|${k}|${nomGrand(c, k)}${descGrand(c, k) ? `|${descGrand(c, k)}` : ''}`), ...Object.entries(c.themes).map(([k, t]) => `T|${t.grand}|${k}|${t.nom}${t.desc ? `|${t.desc}` : ''}`),
    ...Object.keys(c.sourates).map(Number).sort((a, b) => a - b).map((s) => `S|${s}|${c.sourates[s]}`),
    ...Object.entries(c.versets || {}).map(([r, t]) => `V|${r}|${t.join(' ')}`), ...lignesRelu(c.relu || {})].join('\n') + '\n';
}
// Les états « lu » et « debut » en lignes R, les sourates voisines au même état réunies (« valide » : jamais écrit, un import ne la touche pas).
function lignesRelu(relu) {
  const out = []; let d = null; let f = null; let e = null;
  const fin = () => { if (e) out.push(`R|${d === f ? d : `${d}-${f}`}|${e}`); };
  for (const n of Object.keys(relu).map(Number).sort((a, b) => a - b)) {
    const etat = ETATS_IMPORT.includes(relu[n]) ? relu[n] : null;
    if (etat && etat === e && n === f + 1) f = n; else { fin(); [d, f, e] = etat ? [n, n, etat] : [null, null, null]; }
  }
  fin(); return out;
}
// Ce qu'un import changerait. Le fichier peut être partiel : seules ses lignes comptent. Rien n'est écrit ici.
export function planImport(actuelle, lu, versetsParSourate) {
  const erreurs = [...lu.erreurs]; const themes = { ...actuelle.themes, ...lu.themes }; const grands = { ...actuelle.grands, ...lu.grands }; const codes = new Set(Object.keys(themes));
  for (const [k, t] of Object.entries(lu.themes)) if (!grands[t.grand]) erreurs.push(`Thème « ${k} » : grand thème inconnu « ${t.grand} »`);
  const sourates = [];
  for (const [s, ligne] of Object.entries(lu.sourates)) {
    const e = verifierLigne(ligne, versetsParSourate[s], codes); if (e.length) { erreurs.push(...e.map((x) => `Sourate ${s} : ${x}`)); continue; }
    const propre = ecrireLigne(lireLigne(ligne)); if (propre !== actuelle.sourates?.[s]) sourates.push({ s: Number(s), avant: actuelle.sourates?.[s] || '', apres: propre });
  }
  for (const [ref, t] of Object.entries(lu.versets)) { const [s, v] = paire(ref); if (!(v >= 1 && v <= versetsParSourate[s])) erreurs.push(`Verset inconnu : ${ref}`); t.filter((x) => !codes.has(x)).forEach((x) => erreurs.push(`Verset ${ref} : thème inconnu « ${x} »`)); }
  // État de lecture : seulement lu / debut, jamais sur une sourate « validée » (elle est comptée à part).
  const relu = []; const ignorees = [];
  for (const [n, etat] of Object.entries(lu.relu || {})) { const avant = actuelle.relu?.[n]; if (avant === 'valide') ignorees.push(Number(n)); else if (avant !== etat) relu.push({ s: Number(n), avant: avant || '', apres: etat }); }
  return { erreurs, sourates, relu, ignorees,
    grands: Object.entries(lu.grands).filter(([k, g]) => !egalCarte(fusionGrand(actuelle.grands?.[k], g), actuelle.grands?.[k])).map(([k]) => k),
    themes: Object.entries(lu.themes).filter(([k, t]) => !egalCarte(fusionTheme(actuelle.themes?.[k], t), actuelle.themes?.[k])).map(([k]) => k),
    versets: Object.entries(lu.versets).filter(([r, t]) => t.join(' ') !== (actuelle.versets?.[r] || []).join(' ')).map(([r]) => r) };
}

// Les versets du passage d'un verset, hors lui, les plus proches d'abord (au plus `max`), rendus dans l'ordre du Coran ; null si le verset n'a pas de passage.
export function refsPassage(c, ref, max = 20) {
  const r = paire(ref); const p = r && c.passageDe(...r); if (!p) return null;
  const l = []; for (let x = p.de; x <= p.a; x++) if (x !== r[1]) l.push(x);
  return l.sort((a, b) => Math.abs(a - r[1]) - Math.abs(b - r[1]) || a - b).slice(0, max).sort((a, b) => a - b).map((x) => cle(p.s, x));
}

// ---------- Dossier pour l'IA ----------
export const AVIS_DOSSIER = 'Les thèmes rangent les versets ; ils ne prouvent pas le sens d\'un mot. C\'est un avis pour ranger, pas une preuve : ne définis jamais un mot par son thème, éprouve plutôt ton sens d\'un thème à l\'autre.';
const lignesThemes = (c, refs, max) => {
  const nom = (t) => c.themes[t]?.nom || t; const point = (r) => r.replace('.', ':'); // références 2:3 dans le dossier pour l'IA
  const tous = themesDesRefs(c, refs);
  const l = tous.slice(0, max).map((x) => `- ${nom(x.code)} : ${x.refs.length} verset${x.refs.length > 1 ? 's' : ''} (${x.refs.slice(0, 12).map(point).join(', ')}${x.refs.length > 12 ? '…' : ''})`);
  if (tous.length > max) l.push(`- … et ${tous.length - max} autre${tous.length - max > 1 ? 's' : ''} thème${tous.length - max > 1 ? 's' : ''}`);
  return l;
};
export function blocThemes(c, refs, max = 8) {
  const l = lignesThemes(c, refs, max); if (!l.length) return '';
  return ['## Thèmes des passages (carte d\'Alfamous)', AVIS_DOSSIER, ...l].join('\n');
}
// Le bloc facultatif du dossier de l'Atelier : un groupe par ensemble de versets (« Les versets du dossier », une racine…).
// groupes : [{ titre, refs }]. Rend '' si aucun verset du dossier n'a de passage dans la carte.
export function blocThemesDossier(c, groupes, max = 8) {
  const parties = [];
  for (const g of groupes) { const l = lignesThemes(c, g.refs || [], max); if (l.length) parties.push('', `### ${g.titre}`, ...l); }
  return parties.length ? ['## Thèmes des passages (carte d\'Alfamous)', AVIS_DOSSIER, ...parties].join('\n') : '';
}
