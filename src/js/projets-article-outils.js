// Projet de type Article (lot B, 29 déc. 2026) : calculs purs, testés par tests/projets-article.test.mjs.
// Un projet, un résultat : le projet garde un lien vers l'article (resultat) et vers son projet d'origine, jamais une copie.
import { LIMITES } from './projets-outils.js';

export const articleDe = (projet) => (projet?.resultat?.genre === 'article' ? projet.resultat.id : '');
// Un seul titre : celui de l'article, coupé à la longueur d'un titre de projet.
export const titreProjetDArticle = (titre) => String(titre ?? '').trim().slice(0, LIMITES.titre) || 'Sans titre';
// « Renommer » : le titre à écrire, ou '' s'il est vide ou n'a pas changé (un titre long n'est alors jamais raccourci).
export function titreARenommer(saisie, depart) {
  const t = String(saisie ?? '').trim();
  return t && t !== String(depart ?? '').trim() ? t : '';
}
// La case « Tout » suit ses lignes : cochée si toutes le sont, à moitié si quelques-unes.
export const etatTout = (cochees, total) => ({ coche: total > 0 && cochees === total, partiel: cochees > 0 && cochees < total });
// Première modification enregistrée par l'auteur d'un article sans projet ; jamais pour l'article d'un autre, jamais deux fois.
export const doitCreerProjet = ({ lien = '', estAuteur = false, modifie = false }) => !lien && estAuteur && modifie;

// Ajouter des éléments au contexte d'un article, sans doublon. ajout = { versets: ['19:26'], racines, lexique }.
// cite = false : rien n'est cité ; un verset déjà cité le reste. Modifie et rend le contexte reçu.
export function fusionnerContexte(c, ajout, cite = false) {
  c.versets = [...(c.versets || [])];
  for (const r of ajout.versets || []) {
    const v = c.versets.find((x) => x.ref === r);
    if (v) { if (cite) v.cite = true; } else c.versets.push({ ref: r, cite, note: '' });
  }
  for (const champ of ['racines', 'lexique']) c[champ] = [...new Set([...(c[champ] || []), ...(ajout[champ] || [])])];
  return c;
}

// La requête d'une recherche de projet, pour « Recherches Alfamous » du contexte ('' : rien à rejouer).
export function requeteDeRecherche(r) {
  if (r.type === 'racine') return `r:${r.racine}`;
  if (r.type === 'verset') return r.ref;
  if (r.type === 'texte') return r.q;
  if (!r.cle?.startsWith('#/q/')) return '';
  try { return decodeURIComponent(r.cle.slice(4)); } catch { return ''; }
}

// Les entrées du lexique proposées : les racines et les mots des recherches du projet qui y ont déjà une entrée.
export function entreesProposees(projet, cles) {
  const vus = new Set(cles);
  const mots = projet.recherches.flatMap((r) => [r.racine, ...(r.etat?.mots || []), ...String(requeteDeRecherche(r)).split(/\s+/).map((m) => m.replace(/^[rm]:/, ''))]);
  return [...new Set(mots.filter((m) => m && vus.has(m)))];
}

// Ce que le membre a coché → le contexte du nouvel article. Rien n'est cité ; les articles liés sont des sources privées.
export function contexteDeChoix({ versets = [], recherches = [], lexique = [], articles = [] }, origine = '') {
  return {
    versets: versets.map((ref) => ({ ref, cite: false, note: '' })),
    racines: [...new Set(recherches.filter((r) => r.type === 'racine' && r.racine).map((r) => r.racine))],
    lexique: [...lexique],
    recherches: [...new Set(recherches.map(requeteDeRecherche).filter(Boolean))].map((q) => ({ q: q.slice(0, 200) })),
    sources: articles.map((a) => ({ titre: String(a.titre).slice(0, 300), url: `${origine}/${a.adresse}`.slice(0, 500), note: 'Article lié', publique: false })),
  };
}
