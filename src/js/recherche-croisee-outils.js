// Recherche croisée : une saisie de plusieurs termes est une intersection (28 déc. 2026, lot 2 bis). Fonctions pures, testées par
// npm test (tests/recherche-croisee.test.mjs). Les références (verset, plage, série, sourate, page) forment un ensemble par réunion ;
// il est croisé avec tous les mots ou racines du reste. Sans référence, ou avec des références seulement : rien ne change.
// Un seul séparateur pour le champ principal et pour la carte des thèmes. analyserRequete ne change pas.
import { analyserRequete } from './recherche.js';

const REF_VERSET = /^\d{1,3}[:.,]\d{1,3}(?:-\d{1,3})?$/;
const REF_SOURATE = /^\d{1,3}$/;
const REF_PAGE = /^p(?:age)?\s*\d{1,3}$/i;

// « 36 جرم » → { references: ['36'], reste: 'جرم' } ; « p 50 جرم » → { references: ['p 50'], reste: 'جرم' }.
// Un préfixe r: ou m: reste dans le reste (« 36 r:جرم » → reste « r:جرم »).
export function separerReferences(texte) {
  const mots = String(texte ?? '').replace(/(\d)\s*-\s*(\d)/g, '$1-$2').split(/[\s+]+/).filter(Boolean);
  const references = []; const reste = [];
  for (let i = 0; i < mots.length; i++) {
    const m = mots[i];
    if (/^p(?:age)?$/i.test(m) && REF_SOURATE.test(mots[i + 1] || '')) { references.push(`p ${mots[++i]}`); continue; }
    if (REF_PAGE.test(m) || REF_VERSET.test(m) || REF_SOURATE.test(m)) references.push(/^p/i.test(m) ? `p ${m.replace(/\D/g, '')}` : m); else reste.push(m);
  }
  return { references, reste: reste.join(' ') };
}

// La saisie est-elle un croisement (au moins une référence ET un reste) ? { references, reste, analyse } ou null.
// Le type (racines ou mots) se déduit du reste, sans les références.
export function analyserCroisee(q, racinesConnues = null, options = {}) {
  const { references, reste } = separerReferences(q);
  if (!references.length || !reste) return null;
  const analyse = analyserRequete(reste, racinesConnues, options);
  return analyse.type === 'racines' || analyse.type === 'mots' ? { references, reste, analyse } : null;
}

const normaliser = (ref) => { const n = String(ref).trim().toLowerCase(); const p = /^p(?:age)?\s*(\d+)$/.exec(n); return p ? `p ${p[1]}` : n.replace(/[.,]/g, ':'); };
// Les références dites en français : « la sourate 36 », « la page 50 », « le verset 2:5 », « 2:5 + sourate 36 ».
export function libelleReferences(references) {
  const dire = (r) => { const n = normaliser(r); return /^p /.test(n) ? `page ${n.slice(2)}` : /:/.test(n) ? n : `sourate ${n}`; };
  const l = references.map(dire);
  if (l.length > 1) return l.join(' + ');
  const un = l[0];
  return /^page /.test(un) ? `la ${un}` : /^sourate /.test(un) ? `la ${un}` : /-/.test(un) ? `les versets ${un}` : `le verset ${un}`;
}
// Les mêmes références écrites autrement ont la même empreinte (« 36 » et « 36 », « 2.87 » et « 2:87 »).
export const empreinteReferences = (references) => [...new Set(references.map(normaliser))].sort().join('+');

// Garde, parmi les résultats ({ s, v, ... }), ceux que les références permettent (dans : Set de « s:v »).
export const garderDans = (resultats, dans) => (dans ? resultats.filter((x) => dans.has(`${x.s}:${x.v}`)) : resultats);
