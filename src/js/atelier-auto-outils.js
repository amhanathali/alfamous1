// Atelier de posts, « Traiter automatiquement » : fonctions pures du côté navigateur (la fonction serveur est functions/atelier-ia-outils.js).
// La réponse de l'IA est un script : ici on le relit avec les mêmes contrôles que le script collé, et on n'accepte JAMAIS une
// traduction venue de l'IA : le français d'un verset vient de l'interprétation de l'auteur (ou de lui), qu'il valide.
import { analyserScript, verifierRef, lireRef, LIMITES_ATELIER } from './atelier-outils.js';

// Pages du script reçu + les problèmes à montrer (référence introuvable, page trop longue, trop de pages). Rien n'est inventé.
export function pagesDepuisScript(script, sourates) {
  const pages = analyserScript(script).map((p) => (p.t === 'verset' ? { ...p, fr: '', valide: false } : p));
  const problemes = [];
  if (pages.length > LIMITES_ATELIER.pagesMax) problemes.push(`Le script compte ${pages.length} pages ; ${LIMITES_ATELIER.pagesMax} au plus : retire des pages.`);
  pages.forEach((p, i) => {
    const n = `Page ${i + 1}`;
    if (p.t === 'verset') {
      const e = verifierRef(p.de, sourates) || verifierRef(p.a, sourates);
      if (e) problemes.push(`${n} : ${e}`);
    } else {
      if (p.ref) { const e = verifierRef(p.ref, sourates); if (e) problemes.push(`${n} : ${e}`); }
      if (p.texte.length > LIMITES_ATELIER.texte) problemes.push(`${n} : ${p.texte.length} caractères, ${LIMITES_ATELIER.texte} au plus : raccourcis cette page.`);
    }
  });
  return { pages, problemes };
}

// Références (sourate:verset) couvertes par une page de verset, de la première à la dernière, bornées. [] si la page est invalide.
export function refsDuVerset(p) {
  const d = lireRef(p.de); const f = lireRef(p.a || p.de);
  if (!d || !f || d.s !== f.s || f.v < d.v) return [];
  const refs = [];
  for (let v = d.v; v <= f.v && refs.length < LIMITES_ATELIER.versetsMax; v++) refs.push({ s: d.s, v });
  return refs;
}

// Français proposé pour une page de verset, d'après les interprétations de l'auteur (un texte par verset, '' ou null si absent).
// { fr } si TOUS les versets en ont une et que le total tient dans la limite ; sinon { fr: '', raison: 'aucune' | 'partielle' | 'longue' }.
export function proposerFr(textes, limite = LIMITES_ATELIER.fr) {
  const t = (textes || []).map((x) => String(x ?? '').trim());
  if (!t.length || t.every((x) => !x)) return { fr: '', raison: 'aucune' };
  if (t.some((x) => !x)) return { fr: '', raison: 'partielle' };
  const fr = t.join(' ');
  return fr.length > limite ? { fr: '', raison: 'longue' } : { fr };
}

// Coût estimé (dollars) pour un texte de n caractères : 3 caractères par jeton, consignes d'environ 700 jetons,
// script de sortie d'environ 1 500 jetons. Arrondi au cent supérieur : une estimation, pas une facture.
export function coutEstime(nCaracteres, prixEntree = 2, prixSortie = 10) {
  const brut = ((nCaracteres / 3 + 700) * prixEntree + 1500 * prixSortie) / 1e6;
  return Math.max(0.01, Math.ceil(brut * 100) / 100);
}
export const dollars = (x) => `${Number(x).toLocaleString('fr-CA', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
