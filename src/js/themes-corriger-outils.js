// Carte des thèmes : corriger la carte (calculs purs, sans DOM ni Firebase), testés par tests/themes-corriger.test.mjs.
// Une correction est un changement de la fiche entière ; le journal garde seulement ce qui change :
// delta(avant, apres) = { avant: {sourates: {'2': ligne}}, apres: {…} } (null = absent). Annuler = appliquer « avant ».
import { lireLigne, ecrireLigne, verifierLigne, couper, fusionner, deplacerBorne, changerThemes, MAX_PROPRES, MAX_DESC, nomGrand, descGrand, fusionGrand, fusionTheme, egalCarte } from './themes-outils.js';

export const PARTIES = ['grands', 'themes', 'sourates', 'versets', 'relu'];
export const ETATS_RELU = { debut: 'début de chaque verset lu', lu: 'lue en entier', valide: 'validée par l\'auteur' };
const egal = egalCarte;
export const copie = (d) => JSON.parse(JSON.stringify(d));

// Ce qui change entre deux états de la fiche.
export function delta(avant, apres) {
  const r = { avant: {}, apres: {} };
  for (const p of PARTIES) {
    const cles = new Set([...Object.keys(avant[p] || {}), ...Object.keys(apres[p] || {})]);
    for (const k of cles) {
      if (egal(avant[p]?.[k], apres[p]?.[k])) continue;
      (r.avant[p] ||= {})[k] = avant[p]?.[k] ?? null; (r.apres[p] ||= {})[k] = apres[p]?.[k] ?? null;
    }
  }
  return r;
}
// Applique une partie d'un journal (avant ou apres) : null = retirer la clé.
export function appliquer(data, partie) {
  const d = copie(data);
  for (const [p, m] of Object.entries(partie || {})) for (const [k, v] of Object.entries(m)) { d[p] ||= {}; if (v === null) delete d[p][k]; else d[p][k] = v; }
  return d;
}
export const nbChangements = (d) => PARTIES.reduce((t, p) => t + Object.keys(d.apres[p] || {}).length, 0);
// Annuler une ligne du journal : possible tant que ce qu'elle a changé n'a pas bougé depuis.
export function peutAnnuler(data, ligne) {
  const bouge = [];
  for (const [p, m] of Object.entries(ligne.apres || {})) for (const [k, v] of Object.entries(m)) if (!egal(data[p]?.[k], v)) bouge.push(`${p === 'sourates' ? 'sourate ' : ''}${k}`);
  return { ok: !bouge.length, bouge };
}

// Toute la fiche : ce que verifierLigne ne voit pas seul (thèmes connus, grands thèmes, versets propres).
export function verifierCarte(data, versetsParSourate) {
  const erreurs = []; const codes = new Set(Object.keys(data.themes));
  const descMal = (d) => (d && (String(d).length > MAX_DESC || /[|\r\n]/.test(d)));
  for (const g of Object.keys(data.grands)) { if (!nomGrand(data, g)) erreurs.push(`Grand thème « ${g} » : nom absent`); if (descMal(descGrand(data, g))) erreurs.push(`Grand thème « ${g} » : description de ${MAX_DESC} caractères au plus, sans barre verticale ni saut de ligne`); }
  for (const [k, t] of Object.entries(data.themes)) { if (descMal(t.desc)) erreurs.push(`Thème « ${k} » : description de ${MAX_DESC} caractères au plus, sans barre verticale ni saut de ligne`); if (!t.nom || t.nom.length > 120) erreurs.push(`Thème « ${k} » : nom absent ou trop long`); if (!data.grands[t.grand]) erreurs.push(`Thème « ${k} » : grand thème inconnu`); }
  for (const [s, l] of Object.entries(data.sourates)) erreurs.push(...verifierLigne(l, versetsParSourate[s], codes).map((e) => `Sourate ${s} : ${e}`));
  for (const [r, t] of Object.entries(data.versets)) {
    const [s, v] = r.split(':').map(Number);
    if (!(v >= 1 && v <= versetsParSourate[s])) erreurs.push(`Verset inconnu : ${r}`);
    if (t.length > MAX_PROPRES) erreurs.push(`Verset ${r} : ${MAX_PROPRES} thèmes propres au plus`);
    t.filter((x) => !codes.has(x)).forEach((x) => erreurs.push(`Verset ${r} : thème inconnu « ${x} »`));
  }
  return erreurs;
}

// ---------- Gestes sur une sourate (chacun rend la nouvelle fiche, ou null si le geste est impossible) ----------
const surSourate = (data, s, geste) => {
  const p = geste(lireLigne(data.sourates[s])); if (!p) return null;
  const d = copie(data); d.sourates[s] = ecrireLigne(p); return d;
};
export const couperIci = (data, s, v) => surSourate(data, s, (p) => couper(p, v));
export const reunirAvecSuivant = (data, s, i) => surSourate(data, s, (p) => fusionner(p, i));
export const deplacerLaBorne = (data, s, i, v) => surSourate(data, s, (p) => deplacerBorne(p, i, v));
export const themesDuPassage = (data, s, i, themes) => surSourate(data, s, (p) => changerThemes(p, i, themes));
export function themesPropres(data, ref, themes) { // thèmes à lui seul, en plus de ceux du passage ; liste vide = aucun
  const d = copie(data); const t = [...new Set(themes)];
  if (t.length > MAX_PROPRES) return null;
  if (t.length) d.versets[ref] = t; else delete d.versets[ref];
  return d;
}
export function marquerRelu(data, s, etat) { if (!(etat in ETATS_RELU)) return null; const d = copie(data); d.relu[s] = etat; return d; }

