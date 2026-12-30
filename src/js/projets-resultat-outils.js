// Lot C : quand une publication devient le résultat d'un projet. Calculs purs : tests/projets-lotc.test.mjs.
import { racinesDuProjet, versetsGardesTries } from './projets-outils.js';
import { typeDe } from './projets-types.js';
import { genreDeRecherche, rechercheDeDepart } from './projets-depart-outils.js';

const nu = (s) => String(s ?? '').normalize('NFC').replace(/[\u064B-\u065F\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();

// Les mots qu'un projet Mot étudie : la racine visée, les racines de ses recherches, le mot ou l'expression de départ.
export function motsDuProjet(projet, connues = null) {
  const g = genreDeRecherche(rechercheDeDepart(projet), connues);
  return new Set([projet.question?.racine, ...racinesDuProjet(projet), g.racine, ...(g.termes || []), g.termes?.join(' ')].filter(Boolean).map(nu));
}
// Les versets qu'un projet Verset interprète : son verset visé ; sans verset précis, ses versets gardés.
export function versetsDuProjet(projet, connues = null) {
  const g = genreDeRecherche(rechercheDeDepart(projet), connues);
  const vise = projet.question?.ref || g.ref;
  return new Set(vise ? [vise] : versetsGardesTries(projet));
}
// publie : { genre: 'interpretation' (sous un verset) | 'lexique', cle }. Un projet, un résultat : jamais remplacé.
export function devientResultat(projet, publie, connues = null) {
  if (!projet || projet.resultat || !publie?.cle) return false;
  const type = typeDe(projet, connues);
  if (publie.genre === 'interpretation') return type === 'verset' && versetsDuProjet(projet, connues).has(publie.cle);
  if (publie.genre === 'lexique') return type === 'mot' && motsDuProjet(projet, connues).has(nu(publie.cle));
  return false;
}
// L'avancement d'un livre : les chapitres et leurs statuts.
export function phraseAvancement({ brut = 0, revision = 0, valide = 0 }) {
  const total = brut + revision + valide;
  if (!total) return 'Aucun chapitre.';
  return `${valide} / ${total} chapitre${total > 1 ? 's' : ''} validé${total > 1 ? 's' : ''} · ${revision} en révision · ${brut} brut${brut > 1 ? 's' : ''}`;
}
