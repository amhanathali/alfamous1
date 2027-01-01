// La page d'un projet montre l'étape suivante (lot C « vues et parcours ») : un seul bouton principal. Calculs purs, testés sans navigateur.

// type : type du projet ; vide : ni verset gardé ni contenu à préparer ; article : son article existe ; resultat : un résultat est lié (et existe).
// Rend la clé du bouton principal, ou '' (Exploration avec des versets : on choisit d'abord quoi produire).
export function etapeProjet({ type, vide, article = false, resultat = false }) {
  if (type === 'livre') return resultat ? 'voir' : 'livre';
  if (resultat && (type === 'mot' || type === 'verset' || type === 'contenu')) return 'voir';
  if (type === 'article' && article) return 'article';
  if (vide) return 'recherche';
  if (type === 'mot' || type === 'verset') return 'interpreter';
  if (type === 'article') return 'dossier';
  if (type === 'contenu') return 'deposer';
  return '';
}

// « Chercher les versets » d'un projet qui n'en a pas : sa recherche de départ, son verset ou sa racine ; sinon l'accueil.
export function adresseChercher(projet) {
  const r = projet?.recherches?.[0]; const q = projet?.question || {};
  if (r?.cle?.startsWith('#/')) return r.cle;
  const requete = q.ref || (q.racine ? `r:${q.racine}` : '') || (r?.type === 'racine' ? `r:${r.racine}` : '') || (r?.type === 'verset' ? r.ref : '') || (r?.type === 'texte' ? r.q : '');
  return requete ? `#/q/${encodeURIComponent(requete)}` : '#/';
}
