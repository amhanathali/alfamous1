// Carte des thèmes, vue « Parcourir » : la table des matières (calculs purs, testés par tests/themes-table.test.mjs).
// Niveaux : grand thème → thème → passages (→ versets) ; un thème de plus de 20 passages a un niveau de plus : la sourate.
import { descTheme, themesDeSourate } from './themes-outils.js';
import { normaliserLatin } from './arabe.js';
import { formesNom } from './themes-noms.js';

export const SEUIL_SOURATES = 20; // au-delà de 20 passages, un thème se range par sourate
export const MAX_VERSETS_ENVOI = 400; // « Tout envoyer à la recherche » : au-delà, la liste de la page reste la seule voie
export const MAX_CAR_ENVOI = 600; // longueur de la requête envoyée (elle est gardée dans l'historique de la recherche)
// Accordéon (29 déc. 2026) : déplier un grand thème ou un thème replie ses frères ; passages et sourates restent libres.
// cle : la ligne qu'on ouvre ; ouvertsFreres : les clés des lignes ouvertes de la même liste. Rend celles à replier.
export const freresAReplier = (cle, ouvertsFreres) => (/^[gt]:/.test(cle) ? ouvertsFreres.filter((k) => k !== cle) : []);
export const PAS_PASSAGES = 50; // passages montrés d'un coup

const cle = (s, v) => `${s}:${v}`;
export const nbVersets = (p) => p.a - p.de + 1;
export const requetePassage = (p) => `${p.s}.${p.de}${p.a > p.de ? `-${p.a}` : ''}`;

// Les trois parties d'un thème : passages où il est principal, passages où il est secondaire, versets qui l'ont à eux seuls.
export function sectionsTheme(c, code) {
  const passages = c.parTheme.get(code) || []; const principaux = []; const aussi = [];
  for (const p of passages) (p.themes[0] === code ? principaux : aussi).push(p);
  const seuls = [];
  for (const ref of c.refsTheme.get(code) || []) { const [s, v] = ref.split(':').map(Number); const p = c.passageDe(s, v); if (!p || !p.themes.includes(code)) seuls.push(ref); }
  seuls.sort((a, b) => { const [s1, v1] = a.split(':').map(Number); const [s2, v2] = b.split(':').map(Number); return s1 - s2 || v1 - v2; });
  return { principaux, aussi, seuls };
}
export const parSourateThemes = (c, code) => (c.parTheme.get(code) || []).length > SEUIL_SOURATES;
// Regroupe des éléments par sourate, dans l'ordre : [{ s, items }].
export function grouperParSourate(items, sourateDe) {
  const sortie = []; const index = new Map();
  for (const x of items) { const s = sourateDe(x); if (!index.has(s)) { const g = { s, items: [] }; index.set(s, g); sortie.push(g); } index.get(s).items.push(x); }
  return sortie;
}
// Les références « s:v » en plages d'une recherche : « 11.84-95 36.1-5 » (la recherche principale lit une plage seule ou une série).
export function plages(refs) {
  const l = [...new Set(refs)].map((r) => r.split(':').map(Number)).sort((a, b) => a[0] - b[0] || a[1] - b[1]); const sortie = [];
  for (const [s, v] of l) { const d = sortie[sortie.length - 1]; if (d && d.s === s && v === d.a + 1) d.a = v; else sortie.push({ s, de: v, a: v }); }
  return sortie.map((x) => `${x.s}.${x.de}${x.a > x.de ? `-${x.a}` : ''}`).join(' ');
}
// Ce qu'on peut envoyer à la recherche : { q, n } ou null si c'est trop pour elle (la liste de la page prend le relais).
export function requeteEnvoi(refs) {
  const n = new Set(refs).size; if (!n || n > MAX_VERSETS_ENVOI) return null;
  const q = plages(refs); return q.length > MAX_CAR_ENVOI ? null : { q, n };
}
export const adresseRecherche = (q) => `#/q/${encodeURIComponent(q)}`;
export const libelleEnvoi = (n) => (n === 1 ? 'Ouvrir le verset dans la recherche' : `Ouvrir les ${n.toLocaleString('fr-CA')} versets dans la recherche`);
export const refsDePassages = (liste) => liste.flatMap((p) => Array.from({ length: nbVersets(p) }, (_, i) => cle(p.s, p.de + i)));

// Le filtre par nom de thème : sans accent ni majuscule, sur le nom (et la description, qui aide à le retrouver).
const norme = (t) => normaliserLatin(String(t || '').replace(/[ʿʾ]/g, '')).toLowerCase(); // « Ad » trouve « ʿĀd »
export function themesFiltres(c, texte) {
  const f = norme(texte).trim(); const codes = Object.keys(c.themes);
  return f ? codes.filter((k) => nomContient(c, k, f) || norme(descTheme(c, k)).includes(f)) : codes;
}
// Le texte est dans le nom du thème (et pas seulement dans sa description) : sert à mettre les noms d'abord.
export const nomContient = (c, code, texte) => formesNom(c.themes[code]?.nom).some((n) => norme(n).includes(norme(texte).trim()));
// Trois thèmes les plus présents d'une sourate, pour l'ampoule.
export const dominantsSourate = (c, s, n = 3) => themesDeSourate(c, s).slice(0, n);
