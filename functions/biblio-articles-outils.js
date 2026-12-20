// Fiches automatiques des articles dans la bibliothèque (19 déc. 2026, décision de l'auteur) : fonctions pures,
// testées dans tests/biblio-articles.test.mjs.
// Un article publié (statut « publie » ou « attente ») a sa fiche biblio/art_{id}, type « article », origine « auto » :
// « Tous les types » de la bibliothèque est ainsi complet sans lire deux collections. La fiche n'est jamais modifiée
// par un client (règles Firestore) ; elle suit l'article : retiré, masqué, privé ou supprimé → la fiche disparaît.

export const ORIGINE_AUTO = 'auto';
export const idFicheArticle = (articleId) => `art_${articleId}`;
const enLigne = (a) => !!a && (a.statut === 'publie' || a.statut === 'attente');

const annee = (t) => {
  const d = typeof t?.toDate === 'function' ? t.toDate() : t instanceof Date ? t : null;
  return d ? String(d.getFullYear()) : '';
};

// Liens de la fiche (« 2:153 », « r:صبر », « l:clé ») d'après les versets, racines et entrées du lexique de l'article : 20 au plus.
export function liensDeLArticle(a) {
  const texte = (x) => String(x ?? '').trim();
  const liste = [
    ...(a.versets || []).map(texte),
    ...(a.racines || []).map((r) => (texte(r) ? `r:${texte(r)}` : '')),
    ...(a.lexique || []).map((l) => (texte(l) ? `l:${texte(l)}` : '')),
  ].filter(Boolean);
  return [...new Set(liste)].slice(0, 20);
}

// Fiche d'un article (champs de la Biblio) ; null si l'article n'est pas en ligne.
// Date de création : celle de la première publication, pour que la liste « plus récents d'abord » reste juste.
export function ficheDepuisArticle(articleId, a) {
  if (!enLigne(a)) return null;
  const cible = `#/article/${encodeURIComponent(a.slug || articleId)}`;
  return {
    titre: String(a.titre || 'Sans titre').slice(0, 200),
    type: 'article',
    auteurs: String(a.auteurNom || '').slice(0, 200),
    langue: 'fr',
    annee: annee(a.publieLe),
    url: '',
    resume: String(a.resume || '').slice(0, 3000),
    utilite: '',
    liens: liensDeLArticle(a),
    gratuit: true,
    statut: 'publiee',
    motifRefus: '',
    proposeParUid: a.auteurUid || '',
    proposeParNom: String(a.auteurNom || ''),
    valideParNom: 'Alfamous',
    valideLe: a.publieLe ?? null,
    creeLe: a.publieLe ?? null,
    modifieLe: a.republieLe ?? null,
    nbVersions: 1,
    origine: ORIGINE_AUTO,
    cible,
    articleId,
  };
}

// Que faire de la fiche après une écriture de l'article : { ecrire: fiche } | { supprimer: true } | null (rien).
export function actionFiche(articleId, avant, apres) {
  const fiche = ficheDepuisArticle(articleId, apres);
  if (fiche) return { ecrire: fiche };
  return enLigne(avant) || apres === null ? { supprimer: true } : null;
}
