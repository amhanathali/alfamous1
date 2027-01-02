// Références de versets : lecture et repérage (fonctions pures, tests/references.test.mjs).
// Deux usages, un seul vocabulaire :
//   - la recherche : une SÉRIE de versets (« 2.87 5.46 57.27 1.2-5 3:14 ») → lireSerie, resoudreSerie ;
//   - l'Atelier d'interprétation : repérer, dans un texte libre, les versets, les racines et les mots-clés → reperer.
// Écritures d'un verset : 2.87, 2:87, 2,87 (recherche seulement) ; plage : 1.2-5, 1:2-5, 1,2-5.

import { aDesVoyelles } from './arabe.js';

// ---------- Série de versets (recherche) ----------
// Séparateurs : espace et « + » seulement. La virgule sert déjà entre sourate et verset (2,255) ; « ; » n'est pas un séparateur.
// Toute l'expression doit être faite de références, sinon null (recherche normale, sans message d'erreur).
const REF_SERIE = /(\d{1,3})\s*[:.,]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?/y;
const SEPARATEUR = /^(?:\s*\+\s*|\s+)/;

// À l'écran, une référence ou un passage s'écrit « 2:152 », « 2:1-5 » (lot 3 des vues), et de même dans le dossier pour l'IA (1er janv. 2027).
export const refEcran = (t) => String(t).replace(/(\d{1,3})\.(\d{1,3})/g, '$1:$2');
// Un titre enregistré (« Verset 2.87… », « Versets 2.87, 3.4 ») se montre avec « : ». Le titre gardé ne change pas.
export const titreEcran = (t) => String(t).replace(/^(Versets?|Passages?) ([\d.:,\- …]+)/, (m, mot, refs) => `${mot} ${refEcran(refs)}`);
export const texteRef = ({ s, de, a }) => `${s}.${de}${a !== de ? `-${a}` : ''}`;

// Retourne [{ s, de, a }] (au moins deux références) ou null si ce n'est pas une série.
export function lireSerie(brute) {
  const q = String(brute ?? '').trim();
  if (!q) return null;
  const refs = [];
  let i = 0;
  while (i < q.length) {
    REF_SERIE.lastIndex = i;
    const m = REF_SERIE.exec(q);
    if (!m) return null;
    refs.push({ s: Number(m[1]), de: Number(m[2]), a: Number(m[3] ?? m[2]) });
    i = REF_SERIE.lastIndex;
    if (i >= q.length) break;
    const sep = SEPARATEUR.exec(q.slice(i));
    if (!sep) return null;
    i += sep[0].length;
    if (i >= q.length) return null; // « 2.87 + » : une séparation sans rien derrière
  }
  return refs.length >= 2 ? refs : null;
}

// Versets à afficher, dans l'ordre saisi et sans doublon ; manquants : ce qui n'existe pas, nommé tel quel.
// sourates : donnees/sourates.json ([{ n, versets }]).
export function resoudreSerie(refs, sourates) {
  const max = new Map((sourates ?? []).map((x) => [x.n, x.versets]));
  const vus = new Set();
  const versets = [];
  const manquants = [];
  for (const r of refs) {
    const m = max.get(r.s);
    if (!m || r.de < 1 || r.a < r.de || r.de > m) { manquants.push(texteRef(r)); continue; }
    for (let v = r.de; v <= Math.min(r.a, m); v++) {
      const cle = `${r.s}:${v}`;
      if (!vus.has(cle)) { vus.add(cle); versets.push({ s: r.s, v }); }
    }
    if (r.a > m) manquants.push(texteRef({ s: r.s, de: m + 1, a: r.a }));
  }
  return { versets, manquants };
}

// ---------- Repérage dans un texte libre (Atelier d'interprétation) ----------
// Étiquettes { cle, type: 'verset' | 'racine' | 'mot' | 'mot-cle', refs?, ok } dans l'ordre du texte, sans doublon.
//  - verset : « 3.14 », « 3:14 », « 3 : 14 », plage « 3.2-5 » ou « 3:2-5 » (point ou deux-points, jamais la virgule : « 3,14 » est un
//    nombre décimal) ; ni collé à un autre nombre (« 10.11.2024 », « 1.2.3 »), ni suivi d'une unité (« 3.14 % ») ;
//  - racine : mot arabe sans voyelles qui est une racine connue ; sinon « mot » (avec voyelles, ou inconnu) ;
//  - mot-cle : « #sabr », « #صبر » (déclaré par #).
// ok = false : le verset n'existe pas (2.300, 115.1) ; l'étiquette reste, pour que l'on voie pourquoi elle est refusée.
const PLAGE_MAX = 50;
const VERSET_TEXTE = /(?<![\d.,:])(\d{1,3})(?:\.|\s?:\s?)(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?(?!\d|[.,:]\d|\s?[%€$°])/g;
const ARABE_TEXTE = /#?[ء-ٰٟٱ]+/g;
const MOT_CLE = /#([\p{Script=Latin}ʿʾ'’-]{2,})/gu;

export function reperer(texte, { sourates = [], racines = null } = {}) {
  const t = String(texte ?? '');
  const max = new Map(sourates.map((x) => [x.n, x.versets]));
  const trouves = [];
  for (const m of t.matchAll(VERSET_TEXTE)) {
    const s = Number(m[1]); const de = Number(m[2]); const a = Number(m[3] ?? m[2]);
    const refs = [];
    for (let v = de; v <= a && v - de < PLAGE_MAX; v++) refs.push(`${s}:${v}`);
    const m_ = max.get(s);
    trouves.push({ i: m.index, cle: texteRef({ s, de, a }), type: 'verset', refs, ok: !!m_ && de >= 1 && a >= de && a <= m_ });
  }
  for (const m of t.matchAll(ARABE_TEXTE)) {
    if (m[0][0] === '#') { trouves.push({ i: m.index, cle: m[0], type: 'mot-cle', ok: true }); continue; }
    const connue = racines && !aDesVoyelles(m[0]) && racines.has(m[0]);
    trouves.push({ i: m.index, cle: m[0], type: connue ? 'racine' : 'mot', ok: true });
  }
  for (const m of t.matchAll(MOT_CLE)) trouves.push({ i: m.index, cle: `#${m[1]}`, type: 'mot-cle', ok: true });
  const vus = new Set();
  return trouves.sort((x, y) => x.i - y.i).filter((x) => (vus.has(x.cle) ? false : vus.add(x.cle))).map(({ i, ...x }) => x);
}