// ---------- Gestes sur les thèmes ----------
export const CODE_THEME = /^[a-z]{3}$/;
export function renommerTheme(data, code, nom) { const n = String(nom || '').trim(); if (!data.themes[code] || !n || n.length > 120) return null; const d = copie(data); d.themes[code].nom = n; return d; }
export function creerTheme(data, code, nom, grand) {
  const n = String(nom || '').trim();
  if (!CODE_THEME.test(code) || data.themes[code] || !n || n.length > 120 || !data.grands[grand]) return null;
  const d = copie(data); d.themes[code] = { nom: n, grand }; return d;
}
// Décrire un thème ou un grand thème (facultatif, 300 caractères au plus) ; une description vide la retire.
export function decrireTheme(data, code, desc) {
  const x = String(desc ?? '').trim(); if (!data.themes[code] || x.length > MAX_DESC || /[|\r\n]/.test(x)) return null;
  const d = copie(data); if (x) d.themes[code].desc = x; else delete d.themes[code].desc; return d;
}
export function decrireGrand(data, g, desc) {
  const x = String(desc ?? '').trim(); if (!data.grands[g] || x.length > MAX_DESC || /[|\r\n]/.test(x)) return null;
  const d = copie(data); d.grands[g] = x ? { nom: nomGrand(data, g), desc: x } : nomGrand(data, g); return d;
}
// Passages et versets qui portent un thème.
export function usagesTheme(data, code) {
  let passages = 0; const sourates = [];
  for (const [s, l] of Object.entries(data.sourates)) { const n = lireLigne(l).filter((p) => p.themes.includes(code)).length; if (n) { passages += n; sourates.push(Number(s)); } }
  const versets = Object.entries(data.versets).filter(([, t]) => t.includes(code)).length;
  return { passages, versets, sourates };
}
// Réunir b dans a : partout où b apparaît, a le remplace (une seule fois par passage) ; b disparaît de la table, puisqu'il n'est plus utilisé.
export function reunirThemes(data, a, b) {
  if (a === b || !data.themes[a] || !data.themes[b]) return null;
  const d = copie(data); const sub = (l) => [...new Set(l.map((x) => (x === b ? a : x)))];
  for (const [s, ligne] of Object.entries(d.sourates)) d.sourates[s] = ecrireLigne(lireLigne(ligne).map((p) => ({ ...p, themes: sub(p.themes) })));
  for (const [r, t] of Object.entries(d.versets)) { const n = sub(t).filter((x) => !themesDeLaLigne(d, r).includes(x)); if (n.length) d.versets[r] = n; else delete d.versets[r]; }
  delete d.themes[b]; return d;
}
const themesDeLaLigne = (d, ref) => { const [s, v] = ref.split(':').map(Number); return lireLigne(d.sourates[s]).find((p) => v >= p.de && v <= p.a)?.themes || []; };
// Un thème utilisé ne se supprime pas.
export function supprimerTheme(data, code) {
  if (!data.themes[code] || usagesTheme(data, code).passages || usagesTheme(data, code).versets) return null;
  const d = copie(data); delete d.themes[code]; return d;
}

// ---------- Ligne du journal ----------
const GENRES = ['installation', 'couper', 'reunir', 'borne', 'themes', 'verset', 'theme', 'relu', 'import', 'annulation'];
export function ligneJournal({ genre, cible, raison }, avant, apres, par) {
  if (!GENRES.includes(genre)) throw new Error(`genre inconnu : ${genre}`);
  const d = delta(avant, apres);
  return { genre, cible: String(cible).slice(0, 200), avant: d.avant, apres: d.apres, raison: String(raison).trim().slice(0, 300), par };
}
export const phraseGenre = { installation: 'Installation', couper: 'Passage coupé', reunir: 'Passages réunis', borne: 'Borne déplacée', themes: 'Thèmes d\'un passage', verset: 'Thèmes d\'un verset',
  theme: 'Thème', relu: 'État de lecture', import: 'Import', annulation: 'Annulation' };

// ---------- Montrer avant / après ----------
// Les passages d'une sourate qui changent (les autres ne sont pas montrés : une ligne peut faire des centaines de caractères).
export function diffLigne(avant, apres) {
  const a = String(avant || '').split(';').map((x) => x.trim()).filter(Boolean); const b = String(apres || '').split(';').map((x) => x.trim()).filter(Boolean);
  return { retires: a.filter((x) => !b.includes(x)), ajoutes: b.filter((x) => !a.includes(x)) };
}
// Un passage « 84-95 shu jus peu » en mots : « 84-95 · Šuʿayb et Madyan, … ».
export const passageEnMots = (txt, themes) => { const [bornes, ...t] = txt.split(/\s+/); return `${bornes} · ${t.map((k) => themes[k]?.nom || k).join(', ')}`; };

// ---------- Importer ----------
// plan : planImport(data, lu, versetsParSourate) sans erreur ; acceptees : numéros des sourates à remplacer.
// Une sourate « validée » par l'auteur n'est remplacée que si sa ligne est cochée ; les autres le sont toutes.
export const sourateAValider = (data, s) => data.relu?.[s] === 'valide';
export function appliquerImport(data, lu, plan, acceptees) {
  const d = copie(data);
  for (const k of plan.grands ?? Object.keys(lu.grands)) d.grands[k] = fusionGrand(data.grands[k], lu.grands[k]);
  for (const k of plan.themes) d.themes[k] = fusionTheme(data.themes[k], lu.themes[k]);
  for (const x of plan.sourates) if (acceptees.has(x.s)) d.sourates[x.s] = x.apres;
  for (const x of plan.relu || []) d.relu[x.s] = x.apres;
  for (const r of plan.versets) { if (lu.versets[r].length) d.versets[r] = lu.versets[r]; else delete d.versets[r]; }
  return d;
}
