// Types de projet (lot A, 29 déc. 2026) : le type est donné par le résultat attendu, pas par le sujet. Calculs purs : tests/projets-types.test.mjs.
// Sont offerts Exploration, Mot, Verset (lot A) ; Article (lot B), Livre et Contenu (lot C) aux membres qui peuvent publier.
import { genreDeRecherche, rechercheDeDepart } from './projets-depart-outils.js';

export const LIBELLES_TYPE = { exploration: 'Exploration', mot: 'Mot', verset: 'Verset', article: 'Article', livre: 'Livre', contenu: 'Contenu' };
export const TYPES_OFFERTS = ['exploration', 'mot', 'verset', 'article', 'livre', 'contenu'];
const DE_REDACTEUR = ['article', 'livre', 'contenu'];
export const RESULTATS_TYPE = { exploration: 'choisir ce que tu vas produire, ou abandonner', mot: 'une interprétation au lexique (racine, mot, expression)', verset: 'une interprétation sous un verset', article: 'un article publié', livre: 'un livre et ses chapitres', contenu: 'un carrousel, une image, un audio ou une vidéo dans la Biblio' };
export const AIDE_TYPES = `<p>Le type d'un projet dit ce que tu veux produire. Il propose la tâche de ton IA ; ton choix reste prioritaire.</p><ul>${TYPES_OFFERTS.map((t) => `<li><b>${LIBELLES_TYPE[t]}</b> : ${RESULTATS_TYPE[t]}.</li>`).join('')}</ul>`;

// Un projet sans type (d'avant le lot A, ou tiré d'une recherche) : déduit à la lecture, jamais réécrit en masse.
export function typeDeduit(projet, connues = null) {
  const q = projet?.question;
  if (q?.type === 'verset') return 'verset';
  if (q?.type === 'racine') return 'mot';
  const g = genreDeRecherche(rechercheDeDepart(projet), connues).genre;
  return g === 'racine' || g === 'mot' || g === 'expression' ? 'mot' : 'exploration';
}
export const typeDe = (projet, connues = null) => (LIBELLES_TYPE[projet?.type] ? projet.type : typeDeduit(projet, connues));
export const libelleType = (projet, connues = null) => LIBELLES_TYPE[typeDe(projet, connues)];

// Le choix du type dans un formulaire ou une fenêtre : Exploration d'office.
// sansLegende : le titre de la fenêtre dit déjà « Type » ; le mot reste pour les lecteurs d'écran.
// article : les types à publier (article, livre, contenu), offerts seulement à qui peut les publier.
export const choixTypeHtml = (choisi = 'exploration', { sansLegende = false, article = false } = {}) => `<fieldset class="proj-types"><legend${sansLegende ? ' class="cache-visuel"' : ''}>Type</legend>${TYPES_OFFERTS.filter((t) => article || !DE_REDACTEUR.includes(t)).map((t) => `<label class="choix"><input type="radio" name="type" value="${t}"${t === choisi ? ' checked' : ''}> ${LIBELLES_TYPE[t]}</label>`).join('')}</fieldset>`;
