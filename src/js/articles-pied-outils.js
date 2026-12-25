// Bas d'un article, lot 6 : racines et lexique étudiés, fiches de la Biblio liées. Fonctions pures (tests/articles-pied.test.mjs).
import { TYPES_BIBLIO, SLUG_ARTICLE, lienArticle } from './biblio-outils.js';

export const MAX_FICHES = 20;

// Liens « Racines étudiées » : la recherche de la racine ; « Lexique » : la page de l'entrée. Valeurs vides ou doubles écartées.
const uniques = (l) => [...new Set((Array.isArray(l) ? l : []).map((x) => String(x ?? '').trim()).filter(Boolean))];
export const liensRacines = (racines) => uniques(racines).map((r) => ({ href: `#/q/${encodeURIComponent(`r:${r}`)}`, texte: r }));
export const liensLexique = (lexique) => uniques(lexique).map((k) => ({ href: `#/lexique/${encodeURIComponent(k)}`, texte: k }));

// Le lien d'une fiche vers cet article ; '' si l'article n'a pas d'adresse lisible (il ne peut pas être lié).
export const cleLienArticle = (a) => (a?.slug && SLUG_ARTICLE.test(a.slug) ? lienArticle(a.slug) : '');

const coupe = (t, n) => { const s = String(t ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s; };
// Fiches à montrer : publiées seulement (une fiche privée, proposée, refusée ou masquée n'est jamais montrée), sans doublon,
// triées par titre, 20 au plus. Chaque fiche : { id, titre, type, auteurs, resume }.
export function fichesAVoir(docs) {
  const vus = new Set();
  return (docs || []).filter((r) => r && r.statut === 'publiee' && r.id && !vus.has(r.id) && vus.add(r.id))
    .map((r) => ({ id: r.id, titre: r.titre || 'Sans titre', type: TYPES_BIBLIO[r.type] || '', auteurs: r.auteurs || '', resume: coupe(r.resume, 180) }))
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr')).slice(0, MAX_FICHES);
}
